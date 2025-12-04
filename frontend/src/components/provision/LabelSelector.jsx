import { useState, useRef, useEffect } from 'react';
import './LabelSelector.css';

const LabelSelector = ({ selectedLabels = [], availableLabels = [], onChange, disabled = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const dropdownRef = useRef(null);
  const searchInputRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
        setSearchTerm('');
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      // Focus search input when dropdown opens
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const filteredLabels = availableLabels.filter(label =>
    label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const toggleLabel = (label) => {
    if (selectedLabels.includes(label)) {
      onChange(selectedLabels.filter(l => l !== label));
    } else {
      onChange([...selectedLabels, label]);
    }
  };

  const removeLabel = (label, e) => {
    e.stopPropagation();
    onChange(selectedLabels.filter(l => l !== label));
  };

  // Get label color - single color for all labels
  const getLabelColor = (label) => {
    return '#0066cc'; // Primary blue for all labels
  };

  return (
    <div className="label-selector" ref={dropdownRef}>
      <div 
        className={`label-selector-trigger ${isOpen ? 'open' : ''} ${disabled ? 'disabled' : ''}`}
        onClick={() => !disabled && setIsOpen(!isOpen)}
      >
        <div className="selected-labels">
          {selectedLabels.length === 0 ? (
            <span className="placeholder">Select services...</span>
          ) : (
            selectedLabels.map(label => (
              <span 
                key={label} 
                className="label-badge"
                style={{ backgroundColor: getLabelColor(label) }}
              >
                {label}
                {!disabled && (
                  <button
                    className="label-remove"
                    onClick={(e) => removeLabel(label, e)}
                    aria-label={`Remove ${label}`}
                  >
                    ×
                  </button>
                )}
              </span>
            ))
          )}
        </div>
        {!disabled && (
          <svg 
            className="dropdown-arrow" 
            width="20" 
            height="20" 
            viewBox="0 0 20 20" 
            fill="currentColor"
          >
            <path 
              fillRule="evenodd" 
              d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" 
              clipRule="evenodd" 
            />
          </svg>
        )}
      </div>

      {isOpen && (
        <div className="label-dropdown">
          <div className="label-search">
            <svg 
              className="search-icon" 
              width="16" 
              height="16" 
              viewBox="0 0 20 20" 
              fill="currentColor"
            >
              <path 
                fillRule="evenodd" 
                d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" 
                clipRule="evenodd" 
              />
            </svg>
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search services..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="label-search-input"
            />
          </div>

          <div className="label-options">
            {filteredLabels.length === 0 ? (
              <div className="no-results">No services found</div>
            ) : (
              filteredLabels.map(label => {
                const isSelected = selectedLabels.includes(label);
                return (
                  <div
                    key={label}
                    className={`label-option ${isSelected ? 'selected' : ''}`}
                    onClick={() => toggleLabel(label)}
                  >
                    <div className="label-option-left">
                      <div className="checkbox-wrapper">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}}
                          className="label-checkbox"
                        />
                        <svg 
                          className="checkmark" 
                          width="16" 
                          height="16" 
                          viewBox="0 0 20 20" 
                          fill="none"
                        >
                          <path 
                            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" 
                            fill="currentColor"
                          />
                        </svg>
                      </div>
                      <span 
                        className="label-name-badge"
                        style={{ backgroundColor: getLabelColor(label) }}
                      >
                        {label}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {selectedLabels.length > 0 && (
            <div className="label-dropdown-footer">
              <button
                className="clear-all-btn"
                onClick={() => onChange([])}
              >
                Clear all
              </button>
              <span className="selected-count">
                {selectedLabels.length} selected
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default LabelSelector;
