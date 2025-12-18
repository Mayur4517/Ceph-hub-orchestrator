import React, { useState } from 'react';
import { ThemeProvider, CssBaseline } from '@mui/material';
import getTheme from './theme/theme';
import ErrorBoundary from './components/Common/ErrorBoundary';
import Login from './pages/Login';
import AdminDashboard from './pages/AdminDashboard';
import ClientConsole from './pages/ClientConsole';

function App() {
  const [view, setView] = useState('login'); // login, admin, client
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [clusters, setClusters] = useState([]);

  // Helper to format bytes
  const formatBytes = (bytes, decimals = 2) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };

  // Fetch users on mount
  React.useEffect(() => {
    const fetchUsers = async () => {
      try {
        const response = await fetch('/api/admin/tenants');
        if (response.ok) {
          const data = await response.json();
          setUsers(data);
        }
      } catch (err) {
        console.error('Failed to fetch users:', err);
      }
    };
    fetchUsers();
  }, []);

  // Fetch clusters on mount
  React.useEffect(() => {
    const fetchClusters = async () => {
      try {
        const response = await fetch('/api/overview-all');
        if (!response.ok) throw new Error('Failed to fetch clusters');
        const data = await response.json();

        const formattedClusters = data.map(c => {
          const total = c.health?.df?.stats?.total_bytes || 0;
          const used = c.health?.df?.stats?.total_used_bytes || 0;
          const percent = total > 0 ? ((used / total) * 100).toFixed(0) : 0;

          let status = 'Offline';
          const healthStatus = c.health?.health?.status;
          if (healthStatus === 'HEALTH_OK') status = 'Healthy';
          else if (healthStatus === 'HEALTH_WARN') status = 'Warning';
          else if (healthStatus === 'HEALTH_ERR') status = 'Error';

          return {
            id: c.cluster_name,
            name: c.cluster_name,
            status: status,
            capacity: formatBytes(total),
            used: `${percent}%`,
            // Detailed data for drill-down view
            rawCapacity: total,
            rawUsed: used,
            osds: c.osds || [],
            pools: c.pools || [],
            hosts: c.hosts || [],
            health: c.health || {}
          };
        });

        setClusters(formattedClusters);
      } catch (err) {
        console.error('Error loading clusters:', err);
      }
    };

    fetchClusters();
    // Poll every 30s
    const interval = setInterval(fetchClusters, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleClientLogin = (user) => {
    setCurrentUser(user);
    setView('client');
  };

  const handleAdminLogin = () => {
    setCurrentUser({ name: 'Super Admin', email: 'admin@zoho.com', role: 'admin' });
    setView('admin');
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setView('login');
  };

  const [mode, setMode] = useState('light');

  const themeConfig = React.useMemo(() => getTheme(mode), [mode]);

  const toggleTheme = () => {
    setMode((prevMode) => (prevMode === 'light' ? 'dark' : 'light'));
  };

  return (
    <ThemeProvider theme={themeConfig}>
      <CssBaseline />
      <ErrorBoundary>
        {view === 'login' && (
          <Login
            users={users}
            onLogin={handleClientLogin}
            onAdminLogin={handleAdminLogin}
          />
        )}

        {view === 'admin' && (
          <AdminDashboard
            clusters={clusters}
            onLogout={handleLogout}
          />
        )}

        {view === 'client' && (
          <ClientConsole
            user={currentUser}
            cluster={clusters.find(c => c.id === currentUser.assigned_cluster_id)}
            onLogout={handleLogout}
            toggleTheme={toggleTheme}
            mode={mode}
          />
        )}
      </ErrorBoundary>
    </ThemeProvider>
  );
}

export default App;
