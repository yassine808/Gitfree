import type { Uri } from 'vscode';
import type { Source } from '../../../../constants.telemetry.js';
import type { Container } from '../../../../container.js';
import type { PlusFeatures } from '../../../../features.js';
import type { DirectiveQuickPickItem } from '../../../../quickpicks/items/directive.js';

// Gitfree: every account/trial/upgrade gate is removed. Pro features are available without a
// GitKraken account or subscription (BYOK AI providers and local repos need neither), so these
// helpers are kept purely as always-succeeding seams for the callers that still ask for access.

export function ensureAccount(_container: Container, _title: string, _source: Source): Promise<boolean> {
	return Promise.resolve(true);
}

export function ensureAccountQuickPick(
	_container: Container,
	_descriptionItem: DirectiveQuickPickItem,
	_source: Source,
	_silent?: boolean,
): Promise<boolean> {
	return Promise.resolve(true);
}

export function ensureFeatureAccess(
	_container: Container,
	_title: string,
	_feature: PlusFeatures,
	_source: Source,
	_repoPath?: string | Uri,
): Promise<boolean> {
	return Promise.resolve(true);
}
