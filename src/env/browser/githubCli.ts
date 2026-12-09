/**
 * Web has no GitHub CLI to read, so the VS Code authentication session is the only source there.
 */
export function getGitHubCliToken(): Promise<string | undefined> {
	return Promise.resolve(undefined);
}
