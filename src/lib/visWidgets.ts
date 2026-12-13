import { translateText, TranslationSkippedError } from "@iobroker/adapter-dev/build/translate";
import * as prettier from "prettier";
import type { Answers } from "./core/questions";
import type { TemplateFunction } from "./createAdapter";
import { formatJsonString, kebabCaseToUpperCamelCase } from "./tools";
import type { Languages } from "./translation";

/**
 * Returns whether the project contains a vis-2 widget set
 *
 * @param answers The answers provided by the user
 */
export function hasVisWidgets(answers: Pick<Answers, "features">): boolean {
	return !!answers.features?.includes("vis");
}

/** The names used for the generated vis-2 widget set */
export interface VisWidgetNames {
	/** Name of the React component and its file in src-widgets/src, e.g. `MyAdapterWidget` */
	component: string;
	/** Name of the module federation container, also the key in `common.visWidgets`, e.g. `MyAdapterWidgets` */
	federation: string;
	/** Unique ID of the widget, e.g. `tplMyAdapterWidget` */
	id: string;
}

/**
 * Returns the names used for the generated vis-2 widget set
 *
 * @param answers The answers provided by the user
 */
export function getVisWidgetNames(answers: Pick<Answers, "adapterName">): VisWidgetNames {
	const name = kebabCaseToUpperCamelCase(answers.adapterName);
	return {
		component: `${name}Widget`,
		federation: `${name}Widgets`,
		id: `tpl${name}Widget`,
	};
}

/**
 * Returns the Prettier options for the widget sources: the options of `@iobroker/eslint-config/prettier.config.mjs`
 * with the indentation and quotes chosen by the user. Keep this in sync with templates/src-widgets/prettier.config.mjs.ts
 *
 * @param answers The answers provided by the user
 */
export function getVisWidgetPrettierOptions(answers: Pick<Answers, "quotes" | "indentation">): prettier.Options {
	return {
		printWidth: 120,
		semi: true,
		tabWidth: 4,
		useTabs: answers.indentation === "Tab",
		trailingComma: "all",
		singleQuote: (answers.quotes ?? "single") === "single",
		singleAttributePerLine: true,
		endOfLine: "lf",
		bracketSpacing: true,
		arrowParens: "avoid",
		quoteProps: "as-needed",
	};
}

/**
 * Formats a source file of the widget set like the linter of the widget set expects it
 *
 * @param sourceText The source code
 * @param answers The answers provided by the user
 * @param extension The file extension, used to choose the parser
 */
export function formatVisWidgetSource(
	sourceText: string,
	answers: Pick<Answers, "quotes" | "indentation">,
	extension: "ts" | "tsx" | "mjs",
): Promise<string> {
	return prettier.format(sourceText, {
		...getVisWidgetPrettierOptions(answers),
		filepath: `index.${extension}`,
	});
}

/** Translations of the fixed texts of the example widget */
const widgetTexts: Record<Languages, { oid: string; value: string }> = {
	en: { oid: "Object ID", value: "Value" },
	de: { oid: "Objekt-ID", value: "Wert" },
	ru: { oid: "Идентификатор объекта", value: "Значение" },
	pt: { oid: "ID do objeto", value: "Valor" },
	nl: { oid: "Object-ID", value: "Waarde" },
	fr: { oid: "ID d'objet", value: "Valeur" },
	it: { oid: "ID oggetto", value: "Valore" },
	es: { oid: "ID de objeto", value: "Valor" },
	pl: { oid: "Identyfikator obiektu", value: "Wartość" },
	uk: { oid: "Ідентифікатор об'єкта", value: "Значення" },
	"zh-cn": { oid: "对象 ID", value: "值" },
};

/**
 * Creates the template for the translation file of the widget set in one language
 *
 * @param language The language of the translation file
 */
export function getVisWidgetI18nTemplate(language: Languages): TemplateFunction {
	const templateFunction: TemplateFunction = async answers => {
		if (!hasVisWidgets(answers)) {
			return;
		}

		const title = answers.title || answers.adapterName;
		let setLabel = title;
		if (language !== "en") {
			try {
				setLabel = await translateText(title, language);
			} catch (e) {
				// Keep the English title if the translation was skipped because of rate limiting
				if (!(e instanceof TranslationSkippedError)) {
					throw e;
				}
			}
		}

		// The keys are prefixed with the adapter name by vis-2, see "prefix" in translations.ts
		const translations = {
			set_label: setLabel,
			oid: widgetTexts[language].oid,
			value: widgetTexts[language].value,
		};
		return formatJsonString(JSON.stringify(translations, null, 4), answers.indentation || "Tab");
	};
	templateFunction.customPath = `src-widgets/src/i18n/${language}.json`;
	return templateFunction;
}
