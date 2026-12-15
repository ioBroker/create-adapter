// DeepL and Google Translate v3 need API keys and Node.js libraries; in the browser the legacy translator is used
class UnavailableTranslator {
	init(): Promise<void> {
		return Promise.reject(new Error("This translator is not available in the browser"));
	}
	translate(): Promise<string> {
		return this.init().then(() => "");
	}
}

export const DeeplTranslator = UnavailableTranslator;
export const GoogleV3Translator = UnavailableTranslator;
