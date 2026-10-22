import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import VerificationStep from './VerificationStep.jsx';
import axiosClient from '@/api/axiosClient.js';
import { browserSupportsWebAuthn, platformAuthenticatorIsAvailable, startAuthentication } from '@simplewebauthn/browser';

vi.mock('@/api/axiosClient.js', () => ({ default: { post: vi.fn() } }));
vi.mock('@simplewebauthn/browser', () => ({
  browserSupportsWebAuthn: vi.fn(),
  platformAuthenticatorIsAvailable: vi.fn(),
  startAuthentication: vi.fn(),
  startRegistration: vi.fn()
}));
vi.mock('react-webcam', () => ({
  default: forwardRef(function WebcamMock(props, ref) {
    const callbacks = useRef(props); callbacks.current = props;
    useImperativeHandle(ref, () => ({
      getScreenshot: () => 'data:image/jpeg;base64,frame',
      video: { pause() {}, srcObject: { getTracks: () => [{ stop() {} }] } }
    }));
    useEffect(() => {
      navigator.mediaDevices.getUserMedia({ video: true }).then(() => callbacks.current.onUserMedia?.()).catch(() => callbacks.current.onUserMediaError?.());
    }, []);
    return <div data-testid="mock-camera" />;
  })
}));

describe('VerificationStep', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('VITE_FACE_PROVIDER_CONFIGURED', 'true');
    vi.stubEnv('VITE_UIDAI_PROVIDER_CONFIGURED', 'false');
    vi.stubGlobal('CivicFaceVerifier', { isReady: true, check: vi.fn().mockResolvedValue({ qualityPassed: true, livenessPassed: true }) });
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [] }) } });
    browserSupportsWebAuthn.mockResolvedValue(true);
    platformAuthenticatorIsAvailable.mockResolvedValue(true);
  });

  it('requires consent and completes a WebAuthn assertion without sending ballot data', async () => {
    axiosClient.post.mockResolvedValue({ data: { data: { optionsJSON: { challenge: 'challenge' } } } });
    startAuthentication.mockResolvedValue({ id: 'credential' });
    axiosClient.post.mockImplementation(async (path) => path.endsWith('auth-verify')
      ? { data: { data: { identityToken: 'token', expiresAt: new Date(Date.now() + 60000).toISOString() } } }
      : { data: { data: { optionsJSON: { challenge: 'challenge' } } } });
    const onVerified = vi.fn();
    render(<VerificationStep cycleId="cycle-1" identityMethods={{ webauthn: true }} onVerified={onVerified} />);
    fireEvent.click(screen.getByRole('button', { name: /fingerprint \/ device biometric/i }));
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /continue with fingerprint/i }));
    expect(await screen.findByRole('button', { name: /touch your fingerprint sensor/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /touch your fingerprint sensor/i }));
    await waitFor(() => expect(onVerified).toHaveBeenCalledWith(expect.objectContaining({ method: 'webauthn', identityToken: 'token' })));
    expect(startAuthentication).toHaveBeenCalled();
    expect(axiosClient.post).toHaveBeenCalledWith('/identity/webauthn/auth-verify', { id: 'credential' });
  });

  it('mocks camera permission and uploads a single face-check frame after the prompts', async () => {
    axiosClient.post.mockResolvedValue({ data: { data: { identityToken: 'face-token', expiresAt: new Date(Date.now() + 60000).toISOString() } } });
    const onVerified = vi.fn();
    render(<VerificationStep cycleId="cycle-2" identityMethods={{ faceCheck: true }} onVerified={onVerified} />);
    fireEvent.click(screen.getByRole('button', { name: /face check/i }));
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /continue with face check/i }));
    await screen.findByTestId('mock-camera');
    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalled();
    const prompt = screen.getByRole('button', { name: /i completed this prompt/i });
    fireEvent.click(prompt); fireEvent.click(prompt); fireEvent.click(prompt);
    fireEvent.click(screen.getByRole('button', { name: /capture one frame and verify/i }));
    await waitFor(() => expect(onVerified).toHaveBeenCalledWith(expect.objectContaining({ method: 'face', identityToken: 'face-token' })));
    expect(axiosClient.post).toHaveBeenCalledWith('/identity/face/verify', { image: 'data:image/jpeg;base64,frame', livenessPromptsCompleted: 3 });
  });
});
