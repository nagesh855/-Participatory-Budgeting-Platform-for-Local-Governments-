import '@testing-library/jest-dom/vitest';
import '@/locales/i18n.js';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from './server.js';

globalThis.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
