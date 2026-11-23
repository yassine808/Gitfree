import type { Disposable } from 'vscode';
import type { Source, TelemetryEvents, TelemetryGlobalContext } from '../constants.telemetry.js';

type TimeInput = number | Date | [number, number];

/**
 * Gitfree: GitLens telemetry is removed outright, not merely switched off. The OpenTelemetry exporter,
 * its endpoint, and the `@opentelemetry/*` dependencies are gone, so no code path in this fork can
 * send anything anywhere.
 *
 * The class and its methods stay because roughly 200 call sites across the extension report events.
 * Keeping the same surface lets those sites compile untouched while every report becomes inert.
 */
export class TelemetryService implements Disposable {
	/** Always `false`: nothing is collected, queued, or sent. */
	get enabled(): boolean {
		return false;
	}

	sendEvent<T extends keyof TelemetryEvents>(
		_name: T,
		..._args: TelemetryEvents[T] extends void
			? [data?: never, source?: Source, startTime?: TimeInput, endTime?: TimeInput]
			: [data: TelemetryEvents[T], source?: Source, startTime?: TimeInput, endTime?: TimeInput]
	): void {
		// Intentionally empty — telemetry was removed from this fork.
	}

	startEvent<T extends keyof TelemetryEvents>(
		_name: T,
		..._args: TelemetryEvents[T] extends void
			? [data?: never, source?: Source, startTime?: TimeInput]
			: [data: TelemetryEvents[T], source?: Source, startTime?: TimeInput]
	): Disposable | undefined {
		return undefined;
	}

	setGlobalAttribute<T extends keyof TelemetryGlobalContext>(
		_key: T,
		_value: TelemetryGlobalContext[T] | null | undefined,
	): void {
		// Intentionally empty — telemetry was removed from this fork.
	}

	setGlobalAttributes(_attributes: Partial<TelemetryGlobalContext>): void {
		// Intentionally empty — telemetry was removed from this fork.
	}

	deleteGlobalAttribute(_key: keyof TelemetryGlobalContext): void {
		// Intentionally empty — telemetry was removed from this fork.
	}

	dispose(): void {
		// Nothing to dispose — this service holds no resources.
	}
}
