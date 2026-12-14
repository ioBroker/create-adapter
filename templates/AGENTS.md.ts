import type { TemplateFunction } from "../src/lib/createAdapter";
import { readFile } from "../src/lib/createAdapter";
import { renderConditionalBlocks } from "../src/lib/conditionalBlocks";
import { RECOMMENDED_NODE_VERSION_FALLBACK } from "../src/lib/constants";
import { getReactAdmin } from "../src/lib/guiProjects";
import { hasVisWidgets } from "../src/lib/visWidgets";

const templateFunction: TemplateFunction = async answers => {
	const isAdapter = answers.features.includes("adapter");
	const isWidget = hasVisWidgets(answers);
	const useTypeScript = answers.language === "TypeScript";
	const useTSWithoutBuild = answers.language === "TypeScript (without build)";
	const useTypeChecking = useTypeScript || useTSWithoutBuild || !!answers.tools?.includes("type checking");
	const useESLint = !!answers.tools?.includes("ESLint");
	const reactAdmin = getReactAdmin(answers);
	const useJsonConfig = isAdapter && answers.adminUi === "json";
	const useHtmlAdmin = isAdapter && answers.adminUi === "html";

	const conditions: Record<string, boolean> = {
		adapter: isAdapter,
		widgets: isWidget,
		widgetsOnly: isWidget && !isAdapter,
		typescript: isAdapter && useTypeScript,
		typescriptWithoutBuild: isAdapter && useTSWithoutBuild,
		typescriptAny: useTypeScript || useTSWithoutBuild,
		javascript: isAdapter && !useTypeScript && !useTSWithoutBuild,
		typeChecking: useTypeChecking,
		jsonConfig: useJsonConfig,
		htmlAdmin: useHtmlAdmin,
		wordsJs: answers.i18n !== "JSON",
		reactAdmin: reactAdmin.any,
		reactSettings: reactAdmin.settings,
		reactTab: reactAdmin.tab,
		anyAdminUi: useJsonConfig || useHtmlAdmin || reactAdmin.any,
		build: (isAdapter && useTypeScript) || reactAdmin.any || isWidget,
		check: isAdapter && useTypeChecking,
		eslintRoot: isAdapter && useESLint,
		eslintReact: reactAdmin.any && useESLint,
		eslintWidgets: isWidget && useESLint,
		officialEslint: answers.eslintConfig !== "custom",
		prettier: !!answers.tools?.includes("Prettier"),
		releaseScript: answers.releaseScript === "yes",
		devServerLocal: answers.devServer === "local",
		devServerGlobal: answers.devServer === "global",
		connectionIndicator: answers.connectionIndicator === "yes",
		schedule: answers.startMode === "schedule",
	};

	const configTypesFolder = useTypeScript || useTSWithoutBuild ? "src/lib" : "lib";
	const variables: Record<string, string> = {
		adapterName: answers.adapterName,
		authorGithub: answers.authorGithub,
		mainFile: useTypeScript || useTSWithoutBuild ? "src/main.ts" : "main.js",
		configTypes: `${configTypesFolder}/adapter-config.d.ts`,
		minNodeVersion: answers.nodeVersion ?? RECOMMENDED_NODE_VERSION_FALLBACK,
	};

	const text = (await readFile("AGENTS.raw.md", __dirname)) as string;
	const rendered = renderConditionalBlocks(text.replace(/\r\n/g, "\n"), conditions)
		.replace(/\{\{(\w+)\}\}/g, (placeholder, name: string) => {
			if (!(name in variables)) {
				throw new Error(`Unknown placeholder ${placeholder} in AGENTS.md`);
			}
			return variables[name];
		})
		// Removed blocks must not leave more than one empty line behind
		.replace(/\n{3,}/g, "\n\n")
		.trim();
	return `${rendered}\n`;
};

// The Markdown is formatted by hand
templateFunction.noReformat = true;
export = templateFunction;
