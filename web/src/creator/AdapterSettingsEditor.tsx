import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import { Box, Button, Checkbox, FormControlLabel, IconButton, MenuItem, Stack, TextField, Tooltip, Typography } from '@mui/material';
import type { AdapterSetting } from './model.ts';

const TYPES: { value: AdapterSetting['inputType']; label: string }[] = [
    { value: 'text', label: 'Text' },
    { value: 'number', label: 'Number' },
    { value: 'checkbox', label: 'Checkbox' },
    { value: 'select', label: 'Selection' },
];

function defaultFor(type: AdapterSetting['inputType']): Pick<AdapterSetting, 'defaultValue' | 'options'> {
    switch (type) {
        case 'number':
            return { defaultValue: 0 };
        case 'checkbox':
            return { defaultValue: false };
        case 'select':
            return { defaultValue: 'item1', options: [{ text: 'Item 1', value: 'item1' }] };
        default:
            return { defaultValue: '' };
    }
}

function nextKey(settings: AdapterSetting[]): string {
    let i = settings.length + 1;
    while (settings.some(s => s.key === `option${i}`)) {
        i++;
    }
    return `option${i}`;
}

function OptionsEditor(props: { setting: AdapterSetting; onChange: (setting: AdapterSetting) => void }) {
    const { setting, onChange } = props;
    const options = setting.options || [];
    const update = (newOptions: { text: string; value: string }[]): void => {
        const defaultValue = newOptions.some(o => o.value === setting.defaultValue) ? setting.defaultValue : newOptions[0]?.value;
        onChange({ ...setting, options: newOptions, defaultValue });
    };
    return (
        <Box sx={{ pl: { sm: 2 }, borderLeft: { sm: '2px solid' }, borderColor: { sm: 'divider' } }}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                Options of “{setting.label || setting.key}”
            </Typography>
            <Stack spacing={1}>
                {options.map((option, i) => (
                    <Stack key={i} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <TextField
                            size="small"
                            label="Text"
                            value={option.text}
                            onChange={e => update(options.map((o, j) => (j === i ? { ...o, text: e.target.value } : o)))}
                        />
                        <TextField
                            size="small"
                            label="Value"
                            value={option.value}
                            error={!option.value}
                            onChange={e => update(options.map((o, j) => (j === i ? { ...o, value: e.target.value } : o)))}
                        />
                        <Tooltip title="Delete option">
                            <span>
                                <IconButton
                                    aria-label={`Delete option ${option.text}`}
                                    disabled={options.length <= 1}
                                    onClick={() => update(options.filter((_o, j) => j !== i))}
                                >
                                    <DeleteOutlineIcon fontSize="small" />
                                </IconButton>
                            </span>
                        </Tooltip>
                    </Stack>
                ))}
            </Stack>
            <Button
                size="small"
                startIcon={<AddIcon />}
                sx={{ mt: 1 }}
                onClick={() => update([...options, { text: `Item ${options.length + 1}`, value: `item${options.length + 1}` }])}
            >
                Add option
            </Button>
        </Box>
    );
}

function SettingRow(props: { setting: AdapterSetting; onChange: (setting: AdapterSetting) => void; onDelete: () => void }) {
    const { setting, onChange, onDelete } = props;
    const keyValid = /^[A-Za-z_][A-Za-z0-9_]*$/.test(setting.key);

    let defaultField;
    switch (setting.inputType) {
        case 'checkbox':
            defaultField = (
                <FormControlLabel
                    sx={{ m: 0 }}
                    control={
                        <Checkbox
                            checked={!!setting.defaultValue}
                            onChange={(_e, checked) => onChange({ ...setting, defaultValue: checked })}
                        />
                    }
                    label="Checked by default"
                />
            );
            break;
        case 'select':
            defaultField = (
                <TextField
                    select
                    size="small"
                    label="Default"
                    value={setting.defaultValue ?? ''}
                    onChange={e => onChange({ ...setting, defaultValue: e.target.value })}
                >
                    {(setting.options || []).map(o => (
                        <MenuItem key={o.value} value={o.value}>
                            {o.text || o.value}
                        </MenuItem>
                    ))}
                </TextField>
            );
            break;
        default:
            defaultField = (
                <TextField
                    size="small"
                    label="Default"
                    type={setting.inputType === 'number' ? 'number' : 'text'}
                    value={setting.defaultValue ?? ''}
                    onChange={e =>
                        onChange({
                            ...setting,
                            defaultValue: setting.inputType === 'number' ? Number(e.target.value) : e.target.value,
                        })
                    }
                />
            );
    }

    return (
        <Stack spacing={1.5} sx={{ py: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
            <Box
                sx={{
                    display: 'grid',
                    gap: 1.5,
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'minmax(0, 1fr) minmax(0, 1fr) 8.5rem 11rem 2.5rem' },
                    alignItems: 'start',
                }}
            >
                <TextField
                    size="small"
                    label="Name"
                    required
                    value={setting.key}
                    error={!keyValid}
                    helperText={keyValid ? 'Used in the code: this.config.' + setting.key : 'Letters, digits and _'}
                    onChange={e => onChange({ ...setting, key: e.target.value.trim() })}
                />
                <TextField
                    size="small"
                    label="Label"
                    value={setting.label ?? ''}
                    helperText="Shown in the admin UI"
                    onChange={e => onChange({ ...setting, label: e.target.value || undefined })}
                />
                <TextField
                    select
                    size="small"
                    label="Type"
                    value={setting.inputType}
                    onChange={e => {
                        const inputType = e.target.value as AdapterSetting['inputType'];
                        const { options: _options, ...rest } = setting;
                        onChange({ ...rest, inputType, ...defaultFor(inputType) });
                    }}
                >
                    {TYPES.map(t => (
                        <MenuItem key={t.value} value={t.value}>
                            {t.label}
                        </MenuItem>
                    ))}
                </TextField>
                {defaultField}
                <Tooltip title="Delete setting">
                    <IconButton aria-label={`Delete setting ${setting.key}`} onClick={onDelete} sx={{ justifySelf: 'start', mt: { md: 0.25 } }}>
                        <DeleteOutlineIcon />
                    </IconButton>
                </Tooltip>
            </Box>
            {setting.inputType === 'select' ? <OptionsEditor setting={setting} onChange={onChange} /> : null}
        </Stack>
    );
}

/** Editor for the instance settings ("native" in io-package.json) of the new adapter */
export function AdapterSettingsEditor(props: { value: AdapterSetting[]; onChange: (value: AdapterSetting[]) => void }) {
    const { value, onChange } = props;
    return (
        <Box>
            {value.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                    The adapter has no settings yet.
                </Typography>
            ) : null}
            {value.map((setting, i) => (
                <SettingRow
                    key={i}
                    setting={setting}
                    onChange={s => onChange(value.map((old, j) => (j === i ? s : old)))}
                    onDelete={() => onChange(value.filter((_s, j) => j !== i))}
                />
            ))}
            <Button
                startIcon={<AddIcon />}
                sx={{ mt: 1.5 }}
                onClick={() => onChange([...value, { key: nextKey(value), inputType: 'text', defaultValue: '' }])}
            >
                Add setting
            </Button>
        </Box>
    );
}
