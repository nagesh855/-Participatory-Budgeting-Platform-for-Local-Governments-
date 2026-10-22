import { useTranslation } from 'react-i18next';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Skeleton } from '@/components/ui/index.jsx';
import { useAuthStore } from '@/store/authStore.js';

export default function ProtectedRoute({ children }) {
  const { t } = useTranslation();
  const location = useLocation();
  const sessionStatus = useAuthStore((state) => state.sessionStatus);
  const user = useAuthStore((state) => state.user);

  if (sessionStatus === 'loading') {
    return (
      <main role="status" aria-label={t('common.loading')} className="min-h-screen bg-civic-canvas p-6 dark:bg-slate-950">
        <Skeleton className="mx-auto mt-20 max-w-2xl" lines={4} />
      </main>
    );
  }

  if (!user || sessionStatus !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children || <Outlet />;
}
