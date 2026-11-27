'use client';
import { createTheme } from '@mui/material/styles';
import { Montserrat } from 'next/font/google';
 
// If loading a variable font, you don't need to specify the font weight
const font = Montserrat({ subsets: ['latin'] })

const theme = createTheme({
  palette: {
    mode: 'light',
    background: {
      default: 'linear-gradient(to right bottom, #430089, #82ffa1)',
      paper: 'linear-gradient(to right bottom, #430089, #82ffa1)',
    }
  },
  typography: {
    fontFamily: [
      font.style.fontFamily,
      'Helvetica Neue',
    ].join(','),
  },
  components: {
    MuiAlert: {
      styleOverrides: {
        root: ({ ownerState }) => ({
          ...(ownerState.severity === 'info' && {
            backgroundColor: '#60a5fa',
          }),
        }),
      },
    },
  },
});

export default theme;