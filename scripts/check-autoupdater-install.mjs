/**
 * End-to-end verification that the updater actually updates Git Free inside VS Code.
 *
 * The pure release tests in `check-autoupdater.mjs` cannot see the two failures that shipped:
 * - the automatic check was throttled and never ran, and
 * - `workbench.extensions.installExtension` rejected the storage URI with "No Servers".
 *
 * This test packages the current build twice (0.0.1 and 0.0.2, only the version differs), installs
 * 0.0.1 into a throwaway profile, serves 0.0.2 from a local GitHub-compatible API, and redirects
 * the updater's anonymous release request to it. It then launches a real VS Code, waits for 0.0.1
 * to install 0.0.2 in the background, relaunches, and requires 0.0.2 to activate. The throwaway
 * manifest drops the `browser` entrypoint because only the desktop bundle is built.
 *
 * Usage:
 *   pnpm run bundle:desktop
 *   node scripts/check-autoupdater-install.mjs [--keep]
 *
 * Set `GITFREE_E2E_CODE` to an existing Code executable to skip the VS Code download.
 */
import { execSync, spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { downloadAndUnzipVSCode } from '@vscode/test-electron';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const keep = process.argv.includes('--keep');
const oldVersion = '0.0.1';
const newVersion = '0.0.2';
const packageJsonPath = join(root, 'package.json');
const originalPackageJson = readFileSync(packageJsonPath);

const tempDir = join(tmpdir(), `gitfree-updater-install-${Date.now()}`);
const userDir = join(tempDir, 'user');
const extensionsDir = join(tempDir, 'extensions');
const proxySource = join(tempDir, 'proxy-extension');
const proxyLog = join(tempDir, 'proxy.log');
const oldVsix = join(tempDir, `gitlens-${oldVersion}.vsix`);
const newVsix = join(tempDir, `gitlens-${newVersion}.vsix`);

let restored = false;
let server;
let firstLaunch;
let secondLaunch;

function restorePackageJson() {
	if (restored) return;
	restored = true;
	writeFileSync(packageJsonPath, originalPackageJson);
}

process.on('exit', restorePackageJson);
process.on('SIGINT', () => {
	restorePackageJson();
	process.exit(130);
});
process.on('SIGTERM', () => {
	restorePackageJson();
	process.exit(143);
});

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function run(command, env = {}) {
	console.log(`$ ${command}`);
	execSync(command, { cwd: root, stdio: 'inherit', env: { ...process.env, ...env } });
}

function preparePackageJson(version) {
	const pkg = JSON.parse(readFileSync(packageJsonPath, 'utf8'));
	pkg.version = version;
	// Only the desktop bundle is built (the webworker bundle is skipped on purpose), so the
	// throwaway VSIX must not declare a browser entrypoint that vsce would require.
	delete pkg.browser;
	writeFileSync(packageJsonPath, `${JSON.stringify(pkg, null, '\t')}\n`);
}

function packageVsix(version, out) {
	preparePackageJson(version);
	run(`pnpm vsce package --no-dependencies --out "${out}"`, { GL_SKIP_BUNDLE: '1' });
}

function walk(dir, files = []) {
	if (!existsSync(dir)) return files;

	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const full = join(dir, entry.name);
		if (entry.isDirectory()) {
			walk(full, files);
		} else {
			files.push(full);
		}
	}
	return files;
}

function findGitLensLogs() {
	return walk(join(userDir, 'logs')).filter(file => file.endsWith('GitLens.log'));
}

function readLog(file) {
	try {
		return readFileSync(file, 'utf8');
	} catch {
		return '';
	}
}

function findLogLine(predicate) {
	for (const file of findGitLensLogs()) {
		const line = readLog(file).split(/\r?\n/).find(predicate);
		if (line != null) return line.trim();
	}
	return undefined;
}

async function waitFor(predicate, timeoutMs, label) {
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		if (await predicate()) return true;
		await sleep(2000);
	}

	console.error(`Timed out after ${timeoutMs / 1000}s waiting for ${label}.`);
	return false;
}

function launch(codeExe) {
	return spawn(
		codeExe,
		[
			`--user-data-dir=${userDir}`,
			`--extensions-dir=${extensionsDir}`,
			'--new-window',
			'--disable-gpu',
			'--no-sandbox',
			'--skip-welcome',
			'--skip-release-notes',
			'--disable-workspace-trust',
		],
		{
			cwd: root,
			env: {
				...process.env,
				GITFREE_E2E_API: apiUrl,
				GITFREE_E2E_PROXY_LOG: proxyLog,
			},
			stdio: 'ignore',
			detached: process.platform !== 'win32',
		},
	);
}

async function stop(child) {
	if (child == null || child.exitCode != null) return;

	if (process.platform === 'win32') {
		spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
	} else {
		try {
			process.kill(-child.pid, 'SIGKILL');
		} catch {
			try {
				child.kill('SIGKILL');
			} catch {}
		}
	}

	await Promise.race([new Promise(resolve => child.once('exit', resolve)), sleep(5000)]);
}

function findCliJs(codeExe) {
	const executableDir = dirname(codeExe);
	const candidates = [
		join(executableDir, 'resources', 'app', 'out', 'cli.js'),
		// The installed layout nests the app under a build hash directory.
		...readdirSync(executableDir, { withFileTypes: true })
			.filter(entry => entry.isDirectory())
			.map(entry => join(executableDir, entry.name, 'resources', 'app', 'out', 'cli.js')),
		// macOS: Contents/MacOS/Electron -> Contents/Resources/app/out/cli.js
		join(executableDir, '..', 'Resources', 'app', 'out', 'cli.js'),
	];

	return candidates.find(candidate => existsSync(candidate));
}

function installExtension(codeExe, vsix) {
	const cliJs = findCliJs(codeExe);
	if (cliJs == null) {
		throw new Error(`Could not find the VS Code CLI next to '${codeExe}'.`);
	}

	// The CLI entry point must run as Node. This is what the `code`/`code.cmd` wrappers do;
	// invoking it directly avoids shell-quoting differences between Windows and POSIX.
	return spawnSync(
		codeExe,
		[
			cliJs,
			`--user-data-dir=${userDir}`,
			`--extensions-dir=${extensionsDir}`,
			'--install-extension',
			vsix,
			'--force',
		],
		{
			cwd: root,
			stdio: 'inherit',
			env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
			timeout: 120000,
		},
	);
}

function createProxyExtension() {
	mkdirSync(proxySource, { recursive: true });
	writeFileSync(
		join(proxySource, 'package.json'),
		JSON.stringify(
			{
				name: 'e2e-fetch-proxy',
				publisher: 'gitfree',
				version: '1.0.0',
				engines: { vscode: '^1.80.0' },
				main: './extension.js',
				activationEvents: ['*'],
			},
			null,
			'\t',
		),
	);
	writeFileSync(
		join(proxySource, 'extension.js'),
		`const fs = require('fs');

exports.activate = function () {
	const api = process.env.GITFREE_E2E_API;
	const log = process.env.GITFREE_E2E_PROXY_LOG;
	const write = message => {
		try {
			fs.appendFileSync(log, message + '\\n');
		} catch {}
	};

	if (!api) {
		write('missing GITFREE_E2E_API');
		return;
	}

	const original = globalThis.fetch;
	globalThis.fetch = function (input, init) {
		const url = typeof input === 'string' ? input : input && input.url;
		if (
			typeof url === 'string' &&
			url.startsWith('https://api.github.com/repos/') &&
			url.endsWith('/releases/latest')
		) {
			const target = api + url.slice('https://api.github.com'.length);
			write('redirected ' + url + ' -> ' + target);
			return original.call(globalThis, target, init);
		}
		return original.call(globalThis, input, init);
	};

	write('proxy active');
};
`,
	);
}

function startFakeApi(bytes) {
	const requests = [];
	const assetPath = `/assets/gitlens-${newVersion}.vsix`;
	const digest = createHash('sha256').update(bytes).digest('hex');

	return new Promise((resolve, reject) => {
		server = createServer((request, response) => {
			requests.push(`${request.method} ${request.url}`);

			if (request.method === 'GET' && /^\/repos\/[^/]+\/[^/]+\/releases\/latest$/.test(request.url)) {
				const baseUrl = `http://127.0.0.1:${server.address().port}`;
				response.writeHead(200, { 'content-type': 'application/json' });
				response.end(
					JSON.stringify({
						tag_name: `v${newVersion}`,
						name: `Git Free v${newVersion}`,
						draft: false,
						prerelease: false,
						html_url: `${baseUrl}/releases/tag/v${newVersion}`,
						published_at: '2026-01-01T00:00:00Z',
						assets: [
							{
								id: 1,
								name: `gitlens-${newVersion}.vsix`,
								size: bytes.length,
								digest: `sha256:${digest}`,
								url: `${baseUrl}${assetPath}`,
								browser_download_url: `${baseUrl}${assetPath}`,
							},
						],
					}),
				);
				return;
			}

			if (request.method === 'GET' && request.url === assetPath) {
				response.writeHead(200, {
					'content-type': 'application/octet-stream',
					'content-length': bytes.length,
				});
				response.end(bytes);
				return;
			}

			response.writeHead(404, { 'content-type': 'application/json' });
			response.end('{"message":"Not Found"}');
		});

		server.on('error', reject);
		server.listen(0, '127.0.0.1', () => resolve(requests));
	});
}

function printDiagnostics(requests) {
	console.error('\n--- diagnostics ---');
	console.error(`temp dir: ${tempDir}`);
	console.error(`proxy log:\n${readLog(proxyLog) || '(empty)'}`);
	console.error(`fake API requests: ${requests.length > 0 ? requests.join(', ') : '(none)'}`);
	console.error(
		`extensions dir: ${
			existsSync(extensionsDir)
				? readdirSync(extensionsDir)
						.filter(name => name.startsWith('yassine.gitlens-'))
						.join(', ') || '(no Git Free)'
				: '(missing)'
		}`,
	);
	for (const file of findGitLensLogs()) {
		console.error(`\n${file}:\n${readLog(file)}`);
	}
}

let apiUrl;
let requests = [];
let exitCode = 1;

try {
	if (!existsSync(join(root, 'dist', 'gitlens.js'))) {
		throw new Error('dist/gitlens.js is missing; run `pnpm run bundle:desktop` first.');
	}

	const codeExe = process.env.GITFREE_E2E_CODE || (await downloadAndUnzipVSCode('stable'));
	console.log(`VS Code: ${codeExe}`);

	mkdirSync(userDir, { recursive: true });
	mkdirSync(extensionsDir, { recursive: true });

	console.log(`\n== packaging the current build as v${oldVersion} and v${newVersion} ==`);
	packageVsix(oldVersion, oldVsix);
	packageVsix(newVersion, newVsix);
	restorePackageJson();

	if (!existsSync(oldVsix) || !existsSync(newVsix)) {
		throw new Error('Packaging did not produce both VSIX files.');
	}

	const newBytes = readFileSync(newVsix);

	createProxyExtension();
	cpSync(proxySource, join(extensionsDir, 'gitfree.e2e-fetch-proxy-1.0.0'), { recursive: true });

	requests = await startFakeApi(newBytes);
	apiUrl = `http://127.0.0.1:${server.address().port}`;
	writeFileSync(proxyLog, '');

	console.log(`\n== installing v${oldVersion} into the throwaway profile ==`);
	const install = installExtension(codeExe, oldVsix);
	if (install.status !== 0) {
		throw new Error(`VS Code could not install the v${oldVersion} VSIX (exit ${install.status}).`);
	}
	if (!existsSync(join(extensionsDir, `yassine.gitlens-${oldVersion}`))) {
		throw new Error(`VS Code did not create the v${oldVersion} extension directory.`);
	}

	console.log(`\n== launch 1: v${oldVersion} must install v${newVersion} in the background ==`);
	firstLaunch = launch(codeExe);
	const installed = await waitFor(
		() => existsSync(join(extensionsDir, `yassine.gitlens-${newVersion}`)),
		150000,
		`v${newVersion} to be installed`,
	);
	if (!installed) {
		printDiagnostics(requests);
		throw new Error('The updater did not install the new version.');
	}
	console.log(`v${newVersion} was installed`);
	const checkLine = findLogLine(line => line.includes(`Update check: v${newVersion} is available`));
	if (checkLine == null) {
		printDiagnostics(requests);
		throw new Error('The updater installed the new version without logging a successful update check.');
	}
	console.log(`   ${checkLine}`);
	await sleep(2000);
	await stop(firstLaunch);

	console.log(`\n== launch 2: v${newVersion} must activate ==`);
	secondLaunch = launch(codeExe);
	const activated = await waitFor(
		() => findLogLine(line => line.includes(`GitLens v${newVersion}`) && line.includes('activating')) != null,
		120000,
		`v${newVersion} to activate`,
	);
	if (!activated) {
		printDiagnostics(requests);
		throw new Error('VS Code did not activate the installed version on restart.');
	}
	console.log(`v${newVersion} activated`);
	const activationLine = findLogLine(line => line.includes(`GitLens v${newVersion}`) && line.includes('activating'));
	if (activationLine != null) {
		console.log(`   ${activationLine}`);
	}
	await stop(secondLaunch);

	console.log('\nUpdater install check passed.');
	exitCode = 0;
} catch (ex) {
	console.error(`\n${ex instanceof Error ? ex.stack : String(ex)}`);
} finally {
	await stop(firstLaunch);
	await stop(secondLaunch);
	restorePackageJson();
	if (server != null) {
		server.closeAllConnections?.();
		await new Promise(resolve => server.close(resolve));
	}

	if (!keep && exitCode === 0) {
		try {
			rmSync(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
		} catch (ex) {
			// A just-killed VS Code can still hold a file handle on Windows; the test itself passed.
			console.error(`Could not remove '${tempDir}': ${ex instanceof Error ? ex.message : String(ex)}`);
		}
	} else if (existsSync(tempDir)) {
		console.error(`\nLeft the profile in place: ${tempDir}`);
	}
}

process.exitCode = exitCode;
