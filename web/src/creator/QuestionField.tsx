import {
    Checkbox,
    FormControl,
    FormControlLabel,
    FormGroup,
    FormHelperText,
    FormLabel,
    MenuItem,
    Radio,
    RadioGroup,
    Switch,
    TextField,
    Typography,
} from '@mui/material';
import type { ReactNode } from 'react';
import { AdapterSettingsEditor } from './AdapterSettingsEditor.tsx';
import { IconUpload } from './IconUpload.tsx';
import {
    choiceLabel,
    choiceValue,
    getHint,
    getMessage,
    type AdapterSetting,
    type Choice,
    type Question,
    type UploadedIcon,
} from './model.ts';

export interface QuestionFieldProps {
    question: Question;
    value: any;
    /** Shown only if the field was touched or the user tried to continue */
    error?: string;
    /** Additional, non-blocking information (e.g. "this adapter name already exists") */
    warning?: string;
    onChange: (value: any) => void;
    onBlur: () => void;
    /** Do not repeat the question text (e.g. if it is the same as the headline of the step) */
    hideMessage?: boolean;
}

/** Selects with up to this number of choices are shown as radio buttons */
const MAX_RADIO_CHOICES = 4;

/** "Yes"/"No", or the text of the choice if it has one (e.g. "I want to specify everything!" for expert mode) */
function switchLabel(choices: (string | Choice)[], value: 'yes' | 'no'): string {
    const choice = choices.find(c => choiceValue(c) === value);
    if (choice && typeof choice !== 'string' && choice.message) {
        return choiceLabel(choice).label;
    }
    return value === 'yes' ? 'Yes' : 'No';
}

function ChoiceText({ label, description }: { label: string; description: string }) {
    return (
        <span>
            {label}
            {description ? (
                <Typography component="span" variant="body2" color="text.secondary" sx={{ display: 'block' }}>
                    {description}
                </Typography>
            ) : null}
        </span>
    );
}

function Fieldset(props: {
    question: Question;
    error?: string;
    warning?: string;
    hideMessage?: boolean;
    children: ReactNode;
}) {
    const { question, error, warning, hideMessage, children } = props;
    const hint = getHint(question);
    return (
        <FormControl component="fieldset" error={!!error} fullWidth required={!question.optional}>
            <FormLabel component="legend" sx={{ fontWeight: 500, color: 'text.primary' }}>
                {question.label}
            </FormLabel>
            {hideMessage ? null : (
                <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                    {getMessage(question)}
                    {hint && hint !== 'optional' ? ` (${hint})` : ''}
                </Typography>
            )}
            {children}
            {error || warning ? (
                <FormHelperText sx={{ mx: 0 }} error={!!error}>
                    {error || warning}
                </FormHelperText>
            ) : null}
        </FormControl>
    );
}

export function QuestionField(props: QuestionFieldProps) {
    const { question, value, error, warning, onChange, onBlur, hideMessage } = props;
    const name = question.name;

    if (question.type === 'web_upload') {
        return (
            <Fieldset question={question} error={error}>
                <IconUpload value={value as UploadedIcon | undefined} onChange={onChange} />
            </Fieldset>
        );
    }

    if (question.type === 'web_unknown' && name === 'adapterSettings') {
        return (
            <Fieldset question={question} error={error} hideMessage={hideMessage}>
                <AdapterSettingsEditor value={(value as AdapterSetting[]) || []} onChange={onChange} />
            </Fieldset>
        );
    }

    if (question.type === 'input' || question.type === 'numeral') {
        const hint = getHint(question);
        const helper = error || warning || `${getMessage(question)}${hint && hint !== 'optional' ? ` (${hint})` : ''}`;
        return (
            <TextField
                fullWidth
                id={`q-${name}`}
                name={name}
                label={question.label}
                required={!question.optional}
                type={question.type === 'numeral' ? 'number' : name === 'authorEmail' ? 'email' : 'text'}
                value={value ?? ''}
                error={!!error}
                helperText={helper}
                autoComplete={name === 'authorName' ? 'name' : name === 'authorEmail' ? 'email' : 'off'}
                slotProps={{
                    htmlInput: question.type === 'numeral' ? { min: question.min, max: question.max } : undefined,
                    formHelperText: { sx: warning && !error ? { color: 'warning.main' } : undefined },
                }}
                onChange={e =>
                    onChange(
                        question.type === 'numeral'
                            ? e.target.value === ''
                                ? undefined
                                : Number(e.target.value)
                            : e.target.value,
                    )
                }
                onBlur={onBlur}
            />
        );
    }

    const choices = question.choices || [];

    if (question.type === 'multiselect') {
        const selected: string[] = Array.isArray(value) ? value : [];
        return (
            <Fieldset question={{ ...question, optional: true }} error={error}>
                <FormGroup>
                    {choices.map(choice => {
                        const v = choiceValue(choice);
                        return (
                            <FormControlLabel
                                key={v}
                                sx={{ alignItems: 'flex-start', mt: 0.5, '& .MuiCheckbox-root': { pt: 0.25 } }}
                                control={
                                    <Checkbox
                                        name={`${name}-${v}`}
                                        checked={selected.includes(v)}
                                        onChange={(_e, checked) => {
                                            onChange(checked ? [...selected, v] : selected.filter(s => s !== v));
                                            onBlur();
                                        }}
                                    />
                                }
                                label={<ChoiceText {...choiceLabel(choice)} />}
                            />
                        );
                    })}
                </FormGroup>
            </Fieldset>
        );
    }

    // select
    const values = choices.map(choiceValue);
    if (values.length === 2 && values.includes('yes') && values.includes('no')) {
        return (
            <Fieldset question={{ ...question, optional: true }} error={error}>
                <FormControlLabel
                    control={
                        <Switch
                            name={name}
                            checked={value === 'yes'}
                            onChange={(_e, checked) => {
                                onChange(checked ? 'yes' : 'no');
                                onBlur();
                            }}
                        />
                    }
                    label={switchLabel(choices, value === 'yes' ? 'yes' : 'no')}
                />
            </Fieldset>
        );
    }

    const allowEmpty = !!question.optional && question.initial === undefined && name !== 'expert';

    if (choices.length <= MAX_RADIO_CHOICES) {
        return (
            <Fieldset question={question} error={error}>
                <RadioGroup
                    name={name}
                    value={value ?? ''}
                    onChange={e => {
                        onChange(e.target.value === '' ? undefined : e.target.value);
                        onBlur();
                    }}
                >
                    {choices.map(choice => (
                        <FormControlLabel
                            key={choiceValue(choice)}
                            value={choiceValue(choice)}
                            sx={{ alignItems: 'flex-start', mt: 0.5, '& .MuiRadio-root': { pt: 0.25 } }}
                            control={<Radio />}
                            label={<ChoiceText {...choiceLabel(choice)} />}
                        />
                    ))}
                    {allowEmpty ? (
                        <FormControlLabel
                            value=""
                            sx={{ mt: 0.5 }}
                            control={<Radio />}
                            label={<ChoiceText label="Not specified" description="" />}
                        />
                    ) : null}
                </RadioGroup>
            </Fieldset>
        );
    }

    return (
        <TextField
            select
            fullWidth
            id={`q-${name}`}
            name={name}
            label={question.label}
            required={!question.optional}
            value={value ?? ''}
            error={!!error}
            helperText={error || getMessage(question)}
            onChange={e => onChange(e.target.value === '' ? undefined : e.target.value)}
            onBlur={onBlur}
            slotProps={{
                select: {
                    renderValue: selected => {
                        const choice = choices.find(c => choiceValue(c) === selected);
                        return choice ? choiceLabel(choice).label : '';
                    },
                },
            }}
        >
            {allowEmpty ? (
                <MenuItem value="">
                    <em>Not specified</em>
                </MenuItem>
            ) : null}
            {choices.map(choice => (
                <MenuItem key={choiceValue(choice)} value={choiceValue(choice)}>
                    <ChoiceText {...choiceLabel(choice)} />
                </MenuItem>
            ))}
        </TextField>
    );
}
