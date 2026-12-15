import DownloadIcon from '@mui/icons-material/Download';
import { Alert, AlertTitle, Box, Button, LinearProgress, Link, Stack, Typography } from '@mui/material';
import { version as creatorVersion } from '@iobroker/create-adapter/package.json';
import { useRef, useState } from 'react';
import { downloadBlob, generateAdapter } from '../api.ts';
import { buildPayload, choiceLabel, getAdapterName, groups, type Answers, type ResolvedAnswers } from './model.ts';

type State = { status: 'idle' } | { status: 'busy' } | { status: 'done'; blob: Blob } | { status: 'failed'; message: string };

export interface StepError {
    group: string;
    label: string;
    message: string;
}

function label(name: string, value: unknown): string {
    for (const group of groups) {
        const question = group.questions.find(q => q.name === name && q.choices);
        const choice = question?.choices?.find(c => (typeof c === 'string' ? c : (c.value ?? c.message)) === value);
        if (choice) {
            return choiceLabel(choice).label;
        }
    }
    return String(value);
}

export function GenerateStep(props: {
    answers: Answers;
    resolved: ResolvedAnswers;
    errors: StepError[];
    onShowGroup: (group: string) => void;
}) {
    const { answers, resolved, errors, onShowGroup } = props;
    const [state, setState] = useState<State>({ status: 'idle' });
    const abort = useRef<AbortController | null>(null);
    const a = resolved.effective;
    const fileName = `ioBroker.${getAdapterName(a)}.zip`;

    const generate = async (): Promise<void> => {
        abort.current = new AbortController();
        setState({ status: 'busy' });
        try {
            const blob = await generateAdapter(buildPayload(answers), abort.current.signal);
            downloadBlob(blob, fileName);
            setState({ status: 'done', blob });
        } catch (e) {
            if ((e as Error).name !== 'AbortError') {
                setState({ status: 'failed', message: (e as Error).message });
            }
        }
    };

    const summary: [string, string][] = [
        ['Adapter', `ioBroker.${getAdapterName(a)}`],
        ['Title', a.title],
        ['Features', (a.features || []).map((f: string) => label('features', f)).join(', ')],
        ['Category', a.type && label('type', a.type)],
        ['Language', a.language],
        ['Admin UI', a.adminUi && label('adminUi', a.adminUi)],
        ['Node.js', a.nodeVersion && `${a.nodeVersion} or newer`],
        ['Settings', Array.isArray(a.adapterSettings) ? a.adapterSettings.map((s: { key: string }) => s.key).join(', ') || 'none' : ''],
        ['Author', a.authorName && `${a.authorName} (${a.authorGithub || '?'})`],
        ['License', a.license],
    ].filter((entry): entry is [string, string] => !!entry[1]);

    return (
        <Stack spacing={3}>
            {errors.length ? (
                <Alert severity="warning">
                    <AlertTitle>Some answers need your attention</AlertTitle>
                    <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                        {errors.map(e => (
                            <li key={`${e.group}-${e.label}`}>
                                <Link component="button" type="button" onClick={() => onShowGroup(e.group)} sx={{ verticalAlign: 'baseline' }}>
                                    {e.group}: {e.label}
                                </Link>{' '}
                                – {e.message}
                            </li>
                        ))}
                    </Box>
                </Alert>
            ) : null}

            <Box
                component="dl"
                sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '10rem 1fr' }, columnGap: 2, rowGap: { xs: 0, sm: 1 }, m: 0 }}
            >
                {summary.map(([key, value]) => (
                    <Box key={key} sx={{ display: 'contents' }}>
                        <Typography component="dt" variant="body2" color="text.secondary" sx={{ mt: { xs: 1, sm: 0 } }}>
                            {key}
                        </Typography>
                        <Typography component="dd" variant="body1" sx={{ m: 0, overflowWrap: 'anywhere' }}>
                            {value}
                        </Typography>
                    </Box>
                ))}
            </Box>

            <Box>
                <Button
                    variant="contained"
                    size="large"
                    startIcon={<DownloadIcon />}
                    disabled={!!errors.length || state.status === 'busy'}
                    onClick={generate}
                >
                    Create {fileName}
                </Button>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    Uses @iobroker/create-adapter {creatorVersion}. The adapter is created in your browser: only the npm registry
                    (package versions) and Google Translate (texts for the translations) are asked.
                </Typography>
            </Box>

            {state.status === 'busy' ? (
                <Box aria-live="polite">
                    <Typography variant="body2" sx={{ mb: 1 }}>
                        Creating the adapter. This usually takes 5 to 15 seconds.
                    </Typography>
                    <LinearProgress />
                </Box>
            ) : null}

            {state.status === 'failed' ? (
                <Alert severity="error" action={<Button color="inherit" onClick={generate}>Try again</Button>}>
                    <AlertTitle>The adapter was not created</AlertTitle>
                    {state.message}
                </Alert>
            ) : null}

            {state.status === 'done' ? (
                <Alert
                    severity="success"
                    action={
                        <Button color="inherit" onClick={() => downloadBlob(state.blob, fileName)}>
                            Download again
                        </Button>
                    }
                >
                    <AlertTitle>{fileName} was downloaded</AlertTitle>
                    <Box component="ol" sx={{ m: 0, pl: 2.5 }}>
                        <li>Unzip it into a folder named ioBroker.{getAdapterName(a)}.</li>
                        <li>
                            Run <code>npm install</code> in that folder and follow the README.md of your new adapter.
                        </li>
                        <li>
                            Create the repository ioBroker.{getAdapterName(a)} on GitHub and push the code; the README
                            lists the commands.
                        </li>
                    </Box>
                    <Typography variant="body2" sx={{ mt: 1 }}>
                        Your answers are saved in <code>.create-adapter.json</code> inside the zip file.
                    </Typography>
                </Alert>
            ) : null}
        </Stack>
    );
}
