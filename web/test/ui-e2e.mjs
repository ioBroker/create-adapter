// End-to-end test of the built page (dist/): answers in the wizard, "Create", check the downloaded zip.
// Run "npm run build" first. Google Translate is replaced by "[<language>] <text>", so the test does not depend on it;
// with --real-translations the texts are really translated.
import { unzipSync, strFromU8 } from "fflate";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { findChrome } from "./chrome.mjs";

const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(webDir, "dist");
const outDir = path.join(webDir, "test/out");
mkdirSync(outDir, { recursive: true });
const realTranslations = process.argv.includes("--real-translations");

// Serve dist/ below a sub path, as GitHub Pages does for https://iobroker.github.io/create-adapter/
const base = "/create-adapter/";
const types = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".ico": "image/x-icon" };
const server = createServer((req, res) => {
	const url = new URL(req.url, "http://localhost");
	if (!url.pathname.startsWith(base)) {
		res.writeHead(404).end();
		return;
	}
	const relative = url.pathname.slice(base.length) || "index.html";
	const file = path.join(distDir, relative);
	if (!file.startsWith(distDir) || !existsSync(file)) {
		res.writeHead(404).end();
		return;
	}
	res.writeHead(200, { "Content-Type": types[path.extname(file)] ?? "application/octet-stream" });
	res.end(readFileSync(file));
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const pageUrl = `http://127.0.0.1:${server.address().port}${base}`;

const answers = {
	adapterName: "browser-made",
	title: "Made in the browser",
	description: "Created by the web version of create-adapter",
	features: ["adapter"],
	type: "general",
	connectionType: "local",
	dataSource: "poll",
	connectionIndicator: "yes",
	language: "TypeScript",
	adminUi: "react",
	authorName: "Test Author",
	authorGithub: "test-author",
	authorEmail: "test@example.com",
	license: "MIT License",
	licenseInformation: { type: "free" },
	adapterSettings: [
		{ key: "pollInterval", inputType: "number", label: "Poll interval in seconds", defaultValue: 60 },
		{ key: "host", inputType: "text", label: "Host name of the device", defaultValue: "" },
	],
};

const browser = await chromium.launch({
	executablePath: findChrome(),
	headless: true,
});
const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } });
await context.addInitScript(stored => {
	if (!sessionStorage.getItem("seeded")) {
		localStorage.setItem("adapter-creator-answers-v4", JSON.stringify(stored));
		sessionStorage.setItem("seeded", "1");
	}
}, answers);
if (!realTranslations) {
	// Answer like the endpoint of Google Translate that create-adapter uses
	await context.route("https://translate.googleapis.com/**", route => {
		const url = new URL(route.request().url());
		const text = url.searchParams.get("q");
		return route.fulfill({
			contentType: "application/json",
			headers: { "Access-Control-Allow-Origin": "*" },
			body: JSON.stringify([[[`[${url.searchParams.get("tl")}] ${text}`, text]]]),
		});
	});
}
const page = await context.newPage();
const consoleErrors = [];
page.on("pageerror", e => consoleErrors.push(e.message));
page.on("console", msg => msg.type() === "error" && consoleErrors.push(`${msg.text()} ${msg.location().url}`));
const loaded = [];
page.on("requestfinished", request => loaded.push(new URL(request.url()).pathname));

await page.goto(pageUrl);
const createButton = page.getByRole("button", { name: /^Create ioBroker\.browser-made\.zip$/ });
// Go through the steps like a user, the answers are already filled in
for (let step = 0; step < 10 && !(await createButton.isVisible()); step++) {
	await page.getByRole("button", { name: "Next" }).click();
}
try {
	await createButton.waitFor({ timeout: 10_000 });
} catch (e) {
	await page.screenshot({ path: path.join(outDir, "ui-stuck.png"), fullPage: true });
	const messages = await page.locator(".Mui-error, [role=alert]").allInnerTexts();
	console.log(`The Create button did not appear (screenshot: test/out/ui-stuck.png):\n  ${messages.join("\n  ")}`);
	await browser.close();
	server.close();
	throw e;
}
const started = Date.now();
const [download] = await Promise.all([page.waitForEvent("download", { timeout: 120_000 }), createButton.click()]);
const seconds = (Date.now() - started) / 1000;
const zipFile = path.join(outDir, download.suggestedFilename());
await download.saveAs(zipFile);
await page.getByText("ioBroker.browser-made.zip was downloaded").waitFor();
await page.screenshot({ path: path.join(outDir, "ui-success.png"), fullPage: false });
await browser.close();
server.close();

const files = unzipSync(readFileSync(zipFile));
const names = Object.keys(files).sort();
const ioPackage = JSON.parse(strFromU8(files["io-package.json"]));
const de = JSON.parse(strFromU8(files["src-admin/src/i18n/de.json"]));
console.log(`downloaded ${download.suggestedFilename()} after ${seconds.toFixed(1)} s: ${names.length} files`);
console.log(`generator loaded from: ${loaded.filter(p => p.includes("/generator/")).join(", ")}`);
console.log(`io-package.json: name=${ioPackage.common.name}, title de="${ioPackage.common.titleLang.de}", native=${JSON.stringify(ioPackage.native)}`);
console.log(`src-admin/src/i18n/de.json: ${JSON.stringify(de)}`);
console.log(`has src/main.ts: ${names.includes("src/main.ts")}, src-admin: ${names.filter(n => n.startsWith("src-admin/")).length} files`);
if (consoleErrors.length) {
	console.log(`console errors:\n  ${consoleErrors.join("\n  ")}`);
}

const problems = [];
const check = (ok, message) => ok || problems.push(message);
for (const name of ["package.json", "io-package.json", "README.md", "LICENSE", "src/main.ts", "src-admin/src/App.tsx"]) {
	check(names.includes(name), `${name} is missing`);
}
check(ioPackage.common.name === "browser-made", `io-package.json: common.name is "${ioPackage.common.name}"`);
check(
	JSON.stringify(ioPackage.native) === JSON.stringify({ pollInterval: 60, host: "" }),
	`io-package.json: native is ${JSON.stringify(ioPackage.native)}`,
);
check(
	realTranslations
		? de["Poll interval in seconds"] && de["Poll interval in seconds"] !== "Poll interval in seconds"
		: de["Poll interval in seconds"] === "[de] Poll interval in seconds",
	`src-admin/src/i18n/de.json: "Poll interval in seconds" is ${JSON.stringify(de["Poll interval in seconds"])}`,
);
check(loaded.some(p => p.endsWith("/create-adapter/generator/generator.js")), "the generator was not loaded from below the sub path");
// The only expected error: the wizard asks the npm registry whether the adapter name is taken (404 = free)
const unexpectedErrors = consoleErrors.filter(e => !e.includes("registry.npmjs.org/iobroker.browser-made"));
check(!unexpectedErrors.length, `unexpected errors in the browser console:\n    ${unexpectedErrors.join("\n    ")}`);
if (problems.length) {
	console.log(`FAILED:\n  ${problems.join("\n  ")}`);
	process.exit(1);
}
console.log("OK");
