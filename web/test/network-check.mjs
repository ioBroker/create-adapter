// Creates one adapter in Chrome with real translations and npm requests and reports what was downloaded
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const server = createServer((req, res) => {
	const url = new URL(req.url, "http://localhost");
	const file = path.join(webDir, url.pathname === "/" ? "test/page.html" : url.pathname);
	if (!file.startsWith(webDir) || !existsSync(file)) {
		res.writeHead(404).end();
		return;
	}
	res.writeHead(200, { "Content-Type": file.endsWith(".js") ? "text/javascript" : "text/html" });
	res.end(readFileSync(file));
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));

const browser = await chromium.launch({
	executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
	headless: true,
});
const page = await browser.newPage();
const requests = [];
page.on("requestfinished", async request => {
	const url = new URL(request.url());
	if (url.hostname === "127.0.0.1") {
		return;
	}
	const sizes = await request.sizes();
	requests.push({ host: url.hostname, path: decodeURIComponent(url.pathname), bytes: sizes.responseBodySize + sizes.responseHeadersSize });
});
const failed = [];
page.on("requestfailed", request => failed.push(`${request.url()}: ${request.failure()?.errorText}`));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction(() => window.generator);

const answers = {
	cli: false,
	target: "zip",
	adapterName: "web-test",
	title: "Created in the browser",
	description: "An adapter that was created by create-adapter running in the browser",
	startMode: "daemon",
	features: ["adapter"],
	connectionIndicator: "no",
	connectionType: "local",
	dataSource: "push",
	adminFeatures: [],
	type: "general",
	language: "TypeScript",
	adminUi: "react",
	tabReact: "no",
	releaseScript: "yes",
	tools: ["ESLint", "type checking"],
	eslintConfig: "official",
	indentation: "Tab",
	quotes: "single",
	authorName: "Test Author",
	authorGithub: "test-author",
	authorEmail: "test@example.com",
	gitRemoteProtocol: "HTTPS",
	dependabot: "yes",
	gitCommit: "no",
	defaultBranch: "main",
	license: "MIT License",
	licenseInformation: { type: "free" },
	adapterSettings: [
		{ key: "pollInterval", inputType: "number", label: "Poll interval in seconds", defaultValue: 60 },
		{ key: "deviceAddress", inputType: "text", label: "Address of the device", defaultValue: "" },
	],
};

const started = Date.now();
const result = await page.evaluate(async answers => {
	const files = await window.generator.createAdapter(answers);
	const zip = window.generator.zipFiles(files);
	const de = files.find(f => f.name.endsWith("i18n/de.json") || f.name.endsWith("i18n/de/translations.json"));
	const ioPackage = JSON.parse(files.find(f => f.name === "io-package.json").content);
	const pkg = JSON.parse(files.find(f => f.name === "package.json").content);
	return {
		files: files.length,
		zipBytes: zip.length,
		deFile: de?.name,
		de: de?.content,
		titleLang: ioPackage.common.titleLang,
		news: ioPackage.common.news,
		dependencies: { ...pkg.dependencies, ...pkg.devDependencies },
	};
}, answers);
const seconds = (Date.now() - started) / 1000;
await browser.close();
server.close();

console.log(`${result.files} files, zip ${(result.zipBytes / 1024).toFixed(0)} KB, ${seconds.toFixed(1)} s`);
console.log(`titleLang: ${JSON.stringify(result.titleLang)}`);
console.log(`${result.deFile}: ${result.de}`);
console.log(`dependencies: ${JSON.stringify(result.dependencies)}`);
const byHost = {};
for (const r of requests) {
	byHost[r.host] ??= { count: 0, bytes: 0 };
	byHost[r.host].count++;
	byHost[r.host].bytes += r.bytes;
}
for (const [host, { count, bytes }] of Object.entries(byHost)) {
	console.log(`${host}: ${count} requests, ${(bytes / 1024).toFixed(0)} KB transferred`);
}
const biggest = requests.filter(r => r.host === "registry.npmjs.org").sort((a, b) => b.bytes - a.bytes).slice(0, 5);
console.log(`biggest npm answers: ${biggest.map(r => `${r.path} ${(r.bytes / 1024).toFixed(0)} KB`).join(", ")}`);
if (failed.length) {
	console.log(`failed requests:\n  ${failed.join("\n  ")}`);
}
