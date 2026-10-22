import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/index.jsx';

export default function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <section className="mx-auto flex min-h-[55vh] max-w-3xl flex-col items-center justify-center px-6 py-12 text-center">
      <p className="text-sm font-bold uppercase tracking-widest text-civic-teal">{t('errors.notFoundCode')}</p>
      <h1 className="mt-3 text-3xl font-bold text-civic-ink dark:text-slate-100">{t('errors.notFoundTitle')}</h1>
      <p className="mt-3 text-civic-muted dark:text-slate-300">{t('errors.notFoundDescription')}</p>
      <Button className="mt-6">
        <Link to="/">{t('errors.backHome')}</Link>
      </Button>
    </section>
  );
}
