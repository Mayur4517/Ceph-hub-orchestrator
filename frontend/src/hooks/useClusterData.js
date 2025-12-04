/**
 * Custom hook for managing cluster data fetching
 * Handles polling and cache management
 */

import { useState, useEffect, useCallback } from 'react';

export const useClusters = (pollInterval = 5000) => {
  const [clusters, setClusters] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchClusters = useCallback(async () => {
    try {
      const response = await fetch('/api/overview-all');
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      setClusters(Array.isArray(data) ? data : []);
      setError(null);
    } catch (e) {
      console.error('Failed to fetch cluster data:', e.message);
      setError(`Failed to fetch cluster data: ${e.message}`);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchClusters();
    const interval = setInterval(fetchClusters, pollInterval);
    return () => clearInterval(interval);
  }, [fetchClusters, pollInterval]);

  return { clusters, isLoading, error, refetch: fetchClusters };
};

/**
 * Custom hook for managing delete operations
 */
export const useDeleteCluster = (onSuccess) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState(null);

  const deleteCluster = useCallback(async (clusterName) => {
    setIsDeleting(true);
    setError(null);

    try {
      const response = await fetch(`/api/clusters/${clusterName}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error(`Failed to delete cluster: ${response.status}`);
      }

      setIsDeleting(false);
      onSuccess?.();
    } catch (err) {
      setError(err.message || 'Failed to delete cluster');
      setIsDeleting(false);
    }
  }, [onSuccess]);

  return { deleteCluster, isDeleting, error };
};
