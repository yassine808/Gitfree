import * as assert from 'assert';
import type { AIModel } from '../../models/model.js';
import type { AIProviderContext } from '../context.js';
import { GeminiProvider } from '../geminiProvider.js';

type GeminiModel = AIModel<'gemini'>;

const modelsListUrl = 'https://generativelanguage.googleapis.com/v1beta/models';

function okResponse(): Response {
	return new Response(
		JSON.stringify({
			id: 'r1',
			model: 'gemini',
			choices: [{ index: 0, message: { role: 'assistant', content: 'done' }, finish_reason: 'stop' }],
			usage: {},
		}),
	);
}

/**
 * Sends a commit-message request (the only caller that asks for `reasoningEffort: 'low'`) to a model
 * discovered from a fake API list, so the request is built from the same catalog entry the extension
 * resolves at runtime.
 */
async function send(id: string): Promise<{ bodies: Record<string, unknown>[]; model: GeminiModel }> {
	const bodies: Record<string, unknown>[] = [];
	const context: AIProviderContext = {
		fetch: (url, init) => {
			if (String(url).startsWith(modelsListUrl)) {
				return Promise.resolve(
					new Response(
						JSON.stringify({
							models: [
								{
									name: `models/${id}`,
									displayName: id,
									inputTokenLimit: 1048576,
									outputTokenLimit: 65536,
									supportedGenerationMethods: ['generateContent'],
								},
							],
						}),
					),
				);
			}

			bodies.push(JSON.parse(init?.body as string) as Record<string, unknown>);
			return Promise.resolve(okResponse());
		},
		getApiKey: () => Promise.resolve('key'),
		getProviderConfig: () => ({ enabled: true }),
		getOrPromptUrl: () => Promise.resolve(undefined),
	};

	const provider = new GeminiProvider(context);
	const models = await provider.getModels();
	const model = models.find(m => m.id === id);
	assert.ok(model, `expected '${id}' in the discovered catalog`);

	await provider.sendRequest(
		'generate-commitMessage',
		model,
		'key',
		() => Promise.resolve([{ role: 'user', content: 'summarize this diff' }]),
		{ signal: new AbortController().signal, modelOptions: { outputTokens: 4096, reasoningEffort: 'low' } },
	);

	return { bodies: bodies, model: model };
}

suite('GeminiProvider reasoning effort', () => {
	test('sends reasoning_effort for a catalog Gemini 3 model', async () => {
		const { bodies } = await send('gemini-3.6-flash');

		assert.strictEqual(bodies.length, 1);
		assert.strictEqual(bodies[0].reasoning_effort, 'low');
	});

	// `gemini-flash-latest` is a Google alias and `gemini-3-flash-preview` is a hyphenated id; both are
	// served by the API list the provider builds its catalog from, and both are Gemini 3 (thinking) models.
	for (const id of ['gemini-flash-latest', 'gemini-pro-latest', 'gemini-3-flash-preview']) {
		test(`sends reasoning_effort for ${id}`, async () => {
			const { bodies } = await send(id);

			assert.strictEqual(bodies[0].reasoning_effort, 'low');
		});
	}

	test('does not send temperature to a Gemini 3 alias', async () => {
		const { bodies } = await send('gemini-flash-latest');

		assert.strictEqual('temperature' in bodies[0], false);
	});

	test('never sends reasoning_effort to a pre-2.5 model', async () => {
		const { bodies } = await send('gemini-1.5-flash');

		assert.strictEqual('reasoning_effort' in bodies[0], false);
	});
});
