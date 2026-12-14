import type { TemplateFunction } from "../src/lib/createAdapter";
import { getReactAdmin } from "../src/lib/guiProjects";

const templateFunction: TemplateFunction = answers => {
	// This version is intended for use in JS projects
	if (answers.language !== "JavaScript") {
		return;
	}

	const useESLint = answers.tools && answers.tools.indexOf("ESLint") > -1;
	if (!useESLint) {
		return;
	}
	const useOfficialESLintConfig = answers.eslintConfig === "official";
	// Only generate ESLint 9 config for custom config
	if (useOfficialESLintConfig) {
		return;
	}

	const usePrettier = answers.tools && answers.tools.indexOf("Prettier") > -1;
	// The admin UI in src-admin has its own ESLint configuration
	const useReact = getReactAdmin(answers).any;
	const isWidget = answers.features && answers.features.indexOf("vis") > -1;

	// Build base config
	let config = `import js from '@eslint/js';`;

	config += `

export default [
	js.configs.recommended,
	{
		files: ['**/*.js', '**/*.jsx'],
		languageOptions: {
			ecmaVersion: 'latest',
			sourceType: 'module',
			globals: {
				'process': 'readonly',
				'Buffer': 'readonly',
				'__dirname': 'readonly',
				'__filename': 'readonly',
				'module': 'readonly',
				'require': 'readonly',
				'exports': 'readonly',
				'global': 'readonly',
				'console': 'readonly',
				'setTimeout': 'readonly',
				'setInterval': 'readonly',
				'clearTimeout': 'readonly',
				'clearInterval': 'readonly',
				'document': 'readonly',
				'window': 'readonly',
				'describe': 'readonly',
				'it': 'readonly',
				'ioBroker': 'readonly',
			},
		},
		plugins: {
		},
		rules: {
			...js.configs.recommended.rules,${
				!usePrettier
					? `
			'indent': [
				'error',
				${answers.indentation === "Space (4)" ? "4" : "'tab'"},
				{
					'SwitchCase': 1
				}
			],
			'quotes': [
				'error',
				${answers.quotes === "single" ? `'single'` : `'double'`}
			],`
					: ""
			}
			// Strict rules to match official @iobroker/eslint-config
			'prefer-template': 'error',
			'no-unused-vars': [
				'warn',
				{
					'ignoreRestSiblings': true,
					'argsIgnorePattern': '^_',
					'varsIgnorePattern': '^_'
				}
			],
		},
	},`;

	config += `
	{
		ignores: [
			'.dev-server/',
			'.vscode/',
			'*.test.js',
			'test/**/*.js',
			'*.config.mjs',
			'build/',
			'dist/',
			'admin/words.js',
			'admin/admin.d.ts',
			'admin/blockly.js',
			'**/adapter-config.d.ts',${
				useReact
					? `
			// The admin UI has its own ESLint configuration, admin/assets contains the built files
			'src-admin/',
			'admin/assets/',`
					: ""
			}${
				isWidget
					? `
			// The vis-2 widgets have their own ESLint configuration, widgets/ contains the built files
			'src-widgets/',
			'widgets/',`
					: ""
			}
		],
	},
];
`;

	return config.trim();
};

templateFunction.customPath = "eslint.config.mjs";
export = templateFunction;
