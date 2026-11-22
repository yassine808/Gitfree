//@ts-check
// Packages the extension and installs it into VS Code, asking first whether to rebuild it.
// Usage: pnpm run install:local
import { spawnSync } from 'child_process';
import fs from 'fs';
import readline from 'readline/promises';

/** @type {{ name: string; version: string }} */
const pkg = JSON.parse(fs.readFileSync('./package.json', { encoding: 'utf8' }));
const vsix = `${pkg.name}-${pkg.version}.vsix`;

/**
 * @param {string} command
 * @param {NodeJS.ProcessEnv} [env]
 */
function run(command, env) {
	// Joined into one string rather than passed as an args array, which `shell: true` deprecates (DEP0190)
	const result = spawnSync(command, {
		stdio: 'inherit',
		shell: true,
		env: { ...process.env, ...env },
	});
	if (result.status !== 0) {
		console.error(`\nCommand failed: ${command}`);
		process.exit(result.status ?? 1);
	}
}

async function askBuildLatest() {
	// Without an interactive terminal there is no one to answer, so default to a fresh build
	if (!process.stdin.isTTY) return true;

	const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
	try {
		const answer = (await rl.question('Build the latest version before installing? (Y/n) '))
			.trim()
			.toLowerCase();
		return answer !== 'n' && answer !== 'no';
	} finally {
		rl.close();
	}
}

const build = await askBuildLatest();

if (build) {
	console.log(`\n=== 1/3 Building ${pkg.name} v${pkg.version} ===\n`);
	run('pnpm run bundle');
} else {
	console.log('\n=== 1/3 Skipping build, using the existing dist ===\n');
}

console.log(`\n=== 2/3 Packaging VSIX ===\n`);
// A fresh build is already in place (or deliberately reused), so stop `vsce package` from
// triggering `vscode:prepublish` and rebuilding the extension again
run(`pnpm vsce package --no-dependencies --out "${vsix}"`, { GL_SKIP_BUNDLE: '1' });

console.log('\n=== 3/3 Installing into VS Code ===\n');
run(`code --install-extension "${vsix}" --force`);

console.log(`\nDone. Installed "${vsix}" — reload VS Code (Ctrl+Shift+P → "Developer: Reload Window").`);
