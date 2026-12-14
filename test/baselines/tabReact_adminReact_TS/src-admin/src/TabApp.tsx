import type React from 'react';
import { StyledEngineProvider, ThemeProvider } from '@mui/material/styles';
import { Box, Typography } from '@mui/material';
import { GenericApp, Loader, type GenericAppProps, type GenericAppSettings } from '@iobroker/gui-components';

import en from './i18n/en.json';
import de from './i18n/de.json';
import ru from './i18n/ru.json';
import pt from './i18n/pt.json';
import nl from './i18n/nl.json';
import fr from './i18n/fr.json';
import it from './i18n/it.json';
import es from './i18n/es.json';
import pl from './i18n/pl.json';
import uk from './i18n/uk.json';
import zhCn from './i18n/zh-cn.json';

export default class TabApp extends GenericApp {
	constructor(props: GenericAppProps) {
		const extendedProps: GenericAppSettings = {
			...props,
			// The tab has no configuration to save, so the save and close buttons are not shown
			bottomButtons: false,
			translations: { en, de, ru, pt, nl, fr, it, es, pl, uk, 'zh-cn': zhCn },
			// The development server (npm run start) runs on port 3000, the admin on port 8081
			...(window.location.port === '3000' ? { socket: { port: 8081 } } : {}),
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
							minHeight: '100vh',
						}}
					>
						<Box sx={{ p: 2 }}>
							<Typography>Add your components here.</Typography>
						</Box>
						{/* renders the error, toast and alert dialogs */}
						{this.renderHelperDialogs()}
					</div>
				</ThemeProvider>
			</StyledEngineProvider>
		);
	}
}
