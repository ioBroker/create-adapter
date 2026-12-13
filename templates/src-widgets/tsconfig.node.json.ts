import type { TemplateFunction } from "../../src/lib/createAdapter";
import { hasVisWidgets } from "../../src/lib/visWidgets";

const templateFunction: TemplateFunction = answers => {
	if (!hasVisWidgets(answers)) {
		return;
	}

	const template = `
// Type checking of the vite configuration
{
	"compilerOptions": {
		"composite": true,
		"module": "ESNext",
		"moduleResolution": "Bundler",
		"allowSyntheticDefaultImports": true
	},
	"include": ["vite.config.ts"]
}`;
	return template.trim();
};
export = templateFunction;
