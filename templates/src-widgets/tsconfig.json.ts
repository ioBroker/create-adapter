import type { TemplateFunction } from "../../src/lib/createAdapter";
import { hasVisWidgets } from "../../src/lib/visWidgets";

const templateFunction: TemplateFunction = answers => {
	if (!hasVisWidgets(answers)) {
		return;
	}

	const template = `
// Type checking of the widget sources, executed before the build with vite
{
	"compilerOptions": {
		"target": "ESNext",
		"useDefineForClassFields": true,
		"lib": ["DOM", "DOM.Iterable", "ESNext"],
		"allowJs": false,
		"skipLibCheck": true,
		"allowSyntheticDefaultImports": true,
		"strict": true,
		"forceConsistentCasingInFileNames": true,
		"module": "ESNext",
		"moduleResolution": "Bundler",
		"resolveJsonModule": true,
		"isolatedModules": true,
		"noEmit": true,
		"jsx": "react-jsx",
		// Global typings of ioBroker, e.g. ioBroker.State
		"types": ["@iobroker/types"]
	},
	"include": ["src"],
	"references": [
		{
			"path": "./tsconfig.node.json"
		}
	]
}`;
	return template.trim();
};
export = templateFunction;
