// src/utils/themeHandler.js
import { createTheme } from '@mui/material/styles';

export function getTheme(mode) {
  return createTheme({
    palette: {
      mode,
      primary: {
        main: '#ED1C24',
      },
      ...(mode === 'dark'
        ? {
            background: {
              default: '#121212',
              paper: '#1e1e1e',
            },
          }
        : {
            background: {
              default: '#f5f5f5',
              paper: '#fff',
            },
          }),
    },
  });
}
