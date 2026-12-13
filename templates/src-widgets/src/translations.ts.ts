import type { TemplateFunction } from "../../../src/lib/createAdapter";
import { formatGuiSource } from "../../../src/lib/guiProjects";
import { hasVisWidgets } from "../../../src/lib/visWidgets";

const templateFunction: TemplateFunction = async answers => {
	if (!hasVisWidgets(answers)) {
		return;
	}

	const template = `
import langEn from "./i18n/en.json";
import langDe from "./i18n/de.json";
import langRu from "./i18n/ru.json";
import langPt from "./i18n/pt.json";
import langNl from "./i18n/nl.json";
import langFr from "./i18n/fr.json";
import langIt from "./i18n/it.json";
import langEs from "./i18n/es.json";
import langPl from "./i18n/pl.json";
import langUk from "./i18n/uk.json";
import langZh from "./i18n/zh-cn.json";

const translations = {
	en: langEn,
	de: langDe,
	ru: langRu,
	pt: langPt,
	nl: langNl,
	fr: langFr,
	it: langIt,
	es: langEs,
	pl: langPl,
	uk: langUk,
	"zh-cn": langZh,
	// vis-2 prefixes all keys with the adapter name and "_", see getI18nPrefix() of the widgets
	prefix: true,
};

export default translations;
`;
	return formatGuiSource(template, answers, "ts");
};
// Formatted with the Prettier options of the widget set
templateFunction.noReformat = true;
export = templateFunction;
