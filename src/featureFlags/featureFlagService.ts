import type { Container } from '../container.js';

export type FeatureFlagValue = boolean | string | number;
export enum FeatureFlagKey {
	GraphGateIntroVideo = 'glensGraphGateIntroVideo',
	WelcomeInEditor = 'glensWelcomeInEditor',
}
export type FeatureFlagMap = Readonly<Partial<Record<FeatureFlagKey, FeatureFlagValue>>>;
export interface FeatureFlagService {
	dispose(): void;
	/** Resolves once the initial background fetch and evaluation completes, whether it succeeded or not */
	readonly whenReady: Promise<void>;
	/** Whether a flag fetch has ever completed on this machine (even without caching a map) — distinguishes a genuine first run */
	readonly hasEverFetched: boolean;
	getFlag<T extends FeatureFlagValue>(key: FeatureFlagKey, defaultValue: T): T;
	getAllFlags(): FeatureFlagMap;
}

/** (Re-)stamps the `featureFlags` telemetry global attribute — at activation, when a fetch lands
 *  (`extension.ts`), and when an experiment latches its variant (`graphWebview.ts`, `views.ts`) */
export function setFeatureFlagTelemetryGlobalAttributes(container: Container): void {
	const flags = new Map<string, FeatureFlagValue>(Object.entries(container.featureFlags.getAllFlags()));

	// Report the variant the user actually SAW (latched and persisted by the Graph), not the fetched
	// value; omitted until a gate has ever been shown — an unexposed user isn't in the experiment
	const shownIntroVideo = container.storage.get('graph:signInGate:introVideoShown');
	if (shownIntroVideo != null) {
		flags.set(FeatureFlagKey.GraphGateIntroVideo, shownIntroVideo);
	} else {
		flags.delete(FeatureFlagKey.GraphGateIntroVideo);
	}

	// Same shown-not-fetched rule for the welcome-in-editor experiment (latched on first run in `views.ts`)
	const shownWelcomeInEditor = container.storage.get('welcome:inEditorShown');
	if (shownWelcomeInEditor != null) {
		flags.set(FeatureFlagKey.WelcomeInEditor, shownWelcomeInEditor);
	} else {
		flags.delete(FeatureFlagKey.WelcomeInEditor);
	}

	// An empty map CLEARS the attribute — a fetch can retire every flag mid-session
	container.telemetry.setGlobalAttribute(
		'featureFlags',
		flags.size === 0
			? undefined
			: JSON.stringify(Object.fromEntries([...flags].sort(([a], [b]) => a.localeCompare(b)))),
	);
}

/**
 * Git Free has no remote experiments: every flag keeps its local default, so activation makes no
 * request and first-run surfaces never wait on a network round-trip.
 */
export class StaticFeatureFlagService implements FeatureFlagService {
	readonly whenReady: Promise<void> = Promise.resolve();
	readonly hasEverFetched = true;

	dispose(): void {}

	getFlag<T extends FeatureFlagValue>(_key: FeatureFlagKey, defaultValue: T): T {
		return defaultValue;
	}

	getAllFlags(): FeatureFlagMap {
		return {};
	}
}
