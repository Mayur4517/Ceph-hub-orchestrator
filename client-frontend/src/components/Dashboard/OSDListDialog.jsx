import React from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    Typography,
    Box,
    Chip,
    IconButton
} from '@mui/material';
import { Close as CloseIcon } from '@mui/icons-material';

const OSDListDialog = ({ open, onClose, osds = [] }) => {
    const formatBytes = (bytes, decimals = 2) => {
        if (!bytes || bytes <= 0) return '0 B';
        const k = 1024;
        const dm = decimals < 0 ? 0 : decimals;
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
    };

    // Transform OSD data to extract fields from nested osd_stats
    // Note: host can be either a string OR an object with {name: "hostname"}
    const transformedOsds = Array.isArray(osds) ? osds.map(osd => {
        // Extract hostname safely
        const hostname = typeof osd.host === 'object' && osd.host !== null
            ? osd.host.name || osd.host.hostname || 'N/A'
            : osd.host || 'N/A';

        return {
            id: osd.id ?? osd.osd ?? '?',
            name: `osd.${osd.id ?? osd.osd ?? '?'}`,
            host: hostname,
            status: osd.operational_status || (osd.in ? 'working' : 'down'),
            up: osd.in !== undefined ? osd.in : true,
            in: osd.in !== undefined ? osd.in : true,
            device_class: osd.device_class || 'hdd',
            kb: osd.osd_stats?.kb || osd.kb || 0,
            kb_used: osd.osd_stats?.kb_used || osd.kb_used || 0,
            pgs: osd.osd_stats?.num_pgs || osd.pgs || 0
        };
    }) : [];

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="lg"
            fullWidth
            PaperProps={{
                sx: { borderRadius: 2 }
            }}
        >
            <DialogTitle sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                pb: 1,
                borderBottom: '1px solid',
                borderColor: 'divider'
            }}>
                <Box>
                    <Typography variant="h6" fontWeight={600}>Cluster OSDs</Typography>
                    <Typography variant="caption" color="text.secondary">
                        Total OSDs: {transformedOsds.length}
                    </Typography>
                </Box>
                <IconButton onClick={onClose} size="small">
                    <CloseIcon />
                </IconButton>
            </DialogTitle>

            <DialogContent sx={{ p: 0 }}>
                <TableContainer component={Paper} elevation={0} sx={{ maxHeight: 500 }}>
                    <Table size="small" stickyHeader>
                        <TableHead>
                            <TableRow>
                                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.default' }}>ID</TableCell>
                                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.default' }}>Name</TableCell>
                                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.default' }}>Status</TableCell>
                                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.default' }}>Hostname</TableCell>
                                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.default' }}>Device Class</TableCell>
                                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.default' }}>PGs</TableCell>
                                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.default' }} align="right">Size</TableCell>
                                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.default' }} align="right">Used</TableCell>
                                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.default' }} align="right">Usage %</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {transformedOsds.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={9} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                                        No OSDs found in this cluster
                                    </TableCell>
                                </TableRow>
                            ) : (
                                transformedOsds.map((osd, index) => {
                                    const usagePercent = osd.kb > 0 ? ((osd.kb_used / osd.kb) * 100).toFixed(1) : 0;
                                    return (
                                        <TableRow key={osd.id || `osd-${index}`} hover>
                                            <TableCell>{osd.id}</TableCell>
                                            <TableCell sx={{ fontFamily: 'monospace' }}>{osd.name}</TableCell>
                                            <TableCell>
                                                <Chip
                                                    label={osd.status === 'working' || (osd.up && osd.in) ? 'Up & In' : 'Down'}
                                                    size="small"
                                                    color={osd.status === 'working' || (osd.up && osd.in) ? 'success' : 'error'}
                                                    variant="outlined"
                                                    sx={{ height: 22, fontSize: '0.75rem' }}
                                                />
                                            </TableCell>
                                            <TableCell>{osd.host}</TableCell>
                                            <TableCell>
                                                <Typography variant="caption" sx={{
                                                    bgcolor: 'action.hover',
                                                    px: 1,
                                                    py: 0.5,
                                                    borderRadius: 1,
                                                    display: 'inline-block'
                                                }}>
                                                    {osd.device_class}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>{osd.pgs}</TableCell>
                                            <TableCell align="right" sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                                                {formatBytes(osd.kb * 1024)}
                                            </TableCell>
                                            <TableCell align="right" sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                                                {formatBytes(osd.kb_used * 1024)}
                                            </TableCell>
                                            <TableCell align="right">
                                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1 }}>
                                                    <Box sx={{
                                                        width: 60,
                                                        height: 6,
                                                        bgcolor: 'action.hover',
                                                        borderRadius: 3,
                                                        overflow: 'hidden'
                                                    }}>
                                                        <Box sx={{
                                                            width: `${usagePercent}%`,
                                                            height: '100%',
                                                            bgcolor: usagePercent > 80 ? 'error.main' : usagePercent > 60 ? 'warning.main' : 'success.main',
                                                            transition: 'width 0.3s'
                                                        }} />
                                                    </Box>
                                                    <Typography variant="caption" sx={{ minWidth: 40, textAlign: 'right' }}>
                                                        {usagePercent}%
                                                    </Typography>
                                                </Box>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            </DialogContent>

            <DialogActions sx={{ p: 2, borderTop: '1px solid', borderColor: 'divider' }}>
                <Button onClick={onClose} variant="contained">Close</Button>
            </DialogActions>
        </Dialog>
    );
};

export default OSDListDialog;
