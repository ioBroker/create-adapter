import { getGuiEslintConfigTemplate, getReactAdmin } from "../../src/lib/guiProjects";

export = getGuiEslintConfigTemplate("the admin UI (React)", answers => getReactAdmin(answers).any);
