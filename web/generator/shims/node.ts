// Small replacements for the Node.js modules os, url and child_process

// os: the files are created with LF, as on the Linux server that created them so far
export const EOL = "\n";
export const platform = (): string => "linux";
export const homedir = (): string => "/";
export const tmpdir = (): string => "/tmp";

// url
export const URL = globalThis.URL;
export const URLSearchParams = globalThis.URLSearchParams;
export function fileURLToPath(url: string | URL): string {
	return decodeURIComponent(new globalThis.URL(String(url)).pathname);
}
export function pathToFileURL(file: string): URL {
	return new globalThis.URL(`file://${encodeURI(file)}`);
}

// child_process: the generator never runs commands
function notAvailable(): never {
	throw new Error("Running commands is not available in the browser");
}
export const spawn = notAvailable;
export const exec = notAvailable;
export const execSync = notAvailable;
export const execFile = notAvailable;
export const spawnSync = notAvailable;

export default {
	EOL,
	platform,
	homedir,
	tmpdir,
	URL,
	URLSearchParams,
	fileURLToPath,
	pathToFileURL,
	spawn,
	exec,
	execSync,
	execFile,
	spawnSync,
};
