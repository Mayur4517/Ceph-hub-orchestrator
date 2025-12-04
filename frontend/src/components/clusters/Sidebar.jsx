import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import './Sidebar.css';

const Sidebar = () => {
  const navigate = useNavigate();
  const { clusterName } = useParams();
  const location = useLocation();
  
  // State to track which sections are expanded
  const [expandedSections, setExpandedSections] = useState({
    cluster: true,
    block: false,
    object: false,
    file: false,
    observability: false
  });

  // Sidebar collapsed state (hide/minimize sidebar)
  const [collapsed, setCollapsed] = useState(false);

  const toggleCollapse = () => setCollapsed(c => !c);

  // Auto-expand section when navigating to a page in that section
  useEffect(() => {
    const path = location.pathname;
    if (path.includes('/block/')) {
      setExpandedSections(prev => ({ ...prev, block: true }));
    } else if (path.includes('/object/')) {
      setExpandedSections(prev => ({ ...prev, object: true }));
    } else if (path.includes('/file/')) {
      setExpandedSections(prev => ({ ...prev, file: true }));
    } else if (path.includes('/logs') || path.includes('/alerts')) {
      setExpandedSections(prev => ({ ...prev, observability: true }));
    }
  }, [location.pathname]);

  const toggleSection = (section) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const handleNavClick = (path) => {
    if (clusterName) {
      navigate(`/${clusterName}/${path}`);
    } else {
      navigate(`/${path}`);
    }
  };

  const isActive = (path) => {
    const currentPath = location.pathname;
    if (clusterName) {
      return currentPath === `/${clusterName}/${path}` || currentPath.endsWith(`/${path}`);
    }
    return currentPath === `/${path}` || currentPath.endsWith(`/${path}`);
  };

  return (
    <>
      <button
        className="sidebar-collapse-btn"
        onClick={(e) => { e.preventDefault(); toggleCollapse(); }}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? '☰' : '×'}
      </button>
      <nav className={`page-sidebar ${collapsed ? 'collapsed' : ''}`} id="cluster-nav">

      {/* Dashboard - Single link, not expandable */}
      <div className="single-nav-item">
        <a 
          href="#" 
          onClick={(e) => { e.preventDefault(); handleNavClick('overview'); }}
          className={`nav-link single-link ${isActive('overview') ? 'active' : ''}`} 
          id="nav-dashboard"
        >
          Dashboard
        </a>
      </div>

      {/* Cluster Section */}
      <div className={`sub-nav-section ${expandedSections.cluster ? 'is-open' : ''}`}>
        <h3 
          className="sub-nav-title" 
          onClick={() => toggleSection('cluster')}
        >
          Cluster <span className="nav-toggle-icon"></span>
        </h3>
        <ul className="sub-nav-list">
          
          <li>
            <a 
              href="#" 
              onClick={(e) => { e.preventDefault(); handleNavClick('hosts'); }}
              className={`nav-link ${isActive('hosts') ? 'active' : ''}`} 
              id="nav-hosts"
            >
              Hosts
            </a>
          </li>
          <li>
            <a 
              href="#" 
              onClick={(e) => { e.preventDefault(); handleNavClick('osds'); }}
              className={`nav-link ${isActive('osds') ? 'active' : ''}`} 
              id="nav-osds"
            >
              OSDs
            </a>
          </li>
          <li>
            <a 
              href="#" 
              onClick={(e) => { e.preventDefault(); handleNavClick('pools'); }}
              className={`nav-link ${isActive('pools') ? 'active' : ''}`} 
              id="nav-pools"
            >
              Pools
            </a>
          </li>
          <li>
            <a 
              href="#" 
              onClick={(e) => { e.preventDefault(); handleNavClick('physical-disks'); }}
              className={`nav-link ${isActive('physical-disks') ? 'active' : ''}`} 
              id="nav-physicaldisk"
            >
              Physical disks
            </a>
          </li>
          <li>
            <a 
              href="#" 
              onClick={(e) => { e.preventDefault(); handleNavClick('crushmap'); }}
              className={`nav-link ${isActive('crushmap') ? 'active' : ''}`} 
              id="nav-crushmap"
            >
              CRUSH map
            </a>
          </li>
          <li>
            <a 
              href="#" 
              onClick={(e) => { e.preventDefault(); handleNavClick('monitors'); }}
              className={`nav-link ${isActive('monitors') ? 'active' : ''}`} 
              id="nav-monitors"
            >
              Monitors
            </a>
          </li>
        </ul>
      </div>

      {/* Block Section */}
      <div className={`sub-nav-section ${expandedSections.block ? 'is-open' : ''}`}>
        <h3 
          className="sub-nav-title" 
          onClick={() => toggleSection('block')}
        >
          Block <span className="nav-toggle-icon"></span>
        </h3>
        <ul className="sub-nav-list">
          <li>
            <a 
              href="#" 
              onClick={(e) => { e.preventDefault(); handleNavClick('block/images'); }}
              className={`nav-link ${isActive('block/images') ? 'active' : ''}`}
            >
              Images
            </a>
          </li>
          <li>
            <a 
              href="#" 
              onClick={(e) => { e.preventDefault(); handleNavClick('block/mirroring'); }}
              className={`nav-link ${isActive('block/mirroring') ? 'active' : ''}`}
            >
              Mirroring
            </a>
          </li>
          <li>
            <a 
              href="#" 
              onClick={(e) => { e.preventDefault(); handleNavClick('block/iscsi'); }}
              className={`nav-link ${isActive('block/iscsi') ? 'active' : ''}`}
            >
              iSCSI
            </a>
          </li>
          <li>
            <a 
              href="#" 
              onClick={(e) => { e.preventDefault(); handleNavClick('block/nvme'); }}
              className={`nav-link ${isActive('block/nvme') ? 'active' : ''}`}
            >
              NVMe/TCP
            </a>
          </li>
        </ul>
      </div>

      {/* Object Section */}
      <div className={`sub-nav-section ${expandedSections.object ? 'is-open' : ''}`}>
        <h3 
          className="sub-nav-title" 
          onClick={() => toggleSection('object')}
        >
          Object <span className="nav-toggle-icon"></span>
        </h3>
        <ul className="sub-nav-list">
          <li><a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('object/overview'); }} className={`nav-link ${isActive('object/overview') ? 'active' : ''}`}>Overview</a></li>
          <li><a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('object/users'); }} className={`nav-link ${isActive('object/users') ? 'active' : ''}`}>User management</a></li>
          <li><a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('object/buckets'); }} className={`nav-link ${isActive('object/buckets') ? 'active' : ''}`}>Buckets</a></li>
          <li><a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('object/notification'); }} className={`nav-link ${isActive('object/notification') ? 'active' : ''}`}>Notification destination</a></li>
          <li><a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('object/storage-class'); }} className={`nav-link ${isActive('object/storage-class') ? 'active' : ''}`}>Storage class</a></li>
          <li><a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('object/multi-site'); }} className={`nav-link ${isActive('object/multi-site') ? 'active' : ''}`}>Multi-site</a></li>
          <li><a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('object/gateways'); }} className={`nav-link ${isActive('object/gateways') ? 'active' : ''}`}>Gateways</a></li>
          <li><a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('object/nfs'); }} className={`nav-link ${isActive('object/nfs') ? 'active' : ''}`}>NFS</a></li>
          <li><a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('object/config'); }} className={`nav-link ${isActive('object/config') ? 'active' : ''}`}>Configuration</a></li>
        </ul>
      </div>

      {/* File Section */}
      <div className={`sub-nav-section ${expandedSections.file ? 'is-open' : ''}`}>
        <h3 
          className="sub-nav-title" 
          onClick={() => toggleSection('file')}
        >
          File <span className="nav-toggle-icon"></span>
        </h3>
        <ul className="sub-nav-list">
          <li><a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('file/filesystem'); }} className={`nav-link ${isActive('file/filesystem') ? 'active' : ''}`}>File System</a></li>
          <li><a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('file/nfs'); }} className={`nav-link ${isActive('file/nfs') ? 'active' : ''}`}>NFS</a></li>
          <li><a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('file/smb'); }} className={`nav-link ${isActive('file/smb') ? 'active' : ''}`}>SMB</a></li>
        </ul>
      </div>

      {/* Observability Section */}
      <div className={`sub-nav-section ${expandedSections.observability ? 'is-open' : ''}`}>
        <h3 
          className="sub-nav-title" 
          onClick={() => toggleSection('observability')}
        >
          Observability <span className="nav-toggle-icon"></span>
        </h3>
        <ul className="sub-nav-list">
          <li><a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('logs'); }} className={`nav-link ${isActive('logs') ? 'active' : ''}`}>Logs</a></li>
          <li><a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('alerts'); }} className={`nav-link ${isActive('alerts') ? 'active' : ''}`}>Alerts</a></li>
        </ul>
      </div>
    </nav>
    </>
  );
};

export default Sidebar;
