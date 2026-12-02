import { compare } from '@gitlens/utils/version.js';

export const gitFreeReleaseRepository = 'yassine808/Gitfree';
export const gitFreePublisher = 'Yassine';
export const gitFreeExtensionName = 'gitlens';
/** Silent update checks run at most once per day. */
export const gitFreeUpdateCheckIntervalMs = 24 * 60 * 60 * 1000;

const gitHubApiBaseUrl = 'https://api.github.com';
const gitHubApiVersion = '2022-11-28';
const userAgent = 'GitFree-VSCode-Updater';
const vsixAssetSuffix = '.vsix';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type ReleaseErrorCode =
	| 'authentication'
	| 'digest'
	| 'download'
	| 'http'
	| 'invalid-release'
	| 'manifest'
	| 'no-asset'
	| 'not-found';

export class ReleaseError extends Error {
	constructor(
		public readonly code: ReleaseErrorCode,
		message: string,
		public readonly status?: number,
	) {
		super(message);
		this.name = 'ReleaseError';
	}
}

export interface ReleaseAsset {
	readonly id: number;
	readonly name: string;
	readonly size: number;
	readonly digest: string | null;
	/** GitHub API asset URL; requires `Accept: application/octet-stream` and, for private repos, authentication. */
	readonly url: string;
	/** Public download URL; only works for public releases. */
	readonly browserDownloadUrl: string;
}

export interface ReleaseInfo {
	readonly repository: string;
	readonly tag: string;
	readonly version: string;
	readonly name: string | undefined;
	readonly htmlUrl: string | undefined;
	readonly publishedAt: string | undefined;
	readonly assets: ReleaseAsset[];
}

export interface VsixManifest {
	readonly publisher: string;
	readonly name: string;
	readonly version: string;
	readonly displayName: string | undefined;
}

export interface VsixContents {
	readonly manifest: VsixManifest;
	readonly entries: string[];
}

export interface FetchReleaseOptions {
	readonly repository?: string;
	readonly token?: string;
	readonly fetch?: FetchLike;
	readonly signal?: AbortSignal;
	/** Overridable for tests. */
	readonly apiBaseUrl?: string;
}

export interface DownloadOptions {
	readonly asset: ReleaseAsset;
	readonly token?: string;
	readonly fetch?: FetchLike;
	readonly signal?: AbortSignal;
}

export interface DownloadResult {
	readonly bytes: Uint8Array;
	readonly sha256: string;
}

export type ReleaseCheck =
	| { readonly status: 'up-to-date'; readonly version: string }
	| {
			readonly status: 'update-available';
			readonly version: string;
			readonly release: ReleaseInfo;
			readonly asset: ReleaseAsset;
	  };

export interface PrepareUpdateOptions {
	readonly currentVersion: string;
	readonly release: ReleaseInfo;
	readonly token?: string;
	readonly fetch?: FetchLike;
	readonly signal?: AbortSignal;
}

export type PreparedUpdate =
	| { readonly status: 'up-to-date'; readonly version: string }
	| {
			readonly status: 'update-available';
			readonly version: string;
			readonly release: ReleaseInfo;
			readonly asset: ReleaseAsset;
			readonly bytes: Uint8Array;
			readonly sha256: string;
			readonly manifest: VsixManifest;
	  };

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

export function versionFromTag(tag: string): string {
	const version = tag.trim().replace(/^v/i, '');
	if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
		throw new ReleaseError('invalid-release', `Unsupported release tag '${tag}'.`);
	}
	return version;
}

function parseAsset(value: unknown): ReleaseAsset | undefined {
	if (!isRecord(value)) return undefined;

	const name = value.name;
	const url = value.url;
	if (typeof name !== 'string' || typeof url !== 'string') return undefined;

	return {
		id: typeof value.id === 'number' ? value.id : 0,
		name: name,
		size: typeof value.size === 'number' ? value.size : 0,
		digest: typeof value.digest === 'string' ? value.digest : null,
		url: url,
		browserDownloadUrl: typeof value.browser_download_url === 'string' ? value.browser_download_url : '',
	};
}

export function parseRelease(data: unknown, repository: string = gitFreeReleaseRepository): ReleaseInfo {
	if (!isRecord(data)) {
		throw new ReleaseError('invalid-release', 'GitHub returned an invalid release payload.');
	}
	if (data.draft === true || data.prerelease === true) {
		throw new ReleaseError(
			'invalid-release',
			'GitHub returned a draft or pre-release instead of the latest release.',
		);
	}

	const tag = typeof data.tag_name === 'string' ? data.tag_name.trim() : '';
	if (!tag) {
		throw new ReleaseError('invalid-release', 'GitHub returned a release without a tag.');
	}

	const assets: ReleaseAsset[] = [];
	if (Array.isArray(data.assets)) {
		for (const value of data.assets) {
			const asset = parseAsset(value);
			if (asset != null) {
				assets.push(asset);
			}
		}
	}

	return {
		repository: repository,
		tag: tag,
		version: versionFromTag(tag),
		name: typeof data.name === 'string' ? data.name : undefined,
		htmlUrl: typeof data.html_url === 'string' ? data.html_url : undefined,
		publishedAt: typeof data.published_at === 'string' ? data.published_at : undefined,
		assets: assets,
	};
}

function createHttpError(response: Response, repository: string): ReleaseError {
	if (response.status === 401 || response.status === 403) {
		return new ReleaseError(
			'authentication',
			`GitHub rejected the request for '${repository}' (HTTP ${response.status}). GitHub may be rate limiting the request; try again later.`,
			response.status,
		);
	}
	if (response.status === 404) {
		return new ReleaseError(
			'not-found',
			`GitHub could not find a release for '${repository}'. Check that the repository exists and has a published release.`,
			response.status,
		);
	}
	return new ReleaseError('http', `GitHub returned HTTP ${response.status} for '${repository}'.`, response.status);
}

export async function fetchLatestRelease(options: FetchReleaseOptions = {}): Promise<ReleaseInfo> {
	const {
		repository = gitFreeReleaseRepository,
		token,
		fetch: fetchImpl = globalThis.fetch,
		signal,
		apiBaseUrl = gitHubApiBaseUrl,
	} = options;

	const headers: Record<string, string> = {
		Accept: 'application/vnd.github+json',
		'User-Agent': userAgent,
		'X-GitHub-Api-Version': gitHubApiVersion,
	};
	if (token) {
		headers.Authorization = `Bearer ${token}`;
	}

	let response: Response;
	try {
		response = await fetchImpl(`${apiBaseUrl}/repos/${repository}/releases/latest`, {
			headers: headers,
			signal: signal,
		});
	} catch (ex) {
		throw new ReleaseError('http', `Unable to reach GitHub: ${ex instanceof Error ? ex.message : String(ex)}`);
	}

	if (!response.ok) {
		throw createHttpError(response, repository);
	}

	let data: unknown;
	try {
		data = await response.json();
	} catch {
		throw new ReleaseError('invalid-release', 'GitHub returned an unreadable release payload.');
	}

	return parseRelease(data, repository);
}

export function selectVsixAsset(release: ReleaseInfo): ReleaseAsset {
	const assets = release.assets.filter(asset => asset.name.toLowerCase().endsWith(vsixAssetSuffix));
	if (assets.length === 0) {
		throw new ReleaseError('no-asset', `Release ${release.tag} does not include a ${vsixAssetSuffix} asset.`);
	}

	const expected = `${gitFreeExtensionName}-${release.version}${vsixAssetSuffix}`.toLowerCase();
	return assets.find(asset => asset.name.toLowerCase() === expected) ?? assets[0];
}

export function checkRelease(currentVersion: string, release: ReleaseInfo): ReleaseCheck {
	if (compare(release.version, currentVersion) <= 0) {
		return { status: 'up-to-date', version: release.version };
	}

	return {
		status: 'update-available',
		version: release.version,
		release: release,
		asset: selectVsixAsset(release),
	};
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', bytes.slice());
	return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function verifyAssetDigest(asset: ReleaseAsset, bytes: Uint8Array): Promise<string> {
	const match = /^sha256:([a-f0-9]{64})$/i.exec(asset.digest ?? '');
	if (match == null) {
		throw new ReleaseError(
			'digest',
			`Release asset '${asset.name}' has no valid SHA-256 digest; refusing to install it.`,
		);
	}

	const actual = await sha256Hex(bytes);
	if (actual !== match[1].toLowerCase()) {
		throw new ReleaseError(
			'digest',
			`Release asset '${asset.name}' failed SHA-256 verification (expected ${match[1].toLowerCase()}, got ${actual}).`,
		);
	}

	return actual;
}

export async function downloadVerifiedVsix(options: DownloadOptions): Promise<DownloadResult> {
	const { asset, token, fetch: fetchImpl = globalThis.fetch, signal } = options;

	// The public download URL doesn't consume GitHub API rate limits; fall back to the API asset URL when it's absent.
	const url = asset.browserDownloadUrl || asset.url;
	if (!url) {
		throw new ReleaseError('download', `Release asset '${asset.name}' has no download URL.`);
	}

	const headers: Record<string, string> = {
		Accept: 'application/octet-stream',
		'User-Agent': userAgent,
	};
	if (token) {
		headers.Authorization = `Bearer ${token}`;
	}

	let response: Response;
	try {
		response = await fetchImpl(url, { headers: headers, signal: signal });
	} catch (ex) {
		throw new ReleaseError(
			'download',
			`Unable to download '${asset.name}': ${ex instanceof Error ? ex.message : String(ex)}`,
		);
	}

	if (!response.ok) {
		const error = createHttpError(response, asset.name);
		throw new ReleaseError('download', error.message, response.status);
	}

	const bytes = new Uint8Array(await response.arrayBuffer());
	if (asset.size > 0 && bytes.byteLength !== asset.size) {
		throw new ReleaseError(
			'download',
			`Downloaded '${asset.name}' has ${bytes.byteLength} bytes, but GitHub reported ${asset.size}.`,
		);
	}

	const sha256 = await verifyAssetDigest(asset, bytes);
	return { bytes: bytes, sha256: sha256 };
}

const endOfCentralDirectorySignature = 0x06054b50;
const centralDirectorySignature = 0x02014b50;
const localFileHeaderSignature = 0x04034b50;
const manifestEntryName = 'extension/package.json';

const textDecoder = new TextDecoder();

function findEndOfCentralDirectory(view: DataView): number {
	const minimumOffset = Math.max(0, view.byteLength - 22 - 0xffff);
	for (let offset = view.byteLength - 22; offset >= minimumOffset; offset--) {
		if (view.getUint32(offset, true) === endOfCentralDirectorySignature) {
			return offset;
		}
	}

	throw new ReleaseError('manifest', 'The downloaded file is not a valid VSIX archive (missing ZIP end record).');
}

async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
	const stream = new Blob([bytes.slice()]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
	return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function readZipEntry(
	data: Uint8Array,
	view: DataView,
	entry: { readonly method: number; readonly compressedSize: number; readonly localOffset: number },
): Promise<Uint8Array> {
	if (
		entry.localOffset + 30 > data.byteLength ||
		view.getUint32(entry.localOffset, true) !== localFileHeaderSignature
	) {
		throw new ReleaseError('manifest', 'The downloaded VSIX archive has a corrupt ZIP entry.');
	}

	const nameLength = view.getUint16(entry.localOffset + 26, true);
	const extraLength = view.getUint16(entry.localOffset + 28, true);
	const start = entry.localOffset + 30 + nameLength + extraLength;
	const end = start + entry.compressedSize;
	if (start > data.byteLength || end > data.byteLength) {
		throw new ReleaseError('manifest', 'The downloaded VSIX archive is truncated.');
	}

	const compressed = data.subarray(start, end);
	if (entry.method === 0) {
		return Promise.resolve(compressed);
	}
	if (entry.method === 8) {
		return inflateRaw(compressed);
	}

	throw new ReleaseError(
		'manifest',
		`The downloaded VSIX archive uses unsupported ZIP compression (method ${entry.method}).`,
	);
}

function parseVsixManifest(data: unknown): VsixManifest {
	if (
		!isRecord(data) ||
		typeof data.publisher !== 'string' ||
		typeof data.name !== 'string' ||
		typeof data.version !== 'string'
	) {
		throw new ReleaseError('manifest', 'The downloaded VSIX has an invalid extension manifest.');
	}

	return {
		publisher: data.publisher,
		name: data.name,
		version: data.version,
		displayName: typeof data.displayName === 'string' ? data.displayName : undefined,
	};
}

export async function readVsix(data: Uint8Array): Promise<VsixContents> {
	if (data.byteLength < 22) {
		throw new ReleaseError('manifest', 'The downloaded file is too small to be a VSIX archive.');
	}

	const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
	const endOffset = findEndOfCentralDirectory(view);
	const entryCount = view.getUint16(endOffset + 10, true);
	const centralOffset = view.getUint32(endOffset + 16, true);
	if (entryCount === 0xffff || centralOffset === 0xffffffff) {
		throw new ReleaseError('manifest', 'ZIP64 VSIX archives are not supported.');
	}
	if (centralOffset + 46 > data.byteLength) {
		throw new ReleaseError('manifest', 'The downloaded VSIX archive has a corrupt central directory.');
	}

	const entries: string[] = [];
	let manifestEntry: { method: number; compressedSize: number; localOffset: number } | undefined;
	let offset = centralOffset;
	for (let i = 0; i < entryCount; i++) {
		if (offset + 46 > data.byteLength || view.getUint32(offset, true) !== centralDirectorySignature) {
			throw new ReleaseError('manifest', 'The downloaded VSIX archive has a corrupt central directory.');
		}

		const method = view.getUint16(offset + 10, true);
		const compressedSize = view.getUint32(offset + 20, true);
		const nameLength = view.getUint16(offset + 28, true);
		const extraLength = view.getUint16(offset + 30, true);
		const commentLength = view.getUint16(offset + 32, true);
		const localOffset = view.getUint32(offset + 42, true);
		const name = textDecoder.decode(data.subarray(offset + 46, offset + 46 + nameLength));
		entries.push(name);

		if (name === manifestEntryName) {
			manifestEntry = { method: method, compressedSize: compressedSize, localOffset: localOffset };
		}

		offset += 46 + nameLength + extraLength + commentLength;
	}

	if (manifestEntry == null) {
		throw new ReleaseError('manifest', `The downloaded VSIX does not contain '${manifestEntryName}'.`);
	}

	const manifestBytes = await readZipEntry(data, view, manifestEntry);
	let manifestData: unknown;
	try {
		manifestData = JSON.parse(textDecoder.decode(manifestBytes));
	} catch {
		throw new ReleaseError('manifest', 'The downloaded VSIX extension manifest is not valid JSON.');
	}

	return { manifest: parseVsixManifest(manifestData), entries: entries };
}

export function validateVsix(
	contents: VsixContents,
	expectedVersion: string,
	expected: { publisher?: string; name?: string } = {},
): void {
	const publisher = expected.publisher ?? gitFreePublisher;
	const name = expected.name ?? gitFreeExtensionName;
	const { manifest } = contents;

	if (
		manifest.publisher.toLowerCase() !== publisher.toLowerCase() ||
		manifest.name.toLowerCase() !== name.toLowerCase()
	) {
		throw new ReleaseError(
			'manifest',
			`The downloaded VSIX is '${manifest.publisher}.${manifest.name}', not '${publisher}.${name}'.`,
		);
	}
	if (manifest.version !== expectedVersion) {
		throw new ReleaseError(
			'manifest',
			`The downloaded VSIX declares version ${manifest.version}, but the release is ${expectedVersion}.`,
		);
	}
	if (!contents.entries.includes('[Content_Types].xml') || !contents.entries.includes('extension.vsixmanifest')) {
		throw new ReleaseError('manifest', 'The downloaded VSIX is missing its package manifest files.');
	}
}

export async function prepareUpdate(options: PrepareUpdateOptions): Promise<PreparedUpdate> {
	const check = checkRelease(options.currentVersion, options.release);
	if (check.status === 'up-to-date') {
		return check;
	}

	const download = await downloadVerifiedVsix({
		asset: check.asset,
		token: options.token,
		fetch: options.fetch,
		signal: options.signal,
	});
	const contents = await readVsix(download.bytes);
	validateVsix(contents, check.version);

	return {
		status: 'update-available',
		version: check.version,
		release: check.release,
		asset: check.asset,
		bytes: download.bytes,
		sha256: download.sha256,
		manifest: contents.manifest,
	};
}
