import * as JSON5 from "json5";
import type { TemplateFunction } from "../../src/lib/createAdapter";
import { fetchPackageReferences } from "../../src/lib/packageVersions";
import { hasVisWidgets } from "../../src/lib/visWidgets";

const templateFunction: TemplateFunction = async answers => {
	if (!hasVisWidgets(answers)) {
		return;
	}

	const useESLint = !!answers.tools?.includes("ESLint");

	// The same packages as in https://github.com/ioBroker/ioBroker.vis-2-widgets-react-template
	const dependencies = [
		// Peer dependencies of @mui/material, the build fails without them. vis-2 shares @emotion/react
		"@emotion/react",
		"@emotion/styled",
		"@iobroker/gui-components",
		"@iobroker/types-vis-2",
		"@module-federation/vite",
		"@mui/icons-material",
		"@mui/material",
		"@vitejs/plugin-react",
		"react",
		"react-dom",
		"typescript",
		"vite",
		"vite-plugin-commonjs",
	];
	const devDependencies = useESLint ? ["@iobroker/eslint-config"] : [];

	// typescript-eslint (used by @iobroker/eslint-config) limits the version of TypeScript
	const versions = await fetchPackageReferences([...dependencies, ...devDependencies], ["@typescript-eslint/parser"]);
	const getVersions = (packages: string[]): string =>
		JSON.stringify(Object.fromEntries(packages.sort().map(name => [name, versions[name]])));

	const scripts: Record<string, string> = {
		// Starts a development server, which uses the vis-2 instance at http://localhost:8082
		start: "vite --port 4173 --strictPort",
		build: "tsc && vite build",
		...(useESLint ? { lint: "eslint -c eslint.config.mjs" } : {}),
	};

	const template = `
{
	"name": "iobroker.${answers.adapterName.toLowerCase()}-widgets",
	"private": true,
	"version": "0.0.1",
	"type": "module",
	"dependencies": ${getVersions(dependencies)},
	${devDependencies.length ? `"devDependencies": ${getVersions(devDependencies)},` : ""}
	"scripts": ${JSON.stringify(scripts)},
}`;
	return JSON.stringify(JSON5.parse(template), null, 2);
};

// package.json is always formatted with 2 spaces
templateFunction.noReformat = true;
export = templateFunction;
