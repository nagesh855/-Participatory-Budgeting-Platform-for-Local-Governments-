import { Suspense, lazy, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Landmark,
  Menu,
  Moon,
  Search
} from 'lucide-react';
import { Sun } from 'lucide-react';
import { sidebarMenus } from '@/utils/constants/sidebars.js';
import { Avatar, Drawer, Dropdown, Input } from '@/components/ui/index.jsx';
import { useAuthStore } from '@/store/authStore.js';
import { useTheme } from '@/app/theme/useTheme.js';
import { AnnouncementBanner, DeadlineBar, NotificationBell } from '@/features/notifications/NotificationChrome.jsx';
import { useSocket } from '@/features/notifications/useSocket.jsx';

const VerificationBanner = lazy(() => import('@/features/identity/EligibilityPages.jsx').then((module) => ({ default: module.VerificationBanner })));

function getRouteTitle(pathname, t) {
  const mappings = [
    ['/citizen/dashboard', 'pages.dashboard'],
    ['/official/dashboard', 'pages.dashboard'],
    ['/admin/dashboard', 'pages.dashboard'],
    ['/citizen/my-proposals', 'nav.proposals'],
    ['/citizen/proposals/new', 'pages.newProposal'],
    ['/citizen/proposals/', 'pages.editProposal'],
    ['/citizen/vote', 'pages.vote'],
    ['/citizen/verification', 'pages.verification'],
    ['/citizen/notifications', 'nav.notifications'],
    ['/notifications', 'nav.notifications'],
    ['/notification-preferences', 'nav.notifications'],
    ['/citizen/profile', 'nav.profile'],
    ['/official/review-queue', 'pages.reviewQueue'],
    ['/official/moderation', 'pages.moderation'],
    ['/official/shortlist', 'pages.shortlist'],
    ['/official/funds', 'pages.funds'],
    ['/official/analytics', 'pages.analytics'],
    ['/official/reports', 'nav.reports'],
    ['/official/projects', 'nav.projects'],
    ['/official/announcements', 'pages.announcements'],
    ['/official/eligibility', 'pages.eligibility'],
    ['/admin/users', 'pages.users'],
    ['/admin/cycles', 'pages.cycles'],
    ['/admin/identity-methods', 'pages.identityMethods'],
    ['/admin/categories', 'pages.categories'],
    ['/admin/audit-logs', 'pages.auditLogs'],
    ['/admin/moderation', 'pages.moderation'],
    ['/admin/settings', 'pages.settings'],
    ['/admin/analytics', 'pages.analytics'],
    ['/admin/dashboard', 'pages.dashboard'],
    ['/official/review/', 'pages.reviewProposal'],
  ];
  const match = mappings.find(([route]) => pathname === route || (route.endsWith('/') && pathname.startsWith(route)));
  return match ? t(match[1]) : t('pages.dashboard');
}

function MenuItems({ menu, collapsed = false, onNavigate }) {
  const { t } = useTranslation();

  return menu.map(({ label, to, icon: Icon }) => (
    <NavLink
      key={to}
      to={to}
      onClick={onNavigate}
      title={collapsed ? t(label) : undefined}
      className={({ isActive }) =>
        `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition ${isActive ? 'bg-blue-50 text-civic-blue dark:bg-slate-800 dark:text-sky-300' : 'text-civic-muted hover:bg-slate-100 hover:text-civic-ink dark:text-slate-300 dark:hover:bg-slate-800'} ${collapsed ? 'justify-center' : ''}`
      }
    >
      <Icon aria-hidden="true" size={19} className="shrink-0" />
      {!collapsed && <span>{t(label)}</span>}
    </NavLink>
  ));
}

export default function DashboardLayout() {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  useSocket();
  const { theme, setTheme } = useTheme();
  const role = user?.role in sidebarMenus ? user.role : 'citizen';
  const menu = sidebarMenus[role];
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pageTitle = getRouteTitle(location.pathname, t);
  const parts = location.pathname.split('/').filter(Boolean);
  const breadcrumbs = parts.map((part, index) => {
    const path = `/${parts.slice(0, index + 1).join('/')}`;
    const item = menu.find((entry) => entry.to === path);
    return {
      path,
      label: item ? t(item.label) : index === 0 ? t(`roles.${part}`, { defaultValue: part }) : pageTitle
    };
  });

  return (
    <div className="min-h-screen bg-civic-canvas text-civic-ink dark:bg-slate-950 dark:text-slate-100">
      <a href="#dashboard-main" className="sr-only z-[60] rounded-lg bg-white p-3 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        {t('common.skipToContent')}
      </a>
      <div className="flex min-h-screen">
        <aside
          aria-label={t('nav.dashboardMenu')}
          className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-civic-line bg-white p-3 transition-[width] lg:flex dark:border-slate-800 dark:bg-slate-950 ${collapsed ? 'w-20' : 'w-64'}`}
        >
          <Link to="/" className={`mb-7 flex min-h-12 items-center gap-3 rounded-lg px-2 text-civic-blue dark:text-sky-300 ${collapsed ? 'justify-center' : ''}`}>
            <Landmark size={24} aria-hidden="true" />
            {!collapsed && <span className="text-sm font-bold">{t('app.name')}</span>}
          </Link>
          <nav className="flex-1 space-y-1">
            <MenuItems menu={menu} collapsed={collapsed} />
          </nav>
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? t('nav.expandMenu') : t('nav.collapseMenu')}
            className="mt-3 flex min-h-10 items-center justify-center rounded-xl text-civic-muted hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal dark:hover:bg-slate-800"
          >
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <DeadlineBar />
          <AnnouncementBanner />
          <header className="sticky top-10 z-20 flex min-h-16 items-center justify-between gap-3 border-b border-civic-line bg-white/95 px-4 backdrop-blur sm:px-6 dark:border-slate-800 dark:bg-slate-950/95">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t('nav.openMenu')}
              className="inline-flex size-10 items-center justify-center rounded-xl text-civic-muted hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal lg:hidden dark:hover:bg-slate-800"
            >
              <Menu aria-hidden="true" size={21} />
            </button>
            <form role="search" onSubmit={(event) => event.preventDefault()} className="hidden max-w-md flex-1 md:block">
              <div className="relative">
                <Search aria-hidden="true" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-civic-muted" />
                <Input aria-label={t('nav.search')} type="search" placeholder={t('nav.search')} className="pl-10" />
              </div>
            </form>
            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              <select aria-label={t('nav.language')} value={i18n.resolvedLanguage || 'en'} onChange={(event) => i18n.changeLanguage(event.target.value)} className="max-w-24 rounded-lg border border-civic-line bg-white px-2 py-2 text-xs text-civic-ink dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:max-w-none">
                <option value="en">{t('languages.en')}</option><option value="hi">{t('languages.hi')}</option><option value="te">{t('languages.te')}</option>
              </select>
              <button
                type="button"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                aria-label={theme === 'dark' ? t('nav.lightTheme') : t('nav.darkTheme')}
                className="inline-flex size-10 items-center justify-center rounded-xl text-civic-muted hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {theme === 'dark' ? <Sun aria-hidden="true" size={19} /> : <Moon aria-hidden="true" size={19} />}
              </button>
              <NotificationBell />
              <Dropdown
                label={
                  <span className="flex items-center gap-2">
                    <Avatar name={user?.name || ''} size="sm" />
                    <span className="hidden max-w-32 truncate sm:inline">{user?.name || t('common.account')}</span>
                  </span>
                }
                items={[
                  ...(role === 'citizen' ? [{ label: t('nav.profile'), to: `/${role}/profile` }] : []),
                  { label: t('pages.dashboard'), to: `/${role}/dashboard` }
                ]}
              />
            </div>
          </header>

          <div className="mx-auto w-full max-w-screen-2xl flex-1 px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-8">
            <nav aria-label={t('nav.breadcrumb')} className="mb-3">
              <ol className="flex flex-wrap items-center gap-2 text-xs text-civic-muted dark:text-slate-400">
                {breadcrumbs.map((crumb, index) => (
                  <li key={crumb.path} className="flex items-center gap-2">
                    {index > 0 && <ChevronRight aria-hidden="true" size={13} />}
                    {index === breadcrumbs.length - 1 ? (
                      <span aria-current="page" className="font-medium text-civic-ink dark:text-slate-200">{crumb.label}</span>
                    ) : (
                      <Link to={crumb.path} className="hover:text-civic-blue dark:hover:text-sky-300">{crumb.label}</Link>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
            <h1 className="mb-5 text-2xl font-bold tracking-tight text-civic-ink dark:text-slate-100">{pageTitle}</h1>
            <main id="dashboard-main" tabIndex={-1}>
              {role === 'citizen' && <Suspense fallback={null}><VerificationBanner /></Suspense>}
              <Outlet />
            </main>
          </div>
        </div>
      </div>

      <nav aria-label={t('nav.mobileDashboard')} className="fixed inset-x-0 bottom-0 z-30 flex items-stretch justify-around border-t border-civic-line bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] pt-1 backdrop-blur lg:hidden dark:border-slate-800 dark:bg-slate-950/95">
        {menu.slice(0, 4).map(({ label, to, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => `flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[10px] font-medium ${isActive ? 'text-civic-blue dark:text-sky-300' : 'text-civic-muted dark:text-slate-400'}`}
          >
            <Icon aria-hidden="true" size={19} />
            <span className="max-w-full truncate">{t(label)}</span>
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[10px] font-medium text-civic-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal dark:text-slate-400"
        >
          <Menu aria-hidden="true" size={19} />
          <span>{t('nav.more')}</span>
        </button>
      </nav>

      <Drawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        title={t('nav.dashboardMenu')}
        className="max-w-sm"
      >
        <nav className="space-y-1">
          <MenuItems menu={menu} onNavigate={() => setMobileMenuOpen(false)} />
        </nav>
      </Drawer>
    </div>
  );
}
