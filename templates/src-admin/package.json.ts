import * as JSON5 from "json5";
import type { TemplateFunction } from "../../src/lib/createAdapter";
import { getReactAdmin } from "../../src/lib/guiProjects";
import { fetchPackageReferenceVersion, getPackageName } from "../../src/lib/packageVersions";

const templateFunction: TemplateFunction = async answers => {
	const reactAdmin = getReactAdmin(answers);
	if (!reactAdmin.any) {
		return;
	}

	const useESLint = !!answers.tools?.includes("ESLint");

	// Limit package version downloads to 10 simultaneous connections
	const pLimit = await import("p-limit");
	const downloadLimiter = pLimit.default(10);
	const fetchVersions = (packages: string[]): Promise<string[]> =>
		Promise.all(
			packages
				.sort()
				.map(dep => async () => `"${getPackageName(dep)}": "${await fetchPackageReferenceVersion(dep)}"`)
				.map(task => downloadLimiter(task)),
		);

	// The packages recommended by @iobroker/gui-components, which requires React 19 and MUI 9
	const dependencies = await fetchVersions([
		"@emotion/react",
		"@emotion/styled",
		"@iobroker/gui-components",
		"@mui/icons-material",
		"@mui/material",
		"react",
		"react-dom",
	]);
	const devDependencies = await fetchVersions([
		// Global typings of ioBroker, e.g. ioBroker.Languages
		"@iobroker/types",
		"@types/react",
		"@types/react-dom",
		"@vitejs/plugin-react",
		// Checks the types before the build, is also used by the editor and the linter.
		// typescript-eslint (used by @iobroker/eslint-config) supports TypeScript up to 6.0
		"typescript@~6.0",
		"vite",
		...(useESLint ? ["@iobroker/eslint-config"] : []),
	]);

	const scripts: Record<string, string> = {
		// Starts a development server on port 3000, which uses the admin instance at http://localhost:8081
		start: "vite",
		build: reactAdmin.typeScript ? "tsc && vite build" : "vite build",
		// Builds on every change directly into the admin directory of the adapter, e.g. for the dev-server
		watch: "vite build --watch --mode watch",
		...(useESLint ? { lint: "eslint -c eslint.config.mjs" } : {}),
	};

	const template = `
{
	"name": "iobroker.${answers.adapterName.toLowerCase()}-admin",
	"private": true,
	"version": "0.0.1",
	"type": "module",
	"dependencies": {${dependencies.join(",")}},
	"devDependencies": {${devDependencies.join(",")}},
	"scripts": ${JSON.stringify(scripts)},
}`;
	return JSON.stringify(JSON5.parse(template), null, 2);
};

// package.json is always formatted with 2 spaces
templateFunction.noReformat = true;
export = templateFunction;
