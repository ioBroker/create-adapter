import type { TemplateFunction } from "../../src/lib/createAdapter";
import { getReactAdmin } from "../../src/lib/guiProjects";

const templateFunction: TemplateFunction = answers => {
	const reactAdmin = getReactAdmin(answers);
	if (!reactAdmin.any) {
		return;
	}

	const template = `
// ${reactAdmin.typeScript ? "Type checking of the admin UI, executed before the build with vite" : "Configuration of the editor and the linter for the admin UI"}
{
	"compilerOptions": {
		"target": "ESNext",
		"useDefineForClassFields": true,
		"lib": ["DOM", "DOM.Iterable", "ESNext"],${
			reactAdmin.typeScript
				? `
		"allowJs": false,
		"strict": true,`
				: `
		"allowJs": true,
		"checkJs": false,`
		}
		"skipLibCheck": true,
		"allowSyntheticDefaultImports": true,
		"forceConsistentCasingInFileNames": true,
		"module": "ESNext",
		"moduleResolution": "Bundler",
		"resolveJsonModule": true,
		"isolatedModules": true,
		"noEmit": true,
		"jsx": "react-jsx",
		// Global typings of ioBroker, e.g. ioBroker.Languages
		"types": ["@iobroker/types"]
	},
	"include": ["src"]
}`;
	return template.trim();
};
export = templateFunction;
