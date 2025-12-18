import React from 'react';
import { Box, Card, CardHeader, Divider, CardContent, Typography, IconButton } from '@mui/material';
import ContainerIcon from '@mui/icons-material/Inventory2';
import LocateIcon from '@mui/icons-material/LocationOn';
import WeightIcon from '@mui/icons-material/Scale';
import GlobeIcon from '@mui/icons-material/Public';
import AlertTriangleIcon from '@mui/icons-material/Warning';
import CloseIcon from '@mui/icons-material/Close';

const FloatingManifestCard = ({ highlightedContainer, onClose }) => (
  <Box sx={{ position: 'fixed', bottom: 32, right: 32, zIndex: 20, width: 320 }}>
    <Card sx={{ bgcolor: '#263238', color: 'white' }}>
      <CardHeader
        title={<Typography sx={{ color: '#26c6da', fontWeight: 'bold' }}>Selected Manifest</Typography>}
        action={
          <IconButton onClick={onClose} sx={{ color: 'white' }}>
            <CloseIcon />
          </IconButton>
        }
      />
      <Divider />
      <CardContent>
        <Box sx={{ mb: 1, display: 'flex', alignItems: 'center' }}>
          <ContainerIcon sx={{ mr: 1 }} /> No: <span style={{ fontFamily: 'monospace', marginLeft: 4 }}>{highlightedContainer.contNo}</span>
        </Box>
        <Box sx={{ mb: 1, display: 'flex', alignItems: 'center' }}>
          <LocateIcon sx={{ mr: 1 }} /> Location: <span style={{ fontFamily: 'monospace', marginLeft: 4 }}>{highlightedContainer.bay}-{highlightedContainer.row}-{highlightedContainer.tier}</span>
        </Box>
        <Box sx={{ mb: 1, display: 'flex', alignItems: 'center' }}>
          <WeightIcon sx={{ mr: 1 }} /> Weight: <span style={{ fontFamily: 'monospace', marginLeft: 4 }}>{highlightedContainer.grossWt.toLocaleString()} {highlightedContainer.weightUnit || 'KGM'}</span>
        </Box>
        <Box sx={{ mb: 1, display: 'flex', alignItems: 'center' }}>
          <GlobeIcon sx={{ mr: 1 }} /> POD: <span style={{ fontFamily: 'monospace', marginLeft: 4 }}>{highlightedContainer.pod}</span>
        </Box>
        {highlightedContainer.imoClass !== 'N/A' && (
          <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', color: '#ff5252', fontWeight: 'bold' }}>
            <AlertTriangleIcon sx={{ mr: 1 }} /> IMO Class: {highlightedContainer.imoClass}
          </Box>
        )}
      </CardContent>
    </Card>
  </Box>
);

export default FloatingManifestCard;
