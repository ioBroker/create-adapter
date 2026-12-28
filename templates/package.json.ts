import * as JSON5 from "json5";
import { licenses } from "../src/lib/core/licenses";
import { getDefaultAnswer } from "../src/lib/core/questions";
import type { TemplateFunction } from "../src/lib/createAdapter";
import { fetchPackageReferenceVersion, getPackageName } from "../src/lib/packageVersions";
import { RECOMMENDED_NODE_VERSION_FALLBACK } from "../src/lib/constants";
import { getReactAdmin } from "../src/lib/guiProjects";

/**
 * Returns the keywords for package.json. The ioBroker repository checker expects the keyword "ioBroker".
 *
 * @param keywords The keywords the user entered
 */
function getPackageKeywords(keywords: string[]): string[] {
	return ["ioBroker", ...keywords.filter(keyword => keyword.toLowerCase() !== "iobroker")];
}

const templateFunction: TemplateFunction = async answers => {
	// Limit package version downloads to 10 simultaneous connections
	const pLimit = await import("p-limit");
	const downloadLimiter = pLimit.default(10);

	const isAdapter = answers.features.indexOf("adapter") > -1;
	const isWidget = answers.features.indexOf("vis") > -1;
	const useTypeScript = answers.language === "TypeScript";
	const useTSWithoutBuild = answers.language === "TypeScript (without build)";
	const useTypeChecking =
		useTypeScript || useTSWithoutBuild || (answers.tools && answers.tools.indexOf("type checking") > -1);
	// The React admin UI is a separate project in src-admin with its own package.json
	const useReact = getReactAdmin(answers).any;
	const useESLint = answers.tools && answers.tools.indexOf("ESLint") > -1;
	const useOfficialESLintConfig = useESLint && answers.eslintConfig === "official";
	const usePrettier = answers.tools && answers.tools.indexOf("Prettier") > -1;
	const useNyc = answers.tools && answers.tools.indexOf("code coverage") > -1;
	const useReleaseScript = answers.releaseScript === "yes";
	const useDevServerLocal = answers.devServer === "local";

	const minNodeVersion = answers.nodeVersion ?? RECOMMENDED_NODE_VERSION_FALLBACK;

	const dependencyPromises = [...(isAdapter ? ["@iobroker/adapter-core"] : [])]
		.sort()
		.map(dep => async () => `"${dep}": "${await fetchPackageReferenceVersion(dep)}"`)
		.map(task => downloadLimiter(task));
	const dependencies = await Promise.all(dependencyPromises);

	const devDependencyPromises = [
		...[
			// testing and translations are always required
			"@iobroker/testing",
			"@iobroker/adapter-dev",
		],
		...(isAdapter
			? [
					// Testing dependencies are now included in @iobroker/testing 5.2.x
				]
			: []),
		...(isAdapter && useTypeChecking
			? [
					// Type definitions for testing dependencies are now included in @iobroker/testing 5.2.x
					// Recommended tsconfig for the minimum supported Node.js version
					`@tsconfig/node${minNodeVersion}`,
					// and NodeJS typings
					`@types/node@${minNodeVersion}`,
				]
			: []),
		...(useTypeChecking ? ["typescript@~5.9"] : []),
		...(useTypeScript
			? [
					// enhance testing through TS tools
					"source-map-support",
					"ts-node",
				]
			: []),
		...(useTSWithoutBuild
			? [
					// enhance testing through TS tools
					"source-map-support",
					"ts-node",
				]
			: []),
		...(useOfficialESLintConfig
			? [
					// Use the official ioBroker ESLint config
					"@iobroker/eslint-config",
				]
			: []),
		...(useESLint && !useOfficialESLintConfig
			? [
					// Upgrade to ESLint 9 for custom configuration
					"eslint@^9",
					"@eslint/js@^9",
				]
			: []),
		...(useESLint && !useOfficialESLintConfig && useTypeScript
			? ["@typescript-eslint/eslint-plugin@^8", "@typescript-eslint/parser@^8"]
			: []),
		...(useESLint && !useOfficialESLintConfig && usePrettier
			? ["eslint-config-prettier", "eslint-plugin-prettier", "prettier"]
			: []),
		...(useNyc ? ["nyc"] : []),
		...(useReleaseScript
			? [
					"@alcalzone/release-script",
					"@alcalzone/release-script-plugin-iobroker",
					"@alcalzone/release-script-plugin-license",
					"@alcalzone/release-script-plugin-manual-review",
				]
			: []),
		...(useDevServerLocal ? ["@iobroker/dev-server"] : []),
		...(isWidget || useReact
			? [
					// Build the React projects (src-admin, src-widgets) with tasks.ts
					"@iobroker/build-tools",
					"tsx",
				]
			: []),
	]
		.sort()
		.map(dep => async () => `"${getPackageName(dep)}": "${await fetchPackageReferenceVersion(dep)}"`)
		.map(task => downloadLimiter(task));
	const devDependencies = await Promise.all(devDependencyPromises);

	// Add ioBroker types using npm alias to make IDE treat it like @types package
	if (isAdapter && useTypeChecking) {
		const iobrokerTypesVersion = await fetchPackageReferenceVersion("@iobroker/types");
		devDependencies.push(`"@types/iobroker": "npm:@iobroker/types@${iobrokerTypesVersion}"`);
	}

	// Sort dependencies alphabetically, with @-scoped packages first
	devDependencies.sort((a, b) => {
		const aName = a.match(/"([^"]+)":/)?.[1] || "";
		const bName = b.match(/"([^"]+)":/)?.[1] || "";
		const aIsScoped = aName.startsWith("@");
		const bIsScoped = bName.startsWith("@");

		if (aIsScoped && !bIsScoped) return -1;
		if (!aIsScoped && bIsScoped) return 1;
		return aName.localeCompare(bName);
	});

	const gitUrl =
		answers.gitRemoteProtocol === "HTTPS"
			? `https://github.com/${answers.authorGithub}/ioBroker.${answers.adapterName}.git`
			: `git@github.com:${answers.authorGithub}/ioBroker.${answers.adapterName}.git`;

	// Generate whitelist for package files
	const packageFiles = [
		"LICENSE",
		"io-package.json",
		// We currently don't have web templates, but users might want to add them
		"www/",
		...(isAdapter ? (useTypeScript ? ["build/"] : useTSWithoutBuild ? ["src/"] : ["main.js", "lib/"]) : []),
		...(isAdapter
			? [
					// Web files in the admin root and all subdirectories except src/
					"admin{,/!(src)/**}/*.{html,css,png,svg,jpg,js}",
					// JSON files, but not tsconfig.*.json or .eslintrc.json
					"admin{,/!(src)/**}/!(tsconfig|tsconfig.*|.eslintrc).{json,json5}",
				]
			: []),
		// The built admin UI
		...(useReact ? ["admin/assets/"] : []),
		// The built vis-2 widgets
		...(isWidget ? ["widgets/"] : []),
	].sort((a, b) => {
		// Put directories on top
		const isDirA = a.includes("/");
		const isDirB = b.includes("/");
		if (isDirA && !isDirB) {
			return -1;
		}
		if (isDirB && !isDirA) {
			return 1;
		}
		return a.localeCompare(b);
	});

	const npmScripts: Record<string, string> = {};
	if (isAdapter) {
		if (useTSWithoutBuild) {
			// TS-only mode: no build, just type checking
			npmScripts.check = "tsc --noEmit";
		} else if (useTypeScript) {
			// clean-dir comes with @iobroker/adapter-dev
			npmScripts.prebuild = "clean-dir build";
			npmScripts.build = "build-adapter ts";
			npmScripts.watch = "build-adapter ts --watch";
			npmScripts["prebuild:ts"] = "clean-dir build";
			npmScripts["build:ts"] = "build-adapter ts";
			npmScripts["watch:ts"] = "build-adapter ts --watch";
		}

		// The unit tests are called test:unit, because ioBroker/testing-action-adapter runs only this script in CI.
		// The glob is quoted, so mocha expands it and not the shell (sh does not know ** and would skip src/*.test.ts)
		if (useTypeScript || useTSWithoutBuild) {
			npmScripts["test:unit"] = `mocha --config test/mocharc.custom.json "src/**/*.test.ts"`;
		} else {
			// src-admin and src-widgets contain their own node_modules with the tests of some packages
			const testJsExcludes = [
				"node_modules",
				"test",
				...(useReact ? ["src-admin"] : []),
				...(isWidget ? ["src-widgets"] : []),
			].join("|");
			npmScripts["test:unit"] =
				`mocha --config test/mocharc.custom.json "{!(${testJsExcludes})/**/*.test.js,*.test.js,test/**/test!(PackageFiles|Startup).js}"`;
		}
		npmScripts["test:package"] = "mocha test/package --exit";
		npmScripts["test:integration"] = "mocha test/integration --exit";
		npmScripts.test = "npm run test:unit && npm run test:package";

		if (useTypeChecking && !useTSWithoutBuild) {
			// The admin UI in src-admin is checked by its own build
			npmScripts.check = `tsc --noEmit${useTypeScript ? "" : " -p tsconfig.check.json"}`;
		}
		if (useNyc && (useTypeScript || useTSWithoutBuild)) {
			npmScripts.coverage = "nyc npm run test:unit";
		}
		if (useESLint) {
			// Both official and custom configs now use ESLint 9 flat config format
			npmScripts.lint = "eslint -c eslint.config.mjs .";
		}
	} else if (isWidget) {
		npmScripts["test:package"] = "mocha test/package --exit";
		npmScripts.test = "npm run test:package";
	}
	if (useReact) {
		// Build the admin UI in src-admin/ into admin/
		npmScripts["build:react"] = "tsx tasks.ts --react";
		// Build the admin UI on every change directly into admin/, e.g. for the dev-server
		npmScripts["watch:react"] = "npm --prefix src-admin run watch";
		npmScripts.build = npmScripts.build ? `${npmScripts.build} && npm run build:react` : "npm run build:react";
		if (useESLint) {
			npmScripts["lint:react"] = "npm --prefix src-admin run lint";
		}
	}
	if (isWidget) {
		// Build the vis-2 widgets in src-widgets/ into widgets/
		npmScripts["build:widgets"] = "tsx tasks.ts --widgets";
		npmScripts.build = npmScripts.build ? `${npmScripts.build} && npm run build:widgets` : "npm run build:widgets";
		if (useESLint) {
			npmScripts["lint:widgets"] = "npm --prefix src-widgets run lint";
		}
	}
	npmScripts.translate = "translate-adapter";
	if (useReleaseScript) {
		npmScripts.release = "release-script";
	}
	if (useDevServerLocal) {
		npmScripts["dev-server"] = "dev-server";
	}

	// Always include contributors section as an array
	const allContributors = [];

	// Add contributors if specified
	if (answers.contributors && answers.contributors.length) {
		for (const contributorName of answers.contributors) {
			allContributors.push({ name: contributorName });
		}
	}

	const template = `
{
	"name": "iobroker.${answers.adapterName.toLowerCase()}",
	"version": "0.0.1",
	"description": "${answers.description || answers.adapterName}",
	"author": {
		"name": "${answers.authorName}",
		"email": "${answers.authorEmail}",
	},
	"contributors": ${JSON.stringify(allContributors)},
	"homepage": "https://github.com/${answers.authorGithub}/ioBroker.${answers.adapterName}",
	"license": "${licenses[answers.license!].id}",
	"keywords": ${JSON.stringify(getPackageKeywords(answers.keywords || getDefaultAnswer("keywords") || []))},
	"repository": {
		"type": "git",
		"url": "${gitUrl}",
	},
	"engines": {
		"node": ">= ${minNodeVersion}"
	},
	"dependencies": {${dependencies.join(",")}},
	"devDependencies": {${devDependencies.join(",")}},
	${
		isAdapter
			? `
		"main": "${useTSWithoutBuild ? "src/main.ts" : useTypeScript ? "build/main.js" : "main.js"}",
	`
			: isWidget
				? `
		"main": "widgets/${answers.adapterName}/customWidgets.js",
	`
				: ""
	}
	"files": ${JSON.stringify(packageFiles)},
	"scripts": ${JSON.stringify(npmScripts)},
	${
		useNyc
			? `"nyc": {
		"include": [
			"src/**/*.ts",
		],
		"exclude": [
			"src/**/*.test.ts",
		],
		"extension": [
			".ts",
		],
		"require": [
			"ts-node/register",
		],
		"reporter": [
			"text-summary",
			"html",
		],
		"sourceMap": true,
		"instrument": true,
	},`
			: ""
	}
	"bugs": {
		"url": "https://github.com/${answers.authorGithub}/ioBroker.${answers.adapterName}/issues",
	},
	"readmeFilename": "README.md",
}`;
	return JSON.stringify(JSON5.parse(template), null, 2);
};

// package.json is always formatted with 2 spaces
templateFunction.noReformat = true;
export = templateFunction;
