import { getGuiEslintConfigTemplate } from "../../src/lib/guiProjects";
import { hasVisWidgets } from "../../src/lib/visWidgets";

export = getGuiEslintConfigTemplate("the vis-2 widgets (TypeScript and React)", hasVisWidgets, [".__mf__temp/"]);
