import { useState, useEffect, useRef } from 'react';
import { Box, Typography, Button } from '@mui/material';
import { useTheme } from '@mui/material/styles';

const ResizableTerminal = ({ content, visible, onClose, isRunning = false, title = "Operation Output" }) => {
  const theme = useTheme();
  const [height, setHeight] = useState(300); // Default 300px
  const [isResizing, setIsResizing] = useState(false);
  const terminalRef = useRef(null);
  const endOfContentRef = useRef(null);
  const startYRef = useRef(0);
  const startHeightRef = useRef(0);

  // Auto-scroll to bottom when content changes
  useEffect(() => {
    if (endOfContentRef.current && visible) {
      endOfContentRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [content, visible]);

  // Handle mouse down on resize handle
  const handleMouseDown = (e) => {
    e.preventDefault();
    setIsResizing(true);
    startYRef.current = e.clientY;
    startHeightRef.current = height;
    document.body.style.cursor = 'ns-resize';
  };

  // Handle mouse move during resize
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isResizing) return;
      
      const deltaY = startYRef.current - e.clientY; // Inverted because terminal grows upward
      const newHeight = Math.min(Math.max(150, startHeightRef.current + deltaY), window.innerHeight - 100);
      setHeight(newHeight);
    };

    const handleMouseUp = () => {
      if (isResizing) {
        setIsResizing(false);
        document.body.style.cursor = 'default';
      }
    };

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  // Format terminal content with appropriate styling
  const formatContent = (text) => {
    if (!text) return '';
    const lines = text.split('\n');
    return lines.map((line, index) => {
      let style = {};
      if (line.includes('Running command:') || line.includes('===')) {
        style = { color: '#1976d2', fontWeight: 'bold' };
      } else if (line.includes('✅') || line.includes('Task Finished Successfully') || line.includes('Success')) {
        style = { color: '#4caf50', fontWeight: 'bold' };
      } else if (line.includes('❌') || line.includes('Task Failed') || line.includes('Error') || line.includes('error')) {
        style = { color: '#f44336', fontWeight: 'bold' };
      } else if (line.includes('⚠') || line.includes('Warning') || line.includes('warning')) {
        style = { color: '#ff9800', fontWeight: 'bold' };
      } else if (line.match(/\[\d+\/\d+\]/)) {
        style = { color: '#00bcd4', fontWeight: 'bold' };
      }
      
      return (
        <span key={index} style={style}>
          {line}
          {index < lines.length - 1 && '\n'}
        </span>
      );
    });
  };

  if (!visible) return null;

  return (
    <Box sx={{ 
      position: 'fixed', 
      bottom: 0, 
      left: 0, 
      right: 0, 
      height: `${height}px`,
      zIndex: 1300,
      backgroundColor: theme.palette.background.paper,
      borderTop: `2px solid ${theme.palette.primary.main}`,
      boxShadow: '0 -4px 20px rgba(0,0,0,0.3)',
      display: 'flex',
      flexDirection: 'column'
    }}>
      {/* Resize Handle */}
      <Box
        onMouseDown={handleMouseDown}
        sx={{
          height: '6px',
          cursor: 'ns-resize',
          backgroundColor: theme.palette.primary.main,
          '&:hover': {
            backgroundColor: theme.palette.primary.light,
          },
          transition: 'background-color 0.2s',
          position: 'relative',
          '&::before': {
            content: '""',
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: '40px',
            height: '3px',
            backgroundColor: theme.palette.background.paper,
            borderRadius: '2px',
          }
        }}
      />

      {/* Header */}
      <Box sx={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        p: 1.5, 
        backgroundColor: theme.palette.background.default,
        borderBottom: `1px solid ${theme.palette.divider}`
      }}>
        <Typography variant="h6" sx={{ fontSize: '1rem', fontWeight: 600 }}>
          {title}
        </Typography>
        <Button 
          size="small" 
          variant="outlined"
          onClick={onClose}
          disabled={isRunning}
          sx={{ minWidth: '80px' }}
        >
          {isRunning ? 'Running...' : 'Hide'}
        </Button>
      </Box>

      {/* Terminal Content */}
      <Box 
        ref={terminalRef}
        sx={{ 
          flex: 1,
          overflow: 'auto', 
          backgroundColor: '#0a0a0a',
          p: 2
        }}
      >
        <pre 
          style={{
            margin: 0,
            padding: '16px',
            backgroundColor: '#0a0a0a',
            color: '#e0e0e0',
            fontFamily: 'Consolas, Monaco, "Courier New", monospace',
            fontSize: '13px',
            lineHeight: '1.6',
            borderRadius: '4px',
            whiteSpace: 'pre-wrap',
            wordWrap: 'break-word',
            minHeight: '100%'
          }}
        >
          {formatContent(content)}
          <div ref={endOfContentRef} />
        </pre>
      </Box>
    </Box>
  );
};

export default ResizableTerminal;
