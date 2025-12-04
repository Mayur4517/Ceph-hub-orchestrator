import React from 'react';
import { Card as MuiCard, Box, Typography, Divider } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import ScrollArea from './ScrollArea';

const Card = ({ title, children, footer, status, noScroll, ...props }) => {
    const theme = useTheme();

    return (
        <MuiCard
            {...props}
            sx={{
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                ...props.sx,
            }}
        >
            {title && (
                <>
                    <Box
                        sx={{
                            padding: theme.spacing(2),
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            backgroundColor: theme.palette.background.paper,
                        }}
                    >
                        <Typography variant="h3" component="h2" sx={{ color: theme.palette.text.primary }}>
                            {title}
                        </Typography>
                        {status && (
                            <Box
                                sx={{
                                    width: 8,
                                    height: 8,
                                    borderRadius: '50%',
                                    backgroundColor: status === 'success' ? theme.palette.success.main :
                                        status === 'error' ? theme.palette.error.main :
                                            status === 'warning' ? theme.palette.warning.main :
                                                theme.palette.text.secondary,
                                }}
                            />
                        )}
                    </Box>
                    <Divider />
                </>
            )}

            <Box sx={{ flex: 1, overflow: 'hidden', position: 'relative' }}>
                {noScroll ? (
                    <Box sx={{ padding: theme.spacing(2), height: '100%' }}>
                        {children}
                    </Box>
                ) : (
                    <ScrollArea>
                        <Box sx={{ padding: theme.spacing(2) }}>
                            {children}
                        </Box>
                    </ScrollArea>
                )}
            </Box>

            {footer && (
                <>
                    <Divider />
                    <Box
                        sx={{
                            padding: theme.spacing(2),
                            backgroundColor: theme.palette.background.default, // Slightly darker for footer
                            display: 'flex',
                            justifyContent: 'flex-end',
                            gap: theme.spacing(1),
                        }}
                    >
                        {footer}
                    </Box>
                </>
            )}
        </MuiCard>
    );
};

export default Card;
