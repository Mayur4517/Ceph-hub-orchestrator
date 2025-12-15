import React from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Button,
} from '@mui/material';
import LockIcon from '@mui/icons-material/Lock';
import ContactSupportIcon from '@mui/icons-material/ContactSupport';

const LockedCard = ({ message, onRequestAccess }) => {
  return (
    <Card
      sx={{
        textAlign: 'center',
        py: 8,
        px: 4,
        backgroundColor: 'grey.50',
        border: '2px dashed',
        borderColor: 'grey.300',
      }}
    >
      <CardContent>
        <Box
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 80,
            height: 80,
            borderRadius: '50%',
            backgroundColor: 'grey.200',
            mb: 3,
          }}
        >
          <LockIcon sx={{ fontSize: 40, color: 'grey.500' }} />
        </Box>

        <Typography variant="h5" gutterBottom fontWeight={600}>
          Access Restricted
        </Typography>

        <Typography variant="body1" color="text.secondary" sx={{ mb: 4, maxWidth: 500, mx: 'auto' }}>
          {message || "You don't have permission to view S3 access keys for this project. Contact your organization admin for access."}
        </Typography>

        {onRequestAccess && (
          <Button
            variant="outlined"
            startIcon={<ContactSupportIcon />}
            onClick={onRequestAccess}
            sx={{ minWidth: 200 }}
          >
            Request Access
          </Button>
        )}
      </CardContent>
    </Card>
  );
};

export default LockedCard;
