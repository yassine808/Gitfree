import { dirname } from 'path';
import type { Disposable } from 'vscode';
import { workspace } from 'vscode';
import { debug } from '@gitlens/utils/decorators/log.js';
import { sequentialize } from '@gitlens/utils/decorators/sequentialize.js';
import { Logger } from '@gitlens/utils/logger.js';
import { formatLoggableScopeBlock, getScopedLogger } from '@gitlens/utils/logger.scoped.js';
import type { Sources } from '../../../../constants.telemetry.js';
import type { Container } from '../../../../container.js';
import { setContext } from '../../../../system/-webview/context.js';
import {
	clearResolvedCLIExecutableCache,
	getCLIExecutable,
	getCLIVersions,
	getDevCLILocalPath,
	resolveCLIExecutable,
} from './utils.js';

/** Outcome of an install attempt. `changed` is `true` only when a fresh install actually ran — `false`
 * for every no-op path (local dev binary, unsupported/offline). */
export interface CliInstallResult {
	cliVersion?: string;
	cliPath?: string;
	status: 'completed' | 'unsupported' | 'attempted';
	changed: boolean;
}

/**
 * Git Free never downloads, installs, or updates the GitKraken CLI. The only supported binary is one the
 * user points at explicitly with `gitlens.gitkraken.cli.localPath`; everything else is a local no-op.
 */
export class CliBinaryInstaller implements Disposable {
	constructor(private readonly container: Container) {}

	dispose(): void {
		// No-op today; installed state is in storage scope, not in-memory.
	}

	/** Clears the recorded install state, and removes a previously downloaded proxy binary (from a
	 * pre-Git-Free install) when the user is not using their own local binary. */
	@debug()
	async reset(): Promise<void> {
		const scope = getScopedLogger();

		// A dev-configured local binary lives outside our storage and belongs to the user — never delete it.
		// The recorded state is still cleared below so the install state doesn't drift from reality.
		if (getDevCLILocalPath() == null) {
			try {
				await workspace.fs.delete(getCLIExecutable(this.container.context.globalStorageUri.fsPath), {
					useTrash: false,
				});
			} catch (ex) {
				scope?.warn(`Failed to delete CLI binary; ${String(ex)}`);
			}
		}

		// `resolveCLIExecutable` memoizes, so without this it keeps handing back the path we just deleted.
		clearResolvedCLIExecutableCache();
		// Legacy included: `getScoped` falls back to the unscoped key, which would resurrect the old state.
		await this.container.storage.deleteScoped('gk:cli:install', { includeLegacy: true });
		void setContext('gitlens:gk:cli:installed', false);
	}

	/** Resolves the user-supplied local CLI binary, if any. Never reaches the network. */
	@sequentialize()
	@debug({ exit: true })
	async install(_autoInstall?: boolean, _source?: Sources, _force = false): Promise<CliInstallResult> {
		const scope = getScopedLogger();
		clearResolvedCLIExecutableCache();

		const devLocalPath = getDevCLILocalPath();
		if (devLocalPath == null) {
			scope?.info('GitKraken CLI download is disabled in Git Free');
			return { cliVersion: undefined, cliPath: undefined, status: 'unsupported', changed: false };
		}

		const resolved = await resolveCLIExecutable();
		if (resolved != null) {
			scope?.info(`Using local CLI binary: ${resolved.fsPath}`);
			const versions = await getCLIVersions();
			return {
				cliVersion: versions?.core,
				cliPath: dirname(resolved.fsPath),
				status: 'completed',
				changed: false,
			};
		}

		scope?.warn(`Local CLI binary not found at: ${devLocalPath}`);
		return { cliVersion: undefined, cliPath: undefined, status: 'attempted', changed: false };
	}

	/** Ensures the CLI is available. Only a user-supplied local binary can be available in Git Free. */
	@debug()
	ensureUpdateOrInstall(): Promise<CliInstallResult | undefined> {
		if (getDevCLILocalPath() != null) {
			Logger.info(`${formatLoggableScopeBlock('CLI')} Using local CLI binary — skipping auto-install/update`);
			void setContext('gitlens:gk:cli:installed', true);
		}

		return Promise.resolve(undefined);
	}
}
