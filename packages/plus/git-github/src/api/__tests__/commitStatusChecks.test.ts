import assert from 'node:assert';
import { suite, test } from 'mocha';
import type { Provider } from '@gitlens/git/models/remoteProvider.js';
import type { GitHubApiConfig } from '../config.js';
import { GitHubApi } from '../github.js';
import type { GitHubTokenInfo } from '../token.js';

/**
 * The single-commit checks read behind the commit graph's checks popover: one small GraphQL document per
 * clicked commit, mapping GitHub's `CheckRun`/`StatusContext` nodes onto the three glyph states.
 */
suite('GitHubApi.getCommitStatusChecks', () => {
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

	function serve(
		data: unknown,
		errors?: { type: string; path?: string[]; message?: string }[],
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
				return new Response(JSON.stringify({ data: data, ...(errors != null ? { errors: errors } : {}) }), {
					status: 200,
					headers: { 'content-type': 'application/json' },
				});
			},
		} as unknown as GitHubApiConfig;
		return { config: config, getQuery: () => query, getVariables: () => variables };
	}

	function checks(nodes: unknown[]) {
		return {
			repository: {
				object: {
					statusCheckRollup: {
						contexts: { nodes: nodes },
					},
				},
			},
		};
	}

	test('maps check runs and status contexts onto passed, failed, pending, and skipped', async () => {
		const { config } = serve(
			checks([
				{
					__typename: 'CheckRun',
					name: 'build',
					status: 'COMPLETED',
					conclusion: 'SUCCESS',
					detailsUrl: 'https://github.com/o/a/runs/1',
					checkSuite: { app: { name: 'GitHub Actions' } },
				},
				{
					__typename: 'CheckRun',
					name: 'lint',
					status: 'IN_PROGRESS',
					conclusion: null,
					detailsUrl: null,
					checkSuite: null,
				},
				{
					__typename: 'CheckRun',
					name: 'test',
					status: 'COMPLETED',
					conclusion: 'FAILURE',
					detailsUrl: null,
					checkSuite: { app: { name: 'GitHub Actions' } },
				},
				{
					__typename: 'CheckRun',
					name: 'docs',
					status: 'COMPLETED',
					conclusion: 'SKIPPED',
					detailsUrl: null,
					checkSuite: null,
				},
				{
					__typename: 'CheckRun',
					name: 'timeout',
					status: 'COMPLETED',
					conclusion: 'TIMED_OUT',
					detailsUrl: null,
					checkSuite: null,
				},
				{
					__typename: 'StatusContext',
					context: 'ci/legacy',
					state: 'SUCCESS',
					targetUrl: 'https://ci.example.com/1',
					description: 'Legacy CI passed',
				},
				{
					__typename: 'StatusContext',
					context: 'ci/legacy-fail',
					state: 'FAILURE',
					targetUrl: null,
					description: null,
				},
				{
					__typename: 'StatusContext',
					context: 'ci/legacy-pending',
					state: 'PENDING',
					targetUrl: null,
					description: null,
				},
			]),
		);
		const api = new GitHubApi(config);

		const out = await api.getCommitStatusChecks(provider, token, 'o', 'a', 'sha0');

		assert.deepEqual(
			out.map(check => [check.name, check.state]),
			[
				['build', 'passed'],
				['lint', 'pending'],
				['test', 'failed'],
				['docs', 'skipped'],
				['timeout', 'failed'],
				['ci/legacy', 'passed'],
				['ci/legacy-fail', 'failed'],
				['ci/legacy-pending', 'pending'],
			],
		);
		assert.equal(out[0].app, 'GitHub Actions');
		assert.equal(out[0].url, 'https://github.com/o/a/runs/1');
		assert.equal(out[5].description, 'Legacy CI passed');
		assert.equal(out[5].url, 'https://ci.example.com/1');
	});

	test('asks for context details for the exact sha in the variables', async () => {
		const { config, getQuery, getVariables } = serve(checks([]));
		const api = new GitHubApi(config);

		await api.getCommitStatusChecks(provider, token, 'o', 'a', 'sha0');

		const query = getQuery();
		assert.match(query, /object\(oid: \$sha\)/);
		assert.match(query, /statusCheckRollup\s*\{/);
		assert.match(query, /contexts\(first: 100\)/);
		assert.match(query, /\.\.\. on CheckRun/);
		assert.match(query, /checkSuite \{ app \{ name \} \}/);
		assert.match(query, /\.\.\. on StatusContext/);
		assert.doesNotMatch(query, /sha0/);

		const variables = getVariables();
		assert.equal(variables.owner, 'o');
		assert.equal(variables.repo, 'a');
		assert.equal(variables.sha, 'sha0');
	});

	test('a commit with no rollup is an empty list', async () => {
		const { config } = serve({ repository: { object: { statusCheckRollup: null } } });
		const api = new GitHubApi(config);

		assert.deepEqual(await api.getCommitStatusChecks(provider, token, 'o', 'a', 'sha0'), []);
	});

	test('an invisible commit (null repository object) is an empty list', async () => {
		const { config } = serve({ repository: { object: null } });
		const api = new GitHubApi(config);

		assert.deepEqual(await api.getCommitStatusChecks(provider, token, 'o', 'a', 'sha0'), []);
	});

	test('a failed read throws instead of looking like a checkless commit', async () => {
		const { config } = serve(null, [{ type: 'FORBIDDEN', message: 'Resource not accessible' }]);
		const api = new GitHubApi(config);

		await assert.rejects(() => api.getCommitStatusChecks(provider, token, 'o', 'a', 'sha0'));
	});
});
