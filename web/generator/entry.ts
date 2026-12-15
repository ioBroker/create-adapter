// Entry of the generator bundle: create-adapter, running in the browser
import { strToU8, zipSync } from "fflate";
import { version } from "../../package.json";
import { createAdapter } from "../../src/index";
import type { File } from "../../src/lib/createAdapter";
import { createFiles } from "../../src/lib/createAdapter";
import { prepareAnswers } from "./prepare";

export { AnswerError, prepareAnswers } from "./prepare";
export { createAdapter, version };

/**
 * Uses the dummy translations of create-adapter's tests instead of Google Translate
 *
 * @param enabled Whether to use the dummy translations
 */
export function setTranslationTestMode(enabled: boolean): void {
	if (enabled) {
		process.env.TESTING = "true";
	} else {
		delete process.env.TESTING;
	}
}

/**
 * Packs the generated files into a zip file
 *
 * @param files The files from createAdapter()
 */
export function zipFiles(files: File[]): Uint8Array {
	const entries: Record<string, Uint8Array> = {};
	for (const file of files) {
		const name = file.name.replace(/\\/g, "/").replace(/^\/+/, "");
		if (name.split("/").includes("..")) {
			throw new Error(`Invalid file name: ${file.name}`);
		}
		entries[name] = typeof file.content === "string" ? strToU8(file.content) : new Uint8Array(file.content);
	}
	return zipSync(entries, { level: 9 });
}

/**
 * Checks the answers of the web UI, creates the adapter and packs it into a zip file.
 * Invalid answers are reported with an AnswerError.
 *
 * @param rawAnswers The answers of the web UI
 */
export async function generateZip(
	rawAnswers: Record<string, any>,
): Promise<{ fileName: string; zip: Uint8Array; files: string[] }> {
	const answers = await prepareAnswers(rawAnswers);
	const files = await createFiles(answers);
	return { fileName: `ioBroker.${answers.adapterName}.zip`, zip: zipFiles(files), files: files.map(f => f.name) };
}
