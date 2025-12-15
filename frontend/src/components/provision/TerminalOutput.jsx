import { useEffect, useRef } from 'react';
import { Box } from '@mui/material';

const TerminalOutput = ({ content }) => {
  const terminalRef = useRef(null);
  const endOfContentRef = useRef(null);

  // Auto-scroll to bottom when content changes
  useEffect(() => {
    if (endOfContentRef.current) {
      endOfContentRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [content]);

  // Format terminal content with appropriate styling
  const formatContent = (text) => {
    if (!text) return '';
    const lines = text.split('\n');
    return lines.map((line, index) => {
      let style = {};
      if (line.includes('Running command:') || line.includes('===')) {
        style = { color: '#1976d2', fontWeight: 'bold' };
      } else if (line.includes('✅') || line.includes('Task Finished Successfully')) {
        style = { color: '#4caf50', fontWeight: 'bold' };
      } else if (line.includes('❌') || line.includes('Task Failed') || line.includes('Error')) {
        style = { color: '#f44336', fontWeight: 'bold' };
      }
      
      return (
        <span key={index} style={style}>
          {line}
          {index < lines.length - 1 && '\n'}
        </span>
      );
    });
  };

  return (
    <Box 
      ref={terminalRef}
      sx={{ 
        height: 'calc(40vh - 50px)', 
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
          fontFamily: 'monospace',
          fontSize: '13px',
          lineHeight: '1.5',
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
  );
};

export default TerminalOutput;
