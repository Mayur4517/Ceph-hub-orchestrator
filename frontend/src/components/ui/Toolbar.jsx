import React from 'react';
import { Box, Typography, TextField, Button } from '@mui/material';
import { useTheme } from '@mui/material/styles';

const Toolbar = ({ title, navItems, activeItem, onItemClick, onSearch, actions }) => {
    const theme = useTheme();

    return (
        <Box
            sx={{
                height: 64,
                borderBottom: `1px solid ${theme.palette.divider}`,
                backgroundColor: theme.palette.background.paper,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                px: 3,
            }}
        >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <img src="/zoho-logo.png" alt="Zoho Logo" style={{ height: '32px', width: 'auto' }} />
                    <Typography variant="h6" sx={{ color: theme.palette.primary.main, fontWeight: 'bold' }}>
                        Ceph Hub
                    </Typography>
                </Box>

                {navItems && (
                    <Box sx={{ display: 'flex', gap: 1 }}>
                        {navItems.map((item) => (
                            <Button
                                key={item.id}
                                onClick={() => onItemClick(item.id)}
                                sx={{
                                    color: activeItem === item.id ? theme.palette.text.primary : theme.palette.text.secondary,
                                    fontWeight: activeItem === item.id ? 600 : 400,
                                    textTransform: 'none',
                                    minWidth: 'auto',
                                    px: 2,
                                    '&:hover': {
                                        backgroundColor: 'rgba(255, 255, 255, 0.05)',
                                        color: theme.palette.text.primary,
                                    },
                                    position: 'relative',
                                    '&::after': activeItem === item.id ? {
                                        content: '""',
                                        position: 'absolute',
                                        bottom: 0,
                                        left: 0,
                                        width: '100%',
                                        height: '2px',
                                        backgroundColor: theme.palette.primary.main,
                                    } : {},
                                }}
                            >
                                {item.label}
                            </Button>
                        ))}
                    </Box>
                )}
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                {onSearch && (
                    <TextField
                        placeholder="Search..."
                        size="small"
                        variant="outlined"
                        onChange={(e) => onSearch(e.target.value)}
                        sx={{ width: 300 }}
                    />
                )}
                {actions}
            </Box>
        </Box>
    );
};

export default Toolbar;
