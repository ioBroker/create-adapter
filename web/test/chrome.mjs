// Finds an installed Chrome or Edge for the browser tests (playwright-core does not download a browser).
import { existsSync } from "node:fs";

const candidates = [
	process.env.CHROME_PATH,
	"C:/Program Files/Google/Chrome/Application/chrome.exe",
	"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
	"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
	"/usr/bin/google-chrome",
	"/usr/bin/chromium",
	"/usr/bin/chromium-browser",
].filter(Boolean);

export function findChrome() {
	const found = candidates.find(p => existsSync(p));
	if (!found) {
		throw new Error(`No Chrome or Edge found, set CHROME_PATH. Looked for:\n  ${candidates.join("\n  ")}`);
	}
	return found;
}
