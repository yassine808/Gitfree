import type { Disposable } from 'vscode';
import { l10n, ProgressLocation, Uri, window, workspace } from 'vscode';
import { isWeb } from '@env/platform.js';
import { Logger } from '@gitlens/utils/logger.js';
import type { Container } from '../container.js';
import { getPresentableErrorMessage } from '../errors.js';
import { executeCoreCommand } from '../system/-webview/command.js';
import { configuration } from '../system/-webview/configuration.js';
import { openUrl } from '../system/-webview/vscode/uris.js';
import type { ReleaseInfo } from './release.js';
import { checkRelease, fetchLatestRelease, prepareUpdate, ReleaseError } from './release.js';

/** Delay the automatic check so activation and first paint aren't delayed by network work. */
const autoCheckDelayMs = 10_000;
const updateRequestTimeoutMs = 5 * 60 * 1000;

export class UpdateService implements Disposable {
	private _timer: ReturnType<typeof setTimeout> | undefined;
	private _checkPromise: Promise<void> | undefined;

	constructor(private readonly container: Container) {}

	start(): void {
		if (isWeb || this.container.debugging || this.container.prerelease) return;
		if (!configuration.get('autoUpdate.enabled')) return;

		this._timer = setTimeout(() => {
			this._timer = undefined;
			void this.checkForUpdates({ silent: true });
		}, autoCheckDelayMs);
	}

	dispose(): void {
		if (this._timer != null) {
			clearTimeout(this._timer);
			this._timer = undefined;
		}
	}

	checkForUpdates(options: { silent: boolean }): Promise<void> {
		if (this._checkPromise != null) return this._checkPromise;

		this._checkPromise = this.checkCore(options.silent).finally(() => {
			this._checkPromise = undefined;
		});
		return this._checkPromise;
	}

	private async checkCore(silent: boolean): Promise<void> {
		if (isWeb) {
			if (!silent) {
				void window.showInformationMessage(l10n.t('Updates are managed by VS Code in the web.'));
			}
			return;
		}

		if (this.container.prerelease || this.container.debugging) {
			if (!silent) {
				void window.showWarningMessage(
					l10n.t('Automatic updates are disabled while running a development or pre-release build.'),
				);
			}
			return;
		}

		if (silent && !configuration.get('autoUpdate.enabled')) return;

		try {
			const release = await fetchLatestRelease({
				signal: AbortSignal.timeout(updateRequestTimeoutMs),
			});

			void this.container.storage.store('updates:lastCheck', Date.now()).catch();
			await this.handleRelease(release, silent);
		} catch (ex) {
			this.handleError(ex, silent);
		}
	}

	private async handleRelease(release: ReleaseInfo, silent: boolean): Promise<void> {
		const currentVersion = this.container.version;
		const check = checkRelease(currentVersion, release);

		if (check.status === 'up-to-date') {
			Logger.info(`Update check: v${currentVersion} is up to date (latest release is ${release.tag})`);

			if (!silent) {
				void window.showInformationMessage(l10n.t('Git Free v{0} is up to date.', currentVersion));
			}
			return;
		}

		Logger.info(`Update check: v${check.version} is available (current version is v${currentVersion})`);

		const update = await window.withProgress(
			{
				location: ProgressLocation.Notification,
				title: l10n.t('Git Free: Downloading update v{0}…', check.version),
				cancellable: false,
			},
			() => prepareUpdate({ currentVersion: currentVersion, release: release }),
		);
		if (update.status === 'up-to-date') return;

		const updatesDir = Uri.joinPath(this.container.context.globalStorageUri, 'updates');
		const vsixUri = Uri.joinPath(updatesDir, `${update.manifest.name}-${update.version}.vsix`);
		try {
			await workspace.fs.createDirectory(updatesDir);
			await workspace.fs.writeFile(vsixUri, update.bytes);
		} catch (ex) {
			this.handleError(ex, silent);
			return;
		}

		if (silent) {
			// Background checks install without asking; the reload prompt is the only interruption,
			// and choosing Later still applies the update the next time VS Code starts.
			await this.install(vsixUri, update.version);
			return;
		}

		const install = l10n.t('Install');
		const releaseNotes = release.htmlUrl != null ? l10n.t('Release Notes') : undefined;
		const later = l10n.t('Later');
		const items = releaseNotes != null ? [install, releaseNotes, later] : [install, later];
		const choice = await window.showInformationMessage(
			l10n.t('Git Free v{0} is available. The download was verified with SHA-256.', update.version),
			...items,
		);

		if (choice === releaseNotes) {
			if (release.htmlUrl != null) {
				void openUrl(release.htmlUrl);
			}
			return;
		}
		if (choice !== install) return;

		await this.install(vsixUri, update.version);
	}

	private async install(vsixUri: Uri, version: string): Promise<void> {
		try {
			// `installExtension` only accepts `file:` URIs, but `globalStorageUri` (and everything
			// joined onto it) uses the `vscode-userdata:` scheme on desktop, so hand over the path.
			await executeCoreCommand('workbench.extensions.installExtension', Uri.file(vsixUri.fsPath));
		} catch (ex) {
			Logger.error(ex, 'Failed to install update');
			void window.showErrorMessage(
				l10n.t('Git Free v{0} could not be installed: {1}', version, getPresentableErrorMessage(ex)),
			);
			return;
		}

		const reload = l10n.t('Reload Window');
		const choice = await window.showInformationMessage(
			l10n.t('Git Free v{0} was installed. Reload the window to finish updating.', version),
			reload,
		);
		if (choice === reload) {
			await executeCoreCommand('workbench.action.reloadWindow');
		}
	}

	private handleError(ex: unknown, silent: boolean): void {
		Logger.error(ex instanceof Error ? ex : String(ex), 'Update check failed');

		if (silent) return;

		if (ex instanceof ReleaseError) {
			void window.showErrorMessage(
				l10n.t('Git Free could not check for updates: {0}', getPresentableErrorMessage(ex)),
			);
			return;
		}

		void window.showErrorMessage(
			l10n.t('Git Free could not check for updates: {0}', getPresentableErrorMessage(ex)),
		);
	}
}
