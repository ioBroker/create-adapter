// Injected into every module of the generator bundle: replaces the Node.js globals `process` and `Buffer`
import { Buffer } from "buffer";

export const process = {
	env: {} as Record<string, string | undefined>,
	// "browser" keeps TypeScript (used by the TS parser of ESLint) from treating this as Node.js
	browser: true,
	platform: "linux",
	version: "v22.0.0",
	versions: { node: "22.0.0" } as Record<string, string>,
	argv: [] as string[],
	cwd: (): string => "/",
	nextTick: (fn: (...args: unknown[]) => void, ...args: unknown[]): void => queueMicrotask(() => fn(...args)),
	emitWarning: (): void => {},
	stdout: { isTTY: false },
	stderr: { isTTY: false },
};

export { Buffer };
