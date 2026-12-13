import type { TemplateFunction } from "../../src/lib/createAdapter";
import { formatGuiSource } from "../../src/lib/guiProjects";
import { getVisWidgetNames, hasVisWidgets } from "../../src/lib/visWidgets";

const templateFunction: TemplateFunction = async answers => {
	if (!hasVisWidgets(answers)) {
		return;
	}

	const { component, federation } = getVisWidgetNames(answers);

	const template = `
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import commonjs from "vite-plugin-commonjs";
import { federation } from "@module-federation/vite";
import { moduleFederationShared } from "@iobroker/types-vis-2/modulefederation.vis.config";
import { readFileSync } from "node:fs";

const pack = JSON.parse(readFileSync("./package.json").toString());

export default defineConfig({
	plugins: [
		federation({
			manifest: true,
			// Must be the same as the key and "name" in "common.visWidgets" of io-package.json
			name: "${federation}",
			filename: "customWidgets.js",
			exposes: {
				// List of all widgets in this set
				"./${component}": "./src/${component}",
				"./translations": "./src/translations",
			},
			remotes: {},
			shared: moduleFederationShared(pack),
			dts: false,
		}),
		react(),
		commonjs(),
	],
	// The development server (npm run start) uses the vis-2 instance at http://localhost:8082
	server: {
		port: 3000,
		proxy: {
			"/_socket": "http://localhost:8082",
			"/vis.0": "http://localhost:8082",
			"/adapter": "http://localhost:8082",
			"/habpanel": "http://localhost:8082",
			"/vis": "http://localhost:8082",
			"/widgets": "http://localhost:8082/vis",
			"/widgets.html": "http://localhost:8082/vis",
			"/web": "http://localhost:8082",
			"/state": "http://localhost:8082",
		},
	},
	base: "./",
	resolve: {
		tsconfigPaths: true,
		// Same set as the shared modules above: the fallback copies inside the bundle must be unique too
		dedupe: ["react", "react-dom"],
	},
	build: {
		target: "chrome89",
		outDir: "./build",
		// The fallback copy of @mui/material is bigger than 500 kB, but it is only loaded if vis-2 cannot provide its own
		chunkSizeWarningLimit: 1000,
	},
});
`;
	return formatGuiSource(template, answers, "ts");
};
// Formatted with the Prettier options of the widget set
templateFunction.noReformat = true;
export = templateFunction;
