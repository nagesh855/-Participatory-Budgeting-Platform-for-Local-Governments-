import { useContext } from 'react';
import ThemeContext from '@/app/theme/ThemeContext.js';

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider.');
  }

  return context;
}
