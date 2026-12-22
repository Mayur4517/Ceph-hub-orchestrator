import { apiFetch } from '../../utils/apiFetch.js';
import React, { useState } from 'react';
import { ClusterTable } from './ClusterTable';
import { DeleteClusterModal } from './DeleteClusterModal';
import { FixAuthModal } from './FixAuthModal';
import { useClusters, useDeleteCluster } from '../../hooks/useClusterData';

export default function ClusterList() {
  const [filter, setFilter] = useState('');
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [fixAuthModalOpen, setFixAuthModalOpen] = useState(false);
  const [selectedCluster, setSelectedCluster] = useState(null);
  const [selectedClusterIps, setSelectedClusterIps] = useState([]);
  const [isFixingAuth, setIsFixingAuth] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [deletingClusters, setDeletingClusters] = useState([]);
  const [deleteSuccess, setDeleteSuccess] = useState(null);
  const [isSettingInitialPassword, setIsSettingInitialPassword] = useState(false);

  // Fetch real cluster data using the hook
  const { clusters, isLoading, error, refetch} = useClusters(5000);
  
  // Debug: Log cluster data
  console.log('ClusterList - clusters:', clusters);
  console.log('ClusterList - isLoading:', isLoading);
  console.log('ClusterList - error:', error);

  // Delete cluster handler
  const { deleteCluster, isDeleting } = useDeleteCluster(() => {
    setDeleteModalOpen(false);
    // Show success message
    setDeleteSuccess(`Cluster "${selectedCluster}" deleted successfully`);
    setTimeout(() => setDeleteSuccess(null), 5000); // Auto-hide after 5 seconds
    
    // Remove from deleting array
    setDeletingClusters(prev => prev.filter(c => c !== selectedCluster));
    
    setSelectedCluster(null);
    refetch();
  });

  const handleDeleteClick = (clusterName) => {
    setSelectedCluster(clusterName);
    setDeleteModalOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (selectedCluster) {
      // Add to deleting array
      setDeletingClusters(prev => [...prev, selectedCluster]);
      // Close modal immediately
      setDeleteModalOpen(false);
      // Start delete operation
      deleteCluster(selectedCluster);
    }
  };

  const handleDeleteCancel = () => {
    setDeleteModalOpen(false);
    setSelectedCluster(null);
  };

  const handleFixAuthClick = (clusterName, clusterIps, needsAuth = false) => {
    setSelectedCluster(clusterName);
    setSelectedClusterIps(clusterIps || []);
    setIsSettingInitialPassword(needsAuth);
    setFixAuthModalOpen(true);
    setAuthError(null);
  };

  const handleFixAuthConfirm = async (username, password) => {
    if (!selectedCluster) return;

    setIsFixingAuth(true);
    setAuthError(null);

    try {
      const response = await apiFetch('/api/clusters/fix-auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          clusterName: selectedCluster,
          username: username,
          password: password
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to fix authentication');
      }

      // Success - close modal and refresh
      setFixAuthModalOpen(false);
      setSelectedCluster(null);
      setSelectedClusterIps([]);
      refetch();
      
    } catch (err) {
      console.error('Fix auth error:', err);
      setAuthError(err.message);
    } finally {
      setIsFixingAuth(false);
    }
  };

  const handleFixAuthCancel = () => {
    setFixAuthModalOpen(false);
    setSelectedCluster(null);
    setSelectedClusterIps([]);
    setAuthError(null);
  };

  const handleClusterClick = (clusterName) => {
    console.log('Cluster clicked:', clusterName);
    // TODO: Navigate to cluster details
  };

  return (
    <>
      <div className="page-header">
        <h1>Clusters in My Hub</h1>
      </div>

      <div className="page-content">
        {error && (
          <div className="alert alert-error" style={{ marginBottom: '20px' }}>
            {error}
          </div>
        )}
        
        {authError && (
          <div className="alert alert-error" style={{ marginBottom: '20px' }}>
            {authError}
          </div>
        )}
        
        {deleteSuccess && (
          <div className="alert alert-success" style={{ marginBottom: '20px', backgroundColor: '#089949', color: '#fff', padding: '12px 16px', borderRadius: '8px', border: '1px solid #10b981' }}>
            ✓ {deleteSuccess}
          </div>
        )}
        
        <div className="table-wrapper">
          {isLoading && clusters.length === 0 ? (
            <div className="loading-state">Loading clusters...</div>
          ) : (
            <ClusterTable 
              clusters={clusters}
              filter=""
              onDelete={handleDeleteClick}
              onFixAuth={handleFixAuthClick}
              onClusterClick={handleClusterClick}
              deletingClusters={deletingClusters}
            />
          )}
        </div>
      </div>

      <DeleteClusterModal
        isOpen={deleteModalOpen}
        clusterName={selectedCluster}
        onConfirm={handleDeleteConfirm}
        onCancel={handleDeleteCancel}
        isDeleting={isDeleting}
      />

      <FixAuthModal
        isOpen={fixAuthModalOpen}
        clusterName={selectedCluster}
        clusterIps={selectedClusterIps}
        onConfirm={handleFixAuthConfirm}
        onCancel={handleFixAuthCancel}
        isFixing={isFixingAuth}
        isInitialSetup={isSettingInitialPassword}
      />
    </>
  );
}
