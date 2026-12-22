import { useEffect, useRef, useState } from 'react';
import { Terminal } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';
import { WebLinksAddon } from 'xterm-addon-web-links';
import io from 'socket.io-client';
import 'xterm/css/xterm.css';
import './WebTerminal.css';

const WebTerminal = ({ visible, onClose }) => {
  const terminalRef = useRef(null);
  const xtermRef = useRef(null);
  const socketRef = useRef(null);
  const fitAddonRef = useRef(null);
  const containerRef = useRef(null);
  const [isConnected, setIsConnected] = useState(false);
  const [containerSize, setContainerSize] = useState('normal'); // normal, maximized, minimized
  const [terminalHeight, setTerminalHeight] = useState(50); // percentage
  const [isResizing, setIsResizing] = useState(false);

  useEffect(() => {
    if (!visible || !terminalRef.current) return;

    // Initialize xterm.js terminal with default colors
    const term = new Terminal({
      cursorBlink: true,
      fontSize: 14,
      fontFamily: 'Menlo, Monaco, "Courier New", monospace',
      theme: {
        background: '#000000',
        foreground: '#cccccc',  // Default light gray text
        cursor: '#ffffff',
        black: '#000000',
        red: '#cd3131',
        green: '#0dbc79',
        yellow: '#e5e510',
        blue: '#2472c8',
        magenta: '#bc3fbc',
        cyan: '#11a8cd',
        white: '#e5e5e5',
        brightBlack: '#666666',
        brightRed: '#f14c4c',
        brightGreen: '#23d18b',
        brightYellow: '#f5f543',
        brightBlue: '#3b8eea',
        brightMagenta: '#d670d6',
        brightCyan: '#29b8db',
        brightWhite: '#ffffff',
      },
      rows: 24,
      cols: 80,
    });

    // Add addons
    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.loadAddon(new WebLinksAddon());

    // Open terminal
    term.open(terminalRef.current);
    fitAddon.fit();

    xtermRef.current = term;
    fitAddonRef.current = fitAddon;

    // Connect to backend socket.io
    const socket = io({
      path: '/terminal/socket.io',
      auth: { token: localStorage.getItem('ceph_hub_jwt') },
      transports: ['websocket', 'polling'],
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('Terminal socket connected');
      setIsConnected(true);
      term.write('\r\n*** Connected to server ***\r\n\r\n');
    });

    socket.on('disconnect', () => {
      console.log('Terminal socket disconnected');
      setIsConnected(false);
      term.write('\r\n*** Disconnected from server ***\r\n');
    });

    socket.on('connect_error', (err) => {
      console.error('Terminal connection error:', err);
      term.write('\r\n*** Connection error: ' + err.message + ' ***\r\n');
    });

    socket.on('output', (data) => {
      term.write(data);
    });

    // Send input to backend
    term.onData((data) => {
      socket.emit('input', data);
    });

    // Handle resize
    const handleResize = () => {
      if (fitAddonRef.current && xtermRef.current) {
        setTimeout(() => {
          fitAddonRef.current.fit();
          const dims = fitAddonRef.current.proposeDimensions();
          if (dims && socketRef.current) {
            socketRef.current.emit('resize', { cols: dims.cols, rows: dims.rows });
          }
        }, 100);
      }
    };

    window.addEventListener('resize', handleResize);

    // Cleanup
    return () => {
      window.removeEventListener('resize', handleResize);
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
      if (xtermRef.current) {
        xtermRef.current.dispose();
      }
    };
  }, [visible]);

  // Handle container size changes
  useEffect(() => {
    if (visible && fitAddonRef.current && xtermRef.current) {
      setTimeout(() => {
        fitAddonRef.current.fit();
        const dims = fitAddonRef.current.proposeDimensions();
        if (dims && socketRef.current) {
          socketRef.current.emit('resize', { cols: dims.cols, rows: dims.rows });
        }
      }, 350);
    }
  }, [containerSize, visible, terminalHeight]);

  // Handle mouse resize
  useEffect(() => {
    if (!visible) return;

    const handleMouseMove = (e) => {
      if (!isResizing) return;
      
      const windowHeight = window.innerHeight;
      const mouseY = e.clientY;
      const newHeight = ((windowHeight - mouseY) / windowHeight) * 100;
      
      // Limit height between 20% and 95%
      const clampedHeight = Math.max(20, Math.min(95, newHeight));
      setTerminalHeight(clampedHeight);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      document.body.style.cursor = 'default';
      document.body.style.userSelect = 'auto';
    };

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'ns-resize';
      document.body.style.userSelect = 'none';
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing, visible]);

  const handleResizeStart = (e) => {
    e.preventDefault();
    setIsResizing(true);
  };

  const toggleSize = () => {
    if (containerSize === 'normal') {
      setContainerSize('maximized');
    } else if (containerSize === 'maximized') {
      setContainerSize('minimized');
    } else {
      setContainerSize('normal');
    }
  };

  const handleHide = () => {
    onClose(); // Just hide, don't kill the session
  };

  const handleClose = () => {
    // Kill the terminal session
    if (socketRef.current) {
      socketRef.current.disconnect();
    }
    if (xtermRef.current) {
      xtermRef.current.dispose();
    }
    onClose();
  };

  if (!visible) return null;

  return (
    <div 
      ref={containerRef}
      className={`web-terminal-container ${containerSize}`}
      style={{ height: containerSize === 'normal' ? `${terminalHeight}vh` : undefined }}
    >
      <div className="terminal-resize-handle" onMouseDown={handleResizeStart} title="Drag to resize" />
      <div className="terminal-header">
        <div className="terminal-title">
          <span className="terminal-icon">❯_</span>
          <span>Terminal</span>
          {isConnected && <span className="connection-status connected">●</span>}
          {!isConnected && <span className="connection-status disconnected">●</span>}
        </div>
        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
          <button className="terminal-action-btn" onClick={handleHide} title="Hide Terminal">
            Hide
          </button>
          <button className="terminal-action-btn terminal-close" onClick={handleClose} title="Close Terminal">
            Close
          </button>
        </div>
      </div>
      <div ref={terminalRef} className="terminal-body" />
    </div>
  );
};

export default WebTerminal;
