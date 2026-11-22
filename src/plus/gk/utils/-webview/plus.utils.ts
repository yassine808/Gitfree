import type { Source } from '../../../../constants.telemetry.js';
import type { Container } from '../../../../container.js';

// Gitfree: Pro features are always on and never require a paid plan, so both the enable prompt and
// the upgrade/trial flow are gone. Signatures stay for the callers that still consult them.

export function arePlusFeaturesEnabled(): boolean {
	return true;
}

export function ensurePlusFeaturesEnabled(): Promise<boolean> {
	return Promise.resolve(true);
}

export function ensurePaidPlan(_container: Container, _title: string, _source: Source): Promise<boolean> {
	return Promise.resolve(true);
}
