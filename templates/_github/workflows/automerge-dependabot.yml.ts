import type { TemplateFunction } from "../../../src/lib/createAdapter";
import { readFile } from "../../../src/lib/createAdapter";

const templateFunction: TemplateFunction = answers => {
	const useDependabot = answers.dependabot === "yes";
	if (!useDependabot) {
		return;
	}

	return readFile("automerge-dependabot.raw.yml", __dirname);
};

templateFunction.customPath = ".github/workflows/automerge-dependabot.yml";
// Reformatting this would create mixed tabs and spaces
templateFunction.noReformat = true;
export = templateFunction;
