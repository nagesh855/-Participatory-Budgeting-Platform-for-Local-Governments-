import { ErrorBoundary as ReactErrorBoundary } from 'react-error-boundary';
import { useTranslation } from 'react-i18next';
import { captureException } from '@/services/errorMonitoring.js';

function ErrorFallback({ resetErrorBoundary }) {
  const { t } = useTranslation();

  return (
    <main className="flex min-h-screen items-center justify-center bg-civic-canvas px-6 text-civic-ink dark:bg-slate-950 dark:text-slate-100">
      <div
        role="alert"
        className="rounded-xl border border-civic-line bg-civic-surface p-6 dark:border-slate-700 dark:bg-slate-900"
      >
        <span className="block">{t('errors.unexpected')}</span>
        <button type="button" onClick={resetErrorBoundary} className="mt-4 rounded-lg bg-civic-blue px-4 py-2 font-semibold text-white">Try again</button>
      </div>
    </main>
  );
}

export default function ErrorBoundary({ children }) {
  return (
    <ReactErrorBoundary
      FallbackComponent={ErrorFallback}
      onError={(error, info) => captureException(error, { componentStack: info.componentStack })}
    >
      {children}
    </ReactErrorBoundary>
  );
}
