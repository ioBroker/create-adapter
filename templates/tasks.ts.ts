import type { TemplateFunction } from "../src/lib/createAdapter";
import { formatGuiSource, getReactAdmin } from "../src/lib/guiProjects";
import { hasVisWidgets } from "../src/lib/visWidgets";

const templateFunction: TemplateFunction = async answers => {
	const reactAdmin = getReactAdmin(answers);
	const isWidget = hasVisWidgets(answers);
	if (!reactAdmin.any && !isWidget) {
		return;
	}

	const pages = [...(reactAdmin.settings ? ["index_m.html"] : []), ...(reactAdmin.tab ? ["tab_m.html"] : [])];
	const usage = [
		...(reactAdmin.any ? ['"tsx tasks.ts --react" builds the admin UI'] : []),
		...(isWidget ? ['"tsx tasks.ts --widgets" builds the vis-2 widgets'] : []),
		...(reactAdmin.any && isWidget ? ['"tsx tasks.ts" builds both'] : []),
	];

	const buildAdmin = `
/** Folder of the admin UI, relative to this file */
const adminSrcDir = "src-admin/";

/** The pages of the admin UI, which are built into the admin directory */
const adminPages = ${JSON.stringify(pages)};

/** Builds the admin UI and copies it to admin/ */
async function buildAdmin(): Promise<void> {
	const src = \`\${__dirname}/\${adminSrcDir}\`;

	deleteFoldersRecursive(\`\${src}build\`);
	// Delete the files of the previous build. The other files in admin/ (e.g. the icon) are kept
	for (const file of ["assets", ...adminPages]) {
		rmSync(\`\${__dirname}/admin/\${file}\`, { recursive: true, force: true });
	}

	await installDependencies(src);
	${reactAdmin.typeScript ? "// tsc checks the types first, then vite builds the bundle\n\t" : ""}await buildReact(src, { rootDir: __dirname, vite: true${reactAdmin.typeScript ? ", tsc: true" : ""} });
	copyFiles([\`\${adminSrcDir}build/**/*\`], "admin");

	// In the admin, socket.io is loaded directly from the admin instance
	for (const page of adminPages) {
		await patchHtmlFile(\`\${__dirname}/admin/\${page}\`, "../..");
	}
}
`;

	const buildWidgets = `
/** Folder of the vis-2 widgets, relative to this file */
const widgetsSrcDir = "src-widgets/";

/** Builds the widget set and copies it to widgets/<adapterName> */
async function buildWidgets(): Promise<void> {
	const src = \`\${__dirname}/\${widgetsSrcDir}\`;

	deleteFoldersRecursive(\`\${src}build\`);
	deleteFoldersRecursive(\`\${__dirname}/widgets\`);

	await installDependencies(src);
	// tsc checks the types first, then vite builds the bundle
	await buildReact(src, { rootDir: __dirname, vite: true, tsc: true });

	// index.html is only used by the development server.
	// The exclusion needs the same base folder as the include pattern, because the part before the first "*" is removed
	copyFiles([\`\${widgetsSrcDir}build/**/*\`, \`!\${widgetsSrcDir}build/index.html\`], \`widgets/\${adapterName}\`);
}
`;

	const template = `
/*!
 * Builds the React projects of the adapter with vite:${
		reactAdmin.any ? "\n * - src-admin: the admin UI, copied to admin/" : ""
 }${isWidget ? `\n * - src-widgets: the vis-2 widgets, copied to widgets/${answers.adapterName}/` : ""}
 * ${usage.join(",\n * ")}, see the scripts in package.json
 */
import { existsSync${isWidget ? ", readFileSync" : ""}${reactAdmin.any ? ", rmSync" : ""} } from "node:fs";
import { buildReact, copyFiles, deleteFoldersRecursive, npmInstall${reactAdmin.any ? ", patchHtmlFile" : ""} } from "@iobroker/build-tools";
${
	isWidget
		? `
const { name } = JSON.parse(readFileSync(\`\${__dirname}/package.json\`, "utf8")) as { name: string };

/** Name of the adapter without the "iobroker." prefix */
const adapterName = name.replace("iobroker.", "");
`
		: ""
}
/**
 * Installs the dependencies of a React project, if they are missing
 *
 * @param src The folder of the React project
 */
async function installDependencies(src: string): Promise<void> {
	if (!existsSync(\`\${src}node_modules\`)) {
		await npmInstall(src);
	}
}
${reactAdmin.any ? buildAdmin : ""}${isWidget ? buildWidgets : ""}
${
	reactAdmin.any && isWidget
		? `
/** Builds the projects selected on the command line, or all of them */
async function build(): Promise<void> {
	const buildAll = !process.argv.includes("--react") && !process.argv.includes("--widgets");
	if (buildAll || process.argv.includes("--react")) {
		await buildAdmin();
	}
	if (buildAll || process.argv.includes("--widgets")) {
		await buildWidgets();
	}
}
`
		: ""
}
${reactAdmin.any && isWidget ? "build" : reactAdmin.any ? "buildAdmin" : "buildWidgets"}().catch((e: unknown) => {
	console.error(\`Cannot build${reactAdmin.any && isWidget ? "" : reactAdmin.any ? " the admin UI" : " the widgets"}: \${e instanceof Error ? e.message : String(e)}\`);
	process.exit(1);
});
`;
	return formatGuiSource(template, answers, "ts");
};
// Formatted with the Prettier options of the React projects, which match the root configuration
templateFunction.noReformat = true;
export = templateFunction;
