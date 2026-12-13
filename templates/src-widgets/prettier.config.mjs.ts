import { getGuiPrettierConfigTemplate } from "../../src/lib/guiProjects";
import { hasVisWidgets } from "../../src/lib/visWidgets";

export = getGuiPrettierConfigTemplate("the widget set", hasVisWidgets);
