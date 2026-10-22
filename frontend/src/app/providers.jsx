import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Toaster } from 'react-hot-toast';
import { HelmetProvider } from 'react-helmet-async';
import '@/locales/i18n.js';
import AuthProvider from '@/features/auth/AuthProvider.jsx';
import ThemeProvider from '@/app/theme/ThemeProvider.jsx';
import { useTheme } from '@/app/theme/useTheme.js';
import { registerSW } from 'virtual:pwa-register';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false
    },
    mutations: {
      retry: false
    }
  }
});

function AppToaster() {
  const { theme } = useTheme();

  return (
    <Toaster
      position="top-right"
      toastOptions={{
        className: 'font-sans',
        duration: 4000
      }}
      containerStyle={{ zIndex: 100 }}
      reverseOrder={false}
      gutter={8}
      theme={theme}
    />
  );
}

export default function AppProviders({ children }) {
  const [client] = useState(() => queryClient);
  useEffect(() => { registerSW({ immediate: true }); }, []);
  useEffect(() => {
    const root = document.getElementById('root');
    if (!root || typeof MutationObserver === 'undefined') return undefined;
    const labelTables = () => {
      root.querySelectorAll('img').forEach((image) => {
        if (!image.hasAttribute('loading')) image.setAttribute('loading', 'lazy');
        if (!image.hasAttribute('decoding')) image.setAttribute('decoding', 'async');
      });
      root.querySelectorAll('table').forEach((table) => {
      table.classList.add('responsive-cards');
      const headers = Array.from(table.querySelectorAll('thead tr:first-child th')).map((cell) => cell.textContent.trim());
      table.querySelectorAll('tbody tr').forEach((row) => Array.from(row.cells).forEach((cell, index) => {
        if (!cell.hasAttribute('colspan') && !cell.dataset.label) cell.dataset.label = headers[index] || 'Details';
      }));
      });
    };
    labelTables();
    const observer = new MutationObserver(labelTables);
    observer.observe(root, { subtree: true, childList: true, characterData: true });
    return () => observer.disconnect();
  }, []);

  return (
    <HelmetProvider>
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <AuthProvider>
          {children}
          <AppToaster />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
    </HelmetProvider>
  );
}
