import React from 'react';
import { Link } from 'react-router-dom';
import DashboardOverview from './pages/DashboardOverview';
import './ClusterDetails.css';

const DashboardLayout = () => {
  return (
    <div className="cluster-details-wrapper">
      <div className="cluster-header">
        <div className="cluster-header-left">
          <h1 className="cluster-title">Dashboard</h1>
        </div>
        <Link to="/" className="btn-back">
          ← Back to Clusters
        </Link>
      </div>
      
      <div className="cluster-layout">
        <DashboardSidebar />
        <main className="cluster-main-content">
          <DashboardOverview />
        </main>
      </div>
    </div>
  );
};

const DashboardSidebar = () => {
  return (
    <nav className="page-sidebar" id="dashboard-nav">
      {/* Dashboard Overview - Top Level */}
      <div className="top-level-nav">
        <a 
          href="#/overview" 
          className="nav-link top-level active"
          id="nav-dashboard-overview"
        >
          <span className="nav-icon">📊</span> Overview
        </a>
      </div>
    </nav>
  );
};

export default DashboardLayout;
