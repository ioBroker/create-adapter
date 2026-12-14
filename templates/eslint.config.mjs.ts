import type { TemplateFunction } from "../src/lib/createAdapter";
import { getReactAdmin } from "../src/lib/guiProjects";

const templateFunction: TemplateFunction = answers => {
	const useESLint = answers.tools && answers.tools.indexOf("ESLint") > -1;
	const useOfficialESLintConfig = useESLint && answers.eslintConfig === "official";
	if (!useOfficialESLintConfig) {
		return;
	}

	const useReact = getReactAdmin(answers).any;
	const isWidget = answers.features?.includes("vis");
	const hasTsConfig =
		answers.language === "TypeScript" ||
		answers.language === "TypeScript (without build)" ||
		!!answers.tools?.includes("type checking");

	// Build the ignores array based on project structure
	const ignores = [
		"'.dev-server/'",
		"'.vscode/'",
		"'*.test.js'",
		"'test/**/*.js'",
		"'*.config.mjs'",
		"'build'",
		"'dist'",
		"'admin/words.js'",
		"'admin/admin.d.ts'",
		"'admin/blockly.js'",
		"'**/adapter-config.d.ts'",
	];

	if (useReact) {
		// The admin UI has its own ESLint configuration in src-admin, admin/assets contains the built files
		ignores.push("'src-admin/'", "'admin/assets/'");
	}

	if (isWidget) {
		// The vis-2 widgets have their own ESLint configuration in src-widgets, widgets/ contains the built files
		ignores.push("'src-widgets/'", "'widgets/'");
	} else {
		ignores.push("'widgets/**/*.js'");
	}

	if ((useReact || isWidget) && !hasTsConfig) {
		// Typed linting of the build script of the React projects needs a tsconfig.json
		ignores.push("'tasks.ts'");
	}

	const template = `// ioBroker eslint template configuration file for js and ts files
// Please note that esm or react based modules need additional modules loaded.
import config from '@iobroker/eslint-config';

export default [
	...config,
	{
		// specify files to exclude from linting here
		ignores: [
			${ignores.join(",\n\t\t\t")}
		],
	},
	{
		// you may disable some 'jsdoc' warnings - but using jsdoc is highly recommended
		// as this improves maintainability. jsdoc warnings will not block build process.
		rules: {
			// 'jsdoc/require-jsdoc': 'off',
			// 'jsdoc/require-param': 'off',
			// 'jsdoc/require-param-description': 'off',
			// 'jsdoc/require-returns-description': 'off',
			// 'jsdoc/require-returns-check': 'off',
		},
	},
];
`;
	return template.trim();
};

templateFunction.customPath = "eslint.config.mjs";
export = templateFunction;
