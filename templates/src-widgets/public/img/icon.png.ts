import { getIconName } from "../../../../src/lib/core/questions";
import type { TemplateFunction } from "../../../../src/lib/createAdapter";
import { hasVisWidgets } from "../../../../src/lib/visWidgets";
import adminIcon = require("../../../admin/icon.png");

// The icon of the widget set in the palette of vis-2 is the adapter icon
const templateFunction: TemplateFunction = answers => {
	if (!hasVisWidgets(answers)) {
		return;
	}
	return adminIcon(answers);
};
templateFunction.customPath = answers => `src-widgets/public/img/${getIconName(answers)}`;
templateFunction.noReformat = true; // Don't format binary files
export = templateFunction;
