import React from 'react';
import { HashRouter as Router, Routes, Route } from 'react-router-dom';
import '../../styles/styles.css';
import ClusterList from './ClusterList';
import ClusterDetails from './ClusterDetails';
import DashboardLayout from './DashboardLayout';

export default function App() {
  return (
    <Router>
      <Routes>
        {/* Main cluster list page */}
        <Route path="/" element={<ClusterList />} />
        
        {/* Dashboard Overview - standalone with its own layout */}
        <Route path="/overview" element={<DashboardLayout />} />
        
        {/* Cluster detail routes - nested routing */}
        <Route path="/:clusterName/*" element={<ClusterDetails />} />
      </Routes>
    </Router>
  );
}
