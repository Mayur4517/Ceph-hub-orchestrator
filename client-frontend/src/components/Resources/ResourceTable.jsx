import React from 'react';
import {
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    Chip,
    Button,
    IconButton,
    Box,
    Typography
} from '@mui/material';
import { MoreVert as MoreVertIcon } from '@mui/icons-material';

const ResourceTable = ({ mode, items, onConnect }) => {
    return (
        <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
            <Table>
                <TableHead>
                    <TableRow>
                        <TableCell>Name</TableCell>
                        {mode !== 'cephfs' && <TableCell>Type</TableCell>}
                        <TableCell>{mode === 'object' ? 'Usage' : 'Size'}</TableCell>
                        <TableCell>Status</TableCell>
                        <TableCell align="right">Actions</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {items.map((item) => (
                        <TableRow key={item.id} hover>
                            <TableCell>
                                <Typography variant="body2" fontWeight={500}>
                                    {item.name}
                                </Typography>
                            </TableCell>

                            {mode !== 'cephfs' && (
                                <TableCell>
                                    <Chip
                                        label={mode === 'block' ? item.protocol : 'Standard'}
                                        size="small"
                                        variant="outlined"
                                        sx={{ borderRadius: 1, height: 24, fontSize: '0.75rem', fontWeight: 500, textTransform: 'uppercase' }}
                                    />
                                </TableCell>
                            )}

                            <TableCell>
                                <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                                    {item.size ? `${item.size} GB` : item.usage || '-'}
                                </Typography>
                            </TableCell>

                            <TableCell>
                                {mode === 'cephfs' ? (
                                    <Typography variant="caption" color="text.secondary">Active</Typography>
                                ) : (
                                    item.status === 'Attached' || item.status === 'Mounted' ? (
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                            <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'success.main' }} />
                                            <Typography variant="caption" fontWeight={500} color="text.primary">Active</Typography>
                                        </Box>
                                    ) : (
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                            <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'grey.300' }} />
                                            <Typography variant="caption" fontWeight={500} color="text.secondary">Idle</Typography>
                                        </Box>
                                    )
                                )}
                            </TableCell>

                            <TableCell align="right">
                                {(mode === 'block' || mode === 'cephfs') && item.status !== 'Attached' && (
                                    <Button
                                        size="small"
                                        onClick={() => onConnect(item)}
                                        sx={{ minWidth: 'auto', fontSize: '0.8rem' }}
                                    >
                                        Connect
                                    </Button>
                                )}
                                {mode === 'object' && (
                                    <IconButton size="small">
                                        <MoreVertIcon fontSize="small" />
                                    </IconButton>
                                )}
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </TableContainer>
    );
};

export default ResourceTable;
