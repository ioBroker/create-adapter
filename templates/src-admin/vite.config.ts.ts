import type { TemplateFunction } from "../../src/lib/createAdapter";
import { formatGuiSource, getReactAdmin } from "../../src/lib/guiProjects";

const templateFunction: TemplateFunction = async answers => {
	const reactAdmin = getReactAdmin(answers);
	if (!reactAdmin.any) {
		return;
	}

	const pages = [...(reactAdmin.settings ? ["index_m"] : []), ...(reactAdmin.tab ? ["tab_m"] : [])];

	const template = `
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
	// "npm run watch" builds with the mode "watch" directly into the admin directory of the adapter,
	// so the dev-server always shows the current state.
	// "npm run build" in the adapter directory builds into "build" and copies the result to the admin directory.
	const watch = mode === "watch";

	return {
		plugins: [react()],
		// The pages are loaded from the admin directory of the adapter
		base: "./",
		build: {
			outDir: watch ? "../admin" : "build",
			// The admin directory also contains other files, e.g. the icon of the adapter
			emptyOutDir: !watch,
			// The library of ioBroker (@iobroker/gui-components) and MUI are bundled into one big chunk
			chunkSizeWarningLimit: 3000,
			rolldownOptions: {
				// The pages of the admin UI
				input: {${pages.map(page => `\n\t\t\t\t\t${page}: "${page}.html",`).join("")}
				},
				// Without hashes in the file names, every build in the watch mode replaces the files of the previous one
				output: watch
					? {
							entryFileNames: "assets/[name].js",
							chunkFileNames: "assets/[name].js",
							assetFileNames: "assets/[name][extname]",
						}
					: undefined,
			},
		},
		// The development server (npm run start), open e.g. http://localhost:3000/${pages[0]}.html
		server: {
			port: 3000,
		},
	};
});
`;
	return formatGuiSource(template, answers, reactAdmin.typeScript ? "ts" : "js");
};
templateFunction.customPath = answers => `src-admin/vite.config.${getReactAdmin(answers).typeScript ? "ts" : "js"}`;
// Formatted with the Prettier options of the admin UI
templateFunction.noReformat = true;
export = templateFunction;
