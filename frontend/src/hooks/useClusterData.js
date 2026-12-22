import { apiFetch } from '../utils/apiFetch.js';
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
      // Use cached endpoint for better performance
      const response = await apiFetch('/api/cache/overview-all');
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
export const useDeleteCluster = (onSuccess, onError) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState(null);

  const deleteCluster = useCallback(async (clusterName, cleanDisks = false) => {
    setIsDeleting(true);
    setError(null);

    try {
      const url = `/api/clusters/${clusterName}${cleanDisks ? '?cleanDisks=true' : ''}`;
      const response = await apiFetch(url, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || data.details || `Failed to delete cluster: ${response.status}`);
      }

      setIsDeleting(false);
      onSuccess?.(data.message || `Cluster ${clusterName} deleted successfully`);
    } catch (err) {
      const errorMessage = err.message || 'Failed to delete cluster';
      setError(errorMessage);
      setIsDeleting(false);
      onError?.(errorMessage);
    }
  }, [onSuccess, onError]);

  return { deleteCluster, isDeleting, error };
};
