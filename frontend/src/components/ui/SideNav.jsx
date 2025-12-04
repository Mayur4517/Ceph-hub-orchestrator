import React from 'react';
import { Box, List, ListItem, ListItemButton, ListItemText, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';

const SideNav = ({ items, activeItem, onItemClick }) => {
    const theme = useTheme();

    return (
        <Box
            sx={{
                width: 240,
                height: '100%',
                borderRight: `1px solid ${theme.palette.divider}`,
                backgroundColor: theme.palette.background.paper,
                display: 'flex',
                flexDirection: 'column',
            }}
        >
            <Box sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
                <Typography variant="h2" sx={{ color: theme.palette.primary.main }}>
                    Ceph Hub
                </Typography>
            </Box>
            <List sx={{ pt: 2 }}>
                {items.map((item) => (
                    <ListItem key={item.id} disablePadding>
                        <ListItemButton
                            selected={activeItem === item.id}
                            onClick={() => onItemClick(item.id)}
                            sx={{
                                mx: 1,
                                borderRadius: 1,
                                '&.Mui-selected': {
                                    backgroundColor: 'rgba(110, 59, 220, 0.12)',
                                    borderLeft: `3px solid ${theme.palette.primary.main}`,
                                    '&:hover': {
                                        backgroundColor: 'rgba(110, 59, 220, 0.18)',
                                    },
                                },
                                '&:hover': {
                                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                                },
                            }}
                        >
                            <ListItemText
                                primary={item.label}
                                primaryTypographyProps={{
                                    fontWeight: activeItem === item.id ? 600 : 400,
                                    color: activeItem === item.id ? theme.palette.primary.main : theme.palette.text.secondary,
                                }}
                            />
                        </ListItemButton>
                    </ListItem>
                ))}
            </List>
        </Box>
    );
};

export default SideNav;
