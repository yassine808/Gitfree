import assert from 'node:assert';
import { suite, test } from 'mocha';
import { RequestRateLimitError } from '@gitlens/git/errors.js';
import type { Provider } from '@gitlens/git/models/remoteProvider.js';
import type { GitHubApiConfig } from '../config.js';
import { GitHubApi } from '../github.js';
import type { GitHubTokenInfo } from '../token.js';

/**
 * The batched commit status-check read: N shas of ONE repository in one aliased document. Same aliased shape as
 * `getPullRequestsBatch` (see `pullRequestBatch.test.ts`), but each alias is `repository.object(oid)` rather than a
 * coordinate pair, so the owner/repo variables are shared and only the oid varies.
 */
suite('GitHubApi.getCommitStatusCheckRollupBatch', () => {
	const provider = {
		id: 'github',
		name: 'GitHub',
		domain: 'github.com',
		icon: 'github',
		getIgnoreSSLErrors: () => false,
		reauthenticate: () => Promise.resolve(),
		trackRequestException: () => {},
	} as unknown as Provider;

	const token: GitHubTokenInfo = {
		providerId: 'github',
		accessToken: 'token',
		microHash: 'hash',
		cloud: true,
		type: undefined,
	};

	function batchServe(
		byAlias: Record<string, unknown>,
		errors?: { type: string; path?: string[]; message?: string; extensions?: Record<string, unknown> }[],
	): { config: GitHubApiConfig; getQuery: () => string; getVariables: () => Record<string, unknown> } {
		let query = '';
		let variables: Record<string, unknown> = {};
		const config = {
			isWeb: false,
			wrapForForcedInsecureSSL: (_i: unknown, fn: () => unknown) => fn(),
			fetch: async (_url: unknown, init?: { body?: string }) => {
				const body = JSON.parse(init?.body ?? '{}') as { query?: string; variables?: Record<string, unknown> };
				query = body.query ?? '';
				variables = body.variables ?? {};
				return new Response(JSON.stringify({ data: byAlias, ...(errors != null ? { errors: errors } : {}) }), {
					status: 200,
					headers: { 'content-type': 'application/json' },
				});
			},
		} as unknown as GitHubApiConfig;
		return { config: config, getQuery: () => query, getVariables: () => variables };
	}

	function rollup(state: string) {
		return { object: { statusCheckRollup: { state: state } } };
	}

	const values = (out: PromiseSettledResult<unknown>[]) =>
		out.map(r => (r.status === 'fulfilled' ? r.value : 'rejected'));

	test('maps GitHub rollup states in order, with EXPECTED as pending and no rollup as an absence', async () => {
		const { config } = batchServe({
			r0: rollup('SUCCESS'),
			r1: rollup('PENDING'),
			r2: rollup('EXPECTED'),
			r3: rollup('FAILURE'),
			r4: rollup('ERROR'),
			r5: { object: { statusCheckRollup: null } },
		});
		const api = new GitHubApi(config);

		const out = await api.getCommitStatusCheckRollupBatch(provider, token, 'o', 'a', [
			'sha0',
			'sha1',
			'sha2',
			'sha3',
			'sha4',
			'sha5',
		]);

		// EXPECTED means a required check hasn't reported yet — GitHub's own list shows it as pending, and this
		// must match that instead of reading as a passing check.
		assert.deepEqual(values(out), ['success', 'pending', 'pending', 'failed', 'failed', null]);
	});

	test('a NOT_FOUND alias is a proven absence, while FORBIDDEN rejects only its own slot', async () => {
		const { config } = batchServe({ r0: rollup('SUCCESS'), r1: null, r2: null }, [
			{ type: 'NOT_FOUND', path: ['r1', 'object'] },
			{
				type: 'FORBIDDEN',
				path: ['r2'],
				message:
					'Resource protected by organization SAML enforcement. You must grant your OAuth token access to this organization.',
				extensions: { saml_failure: true },
			},
		]);
		const api = new GitHubApi(config);

		const out = await api.getCommitStatusCheckRollupBatch(provider, token, 'o', 'a', ['sha0', 'sha1', 'sha2']);

		assert.deepEqual(values(out), ['success', null, 'rejected']);
		const reason = out[2].status === 'rejected' ? (out[2].reason as Error) : undefined;
		assert.match(reason?.message ?? '', /SAML enforcement/);
	});

	test('a null commit object without an error is an absence, not an unresolved slot', async () => {
		const { config } = batchServe({ r0: { object: null } });
		const api = new GitHubApi(config);

		const out = await api.getCommitStatusCheckRollupBatch(provider, token, 'o', 'a', ['sha0']);

		assert.deepEqual(values(out), [null]);
	});

	test('a response with no data throws rather than reading as a batch of checkless commits', async () => {
		const { config } = batchServe(null as unknown as Record<string, unknown>);
		const api = new GitHubApi(config);

		await assert.rejects(() => api.getCommitStatusCheckRollupBatch(provider, token, 'o', 'a', ['sha0']));
	});

	test('an error with no path still throws the whole call', async () => {
		const { config } = batchServe({ r0: rollup('SUCCESS') }, [{ type: 'RATE_LIMITED' }]);
		const api = new GitHubApi(config);

		await assert.rejects(
			() => api.getCommitStatusCheckRollupBatch(provider, token, 'o', 'a', ['sha0']),
			(ex: unknown) => ex instanceof RequestRateLimitError,
		);
	});

	test('shared owner/repo variables and one oid per alias keep shas out of the document', async () => {
		const { config, getQuery, getVariables } = batchServe({ r0: rollup('SUCCESS'), r1: rollup('FAILURE') });
		const api = new GitHubApi(config);

		await api.getCommitStatusCheckRollupBatch(provider, token, 'o', 'a', ['sha0', 'sha1']);

		const query = getQuery();
		assert.match(query, /r0: repository\(owner: \$owner, name: \$repo\)/);
		assert.match(query, /r1: repository\(owner: \$owner, name: \$repo\)/);
		assert.match(query, /object\(oid: \$o0\)/);
		assert.match(query, /object\(oid: \$o1\)/);
		assert.match(query, /statusCheckRollup\s*\{\s*state\s*\}/);
		assert.doesNotMatch(query, /sha0|sha1/);

		const variables = getVariables();
		assert.equal(variables.owner, 'o');
		assert.equal(variables.repo, 'a');
		assert.equal(variables.o0, 'sha0');
		assert.equal(variables.o1, 'sha1');
	});

	test('no shas costs no request', async () => {
		let called = false;
		const config = {
			isWeb: false,
			wrapForForcedInsecureSSL: (_i: unknown, fn: () => unknown) => fn(),
			fetch: async () => {
				called = true;
				return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
			},
		} as unknown as GitHubApiConfig;
		const api = new GitHubApi(config);

		assert.deepEqual(await api.getCommitStatusCheckRollupBatch(provider, token, 'o', 'a', []), []);
		assert.equal(called, false);
	});
});
