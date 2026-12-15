import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import GitHubIcon from '@mui/icons-material/GitHub';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import { AppBar, Box, Container, CssBaseline, IconButton, Link, Toolbar, Tooltip, Typography } from '@mui/material';
import { ThemeProvider, useColorScheme } from '@mui/material/styles';
import { version as creatorVersion } from '@iobroker/create-adapter/package.json';
import { useEffect } from 'react';
import { loadGenerator } from './api.ts';
import { Wizard } from './creator/Wizard.tsx';
import { theme } from './theme.ts';

function ColorSchemeToggle() {
    const { mode, systemMode, setMode } = useColorScheme();
    const current = mode === 'system' ? systemMode : mode;
    if (!current) {
        return null;
    }
    const next = current === 'dark' ? 'light' : 'dark';
    return (
        <Tooltip title={`Switch to ${next} mode`}>
            <IconButton color="inherit" aria-label={`Switch to ${next} mode`} onClick={() => setMode(next)}>
                {current === 'dark' ? <LightModeOutlinedIcon /> : <DarkModeOutlinedIcon />}
            </IconButton>
        </Tooltip>
    );
}

export function App() {
    // Load the generator while the user answers the questions
    useEffect(() => {
        const id = setTimeout(() => void loadGenerator().catch(() => {}), 1000);
        return () => clearTimeout(id);
    }, []);

    return (
        <ThemeProvider theme={theme} defaultMode="system">
            <CssBaseline />
            <AppBar
                position="sticky"
                elevation={0}
                enableColorOnDark
                sx={t => ({
                    bgcolor: '#164477',
                    color: '#fff',
                    // the navy bar stays the same in dark mode
                    ...t.applyStyles('dark', { bgcolor: '#164477' }),
                })}
            >
                <Toolbar>
                    <Box
                        component="img"
                        src="adapter-creator.png"
                        alt=""
                        sx={{ width: 40, height: 40, mr: 1.5, p: 0.25, borderRadius: '50%', bgcolor: '#fff' }}
                    />
                    <Typography variant="h6" component="h1" sx={{ flexGrow: 1, fontWeight: 500 }}>
                        ioBroker adapter creator
                    </Typography>
                    <ColorSchemeToggle />
                    <Tooltip title="Source code of this page">
                        <IconButton
                            color="inherit"
                            aria-label="Source code of this page"
                            href="https://github.com/ioBroker/create-adapter/tree/master/web"
                            target="_blank"
                            rel="noreferrer"
                        >
                            <GitHubIcon />
                        </IconButton>
                    </Tooltip>
                </Toolbar>
            </AppBar>
            <Container maxWidth="lg" component="main" sx={{ py: { xs: 2, sm: 4 } }}>
                <Wizard />
                <Typography variant="body2" color="text.secondary" sx={{ mt: 4, textAlign: 'center' }}>
                    Generated with{' '}
                    <Link href="https://github.com/ioBroker/create-adapter" target="_blank" rel="noreferrer">
                        @iobroker/create-adapter
                    </Link>{' '}
                    {creatorVersion}, running in your browser. Prefer the command line? Run{' '}
                    <code>npx @iobroker/create-adapter</code>.
                </Typography>
            </Container>
        </ThemeProvider>
    );
}
