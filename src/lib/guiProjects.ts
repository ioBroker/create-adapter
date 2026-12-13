import * as prettier from "prettier";
import type { Answers } from "./core/questions";
import type { TemplateFunction } from "./createAdapter";

/*
 * Helpers for the separate React projects of an adapter, which are built with Vite:
 * - src-admin: the admin UI (settings page and tab)
 * - src-widgets: the vis-2 widget set
 * Both use React 19, MUI 9 and `@iobroker/eslint-config`, so they share the formatting and the linter configuration.
 */

/** The parts of the React admin UI in src-admin */
export interface ReactAdmin {
	/** The settings page (`adminUi: "react"`), built into admin/index_m.html */
	settings: boolean;
	/** The admin tab (`tabReact: "yes"`), built into admin/tab_m.html */
	tab: boolean;
	/** Whether src-admin exists at all */
	any: boolean;
	/** Whether the sources in src-admin are written in TypeScript */
	typeScript: boolean;
}

/**
 * Returns which parts of the admin UI use React. These are generated as a separate project in src-admin.
 *
 * @param answers The answers provided by the user
 */
export function getReactAdmin(
	answers: Pick<Answers, "features" | "adminUi" | "adminFeatures" | "tabReact" | "language">,
): ReactAdmin {
	const isAdapter = !!answers.features?.includes("adapter");
	const settings = isAdapter && answers.adminUi === "react";
	const tab = isAdapter && !!answers.adminFeatures?.includes("tab") && answers.tabReact === "yes";
	return {
		settings,
		tab,
		any: settings || tab,
		// Vite builds the sources, so they are also written in TypeScript for "TypeScript (without build)"
		typeScript: answers.language === "TypeScript" || answers.language === "TypeScript (without build)",
	};
}

/**
 * Creates the template for a page of the React admin UI in src-admin. Vite uses it as entry point,
 * the build script copies the built page to the admin directory.
 *
 * @param page Which page is generated: the settings page (index_m.html) or the tab (tab_m.html)
 */
export function getReactAdminPageTemplate(page: "settings" | "tab"): TemplateFunction {
	const templateFunction: TemplateFunction = answers => {
		const reactAdmin = getReactAdmin(answers);
		if (!reactAdmin[page]) {
			return;
		}

		const title = answers.title || answers.adapterName;
		const entry = `src/${page === "settings" ? "index" : "tab"}.${reactAdmin.typeScript ? "tsx" : "jsx"}`;

		// The build script replaces the first <script> block with a direct include of socket.io (patchHtmlFile)
		const template = `
<!doctype html>
<html lang="en">
	<head>
		<meta charset="UTF-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1.0" />
		<title>${title}${page === "tab" ? "" : " settings"}</title>
		<script>
			const script = document.createElement("script");
			window.registerSocketOnLoad = function (cb) {
				window.socketLoadedHandler = cb;
			};
			script.onload = function () {
				typeof window.socketLoadedHandler === "function" && window.socketLoadedHandler();
			};
			// socket.io is delivered by the admin instance, on the development server (port 3000) by the one on port 8081
			script.src =
				window.location.port === "3000"
					? window.location.protocol + "//" + window.location.hostname + ":8081/lib/js/socket.io.js"
					: "../../lib/js/socket.io.js";
			document.head.appendChild(script);
		</script>
	</head>
	<body>
		<div id="root"></div>
		<script type="module" src="./${entry}"></script>
	</body>
</html>`;
		return template.trim();
	};
	templateFunction.customPath = `src-admin/${page === "settings" ? "index_m" : "tab_m"}.html`;
	return templateFunction;
}

/**
 * Returns the Prettier options for the sources of the React projects: the options of
 * `@iobroker/eslint-config/prettier.config.mjs` with the indentation and quotes chosen by the user.
 * Keep this in sync with getGuiPrettierConfigTemplate(), which writes the configuration for the linter.
 *
 * @param answers The answers provided by the user
 */
export function getGuiPrettierOptions(answers: Pick<Answers, "quotes" | "indentation">): prettier.Options {
	return {
		printWidth: 120,
		semi: true,
		tabWidth: 4,
		useTabs: answers.indentation === "Tab",
		trailingComma: "all",
		singleQuote: (answers.quotes ?? "single") === "single",
		singleAttributePerLine: true,
		endOfLine: "lf",
		bracketSpacing: true,
		arrowParens: "avoid",
		quoteProps: "as-needed",
	};
}

/**
 * Formats a source file of a React project like its linter expects it
 *
 * @param sourceText The source code
 * @param answers The answers provided by the user
 * @param extension The file extension, used to choose the parser
 */
export function formatGuiSource(
	sourceText: string,
	answers: Pick<Answers, "quotes" | "indentation">,
	extension: "ts" | "tsx" | "js" | "jsx" | "mjs" | "html",
): Promise<string> {
	return prettier.format(sourceText, {
		...getGuiPrettierOptions(answers),
		filepath: `index.${extension}`,
	});
}

/**
 * Creates the template for the ESLint configuration of a React project
 *
 * @param description Describes the project in the comment at the top of the file
 * @param isProjectGenerated Returns whether the project is generated
 * @param ignores Additional files and folders of the project, which must not be linted
 */
export function getGuiEslintConfigTemplate(
	description: string,
	isProjectGenerated: (answers: Answers) => boolean,
	ignores: string[] = [],
): TemplateFunction {
	const templateFunction: TemplateFunction = async answers => {
		if (!isProjectGenerated(answers) || !answers.tools?.includes("ESLint")) {
			return;
		}

		const template = `
// ioBroker eslint configuration for ${description}
import config, { reactConfig } from "@iobroker/eslint-config";

export default [
	...config,
	...reactConfig,
	{
		languageOptions: {
			parserOptions: {
				projectService: {
					allowDefaultProject: ["*.js", "*.mjs"],
				},
				tsconfigRootDir: import.meta.dirname,
			},
		},
	},
	{
		// specify files to exclude from linting here
		ignores: ${JSON.stringify(["build/", "node_modules/", ...ignores, "vite.config.*", "vite-env.d.ts", "public/"])},
	},
	{
		// you may disable some 'jsdoc' warnings - but using jsdoc is highly recommended
		// as this improves maintainability. jsdoc warnings will not block build process.
		rules: {
			"jsdoc/require-jsdoc": "off",
			"jsdoc/require-param": "off",
		},
	},
];
`;
		return formatGuiSource(template, answers, "mjs");
	};
	// Formatted with the Prettier options the linter expects
	templateFunction.noReformat = true;
	return templateFunction;
}

/**
 * Creates the template for the Prettier configuration of a React project, which is used by its linter
 *
 * @param description Describes the project in the comment at the top of the file
 * @param isProjectGenerated Returns whether the project is generated
 */
export function getGuiPrettierConfigTemplate(
	description: string,
	isProjectGenerated: (answers: Answers) => boolean,
): TemplateFunction {
	const templateFunction: TemplateFunction = async answers => {
		// Only needed for the linter of the project
		if (!isProjectGenerated(answers) || !answers.tools?.includes("ESLint")) {
			return;
		}

		// Keep this in sync with getGuiPrettierOptions(), which formats the generated sources
		const { useTabs, singleQuote } = getGuiPrettierOptions(answers);

		const template = `
// iobroker prettier configuration file for ${description}
import prettierConfig from '@iobroker/eslint-config/prettier.config.mjs';

export default {
	...prettierConfig,
	useTabs: ${useTabs},
	singleQuote: ${singleQuote},
};
`;
		return formatGuiSource(template, answers, "mjs");
	};
	// Formatted with the Prettier options the linter expects
	templateFunction.noReformat = true;
	return templateFunction;
}
