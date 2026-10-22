import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { vi } from 'vitest';
import axiosClient from '@/api/axiosClient.js';
import { ProposalEditorPage } from './ProposalPages.jsx';

vi.mock('@/api/axiosClient.js', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

describe('proposal editor validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axiosClient.get.mockImplementation(async (path) => path.startsWith('/categories')
      ? { data: { data: [{ _id: 'parks', name: 'Parks' }] } }
      : { data: { data: [{ _id: 'cycle', status: 'proposal_open', votingConfig: { minCostPerProposal: 100, maxCostPerProposal: 5000 } }] } });
  });
  it('blocks progression until title, category and area are valid', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const router = createMemoryRouter([{ path: '/citizen/proposals/new', element: <ProposalEditorPage/> }], { initialEntries: ['/citizen/proposals/new'] });
    render(<QueryClientProvider client={queryClient}><RouterProvider router={router}/></QueryClientProvider>);
    const next = await screen.findByRole('button', { name: /continue/i });
    expect(next).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'A safe crossing near school' } });
    expect(next).toBeDisabled();
    expect(axiosClient.post).not.toHaveBeenCalled();
  });
});
