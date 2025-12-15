import React, { useState } from 'react';
import './FixAuthModal.css';

export const FixAuthModal = ({ isOpen, clusterName, clusterIps, onConfirm, onCancel, isFixing, isInitialSetup = false }) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  if (!isOpen) return null;
  
  const modalTitle = isInitialSetup ? 'Set Dashboard Credentials' : 'Change Password';
  const modalSubtitle = isInitialSetup 
    ? `Configure dashboard access for ${clusterName}` 
    : `Update credentials for ${clusterName}`;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (username && password) {
      onConfirm(username, password);
    }
  };

  const getPasswordStrength = () => {
    if (!password) return { label: '', color: '', width: '0%' };
    const length = password.length;
    const hasUpper = /[A-Z]/.test(password);
    const hasLower = /[a-z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password);
    
    let strength = 0;
    if (length >= 8) strength++;
    if (length >= 12) strength++;
    if (hasUpper && hasLower) strength++;
    if (hasNumber) strength++;
    if (hasSpecial) strength++;

    if (strength <= 2) return { label: 'Weak', color: '#ef4444', width: '33%' };
    if (strength <= 3) return { label: 'Medium', color: '#f59e0b', width: '66%' };
    return { label: 'Strong', color: '#089949', width: '100%' };
  };

  const strength = getPasswordStrength();

  return (
    <div className="password-modal-overlay">
      <div className="password-modal-box">
        <div className="password-modal-header">
          <div className="password-modal-icon">🔐</div>
          <h2 className="password-modal-title">{modalTitle}</h2>
          <p className="password-modal-subtitle">
            {modalSubtitle}
          </p>
        </div>

        <div className="password-modal-body">
          <form onSubmit={handleSubmit}>
            <div className="password-form-group">
              <label htmlFor="username" className="password-form-label">Username</label>
              <input
                type="text"
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                required
                className="password-input"
              />
            </div>

            <div className="password-form-group">
              <label htmlFor="password" className="password-form-label">New Password</label>
              <div className="password-input-wrapper">
                <input
                  type={showPassword ? "text" : "password"}
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter secure password"
                  required
                  className="password-input"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="password-toggle-btn"
                >
                  {showPassword ? '🙈' : '👁️'}
                </button>
              </div>
              
              {password && (
                <div className="password-strength-bar">
                  <div className="password-strength-label">
                    <span className="password-strength-text">Strength</span>
                    <span className="password-strength-value" style={{ color: strength.color }}>
                      {strength.label}
                    </span>
                  </div>
                  <div className="password-strength-track">
                    <div 
                      className="password-strength-fill" 
                      style={{ 
                        width: strength.width, 
                        backgroundColor: strength.color 
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="password-modal-actions">
              <button 
                type="button" 
                onClick={onCancel} 
                disabled={isFixing}
                className="password-modal-btn password-btn-cancel"
              >
                Cancel
              </button>
              <button 
                type="submit" 
                disabled={isFixing || !username || !password}
                className="password-modal-btn password-btn-submit"
              >
                {isFixing ? (
                  <>
                    <span className="password-loading-spinner"></span>
                    Updating...
                  </>
                ) : (
                  'Update Password'
                )}
              </button>
            </div>
          </form>

          <div className="password-info-card">
            <span className="password-info-icon">💡</span>
            <div>
              Use at least 12 characters with uppercase, lowercase, numbers, and special characters.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
