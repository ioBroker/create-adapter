import type { TemplateFunction } from "../../src/lib/createAdapter";
import { formatVisWidgetSource, getVisWidgetPrettierOptions, hasVisWidgets } from "../../src/lib/visWidgets";

const templateFunction: TemplateFunction = async answers => {
	// Only needed for the linter of the widget set
	if (!hasVisWidgets(answers) || !answers.tools?.includes("ESLint")) {
		return;
	}

	// Keep this in sync with getVisWidgetPrettierOptions(), which formats the generated widget sources
	const { useTabs, singleQuote } = getVisWidgetPrettierOptions(answers);

	const template = `
// iobroker prettier configuration file for the widget set
import prettierConfig from '@iobroker/eslint-config/prettier.config.mjs';

export default {
	...prettierConfig,
	useTabs: ${useTabs},
	singleQuote: ${singleQuote},
};
`;
	return formatVisWidgetSource(template, answers, "mjs");
};
// Formatted with the Prettier options the linter expects
templateFunction.noReformat = true;
export = templateFunction;
