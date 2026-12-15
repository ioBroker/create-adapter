// Checks that the browser build of create-adapter creates the same files as create-adapter in Node.js,
// for every answer set of create-adapter's baseline tests (with the dummy translations of the tests).
// Needs Chrome or Edge; set CHROME_PATH if it is not found.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rootDir = path.resolve(webDir, "..");
const outDir = path.join(webDir, "test/out");
mkdirSync(outDir, { recursive: true });

const answersFile = path.join(outDir, "answers.json");
const nodeFile = path.join(outDir, "node.json");
const tsx = ["--require", "tsx/cjs"];
const run = (script, ...args) =>
	console.log(execFileSync(process.execPath, [...tsx, path.join(webDir, "test", script), ...args], { cwd: rootDir, encoding: "utf8" }).trim());

console.log("Collecting the answer sets of the baseline tests...");
run("collect-answers.cjs", answersFile);
const sets = JSON.parse(readFileSync(answersFile, "utf8"));

console.log("Creating the files in Node.js...");
let started = Date.now();
run("generate-node.cjs", answersFile, nodeFile);
console.log(`  ${((Date.now() - started) / 1000).toFixed(1)} s`);
const nodeResults = JSON.parse(readFileSync(nodeFile, "utf8"));

// Serve the test page and the generator bundle
const types = { ".html": "text/html", ".js": "text/javascript", ".map": "application/json" };
const server = createServer((req, res) => {
	const url = new URL(req.url, "http://localhost");
	const file = path.join(webDir, url.pathname === "/" ? "test/page.html" : url.pathname);
	if (!file.startsWith(webDir) || !existsSync(file)) {
		res.writeHead(404).end();
		return;
	}
	res.writeHead(200, { "Content-Type": types[path.extname(file)] ?? "application/octet-stream" });
	res.end(readFileSync(file));
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const baseUrl = `http://127.0.0.1:${server.address().port}/`;

const chromePaths = [
	process.env.CHROME_PATH,
	"C:/Program Files/Google/Chrome/Application/chrome.exe",
	"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
	"/usr/bin/google-chrome",
	"/usr/bin/chromium",
].filter(Boolean);
const browser = await chromium.launch({ executablePath: chromePaths.find(p => existsSync(p)), headless: true });
const page = await browser.newPage();
const pageErrors = [];
page.on("pageerror", e => pageErrors.push(e.message));
page.on("console", msg => msg.type() === "error" && pageErrors.push(msg.text()));
await page.goto(baseUrl);
await page.waitForFunction(() => window.generator);

console.log("Creating the files in Chrome...");
started = Date.now();
const browserResults = [];
for (const set of sets) {
	browserResults.push(
		await page.evaluate(async ({ answers, disableValidation }) => {
			const toBase64 = bytes => {
				let binary = "";
				for (let i = 0; i < bytes.length; i += 0x8000) {
					binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
				}
				return btoa(binary);
			};
			window.generator.setTranslationTestMode(true);
			try {
				const files = await window.generator.createAdapter(answers, disableValidation);
				return {
					files: files.map(f => ({
						name: f.name,
						content: typeof f.content === "string" ? f.content : { base64: toBase64(new Uint8Array(f.content)) },
					})),
				};
			} catch (e) {
				return { error: e.message };
			}
		}, set),
	);
}
console.log(`  ${((Date.now() - started) / 1000).toFixed(1)} s`);
await browser.close();
server.close();
writeFileSync(path.join(outDir, "browser.json"), JSON.stringify(browserResults));

// Compare
const show = content => (typeof content === "string" ? content : `<binary ${content.base64.length} base64 chars>`);
let identicalSets = 0;
let fileCount = 0;
const problems = [];
sets.forEach((set, i) => {
	const expected = nodeResults[i];
	const actual = browserResults[i];
	const setProblems = [];
	if (expected.error || actual.error) {
		if (expected.error !== actual.error) {
			setProblems.push(`error: Node "${expected.error}", browser "${actual.error}"`);
		}
	} else {
		const actualFiles = new Map(actual.files.map(f => [f.name, f.content]));
		for (const file of expected.files) {
			fileCount++;
			if (!actualFiles.has(file.name)) {
				setProblems.push(`missing in the browser: ${file.name}`);
				continue;
			}
			const a = show(actualFiles.get(file.name));
			// create-adapter writes os.EOL: CRLF when the reference runs on Windows, LF in the browser (as on Linux)
			const e = show(file.content).replace(/\r\n/g, "\n");
			if (a !== e) {
				const aLines = a.split("\n");
				const eLines = e.split("\n");
				const line = eLines.findIndex((l, n) => l !== aLines[n]);
				setProblems.push(
					`${file.name} differs in line ${line + 1}:\n      Node:    ${JSON.stringify(eLines[line])}\n      browser: ${JSON.stringify(aLines[line])}`,
				);
			}
			actualFiles.delete(file.name);
		}
		for (const name of actualFiles.keys()) {
			setProblems.push(`only in the browser: ${name}`);
		}
	}
	if (setProblems.length) {
		problems.push(`- ${set.test}\n    ${setProblems.slice(0, 5).join("\n    ")}${setProblems.length > 5 ? `\n    ... ${setProblems.length - 5} more` : ""}`);
	} else {
		identicalSets++;
	}
});

const rejected = nodeResults.filter(r => r.error).length;
console.log(
	`\n${identicalSets} of ${sets.length} answer sets identical (${sets.length - rejected} created ${fileCount} files, ${rejected} rejected as expected)`,
);
if (pageErrors.length) {
	console.log(`Errors in the browser console:\n  ${[...new Set(pageErrors)].join("\n  ")}`);
}
if (problems.length) {
	console.log(`Differences:\n${problems.join("\n")}`);
	process.exit(1);
}
