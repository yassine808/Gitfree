/** What the Commit Graph paints behind its content — the animated ASCII gradient, or a solid color. */
export interface GraphBackgroundPreferences {
	/** `true` draws the `gl-gradient-ascii` backdrop; `false` paints {@link color} instead. */
	gradient: boolean;
	/** Solid backdrop used when the gradient is off, as a `#rrggbb` hex string. */
	color: string;
}

export const graphBackgroundDefaults: GraphBackgroundPreferences = {
	gradient: true,
	color: '#7c3aed',
};

/** Webview-local: this styles the UI, so it belongs in `localStorage`, not in workspace state. */
const storageKey = 'gitlens.graph.background';

const hexColorPattern = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Accepts `#rgb`/`#rrggbb` (any case) and returns lowercase `#rrggbb`, or `undefined` when invalid. */
export function normalizeGraphBackgroundColor(value: string | null | undefined): string | undefined {
	const color = value?.trim();
	if (color == null || !hexColorPattern.test(color)) return undefined;

	if (color.length === 4) {
		return `#${color[1]}${color[1]}${color[2]}${color[2]}${color[3]}${color[3]}`.toLowerCase();
	}
	return color.toLowerCase();
}

export function getGraphBackgroundPreferences(): GraphBackgroundPreferences {
	try {
		const raw = globalThis.localStorage?.getItem(storageKey);
		if (raw == null) return { ...graphBackgroundDefaults };

		const parsed = JSON.parse(raw) as Partial<GraphBackgroundPreferences> | null;
		return {
			gradient: typeof parsed?.gradient === 'boolean' ? parsed.gradient : graphBackgroundDefaults.gradient,
			color: normalizeGraphBackgroundColor(parsed?.color) ?? graphBackgroundDefaults.color,
		};
	} catch {
		// Storage can be unavailable (or hold corrupt data) — fall back to the defaults.
		return { ...graphBackgroundDefaults };
	}
}

export function setGraphBackgroundPreferences(preferences: GraphBackgroundPreferences): void {
	try {
		globalThis.localStorage?.setItem(storageKey, JSON.stringify(preferences));
	} catch {
		// Storage can be unavailable (or full) — the preference still applies for this session.
	}
}
