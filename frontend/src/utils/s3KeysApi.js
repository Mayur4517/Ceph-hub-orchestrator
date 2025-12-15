import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Create axios instance
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * Get S3 access keys for a project
 */
export const getS3Keys = async (projectId) => {
  const response = await apiClient.get(`/projects/${projectId}/s3-keys`);
  return response.data;
};

/**
 * Reveal secret key with one-time token
 */
export const revealSecretKey = async (projectId, revealToken) => {
  const response = await apiClient.post(`/projects/${projectId}/s3-keys/reveal`, {
    revealToken,
  });
  return response.data;
};

/**
 * Rotate S3 access keys
 */
export const rotateS3Keys = async (projectId) => {
  const response = await apiClient.post(`/projects/${projectId}/s3-keys/rotate`);
  return response.data;
};

/**
 * Download AWS CLI configuration
 */
export const downloadAWSConfig = async (projectId) => {
  const response = await apiClient.get(`/projects/${projectId}/s3-keys/aws-config`, {
    responseType: 'blob',
  });
  
  // Create download link
  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `aws-config-${projectId}.txt`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

/**
 * Get SDK usage examples
 */
export const getUsageExamples = async (projectId) => {
  const response = await apiClient.get(`/projects/${projectId}/s3-keys/examples`);
  return response.data;
};
