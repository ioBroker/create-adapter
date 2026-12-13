import type { TemplateFunction } from "../src/lib/createAdapter";

const templateFunction: TemplateFunction = answers => {
	const useNyc = answers.tools && answers.tools.indexOf("code coverage") > -1;
	const useDevContainer = answers.tools && answers.tools.includes("devcontainer");
	const isWidget = answers.features?.includes("vis");

	const template = `
# No dot-directories except github/vscode
.*/
!.vscode/
!.github/
${useDevContainer ? `!.devcontainer/` : ""}

*.code-workspace
node_modules
nbproject

# npm package files
iobroker.*.tgz

Thumbs.db
.commitinfo
${
	useNyc
		? `
# NYC coverage files
coverage

`
		: ""
}
# i18n intermediate files
admin/i18n/flat.txt
admin/i18n/*/flat.txt
${
	isWidget
		? `
# vis-2 widgets, built from src-widgets with "npm run build:widgets"
widgets/
src-widgets/node_modules/
src-widgets/build/
src-widgets/.__mf__temp/
src-widgets/.mf/
`
		: ""
}
`;
	return template.trim();
};

templateFunction.customPath = ".gitignore";
export = templateFunction;
