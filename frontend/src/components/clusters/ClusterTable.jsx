import React, { useState } from 'react';
import { ClusterRow } from './ClusterRow';

export const ClusterTable = ({ clusters, filter, onDelete, onFixAuth, onClusterClick, deletingClusters = [] }) => {
  const [expandedCluster, setExpandedCluster] = useState(null);

  const filteredClusters = clusters.filter(c => 
    c.cluster_name && c.cluster_name.toLowerCase().includes(filter.toLowerCase())
  );

  const toggleExpand = (clusterName) => {
    setExpandedCluster(expandedCluster === clusterName ? null : clusterName);
  };

  if (filteredClusters.length === 0) {
    return (
      <table className="data-table">
        <thead>
          <tr>
            <th style={{ width: '30px' }}></th>
            <th>NO.</th>
            <th>CLUSTER NAME</th>
            <th>FSID</th>
            <th>STATUS</th>
            <th>HOSTS</th>
            <th>HEALTH</th>
            <th>OSDS</th>
            <th>PGS</th>
            <th>USED</th>
            <th>ACTIONS</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td colSpan="11" className="empty-state">
              {filter ? 'No clusters match your filter.' : 'No clusters found.'}
            </td>
          </tr>
        </tbody>
      </table>
    );
  }

  return (
    <table className="data-table">
      <thead>
        <tr>
          <th style={{ width: '30px' }}></th>
          <th>NO.</th>
          <th>CLUSTER NAME</th>
          <th>FSID</th>
          <th>STATUS</th>
          <th>HOSTS</th>
          <th>HEALTH</th>
          <th>OSDS</th>
          <th>PGS</th>
          <th>USED</th>
          <th>ACTIONS</th>
        </tr>
      </thead>
      <tbody>
        {filteredClusters.map((cluster, index) => (
          <ClusterRow 
            key={cluster.cluster_name} 
            cluster={cluster}
            index={index + 1}
            isExpanded={expandedCluster === cluster.cluster_name}
            onToggleExpand={toggleExpand}
            onDelete={onDelete}
            onFixAuth={onFixAuth}
            onClusterClick={onClusterClick}
            isDeleting={deletingClusters.includes(cluster.cluster_name)}
          />
        ))}
      </tbody>
    </table>
  );
};
