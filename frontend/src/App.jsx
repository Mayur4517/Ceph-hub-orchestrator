import React, { useState, useEffect } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { Box } from '@mui/material';
import { darkTheme, lightTheme } from './themes/enterpriseTheme';
import GlobalLayout from './components/layout/GlobalLayout';
import Provision from './pages/Provision';
import ClustersView from './pages/ClustersView';
import MultiTabTerminal from './components/Terminal/MultiTabTerminal';
import MultiClusterDashboard from './pages/MultiClusterDashboard';
import Login from './pages/Login';

function App() {
  // Persist active view in localStorage
  const [activeView, setActiveView] = useState(() => {
    const savedView = localStorage.getItem('activeView');
    return savedView || 'dashboard';
  });
  const [selectedCluster, setSelectedCluster] = useState(null);
  const [cephState, setCephState] = useState({ notifications: 0, username: '' });
  const [terminalVisible, setTerminalVisible] = useState(false);

  // Theme state - default to dark mode, persist in localStorage
  const [themeMode, setThemeMode] = useState(() => {
    const savedTheme = localStorage.getItem('themeMode');
    return savedTheme || 'dark';
  });

  const [authToken, setAuthToken] = useState(() => localStorage.getItem('ceph_hub_jwt') || '');

  // Persist theme mode to localStorage
  useEffect(() => {
    localStorage.setItem('themeMode', themeMode);
  }, [themeMode]);

  // Persist active view to localStorage
  useEffect(() => {
    localStorage.setItem('activeView', activeView);
  }, [activeView]);

  const toggleTheme = () => {
    setThemeMode(prevMode => prevMode === 'dark' ? 'light' : 'dark');
  };

  const currentTheme = themeMode === 'dark' ? darkTheme : lightTheme;

  // Listen for SSH terminal requests and open terminal
  useEffect(() => {
    const handleSSHRequest = () => {
      if (!terminalVisible) {
        setTerminalVisible(true);
      }
    };

    const handleRemoveHost = (event) => {
      const { clusterName, hostname, hostIp } = event.detail;
      // Switch to provision tab and trigger remove host operation
      setActiveView('provision');
      setTimeout(() => {
        const removeEvent = new CustomEvent('triggerRemoveHost', {
          detail: { clusterName, hostname, hostIp }
        });
        window.dispatchEvent(removeEvent);
      }, 300);
    };

    window.addEventListener('openHostSSH', handleSSHRequest);
    window.addEventListener('removeHostFromCluster', handleRemoveHost);
    return () => {
      window.removeEventListener('openHostSSH', handleSSHRequest);
      window.removeEventListener('removeHostFromCluster', handleRemoveHost);
    };
  }, [terminalVisible]);

  const handleTabChange = (newValue) => {
    setActiveView(newValue);
    // Reset selected cluster when switching main tabs, unless we want to persist state
    if (newValue !== 'clusters') {
      setSelectedCluster(null);
    }
  };

  const handleClusterSelect = (cluster) => {
    setSelectedCluster(cluster);
    // Stay on clusters tab, but show detail view
  };

  const handleBackToClusters = () => {
    setSelectedCluster(null);
  };

  const handleCephControlClick = (control) => {
    // Handle terminal toggle
    if (control === 'toggle-terminal') {
      setTerminalVisible(!terminalVisible);
      return;
    }

    // Handle theme toggle
    if (control === 'toggle-theme') {
      toggleTheme();
      return;
    }

    // Broadcast message to iframe
    // We use '*' as targetOrigin for simplicity in this dev environment, 
    // but in prod it should be specific if possible.
    // The iframe inside ClusterDashboard will listen for this.
    const iframe = document.querySelector('iframe');
    if (iframe && iframe.contentWindow) {
      iframe.contentWindow.postMessage({ type: 'CLICK_CEPH_CONTROL', target: control }, '*');
    }
  };

  const renderContent = () => {
    switch (activeView) {
      case 'dashboard':
        return <MultiClusterDashboard />;
      case 'clusters':
        return <ClustersView />;
      case 'provision':
        return <Provision />;
      default:
        return (
          <Box sx={{ p: 3, color: 'text.secondary' }}>
            Content for {activeView} is under construction.
          </Box>
        );
    }
  };

  // Listen for messages from iframe
  useEffect(() => {
    const handleMessage = (event) => {
      if (event.data) {
        if (event.data.type === 'ZOHO_NAV_BACK') {
          handleBackToClusters();
        } else if (event.data.type === 'ZOHO_NAV_SWITCH') {
          setActiveView(event.data.view);
          if (event.data.view !== 'clusters') {
            setSelectedCluster(null);
          }
        } else if (event.data.type === 'CEPH_STATE_UPDATE') {
          setCephState(prevState => ({
            ...prevState,
            ...event.data.payload
          }));
        }
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('ceph_hub_jwt');
    localStorage.removeItem('ceph_hub_user');
    setAuthToken('');
  };

  return (
    <ThemeProvider theme={currentTheme}>
      <CssBaseline />
      {authToken ? (
        <GlobalLayout
        activeTab={activeView}
        onTabChange={handleTabChange}
        showCephControls={activeView === 'clusters' && selectedCluster !== null}
        onCephControlClick={handleCephControlClick}
        cephState={cephState}
        themeMode={themeMode}
        onLogout={handleLogout}
      >
        {renderContent()}
      </GlobalLayout>
      ) : (
        <Login onLoginSuccess={() => setAuthToken(localStorage.getItem('ceph_hub_jwt') || '')} />
      )}

      {/* Floating Terminal Window */}
      <MultiTabTerminal
        visible={terminalVisible}
        onClose={() => setTerminalVisible(false)}
      />
    </ThemeProvider>
  );
}

export default App;
