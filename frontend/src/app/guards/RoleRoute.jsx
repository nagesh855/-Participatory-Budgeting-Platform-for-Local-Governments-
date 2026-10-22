import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore.js';

export default function RoleRoute({ roles = [], children }) {
  const user = useAuthStore((state) => state.user);

  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children || <Outlet />;
}
