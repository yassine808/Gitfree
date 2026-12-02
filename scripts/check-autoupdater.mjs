/**
 * Verifies the Git Free autoupdater end to end:
 *
 * 1. Pure release logic: version comparison, asset selection, digest verification, VSIX parsing.
 * 2. Full update flow against a local GitHub-compatible API: fetch -> select -> download -> SHA-256
 *    verify -> VSIX manifest validation.
 * 3. Live check against the real GitHub release (when a token is available), so a renamed asset,
 *    removed digest, or changed release shape fails CI before users hit it.
 *
 * Usage:
 *   node scripts/check-autoupdater.mjs [--offline] [--source-vsix <path>] [--download-to <path>]
 *
 * The CI workflow sets GITHUB_TOKEN. Locally the script also tries `gh auth token`.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { rmSync } from 'node:fs';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateRawSync } from 'node:zlib';
import * as esbuild from 'esbuild';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2);

const offline = args.includes('--offline');
const sourceVsixArg = getArg('--source-vsix');
const downloadTo = getArg('--download-to');

const tempDir = await mkdtemp(join(tmpdir(), 'gitfree-autoupdater-'));
const updater = await loadUpdater();

process.on('exit', () => {
	rmSync(tempDir, { recursive: true, force: true });
});

function getArg(name) {
	const index = args.indexOf(name);
	return index >= 0 ? args[index + 1] : undefined;
}

async function loadUpdater() {
	const outfile = join(tempDir, 'release.mjs');
	await esbuild.build({
		entryPoints: [join(root, 'src/updater/release.ts')],
		bundle: true,
		platform: 'node',
		format: 'esm',
		target: 'node24',
		tsconfig: join(root, 'tsconfig.node.json'),
		outfile: outfile,
		logLevel: 'silent',
	});

	return import(`${pathToFileURL(outfile).href}?t=${Date.now()}`);
}

function sha256Hex(bytes) {
	return createHash('sha256').update(bytes).digest('hex');
}

// #region Minimal ZIP/VSIX writer (stored and deflated entries), used to build test artifacts.

const crcTable = (() => {
	const table = new Uint32Array(256);
	for (let i = 0; i < 256; i++) {
		let value = i;
		for (let bit = 0; bit < 8; bit++) {
			value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
		}
		table[i] = value >>> 0;
	}
	return table;
})();

function crc32(bytes) {
	let crc = 0xffffffff;
	for (const byte of bytes) {
		crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
	}
	return (crc ^ 0xffffffff) >>> 0;
}

function createZip(entries) {
	const localParts = [];
	const centralParts = [];
	let offset = 0;

	for (const entry of entries) {
		const name = Buffer.from(entry.name, 'utf8');
		const data = Buffer.from(entry.data);
		const method = entry.method ?? 8;
		const compressed = method === 8 ? deflateRawSync(data) : data;
		const checksum = crc32(data);

		const local = Buffer.alloc(30);
		local.writeUInt32LE(0x04034b50, 0);
		local.writeUInt16LE(20, 4);
		local.writeUInt16LE(0x0800, 6);
		local.writeUInt16LE(method, 8);
		local.writeUInt32LE(checksum, 14);
		local.writeUInt32LE(compressed.length, 18);
		local.writeUInt32LE(data.length, 22);
		local.writeUInt16LE(name.length, 26);

		const localRecord = Buffer.concat([local, name, compressed]);
		localParts.push(localRecord);

		const central = Buffer.alloc(46);
		central.writeUInt32LE(0x02014b50, 0);
		central.writeUInt16LE(20, 4);
		central.writeUInt16LE(20, 6);
		central.writeUInt16LE(0x0800, 8);
		central.writeUInt16LE(method, 10);
		central.writeUInt32LE(checksum, 16);
		central.writeUInt32LE(compressed.length, 20);
		central.writeUInt32LE(data.length, 24);
		central.writeUInt16LE(name.length, 28);
		central.writeUInt32LE(offset, 42);

		centralParts.push(Buffer.concat([central, name]));
		offset += localRecord.length;
	}

	const centralOffset = offset;
	const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);

	const end = Buffer.alloc(22);
	end.writeUInt32LE(0x06054b50, 0);
	end.writeUInt16LE(entries.length, 8);
	end.writeUInt16LE(entries.length, 10);
	end.writeUInt32LE(centralSize, 12);
	end.writeUInt32LE(centralOffset, 16);

	return Buffer.concat([...localParts, ...centralParts, end]);
}

function createVsix(version, overrides = {}) {
	const manifest = {
		publisher: updater.gitFreePublisher,
		name: updater.gitFreeExtensionName,
		displayName: 'Git Free',
		version: version,
		...overrides,
	};

	return createZip([
		{ name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="utf-8"?><Types/>' },
		{ name: 'extension.vsixmanifest', data: '<PackageManifest/>' },
		{ name: 'extension/package.json', data: JSON.stringify(manifest), method: 8 },
		{ name: 'extension/readme.md', data: '# Git Free', method: 0 },
	]);
}

// #endregion

function createRelease({ version, bytes, baseUrl, digest = `sha256:${sha256Hex(bytes)}` }) {
	const downloadUrl = `${baseUrl}/assets/1`;
	return {
		tag_name: `v${version}`,
		name: `Git Free v${version}`,
		draft: false,
		prerelease: false,
		html_url: `${baseUrl}/releases/tag/v${version}`,
		published_at: '2026-01-01T00:00:00Z',
		assets: [
			{
				id: 1,
				name: `gitlens-${version}.vsix`,
				size: bytes.length,
				digest: digest,
				url: downloadUrl,
				browser_download_url: downloadUrl,
			},
		],
	};
}

async function startFakeGitHub({ release, bytes, token, repository }) {
	const state = { releaseRequests: 0, downloadRequests: 0 };
	const releasePath = `/repos/${repository}/releases/latest`;
	let currentRelease = release;

	const server = createServer((request, response) => {
		if (request.url === releasePath) {
			state.releaseRequests++;
			if (request.headers.authorization !== `Bearer ${token}`) {
				response.writeHead(401, { 'content-type': 'application/json' });
				response.end('{"message":"Requires authentication"}');
				return;
			}

			response.writeHead(200, { 'content-type': 'application/json' });
			response.end(JSON.stringify(currentRelease));
			return;
		}

		if (request.url === '/assets/1') {
			state.downloadRequests++;
			if (request.headers.authorization !== `Bearer ${token}`) {
				response.writeHead(401);
				response.end();
				return;
			}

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

	await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
	const { port } = server.address();

	return {
		url: `http://127.0.0.1:${port}`,
		state: state,
		setRelease: value => {
			currentRelease = value;
		},
		close: () => new Promise(resolve => server.close(resolve)),
	};
}

function resolveLiveToken() {
	const fromEnv = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
	if (fromEnv) return fromEnv.trim();

	try {
		return execFileSync('gh', ['auth', 'token'], {
			encoding: 'utf8',
			stdio: ['ignore', 'pipe', 'ignore'],
		}).trim();
	} catch {
		return undefined;
	}
}

const packageJson = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const liveToken = offline ? undefined : resolveLiveToken();
const sourceVsix = sourceVsixArg != null ? await readFile(resolve(root, sourceVsixArg)) : undefined;

await test('updater constants match the extension manifest', () => {
	assert.equal(updater.gitFreePublisher.toLowerCase(), String(packageJson.publisher).toLowerCase());
	assert.equal(updater.gitFreeExtensionName.toLowerCase(), String(packageJson.name).toLowerCase());

	const repositoryUrl = new URL(packageJson.repository.url);
	assert.equal(repositoryUrl.hostname, 'github.com');
	assert.equal(
		repositoryUrl.pathname.replace(/^\/|\.git$/g, '').toLowerCase(),
		updater.gitFreeReleaseRepository.toLowerCase(),
	);
});

await test('versions are compared in the right direction', () => {
	const release = version =>
		updater.parseRelease(createRelease({ version, bytes: Buffer.alloc(0), baseUrl: 'http://localhost' }));

	assert.equal(updater.checkRelease('19.7.9', release('19.7.9')).status, 'up-to-date');
	assert.equal(updater.checkRelease('19.7.9', release('19.7.7')).status, 'up-to-date');
	assert.equal(updater.checkRelease('19.7.9', release('19.7.10')).status, 'update-available');
	assert.equal(updater.checkRelease('19.7.9', release('20.0.0')).status, 'update-available');
	assert.equal(updater.versionFromTag('v19.7.7'), '19.7.7');
	assert.throws(() => updater.versionFromTag('release-19.7.7'), /Unsupported release tag/);
});

await test('the .vsix asset is selected and malformed releases are rejected', () => {
	const release = updater.parseRelease({
		tag_name: 'v19.7.10',
		assets: [
			{ name: 'gitlens-19.7.10.sha256', url: 'https://example.test/1' },
			{ name: 'gitlens-19.7.10.tar.gz', url: 'https://example.test/2' },
			{ name: 'gitlens-19.7.10.vsix', url: 'https://example.test/3' },
		],
	});

	assert.equal(updater.selectVsixAsset(release).name, 'gitlens-19.7.10.vsix');
	assert.throws(() => updater.parseRelease(null), /invalid release payload/);
	assert.throws(
		() => updater.parseRelease({ tag_name: 'v19.7.10', draft: true, assets: [] }),
		/draft or pre-release/,
	);
	assert.throws(
		() => updater.selectVsixAsset(updater.parseRelease({ tag_name: 'v19.7.10', assets: [] })),
		/does not include a \.vsix asset/,
	);
});

await test('VSIX manifests are read from stored and deflated entries', async () => {
	const vsix = createVsix('99.0.0');
	const contents = await updater.readVsix(vsix);

	assert.equal(contents.manifest.publisher, 'Yassine');
	assert.equal(contents.manifest.name, 'gitlens');
	assert.equal(contents.manifest.version, '99.0.0');
	assert.ok(contents.entries.includes('[Content_Types].xml'));
	assert.ok(contents.entries.includes('extension.vsixmanifest'));
	assert.ok(contents.entries.includes('extension/readme.md'));

	updater.validateVsix(contents, '99.0.0');
	assert.throws(() => updater.validateVsix(contents, '99.0.1'), /declares version 99\.0\.0/);

	const wrongPublisher = await updater.readVsix(createVsix('99.0.0', { publisher: 'SomeoneElse' }));
	assert.throws(() => updater.validateVsix(wrongPublisher, '99.0.0'), /is 'SomeoneElse\.gitlens'/);

	const truncated = vsix.subarray(0, 40);
	await assert.rejects(updater.readVsix(truncated), /not a valid VSIX archive|truncated|corrupt/);
});

await test('digest verification fails closed', async () => {
	const bytes = createVsix('99.0.0');
	const asset = {
		id: 1,
		name: 'gitlens-99.0.0.vsix',
		size: bytes.length,
		digest: `sha256:${sha256Hex(bytes)}`,
		url: 'https://example.test/asset',
		browserDownloadUrl: '',
	};

	assert.equal(await updater.verifyAssetDigest(asset, bytes), sha256Hex(bytes));
	await assert.rejects(updater.verifyAssetDigest({ ...asset, digest: null }, bytes), /no valid SHA-256 digest/);
	await assert.rejects(
		updater.verifyAssetDigest({ ...asset, digest: `sha256:${'0'.repeat(64)}` }, bytes),
		/failed SHA-256 verification/,
	);
});

{
	const repository = updater.gitFreeReleaseRepository;
	const token = 'test-token';
	const version = sourceVsix != null ? (await updater.readVsix(sourceVsix)).manifest.version : '99.0.0';
	const bytes = sourceVsix ?? createVsix(version);

	if (sourceVsix != null) {
		await test('the supplied VSIX is the real Git Free extension', async () => {
			const contents = await updater.readVsix(bytes);
			assert.equal(contents.manifest.publisher, updater.gitFreePublisher);
			assert.equal(contents.manifest.name, updater.gitFreeExtensionName);
			assert.equal(contents.manifest.version, version);
		});
	}

	const server = await startFakeGitHub({ repository: repository, token: token, bytes: bytes });
	const releasePayload = createRelease({ version: version, bytes: bytes, baseUrl: server.url });
	server.setRelease(releasePayload);

	const fake = server;

	await test('the full update flow works against a GitHub-compatible API', async () => {
		const release = await updater.fetchLatestRelease({
			apiBaseUrl: fake.url,
			token: token,
			repository: repository,
		});
		assert.equal(release.version, version);
		assert.equal(release.tag, `v${version}`);
		assert.equal(fake.state.releaseRequests, 1);

		const prepared = await updater.prepareUpdate({
			currentVersion: '0.0.0',
			release: release,
			token: token,
		});
		assert.equal(prepared.status, 'update-available');
		assert.equal(prepared.version, version);
		assert.equal(prepared.sha256, sha256Hex(bytes));
		assert.equal(prepared.manifest.version, version);
		assert.deepEqual(Buffer.from(prepared.bytes), bytes);
		assert.equal(fake.state.downloadRequests, 1);

		if (downloadTo != null) {
			await writeFile(resolve(root, downloadTo), prepared.bytes);
		}

		const upToDate = await updater.prepareUpdate({
			currentVersion: version,
			release: release,
			token: token,
		});
		assert.equal(upToDate.status, 'up-to-date');
		assert.equal(fake.state.downloadRequests, 1, 'an up-to-date check must not download the VSIX');
	});

	await test('a tampered asset is rejected before it can be installed', async () => {
		const release = await updater.fetchLatestRelease({
			apiBaseUrl: fake.url,
			token: token,
			repository: repository,
		});
		const tampered = {
			...release,
			assets: release.assets.map(asset => ({ ...asset, digest: `sha256:${'0'.repeat(64)}` })),
		};

		await assert.rejects(
			updater.prepareUpdate({ currentVersion: '0.0.0', release: tampered, token: token }),
			/failed SHA-256 verification/,
		);
	});

	await test('authentication and missing releases produce actionable errors', async () => {
		await assert.rejects(
			updater.fetchLatestRelease({ apiBaseUrl: fake.url, repository: repository }),
			error => error instanceof updater.ReleaseError && error.code === 'authentication',
		);

		await assert.rejects(
			updater.fetchLatestRelease({ apiBaseUrl: fake.url, repository: 'missing/repo', token: token }),
			error => error instanceof updater.ReleaseError && error.code === 'not-found',
		);
	});

	await fake.close();
}

if (liveToken == null) {
	console.log('Skipping the live GitHub check (no GITHUB_TOKEN, GH_TOKEN, or `gh auth token`).');
} else {
	await test('the live GitHub release can be fetched, verified, and parsed', async () => {
		const release = await updater.fetchLatestRelease({ token: liveToken });
		assert.equal(release.repository, updater.gitFreeReleaseRepository);
		assert.match(release.tag, /^v?\d+\.\d+\.\d+/);

		const asset = updater.selectVsixAsset(release);
		assert.ok(asset.name.toLowerCase().endsWith('.vsix'));
		assert.match(asset.digest ?? '', /^sha256:[a-f0-9]{64}$/);

		const downloaded = await updater.downloadVerifiedVsix({ asset: asset, token: liveToken });
		const contents = await updater.readVsix(downloaded.bytes);
		updater.validateVsix(contents, release.version);

		assert.equal(downloaded.sha256, asset.digest.slice('sha256:'.length));
		assert.deepEqual(
			{
				publisher: contents.manifest.publisher,
				name: contents.manifest.name,
				version: contents.manifest.version,
			},
			{ publisher: updater.gitFreePublisher, name: updater.gitFreeExtensionName, version: release.version },
		);

		const check = updater.checkRelease(packageJson.version, release);
		console.log(
			`live release ${release.tag}: ${asset.name} (${downloaded.bytes.byteLength} bytes) verified; ` +
				`current v${packageJson.version} -> ${check.status}`,
		);
	});
}
