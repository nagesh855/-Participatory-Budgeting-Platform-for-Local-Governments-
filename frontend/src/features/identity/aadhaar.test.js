import { describe, expect, it } from 'vitest';
import { aadhaarInputValid, maskIdentityNumber, verhoeffValid } from './aadhaar.js';

describe('Aadhaar and Virtual ID helpers', () => {
  it('checks 12-digit Aadhaar values with Verhoeff and the valid leading digit range', () => {
    expect(verhoeffValid('200000000009')).toBe(true);
    expect(verhoeffValid('200000000008')).toBe(false);
    expect(verhoeffValid('100000000004')).toBe(false);
  });

  it('accepts a 16-digit Virtual ID and rejects incomplete values', () => {
    expect(aadhaarInputValid('1234567890123456')).toBe(true);
    expect(aadhaarInputValid('123456789012345')).toBe(false);
    expect(aadhaarInputValid('200000000009')).toBe(true);
  });

  it('masks every digit except the last four', () => {
    expect(maskIdentityNumber('2000 0000 0009')).toBe('XXXX XXXX 0009');
    expect(maskIdentityNumber('1234567890123456')).toBe('XXXX XXXX 3456');
    expect(maskIdentityNumber('')).toBe('');
  });
});
