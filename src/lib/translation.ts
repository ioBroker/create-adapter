import { translateText, TranslationSkippedError } from "@iobroker/adapter-dev/build/translate";
import { yellow } from "ansi-colors";
import type { AdapterSettings, Answers } from "./core/questions";
import { getDefaultAnswer } from "./core/questions";
import type { TemplateFunction } from "./createAdapter";
import { formatJsonString } from "./tools";
import { getReactAdmin } from "./guiProjects";

export type Languages = "en" | "de" | "ru" | "pt" | "nl" | "fr" | "it" | "es" | "pl" | "uk" | "zh-cn";

export type TranslatedTerm = { [lang in Languages]?: string };

const titles: Record<Languages, string> = {
	en: "Adapter settings for <adapterName>",
	de: "Adaptereinstellungen für <adapterName>",
	ru: "Настройки адаптера для <adapterName>",
	pt: "Configurações do adaptador para <adapterName>",
	nl: "Adapterinstellingen voor <adapterName>",
	fr: "Paramètres d'adaptateur pour <adapterName>",
	it: "Impostazioni dell'adattatore per <adapterName>",
	es: "Ajustes del adaptador para <adapterName>",
	pl: "Ustawienia adaptera dla <adapterName>",
	uk: "Налаштування адаптера для <adapterName>",
	"zh-cn": "<adapterName>的适配器设置",
};

/**
 *
 * @param language
 * @param answers
 */
export async function getTranslatedSettingsForLanguage(
	language: Languages,
	answers: Answers,
): Promise<Record<string, string>> {
	const adapterSettings: AdapterSettings[] = answers.adapterSettings || getDefaultAnswer("adapterSettings")!;
	const translatedSettings: Record<string, string> = {};
	translatedSettings[`${answers.adapterName} adapter settings`] = titles[language].replace(
		/<adapterName>/gi,
		answers.adapterName,
	);
	try {
		for (const setting of adapterSettings) {
			translatedSettings[setting.label || setting.key] = await translateText(
				setting.label || setting.key,
				language,
			);
		}
	} catch (err) {
		// We accept TranslationSkippedError here, and still save whatever we had as progress
		if (err instanceof TranslationSkippedError) {
			console.log(yellow("Translation incomplete because of rate Limiting. See above for details."));
		} else {
			throw err;
		}
	}

	return translatedSettings;
}

/**
 * Translates all setting strings to all languages.
 *
 * @param answers The answers provided by the user.
 */
export async function getTranslatedSettings(answers: Answers): Promise<Record<string, TranslatedTerm>> {
	const languages: Languages[] = ["en", "de", "ru", "pt", "nl", "fr", "it", "es", "pl", "uk", "zh-cn"];
	const allTranslations = await Promise.all(languages.map(lang => getTranslatedSettingsForLanguage(lang, answers)));
	const translatedSettings: Record<string, TranslatedTerm> = {};
	for (let i = 0; i < allTranslations.length; i++) {
		const translations = allTranslations[i];
		const lang = languages[i];
		for (const key in translations) {
			if (Object.prototype.hasOwnProperty.call(translations, key)) {
				const translation = translatedSettings[key] || (translatedSettings[key] = {});
				translation[lang] = translations[key];
			}
		}
	}

	return translatedSettings;
}

/**
 *
 * @param language
 * @param forReact
 */
export function getI18nJsonTemplate(language: Languages, forReact: boolean): TemplateFunction {
	return async answers => {
		const isAdapter = answers.features.indexOf("adapter") > -1;
		if (!isAdapter) {
			return;
		}
		if (forReact) {
			// The translations of the React admin UI in src-admin
			if (!getReactAdmin(answers).any) {
				return;
			}
		} else {
			const i18nJson = answers.i18n === "JSON" || answers.adminUi === "json";
			if (!i18nJson) {
				return;
			}
		}

		const translatedSettings = await getTranslatedSettingsForLanguage(language, answers);

		return formatJsonString(JSON.stringify(translatedSettings, null, 4), answers.indentation || "Tab");
	};
}
