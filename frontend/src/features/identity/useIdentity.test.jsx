import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useIdentity } from './useIdentity.js';

describe('useIdentity', () => {
  afterEach(() => vi.useRealTimers());

  it('keeps only the short-lived token state and clears it on expiry', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useIdentity());
    act(() => result.current.setVerified({ method: 'webauthn', identityToken: 'short-lived', expiresAt: new Date(Date.now() + 5000).toISOString() }));
    expect(result.current).toMatchObject({ method: 'webauthn', status: 'verified', identityToken: 'short-lived' });
    act(() => vi.advanceTimersByTime(5000));
    expect(result.current).toMatchObject({ method: null, status: 'idle', identityToken: null, expiresAt: null });
  });

  it('clears explicitly after submission', () => {
    const { result } = renderHook(() => useIdentity());
    act(() => result.current.setVerified({ method: 'otp', identityToken: 'token', expiresAt: new Date(Date.now() + 60000).toISOString() }));
    act(() => result.current.clear());
    expect(result.current.identityToken).toBeNull();
  });
});
