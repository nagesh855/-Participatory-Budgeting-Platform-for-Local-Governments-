import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import axiosClient from '@/api/axiosClient.js';
import { NotificationPage } from './NotificationPages.jsx';

vi.mock('@/api/axiosClient.js', () => ({ default: { get: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

describe('notifications inbox', () => {
  it('loads notification items and marks an item read', async () => {
    axiosClient.get.mockResolvedValue({ data: { data: [{ _id: 'n1', title: 'Proposal approved', message: 'Your proposal moved forward.', type: 'proposal_approved', isRead: false, createdAt: '2026-10-01T10:00:00Z' }], meta: { page: 1, totalPages: 1 } } });
    axiosClient.patch.mockResolvedValue({ data: { data: { isRead: true } } });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={queryClient}><MemoryRouter><NotificationPage/></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByText('Proposal approved')).toBeInTheDocument();
    screen.getByRole('button', { name: /mark read/i }).click();
    await waitFor(() => expect(axiosClient.patch).toHaveBeenCalledWith('/notifications/n1/read'));
  });
});
