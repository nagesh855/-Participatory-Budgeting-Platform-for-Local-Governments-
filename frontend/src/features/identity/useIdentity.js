import { useCallback, useEffect, useState } from 'react';

export function useIdentity() {
  const [identity, setIdentity] = useState({ method: null, status: 'idle', identityToken: null, expiresAt: null });
  const clear = useCallback(() => setIdentity({ method: null, status: 'idle', identityToken: null, expiresAt: null }), []);
  const setVerified = useCallback(({ method, identityToken, expiresAt }) => {
    setIdentity({ method, status: 'verified', identityToken, expiresAt: expiresAt ? new Date(expiresAt).toISOString() : new Date(Date.now() + 5 * 60 * 1000).toISOString() });
  }, []);
  useEffect(() => {
    if (!identity.expiresAt) return undefined;
    const delay = new Date(identity.expiresAt).getTime() - Date.now();
    if (delay <= 0) { clear(); return undefined; }
    const timer = window.setTimeout(clear, delay);
    return () => window.clearTimeout(timer);
  }, [identity.expiresAt, clear]);
  return { ...identity, setVerified, clear };
}

export default useIdentity;
