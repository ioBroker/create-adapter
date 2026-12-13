/*!
 * Builds the React projects of the adapter with vite:
 * - src-widgets: the vis-2 widgets, copied to widgets/test-adapter/
 * "tsx tasks.ts --widgets" builds the vis-2 widgets, see the scripts in package.json
 */
import { existsSync, readFileSync } from "node:fs";
import { buildReact, copyFiles, deleteFoldersRecursive, npmInstall } from "@iobroker/build-tools";

const { name } = JSON.parse(readFileSync(`${__dirname}/package.json`, "utf8")) as { name: string };

/** Name of the adapter without the "iobroker." prefix */
const adapterName = name.replace("iobroker.", "");

/**
 * Installs the dependencies of a React project, if they are missing
 *
 * @param src The folder of the React project
 */
async function installDependencies(src: string): Promise<void> {
	if (!existsSync(`${src}node_modules`)) {
		await npmInstall(src);
	}
}

/** Folder of the vis-2 widgets, relative to this file */
const widgetsSrcDir = "src-widgets/";

/** Builds the widget set and copies it to widgets/<adapterName> */
async function buildWidgets(): Promise<void> {
	const src = `${__dirname}/${widgetsSrcDir}`;

	deleteFoldersRecursive(`${src}build`);
	deleteFoldersRecursive(`${__dirname}/widgets`);

	await installDependencies(src);
	// tsc checks the types first, then vite builds the bundle
	await buildReact(src, { rootDir: __dirname, vite: true, tsc: true });

	// index.html is only used by the development server.
	// The exclusion needs the same base folder as the include pattern, because the part before the first "*" is removed
	copyFiles([`${widgetsSrcDir}build/**/*`, `!${widgetsSrcDir}build/index.html`], `widgets/${adapterName}`);
}

buildWidgets().catch((e: unknown) => {
	console.error(`Cannot build the widgets: ${e instanceof Error ? e.message : String(e)}`);
	process.exit(1);
});
