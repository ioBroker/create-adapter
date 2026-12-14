import type { TemplateFunction } from "../../src/lib/createAdapter";
import { readFile } from "../../src/lib/createAdapter";

export = (answers => {
	const isAdapter = answers.features.indexOf("adapter") > -1;
	// Only the HTML settings page uses it
	const useHtml = answers.adminUi === "html";
	if (!isAdapter || !useHtml) {
		return;
	}

	return readFile("style.raw.css", __dirname);
}) as TemplateFunction;
