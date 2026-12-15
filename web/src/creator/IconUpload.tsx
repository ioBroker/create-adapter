import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import { Box, Button, FormHelperText, Stack, Typography } from '@mui/material';
import { useRef, useState, type DragEvent } from 'react';
import type { UploadedIcon } from './model.ts';

const MAX_SIZE = 500 * 1024;
const EXTENSIONS: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/gif': 'gif',
    'image/svg+xml': 'svg',
};

function readAsDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error('The file cannot be read.'));
        reader.readAsDataURL(file);
    });
}

export function IconUpload(props: { value?: UploadedIcon; onChange: (icon: UploadedIcon | undefined) => void }) {
    const { value, onChange } = props;
    const input = useRef<HTMLInputElement>(null);
    const [error, setError] = useState('');
    const [dragging, setDragging] = useState(false);

    const handleFile = async (file: File | undefined): Promise<void> => {
        if (!file) {
            return;
        }
        const extension = EXTENSIONS[file.type];
        if (!extension) {
            setError('Use a PNG, SVG, JPG or GIF image.');
            return;
        }
        if (file.size > MAX_SIZE) {
            setError(`The image has ${Math.round(file.size / 1024)} KB. Use one with up to 500 KB.`);
            return;
        }
        try {
            const data = await readAsDataUrl(file);
            setError('');
            onChange({ data, extension });
        } catch (e) {
            setError((e as Error).message);
        }
    };

    const onDrop = (e: DragEvent<HTMLElement>): void => {
        e.preventDefault();
        setDragging(false);
        void handleFile(e.dataTransfer.files[0]);
    };

    return (
        <Box>
            <Box
                role="button"
                tabIndex={0}
                aria-label="Choose an adapter icon"
                onClick={() => input.current?.click()}
                onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        input.current?.click();
                    }
                }}
                onDragOver={e => {
                    e.preventDefault();
                    setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 2,
                    p: 2,
                    border: '2px dashed',
                    borderColor: dragging ? 'secondary.main' : 'divider',
                    borderRadius: 2,
                    bgcolor: dragging ? 'action.hover' : 'transparent',
                    cursor: 'pointer',
                    '&:focus-visible': { outline: '2px solid', outlineColor: 'secondary.main', outlineOffset: 2 },
                }}
            >
                <Box
                    sx={{
                        width: 64,
                        height: 64,
                        flexShrink: 0,
                        display: 'grid',
                        placeItems: 'center',
                        borderRadius: 1,
                        bgcolor: 'action.selected',
                        overflow: 'hidden',
                    }}
                >
                    {value ? (
                        <img src={value.data} alt="Adapter icon" style={{ maxWidth: '100%', maxHeight: '100%' }} />
                    ) : (
                        <ImageOutlinedIcon color="action" fontSize="large" />
                    )}
                </Box>
                <Stack>
                    <Typography variant="body1">
                        {value ? 'Drop another image here or click to replace it' : 'Drop an image here or click to choose one'}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        Square PNG, SVG, JPG or GIF, up to 500 KB. Without an icon, the default creator icon is used.
                    </Typography>
                </Stack>
                <input
                    ref={input}
                    type="file"
                    hidden
                    accept={Object.keys(EXTENSIONS).join(',')}
                    onChange={e => {
                        void handleFile(e.target.files?.[0]);
                        e.target.value = '';
                    }}
                />
            </Box>
            {value ? (
                <Button
                    size="small"
                    startIcon={<DeleteOutlineIcon />}
                    sx={{ mt: 1 }}
                    onClick={() => {
                        setError('');
                        onChange(undefined);
                    }}
                >
                    Remove icon
                </Button>
            ) : null}
            {error ? <FormHelperText error>{error}</FormHelperText> : null}
        </Box>
    );
}
