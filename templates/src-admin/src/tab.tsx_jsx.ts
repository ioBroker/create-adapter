import type { TemplateFunction } from "../../../src/lib/createAdapter";
import { formatGuiSource, getReactAdmin } from "../../../src/lib/guiProjects";

const templateFunction: TemplateFunction = async answers => {
	const reactAdmin = getReactAdmin(answers);
	if (!reactAdmin.tab) {
		return;
	}

	const template = `
import React from "react";
import { createRoot } from "react-dom/client";
import TabApp from "./TabApp";

// Entry point of the tab (tab_m.html)
const container = document.getElementById("root");
if (container) {
	createRoot(container).render(<TabApp adapterName="${answers.adapterName}" />);
}
`;
	return formatGuiSource(template, answers, reactAdmin.typeScript ? "tsx" : "jsx");
};
templateFunction.customPath = answers => `src-admin/src/tab.${getReactAdmin(answers).typeScript ? "tsx" : "jsx"}`;
// Formatted with the Prettier options of the admin UI
templateFunction.noReformat = true;
export = templateFunction;
