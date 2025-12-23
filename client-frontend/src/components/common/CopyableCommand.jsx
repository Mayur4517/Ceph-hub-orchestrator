import React from 'react';
import { Box, Paper, Typography, IconButton, Tooltip, TextField } from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';

export default function CopyableCommand({ command, language = 'bash', title }) {
    const [copied, setCopied] = React.useState(false);

    const handleCopy = () => {
        navigator.clipboard.writeText(command);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <Paper sx={{ p: 2, bgcolor: '#1e1e1e', position: 'relative', mb: 2 }}>
            {title && (
                <Typography variant="subtitle2" sx={{ color: '#9cdcfe', mb: 1 }}>
                    {title}
                </Typography>
            )}
            <Box sx={{ position: 'relative' }}>
                <TextField
                    multiline
                    fullWidth
                    value={command}
                    InputProps={{
                        readOnly: true,
                        sx: {
                            fontFamily: 'monospace',
                            fontSize: '13px',
                            color: '#d4d4d4',
                            bgcolor: '#1e1e1e',
                            '& .MuiOutlinedInput-notchedOutline': { border: 'none' }
                        }
                    }}
                    sx={{ '& .MuiInputBase-root': { padding: 1 } }}
                />
                <Tooltip title={copied ? 'Copied!' : 'Copy to clipboard'}>
                    <IconButton
                        onClick={handleCopy}
                        sx={{
                            position: 'absolute',
                            top: 8,
                            right: 8,
                            bgcolor: 'rgba(255,255,255,0.1)',
                            '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' }
                        }}
                        size="small"
                    >
                        <ContentCopyIcon fontSize="small" sx={{ color: 'white' }} />
                    </IconButton>
                </Tooltip>
            </Box>
        </Paper>
    );
}
