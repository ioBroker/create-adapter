import * as JSON5 from "json5";
import type { TemplateFunction } from "../../src/lib/createAdapter";
import { fetchPackageReferenceVersion, getPackageName } from "../../src/lib/packageVersions";
import { hasVisWidgets } from "../../src/lib/visWidgets";

const templateFunction: TemplateFunction = async answers => {
	if (!hasVisWidgets(answers)) {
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

	// The same packages as in https://github.com/ioBroker/ioBroker.vis-2-widgets-react-template
	const dependencies = await fetchVersions([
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
		// typescript-eslint (used by @iobroker/eslint-config) supports TypeScript up to 6.0
		"typescript@~6.0",
		"vite",
		"vite-plugin-commonjs",
	]);
	const devDependencies = useESLint ? await fetchVersions(["@iobroker/eslint-config"]) : [];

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
	"dependencies": {${dependencies.join(",")}},
	${devDependencies.length ? `"devDependencies": {${devDependencies.join(",")}},` : ""}
	"scripts": ${JSON.stringify(scripts)},
}`;
	return JSON.stringify(JSON5.parse(template), null, 2);
};

// package.json is always formatted with 2 spaces
templateFunction.noReformat = true;
export = templateFunction;
