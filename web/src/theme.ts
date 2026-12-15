import { createTheme } from '@mui/material/styles';

// ioBroker blues: navy for structure, light blue as accent
const NAVY = '#164477';
const BLUE = '#3399CC';

export const theme = createTheme({
    cssVariables: { colorSchemeSelector: 'class' },
    colorSchemes: {
        light: {
            palette: {
                primary: { main: NAVY },
                secondary: { main: BLUE, contrastText: '#ffffff' },
                background: { default: '#EEF3F7', paper: '#ffffff' },
                text: { primary: '#1B2A36' },
            },
        },
        dark: {
            palette: {
                primary: { main: '#7FB8E0' },
                secondary: { main: BLUE, contrastText: '#ffffff' },
                background: { default: '#0F1A24', paper: '#16232F' },
            },
        },
    },
    shape: { borderRadius: 6 },
    typography: {
        fontFamily: 'Roboto, "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif',
        button: { textTransform: 'none', fontWeight: 500 },
    },
    components: {
        MuiButton: { defaultProps: { disableElevation: true } },
    },
});
