import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import axiosClient from '@/api/axiosClient.js';
import { useAuthStore } from '@/store/authStore.js';
import { LoginPage, RegisterPage } from './AuthPages.jsx';

vi.mock('@/api/axiosClient.js', () => ({ default: { post: vi.fn() } }));
function renderAuth(path, page) { return render(<MemoryRouter initialEntries={[path]}><Routes><Route path={path} element={page}/><Route path="/citizen/dashboard" element={<p>Citizen dashboard</p>}/><Route path="/official/dashboard" element={<p>Official dashboard</p>}/></Routes></MemoryRouter>); }

describe('auth UI', () => {
  beforeEach(() => { vi.clearAllMocks(); useAuthStore.getState().clearSession(); });
  it('stores a successful login in memory and redirects by role', async () => {
    axiosClient.post.mockResolvedValue({ data: { data: { accessToken: 'test-token', user: { role: 'official' } } } });
    renderAuth('/login', <LoginPage/>);
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'official@example.org' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'safe-password' } });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText('Official dashboard')).toBeInTheDocument();
    expect(useAuthStore.getState().accessToken).toBe('test-token');
    expect(localStorage.length).toBe(0);
  });
  it('explains login lockout and rate limits', async () => {
    axiosClient.post.mockRejectedValue({ response: { status: 429, data: { message: 'limited' } } });
    renderAuth('/login', <LoginPage/>);
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'resident@example.org' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password' } });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/too many attempts/i);
  });
  it('requires registration consent and submits registration details', async () => {
    axiosClient.post.mockResolvedValue({ data: { data: { accessToken: 'token', user: { role: 'citizen' } } } });
    renderAuth('/register', <RegisterPage/>);
    expect(screen.getByRole('button', { name: /create account/i })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'A Resident' } });
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'resident@example.org' } });
    fireEvent.change(screen.getByLabelText(/area or neighborhood/i), { target: { value: 'Central' } });
    fireEvent.change(screen.getByLabelText(/create password/i), { target: { value: 'StrongPass1!' } });
    fireEvent.change(screen.getByLabelText(/ward/i), { target: { value: 'Central Ward' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    await waitFor(() => expect(axiosClient.post).toHaveBeenCalledWith('/auth/register', expect.objectContaining({ email: 'resident@example.org' })));
  });
});
