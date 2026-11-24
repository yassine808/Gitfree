import type { WorkspaceFolder } from 'vscode';
import { extensions, l10n, ProgressLocation, window, workspace } from 'vscode';
import type { API as GitApi, GitExtension, Repository } from '../@types/vscode.git.js';
import { getPresentableErrorMessage } from '../errors.js';
import { command, executeCoreGitCommand } from '../system/-webview/command.js';
import { GlCommandBase } from './commandBase.js';

/**
 * Set up the open workspace folder as a repository and connect it to a remote hosting repository.
 *
 * Both commands are invoked from the Commit Graph's "No repository open" empty state, where the folder
 * the window is opened on isn't a repository yet — hence the folder picker (single-folder workspaces
 * skip it) and the "initialize first" step in each flow.
 */

@command()
export class CreateRepositoryCommand extends GlCommandBase {
	constructor() {
		super('gitlens.createRepository');
	}

	async execute(): Promise<void> {
		const folder = await pickWorkspaceFolder(l10n.t('Create a New Repository'));
		if (folder == null) return;

		const api = await getGitApi();
		if (api == null) return;

		const repo = await initRepository(api, folder);
		if (repo == null) return;

		// VS Code's publish flow creates the hosted repository and pushes the current branch, but it can't
		// publish a branch that doesn't exist yet — so commit the folder's files first, exactly as VS Code's
		// own publish does for a folder that isn't a repository.
		if (repo.state.HEAD?.commit == null) {
			const changes =
				repo.state.mergeChanges.length +
				repo.state.indexChanges.length +
				repo.state.workingTreeChanges.length +
				repo.state.untrackedChanges.length;
			if (changes === 0) {
				void window.showWarningMessage(
					l10n.t(
						'There are no files to publish. Add files to {0}, commit them, then try again.',
						folder.name,
					),
				);
				return;
			}

			try {
				await repo.commit(l10n.t('Initial commit'), { all: true, postCommitCommand: null });
			} catch (ex) {
				void window.showErrorMessage(
					l10n.t('Unable to create the initial commit: {0}', getPresentableErrorMessage(ex)),
				);
				return;
			}
		}

		// `git.publish` comes from VS Code's GitHub Repositories extension, which can be disabled — surface
		// its failure here instead of leaving an unhandled rejection with no context.
		try {
			await executeCoreGitCommand('git.publish', folder.uri);
		} catch (ex) {
			void window.showErrorMessage(
				l10n.t(
					"Unable to publish {0}. Make sure VS Code's GitHub Repositories extension is installed and signed in. {1}",
					folder.name,
					getPresentableErrorMessage(ex),
				),
			);
		}
	}
}

@command()
export class ConnectRepositoryCommand extends GlCommandBase {
	constructor() {
		super('gitlens.connectRepository');
	}

	async execute(): Promise<void> {
		const folder = await pickWorkspaceFolder(l10n.t('Connect to an Existing Repository'));
		if (folder == null) return;

		const api = await getGitApi();
		if (api == null) return;

		// Prompt BEFORE initializing: cancelling here must leave the folder exactly as it was.
		const existing = api.getRepository(folder.uri);
		const origin = existing?.state.remotes.find(r => r.name === 'origin');
		if (origin != null) {
			const replace = l10n.t('Replace Remote');
			const result = await window.showWarningMessage(
				l10n.t('{0} is already connected to {1}.', folder.name, origin.fetchUrl ?? origin.pushUrl ?? 'origin'),
				{ modal: true },
				replace,
			);
			if (result !== replace) return;
		}

		const url = await window.showInputBox({
			title: l10n.t('Connect to an Existing Repository'),
			prompt: l10n.t('Enter the URL of the empty repository to connect {0} to', folder.name),
			placeHolder: 'https://github.com/<owner>/<repository>.git',
			ignoreFocusOut: true,
			validateInput: value =>
				value.trim().length === 0 || isRemoteUrl(value) ? undefined : l10n.t('Enter a Git remote URL'),
		});
		if (url == null || !isRemoteUrl(url)) return;

		const remoteUrl = url.trim();
		const repo = await initRepository(api, folder);
		if (repo == null) return;

		try {
			await window.withProgress(
				{ location: ProgressLocation.Notification, title: l10n.t('Connecting to the repository') },
				async () => {
					if (origin != null) {
						await repo.removeRemote('origin');
					}

					await repo.addRemote('origin', remoteUrl);
					await repo.fetch({ remote: 'origin' });
				},
			);
		} catch (ex) {
			void window.showErrorMessage(
				l10n.t('Unable to connect to {0}: {1}', remoteUrl, getPresentableErrorMessage(ex)),
			);
			return;
		}

		void window.showInformationMessage(
			l10n.t('{0} is now connected to {1}. Commit your files and push when ready.', folder.name, remoteUrl),
		);
	}
}

/** Matches the URL shapes Git accepts for a remote: `https://…`, `ssh://…`, `git://…`, or `user@host:path`. */
function isRemoteUrl(value: string): boolean {
	const url = value.trim();
	return /^(https?|ssh|git):\/\/\S+$/.test(url) || /^[^\s@]+@[^\s:]+:\S+$/.test(url);
}

/** Returns VS Code's built-in Git API, reporting once when the extension is missing or can't activate. */
async function getGitApi(): Promise<GitApi | undefined> {
	try {
		const extension = extensions.getExtension<GitExtension>('vscode.git');
		if (extension != null) {
			const gitExtension = extension.isActive ? extension.exports : await extension.activate();
			const api = gitExtension?.getAPI(1);
			if (api != null) return api;
		}
	} catch {
		// Fall through to the shared error below
	}

	void window.showErrorMessage(l10n.t('Unable to set up a repository — the built-in Git extension is unavailable.'));
	return undefined;
}

/** Initializes `folder` as a Git repository (a no-op when it already is one) and returns its repository. */
async function initRepository(api: GitApi, folder: WorkspaceFolder): Promise<Repository | undefined> {
	const existing = api.getRepository(folder.uri);
	if (existing != null) return existing;

	try {
		const repo = await api.init(folder.uri);
		if (repo == null) {
			void window.showErrorMessage(l10n.t('Unable to initialize a repository in {0}.', folder.uri.fsPath));
		}
		return repo ?? undefined;
	} catch (ex) {
		void window.showErrorMessage(
			l10n.t('Unable to initialize a repository in {0}: {1}', folder.uri.fsPath, getPresentableErrorMessage(ex)),
		);
		return undefined;
	}
}

async function pickWorkspaceFolder(title: string): Promise<WorkspaceFolder | undefined> {
	const folders = workspace.workspaceFolders;
	if (folders == null || folders.length === 0) {
		void window.showWarningMessage(l10n.t('Open a folder first, then set it up as a Git repository.'));
		return undefined;
	}
	if (folders.length === 1) return folders[0];

	const pick = await window.showQuickPick(
		folders.map(folder => ({ label: folder.name, description: folder.uri.fsPath, folder: folder })),
		{ title: title, placeHolder: l10n.t('Choose a folder to set up') },
	);
	return pick?.folder;
}
