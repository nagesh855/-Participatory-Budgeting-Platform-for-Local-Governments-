import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui/index.jsx';

export default function PagePlaceholder({ titleKey, descriptionKey, compact = false }) {
  const { t } = useTranslation();
  const title = t(titleKey);

  return (
    <div className="mx-auto max-w-5xl">
      {compact ? (
        <Card title={title} description={t(descriptionKey || 'pages.comingSoon')}>
          <div className="min-h-40" />
        </Card>
      ) : (
        <div className="py-10 text-center sm:py-16">
          <h1 className="text-3xl font-bold tracking-tight text-civic-ink dark:text-slate-100">{title}</h1>
          <p className="mx-auto mt-3 max-w-2xl text-civic-muted dark:text-slate-300">
            {t(descriptionKey || 'pages.comingSoon')}
          </p>
        </div>
      )}
    </div>
  );
}
