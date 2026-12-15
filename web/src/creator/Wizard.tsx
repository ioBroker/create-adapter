import {
    Avatar,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogContentText,
    DialogTitle,
    Grid,
    LinearProgress,
    Paper,
    Stack,
    Step,
    StepButton,
    StepLabel,
    Stepper,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import { useEffect, useMemo, useRef, useState } from 'react';
import { adapterExistsOnNpm } from '../api.ts';
import { GenerateStep, type StepError } from './GenerateStep.tsx';
import { LicenseInformationField } from './LicenseInformationField.tsx';
import { getAdapterName, getMessage, groups, resolveAnswers, validateAnswers, type Answers } from './model.ts';
import { QuestionField } from './QuestionField.tsx';

const STORAGE_KEY = 'adapter-creator-answers-v4';
const CREATE_STEP = 'Create';

function loadAnswers(): Answers {
    try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed && typeof parsed === 'object') {
                return parsed;
            }
        }
    } catch {
        // ignore broken or blocked storage
    }
    return {};
}

function AdapterIdentity({ answers }: { answers: Answers }) {
    const name = getAdapterName(answers);
    return (
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center', minWidth: 0 }}>
            <Avatar
                variant="rounded"
                src={answers.icon?.data}
                alt=""
                sx={{ width: 56, height: 56, bgcolor: 'secondary.main', fontSize: 28, fontWeight: 500 }}
            >
                {(name[0] || '?').toUpperCase()}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
                <Typography
                    variant="h5"
                    component="p"
                    sx={{ fontWeight: 500, overflowWrap: 'anywhere', color: name ? 'text.primary' : 'text.disabled' }}
                >
                    ioBroker.{name || 'your-adapter'}
                </Typography>
                <Typography variant="body2" color="text.secondary" noWrap>
                    {answers.title || 'A new adapter'}
                </Typography>
            </Box>
        </Stack>
    );
}

export function Wizard() {
    const theme = useTheme();
    const wide = useMediaQuery(theme.breakpoints.up('md'));
    const [answers, setAnswers] = useState<Answers>(loadAnswers);
    const [activeTitle, setActiveTitle] = useState(groups[0].title);
    const [touched, setTouched] = useState<Set<string>>(new Set());
    const [attempted, setAttempted] = useState<Set<string>>(new Set());
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [nameWarning, setNameWarning] = useState('');
    const [confirmReset, setConfirmReset] = useState(false);
    const headline = useRef<HTMLHeadingElement>(null);

    const resolved = useMemo(() => resolveAnswers(answers), [answers]);
    const steps = useMemo(
        () => [...groups.filter(g => resolved.visible[g.title].length > 0).map(g => g.title), CREATE_STEP],
        [resolved],
    );
    const activeIndex = Math.max(0, steps.indexOf(activeTitle));
    const activeGroup = groups.find(g => g.title === steps[activeIndex]);

    useEffect(() => {
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
        } catch {
            // storage full or blocked; the wizard works without it
        }
    }, [answers]);

    // Validate with the checks of create-adapter (some of them are async)
    useEffect(() => {
        let current = true;
        void validateAnswers(resolved).then(result => current && setErrors(result));
        return () => {
            current = false;
        };
    }, [resolved]);

    // Warn (but do not block) if the adapter name is already taken on npm, like the CLI does
    const adapterName = getAdapterName(resolved.effective);
    const nameIsValid = !!adapterName && !errors.adapterName;
    useEffect(() => {
        setNameWarning('');
        if (!nameIsValid) {
            return;
        }
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            const exists = await adapterExistsOnNpm(adapterName, controller.signal);
            if (exists) {
                setNameWarning(
                    `ioBroker.${adapterName} already exists on npm. Choose another name, unless it is your own adapter.`,
                );
            }
        }, 600);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [adapterName, nameIsValid]);

    const errorsOfGroup = (title: string): StepError[] => {
        const result: StepError[] = resolved.visible[title]
            .filter(q => errors[q.name])
            .map(q => ({ group: title, label: q.label, message: errors[q.name] }));
        if (title === 'Administrative' && errors.licenseInformation) {
            result.push({ group: title, label: 'License model', message: errors.licenseInformation });
        }
        return result;
    };
    const allErrors = steps.filter(s => s !== CREATE_STEP).flatMap(errorsOfGroup);

    const showStep = (index: number): void => {
        setActiveTitle(steps[index]);
        window.scrollTo({ top: 0 });
        setTimeout(() => headline.current?.focus(), 0);
    };
    const canOpen = (index: number): boolean => index <= activeIndex || steps.slice(0, index).every(s => s === CREATE_STEP || !errorsOfGroup(s).length);
    const next = (): void => {
        if (activeGroup && errorsOfGroup(activeGroup.title).length) {
            setAttempted(new Set(attempted).add(activeGroup.title));
            return;
        }
        showStep(activeIndex + 1);
    };

    const change = (name: string, value: unknown): void => setAnswers(prev => ({ ...prev, [name]: value }));
    const touch = (name: string): void => {
        if (!touched.has(name)) {
            setTouched(new Set(touched).add(name));
        }
    };
    const visibleError = (name: string): string | undefined =>
        touched.has(name) || (activeGroup && attempted.has(activeGroup.title)) ? errors[name] : undefined;

    const stepper = (
        <Stepper activeStep={activeIndex} orientation="vertical" nonLinear>
            {steps.map((title, index) => {
                const hasError = title !== CREATE_STEP && attempted.has(title) && errorsOfGroup(title).length > 0;
                return (
                    <Step key={title} completed={index < activeIndex && !errorsOfGroup(title).length}>
                        <StepButton onClick={() => showStep(index)} disabled={!canOpen(index)}>
                            <StepLabel error={hasError}>{title === CREATE_STEP ? 'Create adapter' : title}</StepLabel>
                        </StepButton>
                    </Step>
                );
            })}
        </Stepper>
    );

    return (
        <Grid container spacing={3}>
            {wide ? (
                <Grid size={{ md: 3 }}>
                    <Box sx={{ position: 'sticky', top: 88 }}>
                        {stepper}
                        <Button size="small" color="inherit" sx={{ mt: 3, color: 'text.secondary' }} onClick={() => setConfirmReset(true)}>
                            Start over
                        </Button>
                    </Box>
                </Grid>
            ) : null}
            <Grid size={{ xs: 12, md: 9 }}>
                <Paper variant="outlined" sx={{ p: { xs: 2, sm: 4 }, borderRadius: 3 }}>
                    <AdapterIdentity answers={resolved.effective} />
                    {!wide ? (
                        <Box sx={{ mt: 3 }}>
                            <Typography variant="body2" color="text.secondary">
                                Step {activeIndex + 1} of {steps.length}
                            </Typography>
                            <LinearProgress variant="determinate" value={((activeIndex + 1) / steps.length) * 100} sx={{ mt: 0.5 }} />
                        </Box>
                    ) : null}
                    <Box sx={{ borderTop: '1px solid', borderColor: 'divider', mt: 3, pt: 3 }}>
                        <Typography variant="h6" component="h2" ref={headline} tabIndex={-1} sx={{ outline: 'none', mb: 3 }}>
                            {activeGroup ? activeGroup.headline : 'Everything ready? Create your adapter.'}
                        </Typography>

                        {activeGroup ? (
                            <Stack spacing={3.5}>
                                {resolved.visible[activeGroup.title].map(question => (
                                    <QuestionField
                                        key={question.name}
                                        question={question}
                                        value={resolved.effective[question.name]}
                                        error={visibleError(question.name)}
                                        warning={question.name === 'adapterName' ? nameWarning : undefined}
                                        onChange={value => change(question.name, value)}
                                        onBlur={() => touch(question.name)}
                                        hideMessage={getMessage(question) === activeGroup.headline}
                                    />
                                ))}
                                {activeGroup.title === 'Administrative' ? (
                                    <LicenseInformationField
                                        value={resolved.effective.licenseInformation}
                                        error={visibleError('licenseInformation')}
                                        onChange={value => change('licenseInformation', value)}
                                        onBlur={() => touch('licenseInformation')}
                                    />
                                ) : null}
                            </Stack>
                        ) : (
                            <GenerateStep
                                answers={answers}
                                resolved={resolved}
                                errors={allErrors}
                                onShowGroup={title => {
                                    setAttempted(new Set(attempted).add(title));
                                    showStep(steps.indexOf(title));
                                }}
                            />
                        )}
                    </Box>

                    <Stack direction="row" spacing={1} sx={{ mt: 4, justifyContent: 'space-between' }}>
                        <Button variant="outlined" disabled={activeIndex === 0} onClick={() => showStep(activeIndex - 1)}>
                            Back
                        </Button>
                        {activeGroup ? (
                            <Button variant="contained" onClick={next}>
                                Next
                            </Button>
                        ) : null}
                    </Stack>
                </Paper>
                {!wide ? (
                    <Button size="small" color="inherit" sx={{ mt: 2, color: 'text.secondary' }} onClick={() => setConfirmReset(true)}>
                        Start over
                    </Button>
                ) : null}
            </Grid>

            <Dialog open={confirmReset} onClose={() => setConfirmReset(false)}>
                <DialogTitle>Start over?</DialogTitle>
                <DialogContent>
                    <DialogContentText>All answers in this browser are deleted.</DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirmReset(false)}>Keep answers</Button>
                    <Button
                        color="error"
                        onClick={() => {
                            setAnswers({});
                            setTouched(new Set());
                            setAttempted(new Set());
                            setConfirmReset(false);
                            showStep(0);
                        }}
                    >
                        Delete answers
                    </Button>
                </DialogActions>
            </Dialog>
        </Grid>
    );
}
