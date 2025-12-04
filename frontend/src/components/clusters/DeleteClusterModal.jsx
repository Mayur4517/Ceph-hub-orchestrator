import React, { useState } from 'react';

export const DeleteClusterModal = ({ isOpen, clusterName, onConfirm, onCancel, isDeleting = false }) => {
  const [confirmInput, setConfirmInput] = useState('');

  const handleConfirm = () => {
    if (confirmInput === clusterName && onConfirm) {
      onConfirm();
    }
  };

  const handleClose = () => {
    setConfirmInput('');
    onCancel();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Delete Cluster "{clusterName}"</h2>
          <button className="modal-close-btn" onClick={handleClose} aria-label="Close modal" disabled={isDeleting}>
            &times;
          </button>
        </div>

        <div className="modal-body">
          <p>This action is irreversible and will permanently destroy the cluster.</p>
          <p className="warning">
            To confirm, please type the cluster name <strong>"{clusterName}"</strong> below:
          </p>
          <div className="form-group">
            <input
              type="text"
              className="form-input"
              value={confirmInput}
              onChange={(e) => setConfirmInput(e.target.value)}
              placeholder="Type cluster name to confirm"
              autoComplete="off"
              disabled={isDeleting}
            />
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={handleClose} disabled={isDeleting}>
            Cancel
          </button>
          <button 
            className="btn btn-delete" 
            onClick={handleConfirm}
            disabled={isDeleting || confirmInput !== clusterName}
          >
            {isDeleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
};
