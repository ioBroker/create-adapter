// ioBroker eslint configuration for the admin UI (React)
import config, { reactConfig } from '@iobroker/eslint-config';

export default [
	...config,
	...reactConfig,
	{
		languageOptions: {
			parserOptions: {
				projectService: {
					allowDefaultProject: ['*.js', '*.mjs'],
				},
				tsconfigRootDir: import.meta.dirname,
			},
		},
	},
	{
		// specify files to exclude from linting here
		ignores: ['build/', 'node_modules/', 'vite.config.*', 'vite-env.d.ts', 'public/'],
	},
	{
		// you may disable some 'jsdoc' warnings - but using jsdoc is highly recommended
		// as this improves maintainability. jsdoc warnings will not block build process.
		rules: {
			'jsdoc/require-jsdoc': 'off',
			'jsdoc/require-param': 'off',
		},
	},
];
