import React from 'react';
import {
    Box,
    List,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    Typography,
    Divider,
    Avatar
} from '@mui/material';
import {
    Dashboard as DashboardIcon,
    Storage as StorageIcon,
    Cloud as CloudIcon,
    Folder as FolderIcon,
    Dns as DnsIcon,
    Settings as SettingsIcon,
    Logout as LogoutIcon,
    BarChart as MetricsIcon
} from '@mui/icons-material';

import {
    Brightness4 as MoonIcon,
    Brightness7 as SunIcon
} from '@mui/icons-material';

const Sidebar = ({ activeTab, setActiveTab, onLogout, user, toggleTheme, mode }) => {
    const menuItems = [
        { id: 'dashboard', icon: <DashboardIcon />, label: 'Dashboard' },
        { id: 'metrics', icon: <MetricsIcon />, label: 'Metrics' },
        { type: 'divider', label: 'Storage' },
        { id: 'block', icon: <StorageIcon />, label: 'Block Volumes' },
        { id: 'object', icon: <CloudIcon />, label: 'Object Store' },
        { id: 'cephfs', icon: <FolderIcon />, label: 'File Systems' },
        { type: 'divider', label: 'Infrastructure' },
        { id: 'compute', icon: <DnsIcon />, label: 'Compute Nodes' },
        { id: 'settings', icon: <SettingsIcon />, label: 'Configuration' },
    ];

    return (
        <Box
            sx={{
                width: 256,
                height: '100vh',
                bgcolor: '#111827', // Always dark sidebar
                color: 'grey.400',
                display: 'flex',
                flexDirection: 'column',
                position: 'fixed',
                left: 0,
                top: 0,
                zIndex: 1200,
                borderRight: '1px solid #1F2937'
            }}
        >
            {/* Branding */}
            <Box sx={{ height: 64, display: 'flex', alignItems: 'center', px: 3, borderBottom: '1px solid #1F2937', bgcolor: '#111827' }}>
                <img src="/client/zoho-logo.png" alt="Zoho Logo" style={{ height: 32, marginRight: 12 }} />
                <Box>
                    <Typography variant="h6" sx={{ color: 'white', fontWeight: 700, lineHeight: 1, letterSpacing: 0.5 }}>
                        Zoho
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#6B7280', textTransform: 'uppercase', fontWeight: 700, fontSize: '0.6rem', letterSpacing: 1 }}>
                        CEPH STORAGE
                    </Typography>
                </Box>
            </Box>

            {/* Menu */}
            <Box sx={{ flex: 1, overflowY: 'auto', py: 2, px: 1.5 }}>
                <List disablePadding>
                    {menuItems.map((item, idx) => {
                        if (item.type === 'divider') {
                            return (
                                <Typography
                                    key={idx}
                                    variant="caption"
                                    sx={{
                                        display: 'block',
                                        mt: 3,
                                        mb: 1,
                                        px: 2,
                                        color: 'grey.600',
                                        fontWeight: 700,
                                        textTransform: 'uppercase',
                                        fontSize: '0.7rem'
                                    }}
                                >
                                    {item.label}
                                </Typography>
                            );
                        }

                        const isActive = activeTab === item.id;

                        return (
                            <ListItemButton
                                key={item.id}
                                onClick={() => setActiveTab(item.id)}
                                sx={{
                                    mb: 0.5,
                                    borderRadius: 1,
                                    bgcolor: isActive ? 'primary.main' : 'transparent',
                                    color: isActive ? 'white' : 'inherit',
                                    '&:hover': {
                                        bgcolor: isActive ? 'primary.dark' : 'rgba(255,255,255,0.05)',
                                        color: isActive ? 'white' : 'grey.200',
                                    },
                                }}
                            >
                                <ListItemIcon sx={{ minWidth: 36, color: isActive ? 'white' : 'grey.500' }}>
                                    {React.cloneElement(item.icon, { fontSize: 'small' })}
                                </ListItemIcon>
                                <ListItemText
                                    primary={item.label}
                                    primaryTypographyProps={{ fontSize: '0.875rem', fontWeight: 500 }}
                                />
                            </ListItemButton>
                        );
                    })}
                </List>
            </Box>

            {/* Footer Actions */}
            <Box sx={{ p: 2, borderTop: '1px solid #1F2937', bgcolor: '#0f1523', display: 'flex', flexDirection: 'column', gap: 2 }}>

                {/* Theme Toggle */}
                <Box
                    onClick={toggleTheme}
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        cursor: 'pointer',
                        color: 'grey.400',
                        '&:hover': { color: 'white' },
                        px: 1
                    }}
                >
                    {mode === 'dark' ? <SunIcon sx={{ fontSize: 20, mr: 1.5 }} /> : <MoonIcon sx={{ fontSize: 20, mr: 1.5 }} />}
                    <Typography variant="body2" fontWeight={500}>
                        {mode === 'dark' ? 'Light Mode' : 'Dark Mode'}
                    </Typography>
                </Box>

                <Divider sx={{ borderColor: '#1F2937' }} />

                {/* User Profile */}
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', overflow: 'hidden' }}>
                        <Avatar
                            sx={{
                                width: 32,
                                height: 32,
                                bgcolor: 'grey.700',
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                mr: 1.5
                            }}
                        >
                            {user?.name?.substring(0, 2).toUpperCase() || 'AD'}
                        </Avatar>
                        <Box sx={{ overflow: 'hidden' }}>
                            <Typography variant="body2" sx={{ color: 'grey.200', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {user?.name || 'Admin User'}
                            </Typography>
                            <Typography variant="caption" sx={{ color: 'grey.500', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {user?.email || 'admin@zoho.com'}
                            </Typography>
                        </Box>
                    </Box>
                    <LogoutIcon
                        onClick={onLogout}
                        sx={{
                            fontSize: 20,
                            cursor: 'pointer',
                            color: 'grey.500',
                            '&:hover': { color: 'white' }
                        }}
                    />
                </Box>
            </Box>
        </Box>
    );
};

export default Sidebar;
