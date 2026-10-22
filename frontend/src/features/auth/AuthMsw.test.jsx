import { fireEvent, render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { server } from '@/test/server.js';
import { LoginPage } from './AuthPages.jsx';

describe('auth API contract', () => {
  it('handles an API lockout response through the login UI', async () => {
    server.use(http.post('*/api/v1/auth/login', () => HttpResponse.json({ message: 'locked' }, { status: 423 })));
    render(<MemoryRouter><LoginPage /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'resident@example.org' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password' } });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/temporarily locked/i);
  });
});
