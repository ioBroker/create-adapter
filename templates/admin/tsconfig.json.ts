import type { TemplateFunction } from "../../src/lib/createAdapter";
import { readFile } from "../../src/lib/createAdapter";

export = (answers => {
	const useTypeScript = answers.language === "TypeScript";
	const useTypeChecking = answers.tools && answers.tools.indexOf("type checking") > -1;
	const useJsonConfig = answers.adminUi === "json";
	const noConfig = answers.adminUi === "none";
	// Only the HTML pages need this, the React admin UI has its own tsconfig.json in src-admin
	const hasTab = !!answers.adminFeatures?.includes("tab");
	const hasHtml = answers.adminUi === "html" || (hasTab && answers.tabReact !== "yes");
	if ((!useTypeScript && !useTypeChecking) || useJsonConfig || noConfig || !hasHtml) {
		return;
	}

	return readFile("tsconfig.raw.json", __dirname);
}) as TemplateFunction;
