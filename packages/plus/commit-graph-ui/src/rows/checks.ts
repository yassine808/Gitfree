import type { GraphCommitChecks } from '../contracts/state.js';

/** Minimal row shape the check scan needs - structural so callers (and tests) don't have to build engine rows. */
export interface CheckScanRow {
	readonly kind: string;
	readonly sha: string;
}

/**
 * Returns the shas in the inclusive range `[first, last]` that still need a CI check request: real commits
 * only (WIP rows carry none), not already resolved (`null` IS resolved: "no checks"), and not already asked
 * for this rows-session. Deduplicated, in row order.
 */
export function collectMissingCheckShas(
	rows: readonly CheckScanRow[],
	first: number,
	last: number,
	known: Readonly<GraphCommitChecks> | undefined,
	requested: ReadonlySet<string>,
): string[] {
	if (rows.length === 0) return [];

	const lo = Math.max(0, first);
	const hi = Math.min(rows.length - 1, last);
	if (lo > hi) return [];

	const shas: string[] = [];
	const seen = new Set<string>();
	for (let i = lo; i <= hi; i++) {
		const row = rows[i];
		if (row.kind === 'workdir') continue;
		if (known?.[row.sha] !== undefined) continue;
		if (requested.has(row.sha) || seen.has(row.sha)) continue;

		seen.add(row.sha);
		shas.push(row.sha);
	}
	return shas;
}
