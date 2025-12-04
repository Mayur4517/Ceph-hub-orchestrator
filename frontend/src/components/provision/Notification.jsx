import { useEffect } from 'react';

const Notification = ({ message, type, onClose, duration = 10000 }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onClose]);

  return (
    <div id="notification-container">
      <div className={`alert-toast alert-${type}`}>
        <span>{message}</span>
        <button className="alert-close-btn" onClick={onClose}>
          &times;
        </button>
      </div>
    </div>
  );
};

export default Notification;
