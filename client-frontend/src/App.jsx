import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { CssBaseline } from '@mui/material';
import Login from './pages/Login';
import Signup from './pages/Signup';
import ClientConsole from './pages/ClientConsole';
import AdminDashboard from './pages/AdminDashboard';
import S3UserDetailsPage from './pages/S3UserDetailsPage';
import S3BucketObjectsPage from './pages/S3BucketObjectsPage';
import HypervisorVMsPage from './pages/HypervisorVMsPage';
import ClientLayout from './components/Layout/ClientLayout';

// Protected Route Component
function ProtectedRoute({ children, allowedRoles }) {
  const [user, setUser] = React.useState(null);
  const [userCluster, setUserCluster] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const navigate = useNavigate();
  const location = useLocation();

  React.useEffect(() => {
    const verifyAuth = async () => {
      const token = localStorage.getItem('ceph_hub_token');
      console.log('[ProtectedRoute]', location.pathname, '- Token:', token ? 'FOUND' : 'MISSING');

      if (!token) {
        console.log('[ProtectedRoute] No token, redirecting to login');
        setLoading(false);
        return;
      }

      try {
        const res = await fetch('/api/auth/verify', {
          headers: { 'Authorization': 'Bearer ' + token }
        });

        console.log('[ProtectedRoute] Verify response:', res.status);

        if (!res.ok) {
          throw new Error('Verification failed: ' + res.status);
        }

        const data = await res.json();
        if (data.user) {
          console.log('[ProtectedRoute] User verified:', data.user.id, 'Role:', data.user.role);
          setUser(data.user);

          // Fetch assigned cluster for client users
          if (data.user.role === 'client') {
            try {
              const clusterRes = await fetch('/api/users/me/cluster', {
                headers: { 'Authorization': 'Bearer ' + token }
              });

              if (clusterRes.ok) {
                const clusterData = await clusterRes.json();
                console.log('[ProtectedRoute] User cluster:', clusterData.cluster?.name || 'None');
                setUserCluster(clusterData.cluster);
              }
            } catch (err) {
              console.error('[ProtectedRoute] Error fetching cluster:', err);
            }
          }
        }
      } catch (err) {
        console.error('[ProtectedRoute] Auth error:', err);
        localStorage.removeItem('ceph_hub_token');
      } finally {
        setLoading(false);
      }
    };

    verifyAuth();
  }, [location.pathname]);

  if (loading) {
    return <div>Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/client/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    console.log('[ProtectedRoute] Unauthorized role:', user.role, 'Allowed:', allowedRoles);
    const redirectTo = user.role === 'admin' ? '/client/admin' : '/client';
    return <Navigate to={redirectTo} replace />;
  }

  return React.cloneElement(children, { user, cluster: userCluster });
}

// Main App Component
function App() {
  const [mode, setMode] = React.useState('dark');
  const [clusters, setClusters] = React.useState([]);

  const theme = React.useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          ...(mode === 'dark' && {
            background: {
              default: '#0B1120',
              paper: '#1F2937',
            },
            primary: {
              main: '#60A5FA',
              lighter: 'rgba(96, 165, 250, 0.1)',
            },
            success: {
              main: '#10b981',
              lighter: 'rgba(16, 185, 129, 0.1)',
            },
            error: {
              main: '#ef4444',
              lighter: 'rgba(239, 68, 68, 0.1)',
            },
            warning: {
              main: '#f59e0b',
            },
          }),
        },
      }),
    [mode]
  );

  const toggleTheme = () => {
    setMode((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  // Fetch clusters for dashboard
  React.useEffect(() => {
    const fetchClusters = async () => {
      try {
        const response = await fetch('/api/cache/overview-all');
        if (!response.ok) throw new Error('Failed to fetch clusters');

        const data = await response.json();
        const formatted = data.map((cluster) => {
          const totalBytes = cluster.health?.df?.stats?.total_bytes || 0;
          const usedBytes = cluster.health?.df?.stats?.total_used_bytes || 0;
          const usagePercent = totalBytes > 0 ? ((usedBytes / totalBytes) * 100).toFixed(0) : 0;

          let status = 'Offline';
          const healthStatus = cluster.health?.health?.status;
          if (healthStatus === 'HEALTH_OK') status = 'Healthy';
          else if (healthStatus === 'HEALTH_WARN') status = 'Warning';
          else if (healthStatus === 'HEALTH_ERR') status = 'Error';

          return {
            id: cluster.cluster_name,
            name: cluster.cluster_name,
            status,
            capacity: formatBytes(totalBytes),
            used: usagePercent + '%',
            rawCapacity: totalBytes,
            rawUsed: usedBytes,
            osds: cluster.osds || [],
            pools: cluster.pools || [],
            hosts: cluster.hosts || [],
            health: cluster.health || {},
          };
        });

        setClusters(formatted);
      } catch (err) {
        console.error('Error loading clusters:', err);
      }
    };

    fetchClusters();
    const interval = setInterval(fetchClusters, 30000);
    return () => clearInterval(interval);
  }, []);

  const formatBytes = (bytes, decimals = 2) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };

  const handleLogout = () => {
    localStorage.removeItem('ceph_hub_token');
    window.location.href = '/client';
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/client/login" element={<Login />} />
          <Route path="/client/signup" element={<Signup />} />

          {/* Protected Admin Route */}
          <Route
            path="/client/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboard
                  clusters={clusters}
                  onLogout={handleLogout}
                  mode={mode}
                  toggleTheme={toggleTheme}
                />
              </ProtectedRoute>
            }
          />

          {/* Protected Client Routes */}
          <Route
            path="/client"
            element={
              <ProtectedRoute allowedRoles={['client']}>
                <ClientConsole
                  mode={mode}
                  toggleTheme={toggleTheme}
                  onLogout={handleLogout}
                />
              </ProtectedRoute>
            }
          />

          {/* Object Storage User Details Route */}
          <Route
            path="/client/storage/object/user/:userId"
            element={
              <ProtectedRoute allowedRoles={['client']}>
                <ClientLayout
                  mode={mode}
                  toggleTheme={toggleTheme}
                  onLogout={handleLogout}
                  activeTab="object"
                >
                  <S3UserDetailsPage />
                </ClientLayout>
              </ProtectedRoute>
            }
          />

          {/* Object Storage Bucket Browser Route */}
          <Route
            path="/client/storage/object/user/:userId/bucket/:bucketId"
            element={
              <ProtectedRoute allowedRoles={['client']}>
                <ClientLayout
                  mode={mode}
                  toggleTheme={toggleTheme}
                  onLogout={handleLogout}
                  activeTab="object"
                >
                  <S3BucketObjectsPage />
                </ClientLayout>
              </ProtectedRoute>
            }
          />

          {/* Hypervisor VMs Route */}
          <Route
            path="/client/storage/compute/hypervisor/:nodeId"
            element={
              <ProtectedRoute allowedRoles={['client']}>
                <HypervisorVMsPage />
              </ProtectedRoute>
            }
          />

          {/* Catch all - redirect to login */}
          <Route path="*" element={<Navigate to="/client/login" replace />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
