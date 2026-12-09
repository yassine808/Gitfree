import { authentication } from 'vscode';
import { getGitHubCliToken } from '@env/githubCli.js';
import type {
	IntegrationAuthenticationProvider,
	IntegrationAuthenticationSessionDescriptor,
} from '@gitlens/integrations/authentication/integrationAuthenticationProvider.js';
import type { ProviderAuthenticationSession } from '@gitlens/integrations/authentication/models.js';
import { GitCloudHostIntegrationId } from '@gitlens/integrations/constants.js';
import { Emitter } from '@gitlens/utils/event.js';
import { Logger } from '@gitlens/utils/logger.js';
import type { Container } from '../../../container.js';
import { getBuiltInIntegrationSession } from '../../gk/utils/-webview/integrationAuthentication.utils.js';

const cliTokenTtlMs = 5 * 60 * 1000;
const cliTokenRetryMs = 30 * 1000;

/**
 * Host-owned GitHub authentication for the integrations package.
 *
 * Git Free has no GitKraken account, so the package's cloud authentication provider can never produce a
 * session. This provider resolves the same integration session from sources the standalone extension already
 * trusts: VS Code's built-in GitHub authentication, then the authenticated GitHub CLI. That keeps the commit
 * graph's CI checks (and the rest of the GitHub integration) working without a GitKraken sign-in.
 */
export function createGitHubAuthenticationProvider(container: Container): IntegrationAuthenticationProvider {
	const onDidChange = new Emitter<void>();

	let cliToken: Promise<string | undefined> | undefined;
	let cliTokenExpiresAt = 0;

	function getCliToken(force: boolean): Promise<string | undefined> {
		if (force) {
			cliToken = undefined;
			cliTokenExpiresAt = 0;
		}

		if (cliToken != null && Date.now() < cliTokenExpiresAt) return cliToken;

		cliTokenExpiresAt = Date.now() + cliTokenRetryMs;
		cliToken = getGitHubCliToken().then(token => {
			// A missing CLI/token is cheap to retry; an answer is held long enough to keep a graph load from
			// spawning `gh` per batch.
			cliTokenExpiresAt = Date.now() + (token != null ? cliTokenTtlMs : cliTokenRetryMs);
			return token;
		});
		return cliToken;
	}

	const authListener = authentication.onDidChangeSessions(e => {
		if (e.provider.id !== GitCloudHostIntegrationId.GitHub) return;

		cliToken = undefined;
		cliTokenExpiresAt = 0;
		onDidChange.fire();
	});

	return {
		onDidChange: onDidChange.event,

		getSession: async (
			descriptor: IntegrationAuthenticationSessionDescriptor,
			options?: Parameters<IntegrationAuthenticationProvider['getSession']>[1],
		): Promise<ProviderAuthenticationSession | undefined> => {
			const builtIn = await getBuiltInIntegrationSession(
				container,
				GitCloudHostIntegrationId.GitHub,
				descriptor,
				options?.forceNewSession
					? { forceNewSession: true }
					: options?.createIfNeeded
						? { createIfNeeded: true }
						: undefined,
			);
			if (builtIn != null) return builtIn;

			// A forced re-auth is an explicit request to use VS Code's provider; don't silently swap in the CLI.
			if (options?.forceNewSession) return undefined;

			const token = await getCliToken(false);
			if (token == null) return undefined;

			Logger.info('GitHub: using the authenticated GitHub CLI token (no VS Code GitHub session)');
			return {
				id: 'github-cli',
				accessToken: token,
				scopes: descriptor.scopes,
				account: { id: 'github-cli', label: 'GitHub CLI' },
				cloud: false,
				type: undefined,
				domain: descriptor.domain,
			};
		},

		deleteSession: () => {
			cliToken = undefined;
			cliTokenExpiresAt = 0;
			onDidChange.fire();
			return Promise.resolve();
		},

		deleteAllSessions: () => {
			cliToken = undefined;
			cliTokenExpiresAt = 0;
			onDidChange.fire();
			return Promise.resolve();
		},

		dispose: () => {
			authListener.dispose();
			onDidChange.dispose();
		},
	};
}
