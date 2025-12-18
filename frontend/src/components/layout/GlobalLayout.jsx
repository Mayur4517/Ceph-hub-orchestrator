import React from 'react';
import { Box, AppBar, Toolbar, Typography, Tabs, Tab, Button, IconButton, Badge, Tooltip, useTheme, Menu, MenuItem, Divider } from '@mui/material';
import DashboardIcon from '@mui/icons-material/Dashboard';
import DnsIcon from '@mui/icons-material/Dns';
import BuildIcon from '@mui/icons-material/Build';
import TerminalIcon from '@mui/icons-material/Terminal';
import LanguageIcon from '@mui/icons-material/Language';
import AssignmentIcon from '@mui/icons-material/Assignment'; // Tasks
import NotificationsIcon from '@mui/icons-material/Notifications';
import HelpIcon from '@mui/icons-material/Help';
import SettingsIcon from '@mui/icons-material/Settings';
import PersonIcon from '@mui/icons-material/Person';
import MenuIcon from '@mui/icons-material/Menu';
import Brightness4Icon from '@mui/icons-material/Brightness4';
import Brightness7Icon from '@mui/icons-material/Brightness7';
import ChangePasswordDialog from './ChangePasswordDialog';

const GlobalLayout = ({ activeTab, onTabChange, children, showCephControls, onCephControlClick, cephState, themeMode, onLogout }) => {
    const theme = useTheme();

    const [userMenuAnchor, setUserMenuAnchor] = React.useState(null);
    const [langMenuAnchor, setLangMenuAnchor] = React.useState(null);
    const [username, setUsername] = React.useState('');
    const [changePasswordOpen, setChangePasswordOpen] = React.useState(false);

    React.useEffect(() => {
        // Get username from localStorage
        const storedUsername = localStorage.getItem('ceph_hub_user');
        if (storedUsername) {
            setUsername(storedUsername);
        }
    }, []);

    const handleUserClick = (event) => {
        setUserMenuAnchor(event.currentTarget);
    };

    const handleUserClose = () => {
        setUserMenuAnchor(null);
    };

    const handleUserAction = (action) => {
        handleUserClose();
        if (action === 'logout') {
            if (onLogout) onLogout();
        } else if (action === 'change_password') {
            setChangePasswordOpen(true);
        } else {
            if (onCephControlClick) onCephControlClick(action);
        }
    };

    const handleLangClick = (event) => {
        setLangMenuAnchor(event.currentTarget);
    };

    const handleLangClose = () => {
        setLangMenuAnchor(null);
    };

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100vh', bgcolor: 'background.default' }}>
            {/* Ceiling UI - Top Navigation Bar (Overlay) */}
            <AppBar
                position="absolute"
                elevation={0}
                sx={{
                    bgcolor: themeMode === 'dark' ? '#000000' : '#ffffff',
                    borderBottom: 'none',
                    pointerEvents: 'none', // Allow clicks to pass through to iframe
                    zIndex: 1200,
                    width: '100%'
                }}
            >
                <Toolbar variant="dense" sx={{ minHeight: 48, paddingLeft: 0, paddingRight: 0 }}>
                    {/* Opaque Container for Branding and Tabs - Covers Ceph Logo */}
                    <Box sx={{
                        display: 'flex',
                        alignItems: 'center',
                        height: 48,
                        bgcolor: themeMode === 'dark' ? '#000000' : '#ffffff',
                        pointerEvents: 'auto', // Re-enable clicks for this section
                        pl: 2,
                        pr: 4,
                        borderBottom: themeMode === 'dark' ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(0,0,0,0.1)',
                        borderRight: showCephControls ? (themeMode === 'dark' ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(0,0,0,0.1)') : 'none',
                        borderRadius: showCephControls ? '0 0 4px 0' : 0 // Subtle styling
                    }}>
                        {/* (Hamburger menu removed) */}

                        {/* Branding */}
                        <Box sx={{ display: 'flex', alignItems: 'center', mr: 4 }}>
                            <img src="/zoho-logo.png" alt="Zoho Logo" style={{ height: 24, marginRight: 12 }} />
                            <Typography variant="h6" sx={{ fontWeight: 700, color: themeMode === 'dark' ? '#fff' : '#000', letterSpacing: 0.5, fontSize: '1rem' }}>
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
                            <Tab icon={<DnsIcon sx={{ fontSize: 16, mb: 0, mr: 1 }} />} iconPosition="start" label="Clusters" value="clusters" />
                            <Tab icon={<BuildIcon sx={{ fontSize: 16, mb: 0, mr: 1 }} />} iconPosition="start" label="Provisioning" value="provision" />
                        </Tabs>
                    </Box>

                    <Box sx={{ flexGrow: 1 }} />

                    {/* Theme Toggle, Terminal & User Menu - Always visible */}
                    <Box sx={{
                        pointerEvents: 'auto',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1,
                        mr: 2
                    }}>
                        <Tooltip title={themeMode === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}>
                            <IconButton
                                onClick={() => onCephControlClick('toggle-theme')}
                                sx={{
                                    color: themeMode === 'dark' ? '#fff' : '#000',
                                    bgcolor: themeMode === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)',
                                    '&:hover': { bgcolor: themeMode === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)' }
                                }}
                            >
                                {themeMode === 'dark' ? <Brightness7Icon /> : <Brightness4Icon />}
                            </IconButton>
                        </Tooltip>

                        <Tooltip title="Open Terminal">
                            <IconButton
                                onClick={() => onCephControlClick('toggle-terminal')}
                                sx={{
                                    color: themeMode === 'dark' ? '#fff' : '#000',
                                    bgcolor: themeMode === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)',
                                    '&:hover': { bgcolor: themeMode === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)' }
                                }}
                            >
                                <TerminalIcon />
                            </IconButton>
                        </Tooltip>

                        {/* User Menu - Always visible */}
                        <Box sx={{ ml: 1, display: 'flex', alignItems: 'center' }}>
                            <Tooltip title="User Menu">
                                <Button
                                    onClick={handleUserClick}
                                    startIcon={<PersonIcon />}
                                    sx={{
                                        textTransform: 'none',
                                        color: themeMode === 'dark' ? '#fff' : '#000',
                                        bgcolor: themeMode === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)',
                                        '&:hover': { bgcolor: themeMode === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)' },
                                        px: 2,
                                        fontSize: '0.875rem',
                                        fontWeight: 500
                                    }}
                                >
                                    {username || 'User'}
                                </Button>
                            </Tooltip>
                            <Menu
                                anchorEl={userMenuAnchor}
                                open={Boolean(userMenuAnchor)}
                                onClose={handleUserClose}
                                anchorOrigin={{
                                    vertical: 'bottom',
                                    horizontal: 'right',
                                }}
                                transformOrigin={{
                                    vertical: 'top',
                                    horizontal: 'right',
                                }}
                                sx={{
                                    mt: 1,
                                    '& .MuiPaper-root': {
                                        minWidth: 200,
                                        bgcolor: themeMode === 'dark' ? '#1a1a1a' : '#fff',
                                        color: themeMode === 'dark' ? '#fff' : '#000'
                                    }
                                }}
                            >
                                <Box sx={{ px: 2, py: 1.5, borderBottom: '1px solid', borderColor: themeMode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' }}>
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                        {username || 'User'}
                                    </Typography>
                                    <Typography variant="caption" sx={{ color: themeMode === 'dark' ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.6)' }}>
                                        Ceph Hub Administrator
                                    </Typography>
                                </Box>
                                <MenuItem onClick={() => handleUserAction('change_password')} sx={{ py: 1.5 }}>
                                    <SettingsIcon sx={{ fontSize: 18, mr: 1.5 }} />
                                    Change Password
                                </MenuItem>
                                <Divider sx={{ borderColor: themeMode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' }} />
                                <MenuItem onClick={() => handleUserAction('logout')} sx={{ py: 1.5, color: '#dc3545' }}>
                                    <PersonIcon sx={{ fontSize: 18, mr: 1.5 }} />
                                    Sign Out
                                </MenuItem>
                            </Menu>
                        </Box>
                    </Box>

                    {/* Right Side Controls - Proxied to Ceph Dashboard */}
                    {showCephControls && (
                        <Box sx={{ display: 'flex', alignItems: 'center', mr: 2, pointerEvents: 'auto' }}>
                            {/* Notifications */}
                            <Tooltip title="Notifications">
                                <IconButton
                                    onClick={() => onCephControlClick('notifications')}
                                    sx={{
                                        ml: 1,
                                        color: themeMode === 'dark' ? '#fff' : '#000'
                                    }}
                                >
                                    <Badge badgeContent={cephState.notifications} color="error">
                                        <NotificationsIcon />
                                    </Badge>
                                </IconButton>
                            </Tooltip>

                            {/* Settings */}
                            <Tooltip title="Settings">
                                <IconButton
                                    onClick={() => onCephControlClick('settings')}
                                    sx={{
                                        ml: 1,
                                        color: themeMode === 'dark' ? '#fff' : '#000'
                                    }}
                                >
                                    <SettingsIcon />
                                </IconButton>
                            </Tooltip>

                            {/* Help */}
                            <Tooltip title="Help">
                                <IconButton
                                    onClick={() => onCephControlClick('help')}
                                    sx={{
                                        ml: 1,
                                        color: themeMode === 'dark' ? '#fff' : '#000'
                                    }}
                                >
                                    <HelpIcon />
                                </IconButton>
                            </Tooltip>
                        </Box>
                    )}
                </Toolbar>
            </AppBar>

            {/* Main Content Area */}
            {/* Add top margin to account for the absolute AppBar. 
                If showing Ceph controls (Overlay Mode), we want the iframe to start at 0 
                so the React Navbar covers the Ceph Navbar. */}
            <Box
                sx={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    width: '100%',
                    minWidth: 0, // CRITICAL FIX for flex children
                    mt: showCephControls ? 0 : '48px',
                    overflow: 'auto',
                    position: 'relative',
                    bgcolor: '#000'
                }}
            >
                {children}
            </Box>

            {/* Change Password Dialog */}
            <ChangePasswordDialog
                open={changePasswordOpen}
                onClose={() => setChangePasswordOpen(false)}
                username={username}
            />
        </Box>
    );
};

export default GlobalLayout;
