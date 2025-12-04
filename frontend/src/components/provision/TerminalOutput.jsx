import { useEffect, useRef } from 'react';
import { Box } from '@mui/material';

const TerminalOutput = ({ content }) => {
  const terminalRef = useRef(null);

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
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
    <Box sx={{ height: '100%', overflow: 'auto', p: 2 }}>
      <pre 
        ref={terminalRef}
        style={{
          margin: 0,
          padding: '16px',
          backgroundColor: '#0a0a0a',
          color: '#e0e0e0',
          fontFamily: 'monospace',
          fontSize: '13px',
          lineHeight: '1.5',
          borderRadius: '4px',
          overflowX: 'auto',
          whiteSpace: 'pre-wrap',
          wordWrap: 'break-word'
        }}
      >
        {formatContent(content)}
      </pre>
    </Box>
  );
};

export default TerminalOutput;
