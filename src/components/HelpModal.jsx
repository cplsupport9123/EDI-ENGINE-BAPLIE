import React from "react";
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography, Box, useTheme } from "@mui/material";

export default function HelpModal({ open, onClose }) {
  const theme = useTheme();
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ bgcolor: theme.palette.primary.main, color: '#fff' }}>How to Use the App</DialogTitle>
      <DialogContent>
        <Box sx={{ my: 2 }}>
          <Typography variant="h6" gutterBottom>Welcome to the BAPLIE/IGM Viewer</Typography>
          <Typography variant="body1" paragraph>
            This app allows you to upload, view, and analyze BAPLIE EDI files and IGM data for port operations. You can:
          </Typography>
          <ul>
            <li><Typography variant="body2">Upload BAPLIE EDI files to visualize container stowage in 2D and 3D.</Typography></li>
            <li><Typography variant="body2">Switch between 2D bay plan and interactive 3D stowage view.</Typography></li>
            <li><Typography variant="body2">Export manifest data to CSV for reporting or further analysis.</Typography></li>
            <li><Typography variant="body2">Verify container ISO codes and highlight special cargo (reefer, DG, OOG, etc.).</Typography></li>
            <li><Typography variant="body2">Use the navigation bar to access IGM generator, Bapalie, and JSON conversion tools.</Typography></li>
            <li><Typography variant="body2">Contact support for help or feedback using the Support button in the footer.</Typography></li>
          </ul>
          <Typography variant="body2" sx={{ mt: 2 }}>
            For more details, refer to the documentation or contact the developer.
          </Typography>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="primary" variant="contained">Close</Button>
      </DialogActions>
    </Dialog>
  );
}
