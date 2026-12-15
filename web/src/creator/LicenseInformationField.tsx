import { FormControl, FormControlLabel, FormLabel, Radio, RadioGroup, TextField, Typography } from '@mui/material';
import type { LicenseInformation } from './model.ts';

const TYPES: { value: LicenseInformation['type']; label: string; description: string }[] = [
    { value: 'free', label: 'Free', description: 'All functions can be used without paying' },
    { value: 'limited', label: 'Limited', description: 'Some functions need a paid license' },
    { value: 'commercial', label: 'Commercial', description: 'A license is required for commercial use only' },
    { value: 'paid', label: 'Paid', description: 'The adapter does not work without a paid license' },
];

/** "licenseInformation" in io-package.json; not a CLI question, but supported by the templates of create-adapter */
export function LicenseInformationField(props: {
    value?: LicenseInformation;
    error?: string;
    onChange: (value: LicenseInformation) => void;
    onBlur: () => void;
}) {
    const { error, onChange, onBlur } = props;
    const value = props.value || { type: 'free' };
    return (
        <FormControl component="fieldset" fullWidth>
            <FormLabel component="legend" sx={{ fontWeight: 500, color: 'text.primary' }}>
                License model
            </FormLabel>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                Does the adapter need a paid license to work?
            </Typography>
            <RadioGroup
                name="licenseType"
                value={value.type}
                onChange={e => onChange({ ...value, type: e.target.value as LicenseInformation['type'] })}
            >
                {TYPES.map(t => (
                    <FormControlLabel
                        key={t.value}
                        value={t.value}
                        sx={{ alignItems: 'flex-start', mt: 0.5, '& .MuiRadio-root': { pt: 0.25 } }}
                        control={<Radio />}
                        label={
                            <span>
                                {t.label}
                                <Typography component="span" variant="body2" color="text.secondary" sx={{ display: 'block' }}>
                                    {t.description}
                                </Typography>
                            </span>
                        }
                    />
                ))}
            </RadioGroup>
            {value.type !== 'free' ? (
                <TextField
                    sx={{ mt: 2 }}
                    fullWidth
                    required
                    name="licenseLink"
                    label="License information link"
                    placeholder="https://"
                    value={value.link ?? ''}
                    error={!!error}
                    helperText={error || 'The page that describes the license conditions and prices'}
                    onChange={e => onChange({ ...value, link: e.target.value })}
                    onBlur={onBlur}
                />
            ) : null}
        </FormControl>
    );
}
