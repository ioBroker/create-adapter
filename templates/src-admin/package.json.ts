import * as JSON5 from "json5";
import type { TemplateFunction } from "../../src/lib/createAdapter";
import { getReactAdmin } from "../../src/lib/guiProjects";
import { fetchPackageReferences } from "../../src/lib/packageVersions";

const templateFunction: TemplateFunction = async answers => {
	const reactAdmin = getReactAdmin(answers);
	if (!reactAdmin.any) {
		return;
	}

	const useESLint = !!answers.tools?.includes("ESLint");

	// The packages recommended by @iobroker/gui-components, which requires React 19 and MUI 9
	const dependencies = [
		"@emotion/react",
		"@emotion/styled",
		"@iobroker/gui-components",
		"@mui/icons-material",
		"@mui/material",
		"react",
		"react-dom",
	];
	const devDependencies = [
		// Global typings of ioBroker, e.g. ioBroker.Languages
		"@iobroker/types",
		"@types/react",
		"@types/react-dom",
		"@vitejs/plugin-react",
		// Checks the types before the build, is also used by the editor and the linter
		"typescript",
		"vite",
		...(useESLint ? ["@iobroker/eslint-config"] : []),
	];

	// typescript-eslint (used by @iobroker/eslint-config) limits the version of TypeScript
	const versions = await fetchPackageReferences([...dependencies, ...devDependencies], ["@typescript-eslint/parser"]);
	const getVersions = (packages: string[]): string =>
		JSON.stringify(Object.fromEntries(packages.sort().map(name => [name, versions[name]])));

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
	"dependencies": ${getVersions(dependencies)},
	"devDependencies": ${getVersions(devDependencies)},
	"scripts": ${JSON.stringify(scripts)},
}`;
	return JSON.stringify(JSON5.parse(template), null, 2);
};

// package.json is always formatted with 2 spaces
templateFunction.noReformat = true;
export = templateFunction;
