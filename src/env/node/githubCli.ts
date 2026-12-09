import { findExecutable, run } from '@gitlens/utils/env/node/exec.js';

const timeoutMs = 5000;

/**
 * Returns the token of an authenticated GitHub CLI (`gh auth token`), when one is available.
 *
 * This is the desktop fallback for `getBuiltInIntegrationSession`: VS Code's built-in GitHub provider only has
 * a session after signing in inside VS Code, while `gh` may already be authenticated on the machine. The token
 * is read on demand and never persisted by Git Free.
 */
export async function getGitHubCliToken(): Promise<string | undefined> {
	try {
		const { cmd, args } = await findExecutable('gh', ['auth', 'token']);
		const token = (await run(cmd, args, 'utf8', { timeout: timeoutMs, quiet: true })).trim();
		return token.length > 0 ? token : undefined;
	} catch {
		return undefined;
	}
}
