import type { ConfigurationChangeEvent, Disposable, Event } from 'vscode';
import { EventEmitter, Disposable as VsDisposable } from 'vscode';
import { Logger } from '@gitlens/utils/logger.js';
import { formatLoggableScopeBlock } from '@gitlens/utils/logger.scoped.js';
import type { Sources } from '../../../../constants.telemetry.js';
import type { Container } from '../../../../container.js';
import { registerCommand } from '../../../../system/-webview/command.js';
import { configuration } from '../../../../system/-webview/configuration.js';
import { gate } from '../../../../system/decorators/gate.js';
import { getCliPublishInfo } from '../../ipc/ipcService.js';
import type { CliInstallResult } from './binaryInstaller.js';
import { CliBinaryInstaller } from './binaryInstaller.js';
import { CliCommandHandlers } from './commands.js';
import { clearResolvedCLIExecutableCache, runCLICommand } from './utils.js';

export interface CliCommandRequest {
	cwd?: string;
	args?: string[];
}
export type CliCommandResponse = { stdout?: string; stderr?: string } | void;

export interface CliInstallChangeEvent {
	status: 'completed' | 'attempted' | 'unsupported';
	version?: string;
	path?: string;
	source?: Sources;
}

export interface CliIpcChangeEvent {
	status: 'started' | 'stopped';
}

export class GkCliService implements Disposable {
	private readonly _disposable: VsDisposable;
	private _runningDisposable: VsDisposable | undefined;
	private readonly _installer: CliBinaryInstaller;

	private readonly _onDidChangeInstall = new EventEmitter<CliInstallChangeEvent>();
	get onDidChangeInstall(): Event<CliInstallChangeEvent> {
		return this._onDidChangeInstall.event;
	}

	private readonly _onDidChangeIpc = new EventEmitter<CliIpcChangeEvent>();
	get onDidChangeIpc(): Event<CliIpcChangeEvent> {
		return this._onDidChangeIpc.event;
	}

	constructor(private readonly container: Container) {
		this._installer = new CliBinaryInstaller(container);

		// Git Free never downloads or updates the GitKraken CLI. A user-supplied local binary
		// (`gitlens.gitkraken.cli.localPath`) is still honored by the installer.
		this._disposable = VsDisposable.from(
			this._installer,
			this._onDidChangeInstall,
			this._onDidChangeIpc,
			configuration.onDidChange(e => this.onConfigurationChanged(e)),
			...this.registerCommands(),
			this.container.onReady(() => this.onConfigurationChanged()),
		);
	}

	dispose(): void {
		this.stopIpc();
		this._disposable.dispose();
	}

	// === Public API ===

	/** Low-level CLI invocation. Does NOT gate on install state. */
	run(args: string[], options?: { cwd?: string }): Promise<string> {
		return runCLICommand(args, options);
	}

	/** Triggers an install with custom options — used by command handlers that want fine-grained control over `force`/`autoInstall`. */
	async install(autoInstall?: boolean, source?: Sources, force = false): Promise<CliInstallResult> {
		const result = await this._installer.install(autoInstall, source, force);
		await this.onInstallCompleted(result, source);
		return result;
	}

	/** Removes the downloaded CLI binary and clears its install state — see {@link CliBinaryInstaller.reset}.
	 *
	 * Deliberately doesn't fire `onDidChangeInstall`: its only consumer (GkMcpService) ignores anything but
	 * `completed`. Consumers of the reset observe it through the `gitlens:gk:cli:installed` context key and
	 * the scoped `gk:cli:install` storage change the installer already emits.
	 */
	async reset(): Promise<void> {
		await this._installer.reset();
		// Agents come from the CLI we just removed, so a stale list would keep showing them as available.
		this.container.agents.invalidateCache();
	}

	/**
	 * Post-install sequence, run only when a fresh install actually landed (`changed: true`): authenticate
	 * the new binary, then announce the change. Auth runs *before* the event fires so reactive consumers
	 * (notably GkMcpService) act on an already-authenticated CLI.
	 *
	 * No-op for short-circuit paths (`changed: false` — already installed, dev binary, up-to-date). Firing
	 * on those would feedback-loop with listeners like GkMcpService.setupCore, which re-invokes `install`.
	 */
	private async onInstallCompleted(result: CliInstallResult | undefined, source?: Sources): Promise<void> {
		if (result?.status !== 'completed' || !result.changed) return;

		// A fresh binary just landed — drop any agent list cached against the previous (or absent) CLI
		// so the next read reflects the newly installed CLI. Notably covers first launch, where the
		// startup agent probe cached an empty list because the CLI wasn't installed yet.
		this.container.agents.invalidateCache();

		await this.authenticate();
		this._onDidChangeInstall.fire({
			status: 'completed',
			version: result.cliVersion,
			path: result.cliPath,
			source: source,
		});
	}

	/** Git Free has no GitKraken account, so there is no session token to hand to the CLI. */
	authenticate(): Promise<void> {
		return Promise.resolve();
	}

	// === Private lifecycle ===

	private onConfigurationChanged(e?: ConfigurationChangeEvent): void {
		if (
			e != null &&
			(configuration.changed(e, 'gitkraken.cli.localPath') ||
				configuration.changed(e, 'gitkraken.cli.insiders.enabled'))
		) {
			clearResolvedCLIExecutableCache();
		}

		if (e == null || configuration.changed(e, 'ai.enabled')) {
			if (!this.container.ai.enabled) {
				this.stopIpc();
			} else {
				void this.startIpc();
			}
		}
	}

	@gate()
	private async startIpc(): Promise<void> {
		this.stopIpc();

		// Register CLI handlers on the shared IPC server.
		const handlers = new CliCommandHandlers(this.container);

		// Publish the CLI discovery file (writes the file at the cli dir).
		try {
			await this.container.ipc.publishCli(await getCliPublishInfo());
		} catch (ex) {
			Logger.warn(`${formatLoggableScopeBlock('IPC')} Failed to publish CLI discovery: ${ex}`);
			if (this.container.telemetry.enabled) {
				this.container.telemetry.sendEvent('cli/discoveryFile/failed', {
					'error.message': ex instanceof Error ? ex.message : 'Unknown error',
				});
			}
		}

		// Fire onDidChangeIpc whenever the IPC server is up — even if the discovery
		// file write failed — so MCP providers don't sit idle for the 30s ipcWaitTime.
		if (this.container.ipc.address != null) {
			this._onDidChangeIpc.fire({ status: 'started' });
		}

		this._runningDisposable = VsDisposable.from(handlers, {
			dispose: () => void this.container.ipc.unpublishCli(),
		});
	}

	private stopIpc(): void {
		if (this._runningDisposable != null) {
			this._runningDisposable.dispose();
			this._runningDisposable = undefined;
			Logger.info(`${formatLoggableScopeBlock('IPC')} CLI handlers stopped`);
			this._onDidChangeIpc.fire({ status: 'stopped' });
		}
	}

	private registerCommands(): Disposable[] {
		return [registerCommand('gitlens.ai.mcp.authCLI', () => this.authenticate())];
	}
}
