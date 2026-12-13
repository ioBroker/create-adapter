import type { TemplateFunction } from "../src/lib/createAdapter";
import { formatVisWidgetSource, hasVisWidgets } from "../src/lib/visWidgets";

const templateFunction: TemplateFunction = async answers => {
	if (!hasVisWidgets(answers)) {
		return;
	}

	const template = `
/*!
 * Builds the vis-2 widget set in src-widgets/ and copies the result to widgets/${answers.adapterName}/
 * Executed with tsx, see the script "build:widgets" in package.json
 */
import { existsSync, readFileSync } from "node:fs";
import { buildReact, copyFiles, deleteFoldersRecursive, npmInstall } from "@iobroker/build-tools";

const { name } = JSON.parse(readFileSync(\`\${__dirname}/package.json\`, "utf8")) as { name: string };

/** Name of the adapter without the "iobroker." prefix */
const adapterName = name.replace("iobroker.", "");

/** Folder of the widget project, relative to this file */
const srcDir = "src-widgets/";

/** Builds the widget set and copies it to widgets/<adapterName> */
async function buildWidgets(): Promise<void> {
	const src = \`\${__dirname}/\${srcDir}\`;

	deleteFoldersRecursive(\`\${src}build\`);
	deleteFoldersRecursive(\`\${__dirname}/widgets\`);

	if (!existsSync(\`\${src}node_modules\`)) {
		await npmInstall(src);
	}

	// tsc checks the types first, then vite builds the bundle
	await buildReact(src, { rootDir: __dirname, vite: true, tsc: true });

	// index.html is only used by the development server.
	// The exclusion needs the same base folder as the include pattern, because the part before the first "*" is removed
	copyFiles([\`\${srcDir}build/**/*\`, \`!\${srcDir}build/index.html\`], \`widgets/\${adapterName}\`);
}

buildWidgets().catch((e: unknown) => {
	console.error(\`Cannot build the widgets: \${e instanceof Error ? e.message : String(e)}\`);
	process.exit(1);
});
`;
	return formatVisWidgetSource(template, answers, "ts");
};
// Formatted with the Prettier options of the widget set, which match the root configuration
templateFunction.noReformat = true;
export = templateFunction;
