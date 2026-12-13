import type { TemplateFunction } from "../src/lib/createAdapter";
import { getReactAdmin } from "../src/lib/guiProjects";

const templateFunction: TemplateFunction = answers => {
	const useReleaseScript = answers.releaseScript === "yes";
	if (!useReleaseScript) {
		return;
	}

	const useTypeScript = answers.language === "TypeScript";
	const useReact = getReactAdmin(answers).any;

	const template: Record<string, any> = {
		plugins: ["iobroker", "license", "manual-review"],
	};
	if (useTypeScript || useReact) {
		template.exec = {
			before_commit: "npm run build",
		};
	}

	return JSON.stringify(template, undefined, "\t");
};

templateFunction.customPath = ".releaseconfig.json";
export = templateFunction;
