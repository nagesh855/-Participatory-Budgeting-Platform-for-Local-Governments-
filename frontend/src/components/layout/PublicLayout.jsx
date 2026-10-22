import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Landmark, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/app/theme/useTheme.js';
import { useAuthStore } from '@/store/authStore.js';
import { Select } from '@/components/ui/index.jsx';

const publicLinks = [
  { to: '/proposals', label: 'nav.proposals' },
  { to: '/projects', label: 'nav.projects' },
  { to: '/reports/current', label: 'nav.reports' }
];

export default function PublicLayout() {
  const { t, i18n } = useTranslation();
  const { theme, setTheme } = useTheme();
  const user = useAuthStore((state) => state.user);
  const rolePath = user?.role ? `/${user.role}/dashboard` : '/citizen/dashboard';

  const changeLanguage = (event) => i18n.changeLanguage(event.target.value);

  return (
    <div className="flex min-h-screen flex-col bg-civic-canvas text-civic-ink dark:bg-slate-950 dark:text-slate-100">
      <a
        href="#main-content"
        className="sr-only z-[60] rounded-lg bg-white p-3 text-civic-blue focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        {t('common.skipToContent')}
      </a>
      <header className="sticky top-0 z-30 border-b border-civic-line bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="inline-flex shrink-0 items-center gap-2 rounded-lg text-civic-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal dark:text-sky-300">
            <Landmark aria-hidden="true" size={25} />
            <span className="hidden text-sm font-bold sm:inline">{t('app.name')}</span>
          </Link>
          <nav aria-label={t('nav.primary')} className="hidden items-center gap-1 md:flex">
            {publicLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-blue-50 text-civic-blue dark:bg-slate-800 dark:text-sky-300' : 'text-civic-muted hover:bg-slate-100 hover:text-civic-ink dark:text-slate-300 dark:hover:bg-slate-800'}`
                }
              >
                {t(item.label)}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Select
              aria-label={t('nav.language')}
              value={i18n.resolvedLanguage || 'en'}
              onChange={changeLanguage}
              options={[
                { value: 'en', label: t('languages.en') },
                { value: 'hi', label: t('languages.hi') },
                { value: 'te', label: t('languages.te') }
              ]}
              className="min-h-9 w-auto py-1 text-xs"
            />
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? t('nav.lightTheme') : t('nav.darkTheme')}
              className="inline-flex size-10 items-center justify-center rounded-xl text-civic-muted hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun aria-hidden="true" size={19} /> : <Moon aria-hidden="true" size={19} />}
            </button>
            {user ? (
              <Link to={rolePath} className="hidden min-h-10 items-center justify-center rounded-xl bg-civic-blue px-4 py-2 text-sm font-semibold text-white hover:bg-civic-blue-dark sm:inline-flex">
                {t('nav.dashboard')}
              </Link>
            ) : (
              <div className="flex items-center gap-1">
                <Link to="/login" className="rounded-lg px-2 py-2 text-sm font-semibold text-civic-blue hover:bg-blue-50 dark:text-sky-300 dark:hover:bg-slate-800">
                  {t('nav.login')}
                </Link>
                <Link to="/register" className="rounded-xl bg-civic-blue px-2 py-2 text-xs font-semibold text-white hover:bg-civic-blue-dark sm:px-3 sm:text-sm">
                  {t('nav.register')}
                </Link>
              </div>
            )}
          </div>
        </div>
        <nav aria-label={t('nav.primaryMobile')} className="flex justify-center gap-1 border-t border-civic-line px-2 py-1 md:hidden dark:border-slate-800">
          {publicLinks.map((item) => (
            <NavLink key={item.to} to={item.to} className="rounded-lg px-3 py-2 text-xs font-semibold text-civic-muted dark:text-slate-300">
              {t(item.label)}
            </NavLink>
          ))}
        </nav>
      </header>
      <main id="main-content" tabIndex={-1} className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-civic-line bg-white py-6 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 text-sm text-civic-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8 dark:text-slate-400">
          <span>{t('footer.rights', { year: new Date().getFullYear() })}</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span>{t('footer.tagline')}</span>
            <Link to="/contact" className="hover:text-civic-blue dark:hover:text-sky-300">Contact</Link>
            <Link to="/accessibility" className="hover:text-civic-blue dark:hover:text-sky-300">Accessibility</Link>
            <label className="sr-only" htmlFor="footer-language">{t('nav.language')}</label>
            <select
              id="footer-language"
              aria-label={t('nav.language')}
              value={i18n.resolvedLanguage || 'en'}
              onChange={changeLanguage}
              className="rounded-md border border-civic-line bg-white px-2 py-1 text-xs text-civic-ink dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="en">{t('languages.en')}</option>
              <option value="hi">{t('languages.hi')}</option>
              <option value="te">{t('languages.te')}</option>
            </select>
          </div>
        </div>
      </footer>
    </div>
  );
}
