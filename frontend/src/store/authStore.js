import { create } from 'zustand';

export const useAuthStore = create((set) => ({
  accessToken: null,
  user: null,
  sessionStatus: 'loading',
  sessionExpired: false,
  setAccessToken: (accessToken) => set({ accessToken }),
  setUser: (user) => set({ user, sessionStatus: user ? 'authenticated' : 'anonymous' }),
  setSession: ({ accessToken, user }) =>
    set({ accessToken, user, sessionStatus: 'authenticated', sessionExpired: false }),
  setSessionExpired: (sessionExpired) => set({ sessionExpired }),
  setSessionStatus: (sessionStatus) => set({ sessionStatus }),
  clearSession: () => set({ accessToken: null, user: null, sessionStatus: 'anonymous' })
}));

export function useAuth() {
  return useAuthStore((state) => ({
    user: state.user,
    accessToken: state.accessToken,
    setSession: state.setSession,
    clearSession: state.clearSession
  }));
}
