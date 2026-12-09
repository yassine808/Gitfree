import * as assert from 'assert';
import type { GraphCommitChecks } from '../../contracts/state.js';
import type { CheckScanRow } from '../checks.js';
import { collectMissingCheckShas } from '../checks.js';

function row(sha: string, kind = 'commit'): CheckScanRow {
	return { sha: sha, kind: kind };
}

const none: ReadonlySet<string> = new Set();

suite('collectMissingCheckShas', () => {
	test('clamps the range to the loaded rows', () => {
		const rows = [row('a'), row('b'), row('c')];
		assert.deepStrictEqual(collectMissingCheckShas(rows, -10, 1, undefined, none), ['a', 'b']);
		assert.deepStrictEqual(collectMissingCheckShas(rows, 1, 99, undefined, none), ['b', 'c']);
	});

	test('an empty or inverted range asks for nothing', () => {
		const rows = [row('a')];
		assert.deepStrictEqual(collectMissingCheckShas([], 0, 5, undefined, none), []);
		assert.deepStrictEqual(collectMissingCheckShas(rows, 2, 1, undefined, none), []);
	});

	test('skips WIP rows', () => {
		const rows = [row('wip', 'workdir'), row('a')];
		assert.deepStrictEqual(collectMissingCheckShas(rows, 0, 1, undefined, none), ['a']);
	});

	test('skips resolved shas - null is a real "no checks" answer', () => {
		const rows = [row('a'), row('b'), row('c')];
		const known: GraphCommitChecks = { a: 'success', b: null };
		assert.deepStrictEqual(collectMissingCheckShas(rows, 0, 2, known, none), ['c']);
	});

	test('skips shas already asked for this rows-session', () => {
		const rows = [row('a'), row('b')];
		assert.deepStrictEqual(collectMissingCheckShas(rows, 0, 1, undefined, new Set(['a'])), ['b']);
	});

	test('deduplicates repeated shas without losing order', () => {
		const rows = [row('a'), row('b'), row('a')];
		assert.deepStrictEqual(collectMissingCheckShas(rows, 0, 2, undefined, none), ['a', 'b']);
	});
});
