// Replaces fs, fs-extra and fs/promises: the templates only read their raw files (*.raw.*, the default icon),
// which are bundled into the generator at build time
import { Buffer } from "buffer";
import { posix } from "path-browserify";
import assets from "virtual:template-assets";

type Asset = { text: string } | { base64: string };

function normalize(file: string): string {
	return posix.normalize(String(file).replace(/\\/g, "/"));
}

function getAsset(file: string): Asset {
	const asset = (assets as Record<string, Asset>)[normalize(file)];
	if (!asset) {
		throw Object.assign(new Error(`ENOENT: no such file or directory, open '${file}'`), { code: "ENOENT" });
	}
	return asset;
}

function toBuffer(asset: Asset): Buffer {
	return "text" in asset ? Buffer.from(asset.text, "utf8") : Buffer.from(asset.base64, "base64");
}

export function readFileSync(file: string, options?: string | { encoding?: string }): string | Buffer {
	const asset = getAsset(file);
	const encoding = typeof options === "string" ? options : options?.encoding;
	if (encoding) {
		return "text" in asset ? asset.text : toBuffer(asset).toString(encoding as BufferEncoding);
	}
	return toBuffer(asset);
}

export async function readFile(file: string, options?: string | { encoding?: string }): Promise<string | Buffer> {
	return readFileSync(file, options);
}

export function existsSync(file: string): boolean {
	return normalize(file) in (assets as Record<string, Asset>);
}

export async function pathExists(file: string): Promise<boolean> {
	return existsSync(file);
}

function notAvailable(name: string): () => never {
	return () => {
		throw new Error(`fs.${name}() is not available in the browser`);
	};
}

export const writeFile = notAvailable("writeFile");
export const writeFileSync = notAvailable("writeFileSync");
export const outputFile = notAvailable("outputFile");
export const ensureDir = notAvailable("ensureDir");
export const ensureDirSync = notAvailable("ensureDirSync");
export const copySync = notAvailable("copySync");
export const emptyDir = notAvailable("emptyDir");
export const mkdir = notAvailable("mkdir");
export const readdir = notAvailable("readdir");
export const readdirSync = notAvailable("readdirSync");
export const stat = notAvailable("stat");
export const statSync = notAvailable("statSync");
export const promises = { readFile, writeFile, mkdir, readdir, stat };

export default {
	readFile,
	readFileSync,
	existsSync,
	pathExists,
	writeFile,
	writeFileSync,
	outputFile,
	ensureDir,
	ensureDirSync,
	copySync,
	emptyDir,
	mkdir,
	readdir,
	readdirSync,
	stat,
	statSync,
	promises,
};
