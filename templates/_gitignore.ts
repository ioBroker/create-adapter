import type { TemplateFunction } from "../src/lib/createAdapter";
import { getReactAdmin } from "../src/lib/guiProjects";

const templateFunction: TemplateFunction = answers => {
	const useNyc = answers.tools && answers.tools.indexOf("code coverage") > -1;
	const useDevContainer = answers.tools && answers.tools.includes("devcontainer");
	const isWidget = answers.features?.includes("vis");
	const reactAdmin = getReactAdmin(answers);
	const isAdapter = !!answers.features?.includes("adapter");
	const buildsTypeScript = isAdapter && answers.language === "TypeScript";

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
	buildsTypeScript
		? `
# adapter code, built from src with "npm run build" (io-package.json: common.nogit)
build/
`
		: ""
}${
		reactAdmin.any
			? `
# admin UI, built from src-admin with "npm run build:react"
admin/assets/
${[...(reactAdmin.settings ? ["admin/index_m.html"] : []), ...(reactAdmin.tab ? ["admin/tab_m.html"] : [])].join("\n")}
src-admin/node_modules/
src-admin/build/
`
			: ""
	}${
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
