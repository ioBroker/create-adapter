import React from 'react';
import { Box, Checkbox, FormControlLabel, TextField } from '@mui/material';
import { I18n } from '@iobroker/gui-components';

/**
 * The settings of the adapter. Add your own settings here.
 * The labels are translated in i18n/*.json.
 *
 * @param {object} props
 * @param {Record<string, any>} props.native The configuration of the adapter instance (native part of the instance object)
 * @param {(attr: string, value: any) => void} props.onChange Changes one value of the configuration
 */
export default function Settings(props) {
	return (
		<Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2, p: 2 }}>
			<FormControlLabel
				control={
					<Checkbox
						checked={!!props.native.option1}
						onChange={e => props.onChange('option1', e.target.checked)}
					/>
				}
				label={I18n.t('option1')}
			/>
			<TextField
				variant="standard"
				label={I18n.t('option2')}
				type="text"
				value={props.native.option2 ?? ''}
				onChange={e => props.onChange('option2', e.target.value)}
			/>
		</Box>
	);
}
