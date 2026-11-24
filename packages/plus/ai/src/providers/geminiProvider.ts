import { geminiProviderDescriptor as provider } from '../constants.js';
import type { AIActionType, AIModel } from '../models/model.js';
import { OpenAICompatibleProviderBase } from './openAICompatibleProviderBase.js';

type GeminiModel = AIModel<typeof provider.id>;
const models: GeminiModel[] = [
	{
		id: 'gemini-3.8-flash',
		name: 'Gemini 3.8 Flash',
		maxTokens: { input: 1048576, output: 65536 },
		provider: provider,
		temperature: null, // Gemini 3.x reasoning is tuned for its default temperature; don't override
	},
	{
		id: 'gemini-3.7-flash',
		name: 'Gemini 3.7 Flash (deprecated)',
		maxTokens: { input: 1048576, output: 65536 },
		provider: provider,
		hidden: true,
		temperature: null, // Gemini 3.x reasoning is tuned for its default temperature; don't override
	},
	{
		id: 'gemini-3.6-flash',
		name: 'Gemini 3.6 Flash',
		maxTokens: { input: 1048576, output: 65536 },
		provider: provider,
		default: true,
		temperature: null, // Gemini 3.x reasoning is tuned for its default temperature; don't override
	},
	{
		id: 'gemini-3.5-flash',
		name: 'Gemini 3.5 Flash (deprecated)',
		maxTokens: { input: 1048576, output: 65536 },
		provider: provider,
		hidden: true,
		temperature: null, // Gemini 3.x reasoning is tuned for its default temperature; don't override
	},
	{
		id: 'gemini-3.5-flash-lite',
		name: 'Gemini 3.5 Flash-Lite',
		maxTokens: { input: 1048576, output: 65536 },
		provider: provider,
		temperature: null, // Gemini 3.x reasoning is tuned for its default temperature; don't override
	},
	{
		id: 'gemini-3.1-pro-preview',
		name: 'Gemini 3.1 Pro Preview',
		maxTokens: { input: 1048576, output: 65536 },
		provider: provider,
		temperature: null, // Gemini 3.x reasoning is tuned for its default temperature; don't override
	},
	{
		id: 'gemini-3.1-flash-lite',
		name: 'Gemini 3.1 Flash-Lite',
		maxTokens: { input: 1048576, output: 65536 },
		provider: provider,
		temperature: null, // Gemini 3.x reasoning is tuned for its default temperature; don't override
	},
	{
		id: 'gemini-3-flash-preview',
		name: 'Gemini 3 Flash Preview',
		maxTokens: { input: 1048576, output: 65536 },
		provider: provider,
		temperature: null, // Gemini 3.x reasoning is tuned for its default temperature; don't override
	},
	{
		id: 'gemini-2.5-pro',
		name: 'Gemini 2.5 Pro',
		maxTokens: { input: 1048576, output: 65536 },
		provider: provider,
		hidden: true,
	},
	{
		id: 'gemini-2.5-flash',
		name: 'Gemini 2.5 Flash',
		maxTokens: { input: 1048576, output: 65536 },
		provider: provider,
	},
	{
		id: 'gemini-2.5-flash-lite',
		name: 'Gemini 2.5 Flash-Lite',
		maxTokens: { input: 1048576, output: 65536 },
		provider: provider,
	},
	{
		id: 'gemini-2.5-flash-preview-05-20',
		name: 'Gemini 2.5 Flash (Preview)',
		maxTokens: { input: 1048576, output: 65536 },
		provider: provider,
		hidden: true,
	},
	{
		id: 'gemini-2.5-flash-preview-04-17',
		name: 'Gemini 2.5 Flash (Preview)',
		maxTokens: { input: 1048576, output: 65536 },
		provider: provider,
		hidden: true,
	},
	{
		id: 'gemini-2.5-pro-preview-06-05',
		name: 'Gemini 2.5 Pro (Preview)',
		maxTokens: { input: 1048576, output: 65536 },
		provider: provider,
		hidden: true,
	},
	{
		id: 'gemini-2.5-pro-preview-03-25',
		name: 'Gemini 2.5 Pro (Preview)',
		maxTokens: { input: 1048576, output: 65536 },
		provider: provider,
		hidden: true,
	},
	{
		id: 'gemini-2.5-pro-exp-03-25',
		name: 'Gemini 2.5 Pro (Experimental)',
		maxTokens: { input: 1048576, output: 65536 },
		provider: provider,
		hidden: true,
	},
	{
		id: 'gemini-2.0-flash',
		name: 'Gemini 2.0 Flash',
		maxTokens: { input: 1048576, output: 8192 },
		provider: provider,
		hidden: true,
	},
	{
		id: 'gemini-2.0-flash-001',
		name: 'Gemini 2.0 Flash',
		maxTokens: { input: 1048576, output: 8192 },
		provider: provider,
		hidden: true,
	},
	{
		id: 'gemini-2.0-flash-lite',
		name: 'Gemini 2.0 Flash-Lite',
		maxTokens: { input: 1048576, output: 8192 },
		provider: provider,
		hidden: true,
	},
	{
		id: 'gemini-2.0-flash-lite-001',
		name: 'Gemini 2.0 Flash-Lite',
		maxTokens: { input: 1048576, output: 8192 },
		provider: provider,
		hidden: true,
	},
	{
		id: 'gemini-2.0-flash-lite-preview-02-05',
		name: 'Gemini 2.0 Flash-Lite (Preview)',
		maxTokens: { input: 1048576, output: 8192 },
		provider: provider,
		hidden: true,
	},
	{
		id: 'gemini-2.0-pro-exp-02-05',
		name: 'Gemini 2.0 Pro (Experimental)',
		maxTokens: { input: 2097152, output: 8192 },
		provider: provider,
		hidden: true,
		// The OpenAI-compat endpoint's `response_format: json_schema` postdates these frozen
		// pre-GA snapshots and the 1.5 generation (this and every entry below); GA 2.x+ models
		// stay on by default and rely on strip-and-retry for the shapes its converter rejects
		supportsStructuredOutputs: false,
	},
	{
		id: 'gemini-2.0-flash-thinking-exp-01-21',
		name: 'Gemini 2.0 Flash Thinking (Experimental)',
		maxTokens: { input: 1048576, output: 8192 },
		provider: provider,
		hidden: true,
		supportsStructuredOutputs: false,
	},
	{
		id: 'gemini-2.0-flash-exp',
		name: 'Gemini 2.0 Flash (Experimental)',
		maxTokens: { input: 1048576, output: 8192 },
		provider: provider,
		hidden: true,
		supportsStructuredOutputs: false,
	},
	{
		id: 'gemini-exp-1206',
		name: 'Gemini Experimental 1206',
		maxTokens: { input: 2097152, output: 8192 },
		provider: provider,
		hidden: true,
		supportsStructuredOutputs: false,
	},
	{
		id: 'gemini-exp-1121',
		name: 'Gemini Experimental 1121',
		maxTokens: { input: 2097152, output: 8192 },
		provider: provider,
		hidden: true,
		supportsStructuredOutputs: false,
	},
	{
		id: 'gemini-1.5-pro',
		name: 'Gemini 1.5 Pro',
		maxTokens: { input: 2097152, output: 8192 },
		provider: provider,
		hidden: true,
		supportsStructuredOutputs: false,
	},
	{
		id: 'gemini-1.5-flash',
		name: 'Gemini 1.5 Flash',
		maxTokens: { input: 1048576, output: 8192 },
		provider: provider,
		hidden: true,
		supportsStructuredOutputs: false,
	},
	{
		id: 'gemini-1.5-flash-8b',
		name: 'Gemini 1.5 Flash 8B',
		maxTokens: { input: 1048576, output: 8192 },
		provider: provider,
		hidden: true,
		supportsStructuredOutputs: false,
	},
];

/** Statuses that mean "not this model, but another one may work": retired/not-available-to-this-key
 *  (404), free-tier quota exhausted on one model (429), and capacity spikes (503). */
function isModelUnavailableStatus(status: number): boolean {
	return status === 404 || status === 429 || status === 503;
}

interface GeminiApiModel {
	name?: string;
	displayName?: string;
	inputTokenLimit?: number;
	outputTokenLimit?: number;
	supportedGenerationMethods?: string[];
	supportedActions?: string[];
}

/**
 * Gemini 2.5+ exposes thinking through `reasoning_effort` on the OpenAI-compat endpoint; the older
 * 1.5/2.0 families reject the field. Matching on the id also covers API-discovered models, which carry
 * no capability flag of their own — including Google's `-latest` aliases and the hyphenated ids
 * (`gemini-3-flash-preview`), neither of which a `gemini-3.` prefix test would catch.
 */
const reasoningEffortModelPattern = /^gemini-(?:2\.[5-9]|[3-9](?:\.|-)|(?:flash|pro|flash-lite)-latest)/;

/** Gemini 3+ reasoning is tuned for its default temperature, so the parameter must not be sent. */
const defaultTemperatureModelPattern = /^gemini-(?:[3-9](?:\.|-)|(?:flash|pro|flash-lite)-latest)/;

/** Text-chat models worth showing in the picker; media, audio, and embedding models are not. */
const excludedModelPattern =
	/embedding|aqa|imagen|veo|lyria|tts|image|live|native-audio|robotics|computer-use|deep-research|antigravity|omni|banana|transcribe/i;

const preferredModelOrder = [
	'gemini-3.6-flash',
	'gemini-3.5-flash-lite',
	'gemini-3.1-flash-lite',
	'gemini-3.8-flash',
	'gemini-3.1-pro-preview',
	'gemini-3-flash-preview',
	'gemini-4-argon',
];

function getModelRank(id: string): number {
	const index = preferredModelOrder.indexOf(id);
	return index === -1 ? preferredModelOrder.length : index;
}

function fromApiModel(apiModel: GeminiApiModel): GeminiModel | undefined {
	if (apiModel.name == null) return undefined;

	const id = apiModel.name.startsWith('models/') ? apiModel.name.slice(7) : apiModel.name;
	if (excludedModelPattern.test(id)) return undefined;

	const methods = apiModel.supportedGenerationMethods ?? apiModel.supportedActions;
	if (methods != null && !methods.some(method => method.toLowerCase() === 'generatecontent')) {
		return undefined;
	}

	return {
		id: id,
		name: apiModel.displayName ?? id,
		maxTokens: {
			input: apiModel.inputTokenLimit ?? 1048576,
			output: apiModel.outputTokenLimit ?? 65536,
		},
		provider: provider,
		...(id === 'gemini-3.6-flash' ? { default: true } : undefined),
		...(defaultTemperatureModelPattern.test(id) ? { temperature: null } : undefined),
	};
}

export class GeminiProvider extends OpenAICompatibleProviderBase<typeof provider.id> {
	readonly id = provider.id;
	readonly name = provider.name;
	readonly supportsTools = true;
	protected readonly descriptor = provider;
	protected readonly config = {
		keyUrl: 'https://aistudio.google.com/app/apikey',
	};

	async getModels(): Promise<readonly AIModel<typeof provider.id>[]> {
		const apiKey = await this.getApiKey(true).catch(() => undefined);
		if (!apiKey) return models;

		try {
			const rsp = await this.context.fetch(
				'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000',
				{ headers: { Accept: 'application/json', 'x-goog-api-key': apiKey } },
			);
			if (!rsp.ok) return models;

			const data = (await rsp.json()) as { models?: GeminiApiModel[] } | undefined;
			const available =
				data?.models
					?.map(fromApiModel)
					.filter((model): model is GeminiModel => model != null)
					.sort((a, b) => getModelRank(a.id) - getModelRank(b.id)) ?? [];
			if (!available.length) return models;

			// Keep the static catalog for models the key can't see (e.g. a stored selection that isn't
			// returned by the API) but hide them from the picker.
			const availableIds = new Set(available.map(model => model.id));
			return [
				...available,
				...models.filter(model => !availableIds.has(model.id)).map(model => ({ ...model, hidden: true })),
			];
		} catch {
			return models;
		}
	}

	protected getUrl(_model: AIModel<typeof provider.id>): string {
		return `https://generativelanguage.googleapis.com/v1beta/chat/completions`;
	}

	/**
	 * Gemini 2.5+ exposes thinking through `reasoning_effort` on the OpenAI-compat endpoint; the
	 * older 1.5/2.0 families reject the field. Matching on the id also covers API-discovered
	 * models, which carry no capability flag of their own.
	 */
	protected override supportsReasoningEffort(model: AIModel<typeof provider.id>): boolean {
		return reasoningEffortModelPattern.test(model.id);
	}

	/**
	 * Other Gemini models this key can reach, in preference order, for failover. Fetched only after a
	 * request has already failed, so the happy path pays no extra round trip.
	 */
	private async getAlternateModelIds(tried: readonly string[]): Promise<string[]> {
		try {
			const models = await this.getModels();
			return models
				.filter(m => !m.hidden && !tried.includes(m.id))
				.slice(0, 3)
				.map(m => m.id);
		} catch {
			return [];
		}
	}

	protected override async fetchCore(
		action: AIActionType,
		model: AIModel<typeof provider.id>,
		apiKey: string,
		request: object,
		signal: AbortSignal | undefined,
	): Promise<Response> {
		const requestWithModel = request as { model?: string };
		const requested = requestWithModel.model ?? model.id;

		if ('max_completion_tokens' in request) {
			const { max_completion_tokens: max, ...rest } = request;
			request = max ? { max_tokens: max, ...rest } : rest;
		}

		const tried: string[] = [];
		const attempt = (id: string): Promise<Response> => {
			tried.push(id);
			(request as { model?: string }).model = id;
			return super.fetchCore(action, model, apiKey, request, signal);
		};

		let rsp = await attempt(requested);
		if (rsp.ok || !isModelUnavailableStatus(rsp.status)) return rsp;

		// A stored or default selection can name a model Google has retired for this key (404), one
		// whose free-tier quota is spent (429), or one temporarily saturated (503). None of those say
		// anything about the key, so retry on the next model that key can actually use instead of
		// failing the whole request — the reply arrives on whichever model answers first.
		const alternates = await this.getAlternateModelIds(tried);
		for (const id of alternates) {
			// Drain only the responses we're abandoning; the last one is returned with its body intact
			// so the base class can surface Google's own message.
			await rsp.text().catch(() => undefined);

			rsp = await attempt(id);
			if (rsp.ok || !isModelUnavailableStatus(rsp.status)) return rsp;
		}

		return rsp;
	}
}
