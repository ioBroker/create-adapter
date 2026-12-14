import { getGuiPrettierConfigTemplate, getReactAdmin } from "../../src/lib/guiProjects";

export = getGuiPrettierConfigTemplate("the admin UI", answers => getReactAdmin(answers).any);
