// Bundles create-adapter (src/ and templates/) for the browser with esbuild
import * as esbuild from "esbuild";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { builtinModules } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rootDir = path.resolve(webDir, "..");
const shim = name => path.join(webDir, "generator/shims", name);
const toPosix = file => file.split(path.sep).join("/");
const creatorVersion = JSON.parse(readFileSync(path.join(rootDir, "package.json"), "utf8")).version;
// With an output directory (the page: public/generator) no source map and no metafile, which are 30 MB
const forPage = !!process.argv[2];
const outDir = forPage ? path.resolve(process.argv[2]) : path.join(webDir, "dist-generator");

/** Path of a file relative to the root of create-adapter, as the bundle sees it, e.g. /templates/admin */
const virtualPath = file => `/${toPosix(path.relative(rootDir, file))}`;

/** All files of templates/ that are not template functions (e.g. *.raw.*, also *.raw.d.ts), plus the default icon */
function collectAssets() {
	const assets = {};
	const add = file => {
		const data = readFileSync(file);
		const isText = !/\.(png|jpe?g|gif|webp|ico)$/i.test(file);
		assets[virtualPath(file)] = isText ? { text: data.toString("utf8") } : { base64: data.toString("base64") };
	};
	const walk = dir => {
		for (const entry of readdirSync(dir)) {
			const file = path.join(dir, entry);
			if (statSync(file).isDirectory()) {
				walk(file);
			} else if (!file.endsWith(".ts") || /\.raw\./.test(path.basename(file))) {
				add(file);
			}
		}
	};
	walk(path.join(rootDir, "templates"));
	add(path.join(rootDir, "adapter-creator.png"));
	return assets;
}

const nodeShims = {
	fs: shim("fs.ts"),
	"fs-extra": shim("fs.ts"),
	"fs/promises": shim("fs.ts"),
	os: shim("node.ts"),
	url: shim("node.ts"),
	child_process: shim("node.ts"),
	path: path.join(webDir, "node_modules/path-browserify/index.js"),
	buffer: path.join(webDir, "node_modules/buffer/index.js"),
	prettier: shim("prettier.ts"),
	// The universal build of ESLint has no Node.js dependencies
	eslint: path.join(rootDir, "node_modules/eslint/lib/universal.js"),
};

/** @type {esbuild.Plugin} */
const browserPlugin = {
	name: "create-adapter-browser",
	setup(build) {
		build.onResolve({ filter: /^virtual:template-assets$/ }, () => ({ path: "assets", namespace: "assets" }));
		build.onLoad({ filter: /.*/, namespace: "assets" }, () => ({
			contents: `export default ${JSON.stringify(collectAssets())};`,
			loader: "js",
		}));

		// Node.js modules: our shims or empty modules
		build.onResolve({ filter: /.*/ }, args => {
			const name = args.path.replace(/^node:/, "");
			if (name in nodeShims) {
				return { path: nodeShims[name] };
			}
			if (builtinModules.includes(name) || builtinModules.includes(name.split("/")[0])) {
				return { path: name, namespace: "empty" };
			}
			// DeepL and Google v3 need API keys and Node.js libraries
			if (/[\\/]adapter-dev[\\/]build[\\/]translators$/.test(args.resolveDir)) {
				if (args.path === "./deepl-translator" || args.path === "./google-v3-translator") {
					return { path: shim("unavailable-translator.ts") };
				}
			}
			return undefined;
		});
		build.onLoad({ filter: /.*/, namespace: "empty" }, () => ({ contents: "module.exports = {};", loader: "js" }));

		// The legacy Google Translate endpoint must be called with https from a https page
		build.onLoad({ filter: /[\\/]adapter-dev[\\/]build[\\/]translators[\\/]legacy-translator\.js$/ }, args => ({
			contents: readFileSync(args.path, "utf8").replace("http://translate.googleapis.com", "https://translate.googleapis.com"),
			loader: "js",
		}));

		// __dirname of the templates and of src/: their path relative to the root of create-adapter
		build.onLoad({ filter: /\.ts$/ }, args => {
			const file = args.path;
			if (!file.startsWith(path.join(rootDir, "src")) && !file.startsWith(path.join(rootDir, "templates"))) {
				return undefined;
			}
			let contents = readFileSync(file, "utf8");
			// getOwnVersion() reads package.json with a variable path, which cannot be bundled
			if (file === path.join(rootDir, "src/lib/tools.ts")) {
				const versionLookup = "return require(jsonPath).version;";
				if (!contents.includes(versionLookup)) {
					throw new Error(`getOwnVersion() in ${file} changed, adapt the generator build`);
				}
				contents = contents.replace(versionLookup, `return ${JSON.stringify(creatorVersion)};`);
			}
			if (/\b__(dirname|filename)\b/.test(contents)) {
				contents =
					`var __dirname = ${JSON.stringify(virtualPath(path.dirname(file)))};` +
					`var __filename = ${JSON.stringify(virtualPath(file))};\n${contents}`;
			}
			return { contents, loader: "ts" };
		});
	},
};

const result = await esbuild.build({
	entryPoints: { generator: path.join(webDir, "generator/entry.ts") },
	bundle: true,
	format: "esm",
	platform: "browser",
	target: "es2022",
	outdir: outDir,
	minify: true,
	sourcemap: !forPage,
	metafile: true,
	inject: [shim("globals.ts")],
	define: { global: "globalThis" },
	// "main" before "module": packages loaded with require() (e.g. esquery by ESLint) must not get their ESM build
	mainFields: ["browser", "main", "module"],
	plugins: [browserPlugin],
	logLevel: "warning",
	legalComments: "external",
});

await mkdir(outDir, { recursive: true });
if (!forPage) {
	await writeFile(path.join(outDir, "meta.json"), JSON.stringify(result.metafile));
}
for (const [file, info] of Object.entries(result.metafile.outputs)) {
	if (file.endsWith(".js")) {
		console.log(`${path.relative(webDir, file)}: ${(info.bytes / 1024 / 1024).toFixed(2)} MB`);
	}
}
