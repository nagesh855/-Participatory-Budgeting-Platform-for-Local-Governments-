import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vi } from 'vitest';
import axiosClient from '@/api/axiosClient.js';
import { useAuthStore } from '@/store/authStore.js';
import VotingPage from './VotingPage.jsx';

vi.mock('@/api/axiosClient.js', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('socket.io-client', () => ({ io: () => ({ on: vi.fn(), emit: vi.fn(), disconnect: vi.fn() }) }));

const proposals = [{ _id: 'p1', title: 'Safer school crossing', estimatedCost: 1000 }, { _id: 'p2', title: 'More street trees', estimatedCost: 2000 }];
function apiFor(method) {
  const start = new Date(Date.now() - 60_000).toISOString(); const end = new Date(Date.now() + 60_000).toISOString();
  axiosClient.get.mockImplementation(async (url) => {
    if (url.startsWith('/budget-cycles')) return { data: { data: [{ _id: 'c1', title: 'Test cycle', status: 'voting', votingMethod: method, votingConfig: { pointsPerVoter: 10, maxRankedChoices: 2, identityMethods: {} }, votingWindow: { start, end } }] } };
    if (url === '/shortlist') return { data: { data: { items: proposals.map((proposal) => ({ proposal })) } } };
    if (url.endsWith('/my-status')) return { data: { data: { hasVoted: false } } };
    if (url.endsWith('/turnout')) return { data: { data: { turnoutCount: 10, turnoutPercent: 25 } } };
    return { data: { data: [] } };
  });
}
function renderVoting() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}><VotingPage/></QueryClientProvider>);
}

describe('voting ballot UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({ user: { _id: 'u1', role: 'citizen', isResidencyVerified: true }, accessToken: 'test' });
  });
  it('enforces the weighted points budget across proposals', async () => {
    apiFor('weighted'); renderVoting();
    const first = await screen.findByLabelText('Point value for Safer school crossing');
    const second = screen.getByLabelText('Point value for More street trees');
    fireEvent.change(first, { target: { value: '10' } });
    fireEvent.change(second, { target: { value: '5' } });
    expect(first).toHaveValue(10);
    expect(second).toHaveValue(0);
    expect(screen.getByText('Points left')).toBeInTheDocument();
    expect(screen.getByText('10', { selector: 'p' })).toBeInTheDocument();
  });
  it('supports keyboard friendly rank ordering and pick limit', async () => {
    apiFor('ranked_choice'); renderVoting();
    await screen.findByRole('button', { name: 'Move Safer school crossing down' });
    fireEvent.click(screen.getByRole('button', { name: 'Move Safer school crossing down' }));
    await waitFor(() => expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('More street trees'));
    fireEvent.change(screen.getByLabelText(/pick up to/i), { target: { value: '2' } });
    expect(screen.getByLabelText(/pick up to/i)).toHaveValue('2');
    expect(screen.getByText('1', { selector: 'span' })).toBeInTheDocument();
  });
});
