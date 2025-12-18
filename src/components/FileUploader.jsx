import React from 'react';
import { Paper, Box, Typography, Button } from '@mui/material';
import PackageIcon from '@mui/icons-material/LocalShipping';

const FileUploader = ({ handleFileChange }) => (
  <Paper elevation={3} sx={{ p: 4, mt: 4, textAlign: 'center', border: '2px dashed #90caf9', height: 220 }}>
    <Box sx={{ mb: 2 }}>
      <PackageIcon color="primary" sx={{ fontSize: 40 }} />
    </Box>
    <Typography variant="h6" sx={{ mb: 1 }}>Upload BAPLIE File</Typography>
    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
      Select an EDIFACT BAPLIE file to visualize the stowage plan.
    </Typography>
    <Button variant="contained" component="label">
      Choose File
      <input type="file" accept=".edi,.baplie,.txt" hidden onChange={handleFileChange} />
    </Button>
  </Paper>
);

export default FileUploader;
