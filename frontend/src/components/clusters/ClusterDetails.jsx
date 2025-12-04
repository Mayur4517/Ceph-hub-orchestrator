import React from 'react';
import { useParams, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Overview from './pages/Overview';
import Hosts from './pages/Hosts';
import Monitors from './pages/Monitors';
import OSDs from './pages/OSDs';
import CreateOSD from './pages/CreateOSD';
import Pools from './pages/Pools';
import PhysicalDisks from './pages/PhysicalDisks';
import BlockImages from './pages/BlockImages';
import CreateImage from './pages/CreateImage';
import BlockNamespaces from './pages/BlockNamespaces';
import BlockTrash from './pages/BlockTrash';
import ObjectGatewayOverview from './pages/ObjectGatewayOverview';
import ObjectGatewayUsers from './pages/ObjectGatewayUsers';
import ObjectGatewayBuckets from './pages/ObjectGatewayBuckets';
import ObjectGatewayNotification from './pages/ObjectGatewayNotification';
import ObjectGatewayStorageClass from './pages/ObjectGatewayStorageClass';
import ObjectGatewayMultiSite from './pages/ObjectGatewayMultiSite';
import ObjectGatewayGateways from './pages/ObjectGatewayGateways';
import './Sidebar.css';
import './ClusterDetails.css';

const ClusterDetails = () => {
  const { clusterName } = useParams();
  const location = useLocation();
  
  // Generate breadcrumb based on current path
  const generateBreadcrumb = () => {
    const pathParts = location.pathname.split('/').filter(Boolean);
    const breadcrumbs = [{ label: 'Cluster', path: '/' }];
    
    // Sections to skip in breadcrumbs (block, object, file, observability)
    const skipSections = ['block', 'object', 'file', 'observability'];
    
    // Skip the cluster name (first part after root)
    for (let i = 1; i < pathParts.length; i++) {
      const part = pathParts[i];
      
      // Skip the parent sections (block, object, file, observability)
      if (skipSections.includes(part.toLowerCase())) {
        continue;
      }
      
      const capitalizedPart = part
        .split('-')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
      
      const path = `/${pathParts.slice(0, i + 1).join('/')}`;
      breadcrumbs.push({ label: capitalizedPart, path });
    }
    
    return breadcrumbs;
  };
  
  const breadcrumbs = generateBreadcrumb();
  
  return (
    <div className="cluster-details-wrapper">
      <div className="cluster-header">
        <div className="cluster-header-left">
          <h1 className="cluster-title">{clusterName}</h1>
          <nav className="breadcrumb-nav">
            {breadcrumbs.map((crumb, index) => (
              <React.Fragment key={crumb.path}>
                {index > 0 && <span className="breadcrumb-separator">»</span>}
                {index === breadcrumbs.length - 1 ? (
                  <span className="breadcrumb-item active">{crumb.label}</span>
                ) : (
                  <Link to={crumb.path} className="breadcrumb-item">
                    {crumb.label}
                  </Link>
                )}
              </React.Fragment>
            ))}
          </nav>
        </div>
        <Link to="/" className="btn-back">
          ← Back to Clusters
        </Link>
      </div>
      
      <div className="cluster-layout">
        <Sidebar />
        <main className="cluster-main-content">
          <Routes>
            <Route path="/" element={<Navigate to="overview" replace />} />
            <Route path="overview" element={<Overview />} />
            <Route path="hosts" element={<Hosts />} />
            <Route path="monitors" element={<Monitors />} />
            <Route path="pools" element={<Pools />} />
            <Route path="osds" element={<OSDs />} />
            <Route path="osds/create" element={<CreateOSD />} />
            <Route path="physical-disks" element={<PhysicalDisks />} />
            <Route path="crushmap" element={<PlaceholderPage page="CRUSH Map" />} />
            <Route path="block/images" element={<BlockImages />} />
            <Route path="block/images/create" element={<CreateImage />} />
            <Route path="block/images/namespaces" element={<BlockNamespaces />} />
            <Route path="block/images/trash" element={<BlockTrash />} />
            <Route path="block/images/performance" element={<PlaceholderPage page="Block Performance" />} />
            <Route path="object/overview" element={<ObjectGatewayOverview />} />
            <Route path="object/users" element={<ObjectGatewayUsers />} />
            <Route path="object/buckets" element={<ObjectGatewayBuckets />} />
            <Route path="object/notification" element={<ObjectGatewayNotification />} />
            <Route path="object/storage-class" element={<ObjectGatewayStorageClass />} />
            <Route path="object/multi-site" element={<ObjectGatewayMultiSite />} />
            <Route path="object/gateways" element={<ObjectGatewayGateways />} />
            <Route path="file/*" element={<PlaceholderPage page="File" />} />
            <Route path="logs" element={<PlaceholderPage page="Logs" />} />
            <Route path="alerts" element={<PlaceholderPage page="Alerts" />} />
            <Route path="*" element={<PlaceholderPage page="Not Found" />} />
          </Routes>
        </main>
      </div>
    </div>
  );
};

const PlaceholderPage = ({ page }) => {
  return (
    <div style={{ padding: '40px', textAlign: 'center' }}>
      <h2 style={{ color: 'var(--color-text)', marginBottom: '16px' }}>{page}</h2>
      <p style={{ color: 'var(--color-text-secondary)', fontSize: '15px' }}>
        This page is under construction. Provide the HTML and JavaScript to convert it to React.
      </p>
    </div>
  );
};

export default ClusterDetails;
