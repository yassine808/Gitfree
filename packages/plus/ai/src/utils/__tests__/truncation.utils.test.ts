import * as assert from 'node:assert';
import type { PromptTemplateContext } from '../../models/promptTemplates.js';
import { estimatedCharactersPerToken } from '../ai.utils.js';
import { commitMessagePromptCharacterLimit, truncatePromptWithDiff } from '../truncation.utils.js';

function makeDiffChunk(path: string, lineCount: number): string {
	const added = Array.from(
		{ length: lineCount },
		(_, i) => `+export const value${i} = ${i}; // padding so each file is worth truncating`,
	);
	return [
		`diff --git a/${path} b/${path}`,
		'new file mode 100644',
		'index 0000000..1111111',
		'--- /dev/null',
		`+++ b/${path}`,
		`@@ -0,0 +1,${lineCount} @@`,
		...added,
		'',
	].join('\n');
}

const getCharacters = (context: PromptTemplateContext<'generate-commitMessage'>) => context.diff.length;

suite('truncatePromptWithDiff', () => {
	test('keeps the highest-scored files within the commit message character limit', async () => {
		const sources = Array.from({ length: 8 }, (_, i) => makeDiffChunk(`src/file${i}.ts`, 100));
		// A lockfile scores lowest, so it must be dropped before any source file
		const diff = [...sources, makeDiffChunk('pnpm-lock.yaml', 100)].join('');
		assert.ok(diff.length > commitMessagePromptCharacterLimit * 2);

		const result = await truncatePromptWithDiff(
			{ diff: diff },
			diff.length,
			commitMessagePromptCharacterLimit,
			getCharacters,
		);

		assert.ok(result != null);
		assert.ok(result.diff.length <= commitMessagePromptCharacterLimit);
		assert.ok(result.diff.includes('diff --git a/src/file0.ts'));
		assert.ok(!result.diff.includes('pnpm-lock.yaml'));
		assert.ok(result.diff.split('diff --git ').length - 1 < sources.length);
	});

	test('leaves a diff that already fits untouched', async () => {
		const diff = [makeDiffChunk('src/a.ts', 10), makeDiffChunk('src/b.ts', 10)].join('');

		const result = await truncatePromptWithDiff(
			{ diff: diff },
			diff.length,
			commitMessagePromptCharacterLimit,
			getCharacters,
		);

		assert.ok(result != null);
		assert.strictEqual(result.diff, diff);
	});

	test('stays below the default large-prompt warning threshold', () => {
		assert.ok(commitMessagePromptCharacterLimit / estimatedCharactersPerToken < 10000);
	});
});
