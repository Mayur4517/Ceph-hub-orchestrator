import React, { useState } from 'react';
import { ClusterTable } from './ClusterTable';
import { DeleteClusterModal } from './DeleteClusterModal';
import { useClusters, useDeleteCluster } from '../../hooks/useClusterData';

export default function ClusterList() {
  const [filter, setFilter] = useState('');
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [selectedCluster, setSelectedCluster] = useState(null);

  // Fetch real cluster data using the hook
  const { clusters, isLoading, error, refetch} = useClusters(5000);
  
  // Debug: Log cluster data
  console.log('ClusterList - clusters:', clusters);
  console.log('ClusterList - isLoading:', isLoading);
  console.log('ClusterList - error:', error);

  // Delete cluster handler
  const { deleteCluster, isDeleting } = useDeleteCluster(() => {
    setDeleteModalOpen(false);
    setSelectedCluster(null);
    refetch();
  });

  const handleDeleteClick = (clusterName) => {
    setSelectedCluster(clusterName);
    setDeleteModalOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (selectedCluster) {
      deleteCluster(selectedCluster);
    }
  };

  const handleDeleteCancel = () => {
    setDeleteModalOpen(false);
    setSelectedCluster(null);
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
        
        <div className="table-wrapper">
          {isLoading && clusters.length === 0 ? (
            <div className="loading-state">Loading clusters...</div>
          ) : (
            <ClusterTable 
              clusters={clusters}
              filter=""
              onDelete={handleDeleteClick}
              onClusterClick={handleClusterClick}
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
    </>
  );
}
