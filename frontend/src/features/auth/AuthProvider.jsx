import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import axiosClient from '@/api/axiosClient.js';
import { useAuthStore } from '@/store/authStore.js';

export default function AuthProvider({ children }) {
  const setUser = useAuthStore((state) => state.setUser);
  const clearSession = useAuthStore((state) => state.clearSession);
  const setSessionStatus = useAuthStore((state) => state.setSessionStatus);

  const sessionQuery = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      const response = await axiosClient.get('/auth/me');
      return response.data.data;
    },
    enabled: Boolean(import.meta.env.VITE_API_URL),
    retry: false
  });

  useEffect(() => {
    if (sessionQuery.isSuccess) {
      setUser(sessionQuery.data);
    } else if (sessionQuery.isError) {
      clearSession();
    } else if (!import.meta.env.VITE_API_URL) {
      setSessionStatus('anonymous');
    }
  }, [
    sessionQuery.data,
    sessionQuery.isError,
    sessionQuery.isSuccess,
    setUser,
    clearSession,
    setSessionStatus
  ]);

  return children;
}
