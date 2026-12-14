import type React from "react";
import { StyledEngineProvider, ThemeProvider } from "@mui/material/styles";
import { GenericApp, Loader, type GenericAppProps, type GenericAppSettings } from "@iobroker/gui-components";

import Settings from "./components/Settings";
import en from "./i18n/en.json";
import de from "./i18n/de.json";
import ru from "./i18n/ru.json";
import pt from "./i18n/pt.json";
import nl from "./i18n/nl.json";
import fr from "./i18n/fr.json";
import it from "./i18n/it.json";
import es from "./i18n/es.json";
import pl from "./i18n/pl.json";
import uk from "./i18n/uk.json";
import zhCn from "./i18n/zh-cn.json";

export default class App extends GenericApp {
	constructor(props: GenericAppProps) {
		const extendedProps: GenericAppSettings = {
			...props,
			// These fields of the configuration are encrypted and decrypted automatically
			encryptedFields: [],
			translations: { en, de, ru, pt, nl, fr, it, es, pl, uk, "zh-cn": zhCn },
			// The development server (npm run start) runs on port 3000, the admin on port 8081
			...(window.location.port === "3000" ? { socket: { port: 8081 } } : {}),
		};
		super(props, extendedProps);
	}

	// Override onConnectionReady() to execute code when the connection to the admin is ready and the configuration is loaded

	render(): React.JSX.Element {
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
						<Settings
							native={this.state.native}
							onChange={(attr, value) => this.updateNativeValue(attr, value)}
						/>
						{/* renders the error, toast and alert dialogs and the save/close buttons */}
						{this.renderHelperDialogs()}
					</div>
				</ThemeProvider>
			</StyledEngineProvider>
		);
	}
}
