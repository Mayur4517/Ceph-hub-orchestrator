import React from 'react';
import { Box } from '@mui/material';
import { styled } from '@mui/material/styles';

const StyledScrollArea = styled(Box)(({ theme }) => ({
    height: '100%',
    width: '100%',
    overflowY: 'auto',
    overflowX: 'hidden',
    // Custom Scrollbar
    '&::-webkit-scrollbar': {
        width: '6px',
        height: '6px',
    },
    '&::-webkit-scrollbar-track': {
        background: 'transparent',
    },
    '&::-webkit-scrollbar-thumb': {
        backgroundColor: theme.palette.divider,
        borderRadius: '3px',
    },
    '&::-webkit-scrollbar-thumb:hover': {
        backgroundColor: theme.palette.text.secondary,
    },
}));

const ScrollArea = ({ children, ...props }) => {
    return (
        <StyledScrollArea {...props}>
            {children}
        </StyledScrollArea>
    );
};

export default ScrollArea;
