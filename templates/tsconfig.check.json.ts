import type { TemplateFunction } from "../src/lib/createAdapter";
import { getReactAdmin } from "../src/lib/guiProjects";

export = (answers => {
	const useTypeChecking = answers.language === "JavaScript" && answers.tools?.includes("type checking");
	if (!useTypeChecking) {
		return;
	}
	const isWidget = answers.features?.includes("vis");
	const useReactAdmin = getReactAdmin(answers).any;

	const template = `
// Specialized tsconfig for type-checking js files
{
	"extends": "./tsconfig.json",
	"compilerOptions": {},
	"include": [
		"**/*.js",
		"**/*.d.ts"
	],
	"exclude": [
		"**/build",
		"node_modules/",
		"widgets/"${
			useReactAdmin
				? `,
		"src-admin/",
		"admin/assets/"`
				: ""
		}${
			isWidget
				? `,
		"src-widgets/"`
				: ""
		}
	]
}`;
	// Keep the final newline of the former raw file
	return `${template.trim()}\n`;
}) as TemplateFunction;
