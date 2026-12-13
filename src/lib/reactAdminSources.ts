import type { AdapterSettings, Answers } from "./core/questions";
import { getDefaultAnswer } from "./core/questions";
import type { TemplateFunction } from "./createAdapter";
import { formatGuiSource, getReactAdmin } from "./guiProjects";

/*
 * Sources of the React admin UI in src-admin/src. The settings page (App) and the tab (TabApp) extend
 * GenericApp of @iobroker/gui-components, which connects to the admin, loads the configuration of the
 * instance and provides the theme, the translations and the save/close buttons.
 */

const languages = ["en", "de", "ru", "pt", "nl", "fr", "it", "es", "pl", "uk", "zh-cn"];

/**
 * Converts a language code into the name of the imported translations, e.g. "zh-cn" => "zhCn"
 *
 * @param language The language code
 */
function getTranslationsName(language: string): string {
	return language.replace(/-(\w)/g, (_, char: string) => char.toUpperCase());
}

/**
 * Creates the source of a class that extends GenericApp
 *
 * @param answers The answers provided by the user
 * @param kind Whether the settings page or the tab is generated
 */
function getAppSource(answers: Answers, kind: "settings" | "tab"): string {
	const { typeScript } = getReactAdmin(answers);
	const className = kind === "settings" ? "App" : "TabApp";

	const content =
		kind === "settings"
			? `<Settings
							native={this.state.native}
							onChange={(attr, value) => this.updateNativeValue(attr, value)}
						/>`
			: `<Box sx={{ p: 2 }}>
							<Typography>Add your components here.</Typography>
						</Box>`;

	return `
${typeScript ? `import type React from "react";` : `import React from "react";`}
import { StyledEngineProvider, ThemeProvider } from "@mui/material/styles";
${kind === "tab" ? `import { Box, Typography } from "@mui/material";\n` : ""}import { GenericApp, Loader${
		typeScript ? ", type GenericAppProps, type GenericAppSettings" : ""
	} } from "@iobroker/gui-components";

${kind === "settings" ? `import Settings from "./components/Settings";\n` : ""}${languages
		.map(lang => `import ${getTranslationsName(lang)} from "./i18n/${lang}.json";`)
		.join("\n")}

export default class ${className} extends GenericApp {
	constructor(props${typeScript ? ": GenericAppProps" : ""}) {
		const extendedProps${typeScript ? ": GenericAppSettings" : ""} = {
			...props,${
				kind === "tab"
					? `
			// The tab has no configuration to save, so the save and close buttons are not shown
			bottomButtons: false,`
					: `
			// These fields of the configuration are encrypted and decrypted automatically
			encryptedFields: [],`
			}
			translations: { ${languages.map(lang => (lang.includes("-") ? `"${lang}": ${getTranslationsName(lang)}` : lang)).join(", ")} },
			// The development server (npm run start) runs on port 3000, the admin on port 8081
			...(window.location.port === "3000" ? { socket: { port: 8081 } } : {}),
		};
		super(props, extendedProps);
	}

	// Override onConnectionReady() to execute code when the connection to the admin is ready and the configuration is loaded

	render()${typeScript ? ": React.JSX.Element" : ""} {
		if (!this.state.loaded) {
			return (
				<StyledEngineProvider injectFirst>
					<ThemeProvider theme={this.state.theme}>
						<Loader themeType={this.state.themeType} />
					</ThemeProvider>
				</StyledEngineProvider>
			);
		}

		return (
			<StyledEngineProvider injectFirst>
				<ThemeProvider theme={this.state.theme}>
					<div
						className="App"
						style={{
							background: this.state.theme.palette.background.default,
							color: this.state.theme.palette.text.primary,
							minHeight: "100vh",
						}}
					>
						${content}
						{/* renders the error, toast and alert dialogs${kind === "settings" ? " and the save/close buttons" : ""} */}
						{this.renderHelperDialogs()}
					</div>
				</ThemeProvider>
			</StyledEngineProvider>
		);
	}
}
`;
}

/**
 * Creates the JSX element for one setting of the adapter
 *
 * @param setting The setting
 */
function getSettingSource(setting: AdapterSettings): string {
	const label = setting.label || setting.key;
	const value = `props.native.${setting.key}`;
	const onChange = (newValue: string): string => `onChange={e => props.onChange("${setting.key}", ${newValue})}`;

	if (setting.inputType === "checkbox") {
		return `<FormControlLabel
				control={
					<Checkbox
						checked={!!${value}}
						${onChange("e.target.checked")}
					/>
				}
				label={I18n.t("${label}")}
			/>`;
	}
	if (setting.inputType === "select" && setting.options) {
		return `<FormControl variant="standard">
				<InputLabel id="${setting.key}-label">{I18n.t("${label}")}</InputLabel>
				<Select
					labelId="${setting.key}-label"
					value={${value} ?? ""}
					${onChange("e.target.value")}
				>${setting.options
					.map(
						option => `
					<MenuItem value={${JSON.stringify(option.value)}}>${option.text}</MenuItem>`,
					)
					.join("")}
				</Select>
			</FormControl>`;
	}
	return `<TextField
				variant="standard"
				label={I18n.t("${label}")}
				type="${setting.inputType}"
				value={${value} ?? ""}
				${onChange(setting.inputType === "number" ? "Number(e.target.value)" : "e.target.value")}
			/>`;
}

/**
 * Creates the source of the component with the settings of the adapter
 *
 * @param answers The answers provided by the user
 */
function getSettingsSource(answers: Answers): string {
	const { typeScript } = getReactAdmin(answers);
	const adapterSettings: AdapterSettings[] = answers.adapterSettings ?? getDefaultAnswer("adapterSettings")!;

	const muiComponents = new Set(["Box"]);
	for (const setting of adapterSettings) {
		if (setting.inputType === "checkbox") {
			muiComponents.add("Checkbox").add("FormControlLabel");
		} else if (setting.inputType === "select" && setting.options) {
			muiComponents.add("FormControl").add("InputLabel").add("MenuItem").add("Select");
		} else {
			muiComponents.add("TextField");
		}
	}

	return `
${typeScript ? `import type React from "react";` : `import React from "react";`}
import { ${[...muiComponents].sort().join(", ")} } from "@mui/material";
import { I18n } from "@iobroker/gui-components";
${
	typeScript
		? `
interface SettingsProps {
	/** The configuration of the adapter instance (native part of the instance object) */
	native: Record<string, any>;
	/** Changes one value of the configuration */
	onChange: (attr: string, value: any) => void;
}
`
		: ""
}
/**
 * The settings of the adapter. Add your own settings here.
 * The labels are translated in i18n/*.json.${
		typeScript
			? ""
			: `
 *
 * @param {object} props
 * @param {Record<string, any>} props.native The configuration of the adapter instance (native part of the instance object)
 * @param {(attr: string, value: any) => void} props.onChange Changes one value of the configuration`
 }
 */
export default function Settings(props${typeScript ? ": SettingsProps" : ""})${typeScript ? ": React.JSX.Element" : ""} {
	return (
		<Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2, p: 2 }}>
			${adapterSettings.map(getSettingSource).join("\n\t\t\t")}
		</Box>
	);
}
`;
}

/**
 * Creates the template for a source file of the React admin UI
 *
 * @param file The source file
 */
export function getReactAdminSourceTemplate(file: "App" | "TabApp" | "Settings"): TemplateFunction {
	const templateFunction: TemplateFunction = async answers => {
		const reactAdmin = getReactAdmin(answers);
		if (file === "TabApp" ? !reactAdmin.tab : !reactAdmin.settings) {
			return;
		}
		const source =
			file === "Settings"
				? getSettingsSource(answers)
				: getAppSource(answers, file === "App" ? "settings" : "tab");
		return formatGuiSource(source, answers, reactAdmin.typeScript ? "tsx" : "jsx");
	};
	templateFunction.customPath = answers =>
		`src-admin/src/${file === "Settings" ? "components/" : ""}${file}.${getReactAdmin(answers).typeScript ? "tsx" : "jsx"}`;
	// Formatted with the Prettier options of the admin UI
	templateFunction.noReformat = true;
	return templateFunction;
}
