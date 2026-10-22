import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore.js';
import ProtectedRoute from './ProtectedRoute.jsx';
import RoleRoute from './RoleRoute.jsx';

describe('route guards', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
  });

  it('redirects unauthenticated visitors to login', () => {
    render(
      <MemoryRouter initialEntries={['/citizen/dashboard']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/citizen/dashboard" element={<p>Private dashboard</p>} />
          </Route>
          <Route path="/login" element={<p>Login screen</p>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Login screen')).toBeInTheDocument();
  });

  it('redirects authenticated users with the wrong role to unauthorized', () => {
    useAuthStore.setState({
      user: { role: 'official' },
      sessionStatus: 'authenticated'
    });

    render(
      <MemoryRouter initialEntries={['/citizen/dashboard']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route element={<RoleRoute roles={['citizen']} />}>
            <Route path="/citizen/dashboard" element={<p>Citizen dashboard</p>} />
          </Route>
          <Route path="/unauthorized" element={<p>Access restricted</p>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Access restricted')).toBeInTheDocument();
  });
});
