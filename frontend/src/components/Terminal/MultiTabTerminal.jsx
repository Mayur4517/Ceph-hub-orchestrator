import { useEffect, useRef, useState } from 'react';
import { Terminal } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';
import { WebLinksAddon } from 'xterm-addon-web-links';
import io from 'socket.io-client';
import { Box, Tab, Tabs, IconButton } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import 'xterm/css/xterm.css';
import './WebTerminal.css';

const MultiTabTerminal = ({ visible, onClose }) => {
  const [tabs, setTabs] = useState([{ id: 1, title: 'Terminal 1', type: 'local' }]);
  const [activeTab, setActiveTab] = useState(1);
  const [terminalHeight, setTerminalHeight] = useState(50);
  const [isResizing, setIsResizing] = useState(false);
  const [nextTabId, setNextTabId] = useState(2);
  
  // Store terminals, sockets, and fitAddons per tab
  const terminalsRef = useRef({});
  const socketsRef = useRef({});
  const fitAddonsRef = useRef({});
  const terminalRefsRef = useRef({});

  const createTerminalSession = (tabId) => {
    const termRef = terminalRefsRef.current[tabId];
    if (!termRef) return;

    // Initialize xterm.js terminal
    const term = new Terminal({
      cursorBlink: true,
      fontSize: 14,
      fontFamily: 'Menlo, Monaco, "Courier New", monospace',
      theme: {
        background: '#000000',
        foreground: '#cccccc',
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
    term.open(termRef);
    fitAddon.fit();

    terminalsRef.current[tabId] = term;
    fitAddonsRef.current[tabId] = fitAddon;

    // Connect to backend socket.io
    const socket = io({
      path: '/terminal/socket.io',
      auth: { token: localStorage.getItem('ceph_hub_jwt') },
      transports: ['websocket', 'polling'],
    });

    socketsRef.current[tabId] = socket;

    socket.on('connect', () => {
      term.write('\r\n*** Connected to server ***\r\n\r\n');
    });

    socket.on('disconnect', () => {
      term.write('\r\n*** Disconnected from server ***\r\n');
    });

    socket.on('connect_error', (err) => {
      term.write('\r\n*** Connection error: ' + err.message + ' ***\r\n');
    });

    socket.on('output', (data) => {
      term.write(data);
    });

    // Send input to backend
    term.onData((data) => {
      socket.emit('input', data);
    });

    // Fit after a short delay
    setTimeout(() => {
      fitAddon.fit();
      const dims = fitAddon.proposeDimensions();
      if (dims) {
        socket.emit('resize', { cols: dims.cols, rows: dims.rows });
      }
    }, 100);
  };

  const destroyTerminalSession = (tabId) => {
    if (socketsRef.current[tabId]) {
      socketsRef.current[tabId].disconnect();
      delete socketsRef.current[tabId];
    }
    if (terminalsRef.current[tabId]) {
      terminalsRef.current[tabId].dispose();
      delete terminalsRef.current[tabId];
    }
    delete fitAddonsRef.current[tabId];
  };

  // Create initial terminal when visible
  useEffect(() => {
    if (visible && tabs.length > 0) {
      tabs.forEach(tab => {
        if (!terminalsRef.current[tab.id] && terminalRefsRef.current[tab.id]) {
          createTerminalSession(tab.id);
        }
      });
    }

    return () => {
      // Cleanup all terminals on unmount
      tabs.forEach(tab => {
        destroyTerminalSession(tab.id);
      });
    };
  }, [visible]);

  // Handle tab changes - fit the active terminal
  useEffect(() => {
    if (visible && fitAddonsRef.current[activeTab]) {
      setTimeout(() => {
        fitAddonsRef.current[activeTab]?.fit();
        const dims = fitAddonsRef.current[activeTab]?.proposeDimensions();
        if (dims && socketsRef.current[activeTab]) {
          socketsRef.current[activeTab].emit('resize', { cols: dims.cols, rows: dims.rows });
        }
      }, 100);
    }
  }, [activeTab, visible, terminalHeight]);

  // Handle resize
  useEffect(() => {
    if (!visible) return;

    const handleMouseMove = (e) => {
      if (!isResizing) return;
      const windowHeight = window.innerHeight;
      const mouseY = e.clientY;
      const newHeight = ((windowHeight - mouseY) / windowHeight) * 100;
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

  // Handle window resize
  useEffect(() => {
    if (!visible) return;

    const handleResize = () => {
      Object.entries(fitAddonsRef.current).forEach(([tabId, fitAddon]) => {
        if (fitAddon && terminalsRef.current[tabId]) {
          setTimeout(() => {
            fitAddon.fit();
            const dims = fitAddon.proposeDimensions();
            if (dims && socketsRef.current[tabId]) {
              socketsRef.current[tabId].emit('resize', { cols: dims.cols, rows: dims.rows });
            }
          }, 100);
        }
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [visible]);

  const handleResizeStart = (e) => {
    e.preventDefault();
    setIsResizing(true);
  };

  const handleAddTab = () => {
    const newTab = { id: nextTabId, title: `Terminal ${nextTabId}`, type: 'local' };
    setTabs([...tabs, newTab]);
    setActiveTab(nextTabId);
    setNextTabId(nextTabId + 1);

    // Create terminal session after state update
    setTimeout(() => {
      createTerminalSession(newTab.id);
    }, 100);
  };

  const handleAddSSHTab = (hostname, hostIp, clusterName) => {
    // Debug log to verify parameters
    console.log('Creating SSH tab with:', { hostname, hostIp, clusterName });
    
    const newTab = { 
      id: nextTabId, 
      title: `${hostname} (${hostIp})`,
      type: 'ssh',
      hostname,
      hostIp,
      clusterName
    };
    setTabs([...tabs, newTab]);
    setActiveTab(nextTabId);
    setNextTabId(nextTabId + 1);

    // Create SSH terminal session after state update
    setTimeout(() => {
      createSSHTerminalSession(newTab.id, hostname, hostIp);
    }, 100);
  };

  const createSSHTerminalSession = (tabId, hostname, hostIp) => {
    const termRef = terminalRefsRef.current[tabId];
    if (!termRef) return;

    // Initialize xterm.js terminal
    const term = new Terminal({
      cursorBlink: true,
      fontSize: 14,
      fontFamily: 'Menlo, Monaco, "Courier New", monospace',
      theme: {
        background: '#000000',
        foreground: '#cccccc',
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

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.loadAddon(new WebLinksAddon());

    term.open(termRef);
    fitAddon.fit();

    terminalsRef.current[tabId] = term;
    fitAddonsRef.current[tabId] = fitAddon;

    // Connect to backend socket.io (same as regular terminal)
    const socket = io({
      path: '/terminal/socket.io',
      auth: { token: localStorage.getItem('ceph_hub_jwt') },
      transports: ['websocket', 'polling'],
    });

    socketsRef.current[tabId] = socket;

    socket.on('connect', () => {
      console.log(`SSH terminal connecting to: ${hostname} (${hostIp})`);
      
      // Automatically send SSH command to connect to the host (silently)
      socket.emit('input', `ssh root@${hostIp}\n`);
    });

    socket.on('disconnect', () => {
      term.write('\r\nDisconnected\r\n');
    });

    socket.on('connect_error', (err) => {
      term.write('\r\nConnection error: ' + err.message + '\r\n');
    });

    socket.on('output', (data) => {
      term.write(data);
    });

    // Send input to backend
    term.onData((data) => {
      socket.emit('input', data);
    });

    // Fit after a short delay
    setTimeout(() => {
      fitAddon.fit();
      const dims = fitAddon.proposeDimensions();
      if (dims) {
        socket.emit('resize', { cols: dims.cols, rows: dims.rows });
      }
    }, 100);
  };

  // Listen for SSH terminal requests
  useEffect(() => {
    const handleSSHRequest = (event) => {
      const { hostname, hostIp, clusterName } = event.detail;
      console.log('SSH Request received:', { hostname, hostIp, clusterName });
      
      // Create the new tab directly here instead of calling handleAddSSHTab
      const newTabId = Date.now(); // Use timestamp for unique ID
      const newTab = { 
        id: newTabId, 
        title: `${hostname} (${hostIp})`,
        type: 'ssh',
        hostname,
        hostIp,
        clusterName
      };
      
      setTabs(prevTabs => [...prevTabs, newTab]);
      setActiveTab(newTabId);
      
      // Create SSH terminal session after state update
      setTimeout(() => {
        createSSHTerminalSession(newTabId, hostname, hostIp);
      }, 100);
    };

    window.addEventListener('openHostSSH', handleSSHRequest);
    return () => window.removeEventListener('openHostSSH', handleSSHRequest);
  }, []);

  const handleCloseTab = (tabId, e) => {
    e.stopPropagation();
    
    if (tabs.length === 1) {
      // If it's the last tab, close the entire terminal
      onClose();
      return;
    }

    // Destroy the terminal session
    destroyTerminalSession(tabId);

    // Remove the tab
    const newTabs = tabs.filter(tab => tab.id !== tabId);
    setTabs(newTabs);

    // If closing active tab, switch to another tab
    if (activeTab === tabId) {
      const currentIndex = tabs.findIndex(tab => tab.id === tabId);
      const newActiveIndex = currentIndex > 0 ? currentIndex - 1 : 0;
      setActiveTab(newTabs[newActiveIndex].id);
    }
  };

  const handleHide = () => {
    onClose();
  };

  const handleCloseAll = () => {
    tabs.forEach(tab => destroyTerminalSession(tab.id));
    onClose();
  };

  if (!visible) return null;

  return (
    <div 
      className="web-terminal-container"
      style={{ height: `${terminalHeight}vh` }}
    >
      <div className="terminal-resize-handle" onMouseDown={handleResizeStart} title="Drag to resize" />
      
      <Box sx={{ display: 'flex', alignItems: 'center', backgroundColor: '#1e1e1e', borderBottom: '1px solid #333' }}>
        <Tabs 
          value={activeTab} 
          onChange={(e, newValue) => setActiveTab(newValue)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ 
            flex: 1,
            minHeight: '36px',
            '& .MuiTab-root': {
              minHeight: '36px',
              fontSize: '13px',
              textTransform: 'none',
              color: '#999',
              '&.Mui-selected': {
                color: '#fff',
              }
            },
            '& .MuiTabs-indicator': {
              backgroundColor: '#1976d2',
            }
          }}
        >
          {tabs.map(tab => (
            <Tab 
              key={tab.id} 
              value={tab.id} 
              label={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <span>{tab.title}</span>
                  <IconButton 
                    size="small" 
                    onClick={(e) => handleCloseTab(tab.id, e)}
                    sx={{ 
                      p: 0, 
                      ml: 0.5,
                      color: 'inherit',
                      '&:hover': { color: '#f44336' }
                    }}
                  >
                    <CloseIcon sx={{ fontSize: 16 }} />
                  </IconButton>
                </Box>
              }
            />
          ))}
        </Tabs>
        
        <IconButton 
          size="small" 
          onClick={handleAddTab} 
          title="New Terminal"
          sx={{ color: '#999', mr: 1, '&:hover': { color: '#fff' } }}
        >
          <AddIcon sx={{ fontSize: 20 }} />
        </IconButton>

        <Box sx={{ display: 'flex', gap: 0.5, mr: 1 }}>
          <button className="terminal-action-btn" onClick={handleHide} title="Hide Terminal">
            Hide
          </button>
          <button className="terminal-action-btn terminal-close" onClick={handleCloseAll} title="Close All">
            Close All
          </button>
        </Box>
      </Box>

      {tabs.map(tab => (
        <div
          key={tab.id}
          ref={(el) => { if (el) terminalRefsRef.current[tab.id] = el; }}
          className="terminal-body"
          style={{ display: activeTab === tab.id ? 'block' : 'none' }}
        />
      ))}
    </div>
  );
};

export default MultiTabTerminal;
