import type { AxiosRequestConfig, AxiosResponse } from "axios";
import axios from "axios";
import * as semver from "semver";
import { applyHttpsProxy, getRequestTimeout } from "./tools";

/** The part of the package.json of a published version that is used here */
interface PackageManifest {
	version: string;
	peerDependencies?: Record<string, string>;
}

const allVersionsCache = new Map<string, PackageManifest[]>();
const latestManifestCache = new Map<string, PackageManifest>();

/** Packages whose minor versions contain breaking changes, so only patches may be installed automatically */
const PACKAGES_WITH_BREAKING_MINORS = ["typescript"];

/** How long to wait before each retry of a request to the npm registry that failed temporarily */
const RETRY_DELAYS_MS = [1000, 3000];

/**
 * Whether a failed request is worth retrying: no response at all (timeout, connection reset or refused,
 * DNS error), rate limiting or a server error. Other answers like 404 would not change.
 *
 * @param e The error thrown by axios
 */
function isTemporaryError(e: unknown): boolean {
	const err = e as { isAxiosError?: boolean; response?: { status?: number } } | undefined;
	if (!err?.isAxiosError) {
		return false;
	}
	const status = err.response?.status;
	return status == undefined || status === 429 || status >= 500;
}

/**
 * Sends a request to the npm registry and retries it if it fails temporarily
 *
 * @param options The request options for axios
 */
async function requestWithRetry<T>(options: AxiosRequestConfig): Promise<AxiosResponse<T>> {
	for (let attempt = 0; ; attempt++) {
		try {
			return await axios.request<T>(options);
		} catch (e) {
			if (attempt >= RETRY_DELAYS_MS.length || !isTemporaryError(e)) {
				throw e;
			}
			await new Promise(resolve => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
		}
	}
}

/**
 *
 * @param packageName
 */
export function hasVersionSpecifier(packageName: string): boolean {
	return packageName.lastIndexOf("@") > 0;
}

/**
 *
 * @param packageNameAndVersion
 */
export function getVersionSpecifier(packageNameAndVersion: string): string | undefined {
	const atIndex = packageNameAndVersion.lastIndexOf("@");
	if (atIndex > 0) {
		return packageNameAndVersion.slice(atIndex + 1);
	}
}

/**
 * Returns only the package name from a string of the form [@scope/]package-name@version
 *
 * @param packageNameAndVersion
 */
export function getPackageName(packageNameAndVersion: string): string {
	const atIndex = packageNameAndVersion.lastIndexOf("@");
	if (atIndex > 0) {
		return packageNameAndVersion.slice(0, atIndex);
	}
	return packageNameAndVersion;
}

/**
 * Returns all published versions of an npm package
 *
 * @param packageName The npm package name
 */
async function fetchAllPackageVersions(packageName: string): Promise<PackageManifest[]> {
	if (allVersionsCache.has(packageName)) {
		return allVersionsCache.get(packageName)!;
	}

	const packageURIComponent = encodeURIComponent(packageName);
	const url = `https://registry.npmjs.org/${packageURIComponent}`;

	let options: AxiosRequestConfig = { url, timeout: getRequestTimeout() };
	// If an https-proxy is defined as an env variable, use it
	options = applyHttpsProxy(options);

	const response = await requestWithRetry<any>(options);
	if (response.status !== 200) {
		throw new Error(`Failed to fetch the versions for ${packageName} (${response.status})`);
	}
	const allVersions = Object.entries<Partial<PackageManifest> | null>(response.data.versions).map(
		([version, manifest]) => ({ version, peerDependencies: manifest?.peerDependencies }),
	);
	allVersionsCache.set(packageName, allVersions);
	return allVersions;
}

async function fetchSpecificPackageVersion(packageNameAndVersion: string, fallbackVersion?: string): Promise<string> {
	// A specific version is requested, return the highest version matching the specifier
	try {
		const versionSpecifier = getVersionSpecifier(packageNameAndVersion)!;
		const packageName = getPackageName(packageNameAndVersion);
		const allVersions = await fetchAllPackageVersions(packageName);
		const ret = semver.maxSatisfying(
			allVersions.map(({ version }) => version),
			versionSpecifier,
		);
		if (!ret) {
			throw new Error(`No version of ${packageName} found matching ${versionSpecifier}`);
		}
		return ret;
	} catch (e) {
		if (fallbackVersion) {
			return fallbackVersion;
		}
		throw e;
	}
}

async function fetchLatestManifest(packageName: string, fallbackVersion?: string): Promise<PackageManifest> {
	if (latestManifestCache.has(packageName)) {
		return latestManifestCache.get(packageName)!;
	}

	const packageURIComponent = encodeURIComponent(packageName);
	// The manifest of the version tagged "latest". Unlike /-/package/<name>/dist-tags, browsers may fetch it
	// from other sites (CORS), which the web version of the creator needs
	const url = `https://registry.npmjs.org/${packageURIComponent}/latest`;

	let options: AxiosRequestConfig = { url, timeout: getRequestTimeout() };
	// If an https-proxy is defined as an env variable, use it
	options = applyHttpsProxy(options);

	const response = await requestWithRetry<any>(options);
	if (response.status !== 200) {
		if (fallbackVersion) {
			return { version: fallbackVersion };
		}
		throw new Error(`Failed to fetch the version for ${packageName} (${response.status})`);
	}
	const manifest: PackageManifest = {
		version: response.data.version,
		peerDependencies: response.data.peerDependencies,
	};
	latestManifestCache.set(packageName, manifest);
	return manifest;
}

async function fetchLatestPackageVersion(packageName: string, fallbackVersion?: string): Promise<string> {
	return (await fetchLatestManifest(packageName, fallbackVersion)).version;
}

/**
 * Returns the latest version of an npm package
 *
 * @param packageName The npm package name
 * @param fallbackVersion The fallback version to return in case anything goes wrong. If this is set, no error is thrown.
 */
export async function fetchPackageVersion(packageName: string, fallbackVersion?: string): Promise<string> {
	if (hasVersionSpecifier(packageName)) {
		return fetchSpecificPackageVersion(packageName, fallbackVersion);
	}
	return fetchLatestPackageVersion(packageName, fallbackVersion);
}

/**
 * Returns the references to the newest versions of npm packages that fit together, sorted by the package name.
 *
 * This is the latest version of each package, unless another package does not support it yet according to its
 * `peerDependencies`. Then it is the newest version that all of them support.
 *
 * @param packages The npm package names. A version specifier like in `abc@1` limits the version additionally
 * @param supportedBy Packages that are not in the list, but must support the versions too, e.g. because
 * one of the packages installs them
 */
export async function fetchPackageReferences(
	packages: string[],
	supportedBy: string[] = [],
): Promise<Record<string, string>> {
	// Limit package version downloads to 10 simultaneous connections
	const { default: pLimit } = await import("p-limit");
	const downloadLimiter = pLimit(10);
	const fetchManifests = (names: string[]): Promise<PackageManifest[]> =>
		Promise.all(names.map(name => downloadLimiter(() => fetchLatestManifest(name))));

	const names = packages.map(getPackageName).sort();
	const supporters = await fetchManifests(supportedBy);
	const latest = await fetchManifests(names);
	const selected = new Map(names.map((name, i) => [name, latest[i]]));

	const getRanges = (name: string): string[] =>
		[
			...packages.filter(pkg => getPackageName(pkg) === name).map(getVersionSpecifier),
			...[...supporters, ...selected.values()].map(({ peerDependencies }) => peerDependencies?.[name]),
		].filter(range => range != undefined && semver.validRange(range) != null) as string[];
	const fits = (version: string, ranges: string[]): boolean =>
		ranges.every(range => semver.satisfies(version, range));

	// An older version may have other peerDependencies, so check all packages again after every change.
	// This comes to an end because the versions only get older
	for (;;) {
		const misfits = names.filter(name => !fits(selected.get(name)!.version, getRanges(name)));
		if (!misfits.length) {
			break;
		}

		let changed = false;
		for (const name of misfits) {
			const ranges = getRanges(name);
			const older = (await fetchAllPackageVersions(name))
				.filter(({ version }) => semver.lt(version, selected.get(name)!.version) && fits(version, ranges))
				.sort((a, b) => semver.rcompare(a.version, b.version))[0];
			if (older) {
				selected.set(name, older);
				changed = true;
				break;
			}
		}
		if (!changed) {
			throw new Error(
				`No version fits to the other packages: ${misfits
					.map(name => `${name} (${getRanges(name).join(" and ")})`)
					.join(", ")}`,
			);
		}
	}

	return Object.fromEntries(
		names.map(name => [
			name,
			`${PACKAGES_WITH_BREAKING_MINORS.includes(name) ? "~" : "^"}${selected.get(name)!.version}`,
		]),
	);
}
