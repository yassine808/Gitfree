import type { Disposable } from 'vscode';
import { version as codeVersion, env, l10n } from 'vscode';
import { urls } from '../../constants.js';
import type { Container } from '../../container.js';

export type FeedbackType = 'general' | 'feature_request' | 'bug_report';

export interface FeedbackInput {
	type: FeedbackType;
	message: string;
	surface: 'graph';
	/** Whether a prefilled GitHub issue was also opened for this submission (bug reports only). */
	githubIssueOpened?: boolean;
}

/** Git Free does not post feedback to GitKraken; the Send Feedback dialog's GitHub issue flow is local. */
export class FeedbackService implements Disposable {
	dispose(): void {}

	send(_input: FeedbackInput): Promise<void> {
		// Nothing leaves the machine.
		return Promise.resolve();
	}
}

/** The maximum length of a GitHub "new issue" URL before we truncate the prefilled description. */
const maxIssueUrlLength = 6000;
/** How much of the message survives when the URL would exceed {@link maxIssueUrlLength}. */
const maxTruncatedDescriptionLength = 1500;

/** Builds a prefilled "new issue" GitHub URL from a Send Feedback dialog submission — the bug-report
 *  form (with the GitLens and VS Code versions filled in too) or the feature-request form. */
export function getFeedbackIssueUrl(
	container: Container,
	type: Exclude<FeedbackType, 'general'>,
	message: string,
): string {
	const build = (description: string) => {
		const params = new URLSearchParams({ description: description });
		if (type === 'bug_report') {
			params.set('gitlens', container.version);
			const remoteName = env.remoteName;
			const vscodeDetails = remoteName
				? l10n.t('Version: {version}\n{appName} ({appHost}, {remoteName})', {
						version: codeVersion,
						appName: env.appName,
						appHost: env.appHost,
						remoteName: remoteName,
					})
				: l10n.t('Version: {version}\n{appName} ({appHost})', {
						version: codeVersion,
						appName: env.appName,
						appHost: env.appHost,
					});
			params.set('vscode', vscodeDetails);
		}

		const base = type === 'bug_report' ? urls.githubNewBugIssue : urls.githubNewFeatureIssue;
		return `${base}&${params.toString()}`;
	};

	const url = build(message);
	if (url.length <= maxIssueUrlLength) return url;

	// URL-encoding expands a character to at most three, so this cap always fits under the limit with
	// room for the other params.
	const truncationNotice = l10n.t('\n\n[Message truncated here - the full text is in the editor.]');
	return build(`${message.slice(0, maxTruncatedDescriptionLength)}${truncationNotice}`);
}
