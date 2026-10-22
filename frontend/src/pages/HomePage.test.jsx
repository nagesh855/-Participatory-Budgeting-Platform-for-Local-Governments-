import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HelmetProvider } from 'react-helmet-async';
import { http, HttpResponse } from 'msw';
import { vi } from 'vitest';
import { server } from '@/test/server.js';
import HomePage from '@/pages/HomePage.jsx';

describe('HomePage', () => {
  it('renders the landing page and the no-active-cycle state without linking draft results', async () => {
    server.use(
      http.get('*/api/v1/budget-cycles', () => HttpResponse.json({ data: [{ _id: 'draft-cycle', status: 'draft' }] })),
      http.get('*/api/v1/proposals', () => HttpResponse.json({ data: { items: [] } })),
      http.get('*/api/v1/categories', () => HttpResponse.json({ data: [] })),
      http.get('*/api/v1/projects', () => HttpResponse.json({ data: [] }))
    );
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<HelmetProvider><QueryClientProvider client={queryClient}><MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><HomePage /></MemoryRouter></QueryClientProvider></HelmetProvider>);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /explore proposals/i })).toHaveAttribute('href', '/proposals');
    await screen.findByRole('heading', { name: /a new community budget cycle is on its way/i });
    expect(screen.queryByRole('link', { name: /last cycle.s results/i })).not.toBeInTheDocument();
  });

  it('shows sample proposals when the proposals API is unavailable', async () => {
    const matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, 'matchMedia');
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn(() => ({ matches: true }))
    });
    server.use(
      http.get('*/api/v1/budget-cycles', () => HttpResponse.json({ data: [] })),
      http.get('*/api/v1/proposals', () => HttpResponse.json({ message: 'Unavailable' }, { status: 503 })),
      http.get('*/api/v1/categories', () => HttpResponse.json({ data: [] })),
      http.get('*/api/v1/projects', () => HttpResponse.json({ data: [] }))
    );
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<HelmetProvider><QueryClientProvider client={queryClient}><MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><HomePage /></MemoryRouter></QueryClientProvider></HelmetProvider>);
    expect(await screen.findByRole('heading', { level: 3, name: 'Safer crossings near the library' })).toBeInTheDocument();
    await screen.findAllByText(/we could not load the latest community data/i);
    expect(screen.getAllByText(/sample information is shown/i).length).toBeGreaterThan(0);
    expect(await screen.findByText('12,840')).toBeInTheDocument();
    if (matchMediaDescriptor) Object.defineProperty(window, 'matchMedia', matchMediaDescriptor);
    else delete window.matchMedia;
  });
});
