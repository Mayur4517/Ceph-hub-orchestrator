import React from 'react';
import {
    Box,
    Typography,
    IconButton,
    Tabs,
    Tab,
    Button,
    Menu,
    MenuItem,
    Divider,
    Tooltip,
    useTheme
} from '@mui/material';
import {
    Dashboard as DashboardIcon,
    Storage as StorageIcon,
    Dns as ComputeIcon,
    Settings as SettingsIcon,
    Person as PersonIcon,
    Brightness4 as Brightness4Icon,
    Brightness7 as Brightness7Icon,
    Logout as LogoutIcon
} from '@mui/icons-material';

const TopBar = ({ activeTab, onTabChange, user, onLogout }) => {
    const theme = useTheme();
    const [userMenuAnchor, setUserMenuAnchor] = React.useState(null);

    const handleUserClick = (event) => {
        setUserMenuAnchor(event.currentTarget);
    };

    const handleUserClose = () => {
        setUserMenuAnchor(null);
    };

    const handleLogout = () => {
        handleUserClose();
        onLogout();
    };

    return (
        <Box
            sx={{
                height: 48,
                bgcolor: 'background.paper',
                borderBottom: '1px solid',
                borderColor: 'divider',
                display: 'flex',
                alignItems: 'center',
                px: 2,
                position: 'sticky',
                top: 0,
                zIndex: 1100,
            }}
        >
            {/* Branding */}
            <Box sx={{ display: 'flex', alignItems: 'center', mr: 4 }}>
                <img src="/zoho-logo.png" alt="Zoho Logo" style={{ height: 24, marginRight: 12 }} />
                <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary', letterSpacing: 0.5, fontSize: '1rem' }}>
                    ZOHO <span style={{ fontWeight: 400 }}>CEPH HUB</span>
                </Typography>
            </Box>

            {/* Navigation Tabs */}
            <Tabs
                value={activeTab}
                onChange={(e, val) => onTabChange(val)}
                textColor="inherit"
                indicatorColor="primary"
                sx={{
                    minHeight: 48,
                    '& .MuiTab-root': {
                        minHeight: 48,
                        textTransform: 'none',
                        fontWeight: 500,
                        fontSize: '0.85rem',
                        mx: 0.5
                    }
                }}
            >
                <Tab icon={<DashboardIcon sx={{ fontSize: 16, mb: 0, mr: 1 }} />} iconPosition="start" label="Dashboard" value="dashboard" />
                <Tab icon={<StorageIcon sx={{ fontSize: 16, mb: 0, mr: 1 }} />} iconPosition="start" label="Storage" value="block" />
                <Tab icon={<ComputeIcon sx={{ fontSize: 16, mb: 0, mr: 1 }} />} iconPosition="start" label="Compute" value="compute" />
                <Tab icon={<SettingsIcon sx={{ fontSize: 16, mb: 0, mr: 1 }} />} iconPosition="start" label="Settings" value="settings" />
            </Tabs>

            <Box sx={{ flexGrow: 1 }} />

            {/* Right Side Actions */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {/* Theme Toggle (Placeholder) */}
                <Tooltip title="Toggle Theme">
                    <IconButton size="small">
                        {theme.palette.mode === 'dark' ? <Brightness7Icon fontSize="small" /> : <Brightness4Icon fontSize="small" />}
                    </IconButton>
                </Tooltip>

                {/* User Menu */}
                <Box sx={{ ml: 1 }}>
                    <Button
                        onClick={handleUserClick}
                        startIcon={<PersonIcon />}
                        sx={{
                            textTransform: 'none',
                            color: 'text.primary',
                            bgcolor: 'action.hover',
                            '&:hover': { bgcolor: 'action.selected' },
                            px: 2,
                            py: 0.5,
                            fontSize: '0.875rem',
                            fontWeight: 500,
                            borderRadius: 1
                        }}
                    >
                        {user?.name || 'User'}
                    </Button>
                    <Menu
                        anchorEl={userMenuAnchor}
                        open={Boolean(userMenuAnchor)}
                        onClose={handleUserClose}
                        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                        sx={{ mt: 1 }}
                    >
                        <Box sx={{ px: 2, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                            <Typography variant="body2" fontWeight={600}>{user?.name}</Typography>
                            <Typography variant="caption" color="text.secondary">Client Account</Typography>
                        </Box>
                        <MenuItem onClick={handleLogout} sx={{ py: 1.5, color: 'error.main' }}>
                            <LogoutIcon sx={{ fontSize: 18, mr: 1.5 }} />
                            Sign Out
                        </MenuItem>
                    </Menu>
                </Box>
            </Box>
        </Box>
    );
};

export default TopBar;
