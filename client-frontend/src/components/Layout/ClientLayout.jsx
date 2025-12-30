import React from 'react';
import { Box } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';

const ClientLayout = ({ children, user, cluster, mode, toggleTheme, onLogout, activeTab = 'overview' }) => {
    const navigate = useNavigate();

    const handleTabChange = (tabId) => {
        // Navigate to Client Console with specific tab
        navigate('/client', { state: { activeTab: tabId } });
    };

    const childrenWithProps = React.Children.map(children, child => {
        if (React.isValidElement(child)) {
            return React.cloneElement(child, { user, cluster });
        }
        return child;
    });

    return (
        <Box sx={{ display: 'flex', height: '100vh', overflow: 'hidden', bgcolor: 'background.default' }}>
            <Sidebar
                activeTab={activeTab}
                setActiveTab={handleTabChange}
                user={user}
                mode={mode}
                toggleTheme={toggleTheme}
                onLogout={onLogout}
            />
            <Box component="main" sx={{ flexGrow: 1, overflow: 'auto', p: 3, ml: '256px' }}>
                {childrenWithProps}
            </Box>
        </Box>
    );
};

export default ClientLayout;
