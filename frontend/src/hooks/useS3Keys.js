import { useState, useEffect, useCallback } from 'react';
import {
  getS3Keys,
  revealSecretKey,
  rotateS3Keys,
  downloadAWSConfig,
  getUsageExamples,
} from '../utils/s3KeysApi';

export const useS3Keys = (projectId) => {
  const [keys, setKeys] = useState(null);
  const [examples, setExamples] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Fetch keys
  const fetchKeys = useCallback(async () => {
    if (!projectId) return;
    
    try {
      setLoading(true);
      setError(null);
      const data = await getS3Keys(projectId);
      setKeys(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load S3 keys');
      console.error('Error fetching S3 keys:', err);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  // Fetch usage examples
  const fetchExamples = useCallback(async () => {
    if (!projectId) return;
    
    try {
      const data = await getUsageExamples(projectId);
      setExamples(data);
    } catch (err) {
      console.error('Error fetching usage examples:', err);
    }
  }, [projectId]);

  // Reveal secret key
  const revealSecret = useCallback(async (revealToken) => {
    try {
      const data = await revealSecretKey(projectId, revealToken);
      return data.secretKey;
    } catch (err) {
      throw new Error(err.response?.data?.message || 'Failed to reveal secret key');
    }
  }, [projectId]);

  // Rotate keys
  const rotateKeys = useCallback(async () => {
    try {
      const data = await rotateS3Keys(projectId);
      // Refresh keys after rotation
      await fetchKeys();
      return data;
    } catch (err) {
      throw new Error(err.response?.data?.message || 'Failed to rotate keys');
    }
  }, [projectId, fetchKeys]);

  // Download AWS config
  const downloadConfig = useCallback(async () => {
    try {
      await downloadAWSConfig(projectId);
    } catch (err) {
      throw new Error(err.response?.data?.message || 'Failed to download configuration');
    }
  }, [projectId]);

  // Initial fetch
  useEffect(() => {
    fetchKeys();
    fetchExamples();
  }, [fetchKeys, fetchExamples]);

  return {
    keys,
    examples,
    loading,
    error,
    revealSecret,
    rotateKeys,
    downloadConfig,
    refetch: fetchKeys,
  };
};
