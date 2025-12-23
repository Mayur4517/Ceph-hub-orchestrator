import React from 'react';
import { Box, Paper, Typography, IconButton, Tooltip } from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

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
                <SyntaxHighlighter
                    language={language}
                    style={vscDarkPlus}
                    customStyle={{
                        margin: 0,
                        padding: '12px',
                        borderRadius: '4px',
                        fontSize: '13px'
                    }}
                >
                    {command}
                </SyntaxHighlighter>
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
