import React, { useState, useEffect } from 'react';
import { Box, Tabs, Tab, Container, Paper, Typography } from '@mui/material';
import StorageIcon from '@mui/icons-material/Storage';
import CloudIcon from '@mui/icons-material/Cloud';
import FolderIcon from '@mui/icons-material/Folder';
import ComputerIcon from '@mui/icons-material/Computer';
import BlockStorageTab from '../components/storage/BlockStorageTab';
import ObjectStorageTab from '../components/storage/ObjectStorageTab';
import FilesystemTab from '../components/storage/FilesystemTab';
import ClientNodesTab from '../components/storage/ClientNodesTab';

function TabPanel({ children, value, index }) {
    return (
        <div role="tabpanel" hidden={value !== index}>
            {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
        </div>
    );
}

export default function ClientStorage() {
    const [activeTab, setActiveTab] = useState(0);

    return (
        <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
            <Paper elevation={3} sx={{ borderRadius: 2, overflow: 'hidden' }}>
                <Box sx={{
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    p: 3,
                    color: 'white'
                }}>
                    <Typography variant="h4" fontWeight="bold">
                        Storage Provisioning
                    </Typography>
                    <Typography variant="body2" sx={{ mt: 1, opacity: 0.9 }}>
                        Provision and manage block, object, and file storage for your applications
                    </Typography>
                </Box>

                <Tabs
                    value={activeTab}
                    onChange={(e, newValue) => setActiveTab(newValue)}
                    sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}
                >
                    <Tab icon={<ComputerIcon />} label="Client Nodes" iconPosition="start" />
                    <Tab icon={<StorageIcon />} label="Block Storage" iconPosition="start" />
                    <Tab icon={<CloudIcon />} label="Object Storage" iconPosition="start" />
                    <Tab icon={<FolderIcon />} label="File System" iconPosition="start" />
                </Tabs>

                <TabPanel value={activeTab} index={0}>
                    <ClientNodesTab />
                </TabPanel>
                <TabPanel value={activeTab} index={1}>
                    <BlockStorageTab />
                </TabPanel>
                <TabPanel value={activeTab} index={2}>
                    <ObjectStorageTab />
                </TabPanel>
                <TabPanel value={activeTab} index={3}>
                    <FilesystemTab />
                </TabPanel>
            </Paper>
        </Container>
    );
}
