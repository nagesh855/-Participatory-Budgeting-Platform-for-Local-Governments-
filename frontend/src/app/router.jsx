import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore.js';
import { Button, Modal } from '@/components/ui/index.jsx';
import ErrorBoundary from '@/components/ErrorBoundary.jsx';
import DashboardLayout from '@/components/layout/DashboardLayout.jsx';
import PublicLayout from '@/components/layout/PublicLayout.jsx';
import ProtectedRoute from '@/app/guards/ProtectedRoute.jsx';
import RoleRoute from '@/app/guards/RoleRoute.jsx';

const HomePage = lazy(() => import('@/pages/HomePage.jsx'));
const CitizenDashboardPage = lazy(() => import('@/pages/CitizenDashboardPage.jsx'));
const ProposalsListPage = lazy(() => import('@/features/proposals/ProposalPages.jsx').then((module) => ({ default: module.ProposalsListPage })));
const ProposalDetailPage = lazy(() => import('@/features/proposals/ProposalPages.jsx').then((module) => ({ default: module.ProposalDetailPage })));
const MyProposalsPage = lazy(() => import('@/features/proposals/ProposalPages.jsx').then((module) => ({ default: module.MyProposalsPage })));
const ProposalEditorPage = lazy(() => import('@/features/proposals/ProposalPages.jsx').then((module) => ({ default: module.ProposalEditorPage })));
const ModerationPage = lazy(() => import('@/features/comments/ModerationPage.jsx'));
const VotingPage = lazy(() => import('@/features/voting/VotingPage.jsx'));
const IdentityMethodSettingsPage = lazy(() => import('@/features/identity/IdentityMethodSettingsPage.jsx'));
const AdminDashboardPage = lazy(() => import('@/features/admin/AdminPages.jsx').then((module) => ({ default: module.AdminDashboardPage })));
const AdminUsersPage = lazy(() => import('@/features/admin/AdminPages.jsx').then((module) => ({ default: module.AdminUsersPage })));
const AdminCyclesPage = lazy(() => import('@/features/admin/AdminPages.jsx').then((module) => ({ default: module.AdminCyclesPage })));
const AdminCategoriesPage = lazy(() => import('@/features/admin/AdminPages.jsx').then((module) => ({ default: module.AdminCategoriesPage })));
const AdminAuditLogsPage = lazy(() => import('@/features/admin/AdminPages.jsx').then((module) => ({ default: module.AdminAuditLogsPage })));
const AdminSettingsPage = lazy(() => import('@/features/admin/AdminPages.jsx').then((module) => ({ default: module.AdminSettingsPage })));
const AdminAnalyticsPage = lazy(() => import('@/features/admin/AdminPages.jsx').then((module) => ({ default: module.AdminAnalyticsPage })));
const NotificationPage = lazy(() => import('@/features/notifications/NotificationPages.jsx').then((module) => ({ default: module.NotificationPage })));
const NotificationPreferencesPage = lazy(() => import('@/features/notifications/NotificationPages.jsx').then((module) => ({ default: module.NotificationPreferencesPage })));
const OfficialDashboardPage = lazy(() => import('@/features/official/OfficialPages.jsx').then((module) => ({ default: module.OfficialDashboardPage })));
const ReviewQueuePage = lazy(() => import('@/features/official/OfficialPages.jsx').then((module) => ({ default: module.ReviewQueuePage })));
const ReviewDetailPage = lazy(() => import('@/features/official/OfficialPages.jsx').then((module) => ({ default: module.ReviewDetailPage })));
const ShortlistPage = lazy(() => import('@/features/official/OfficialPages.jsx').then((module) => ({ default: module.ShortlistPage })));
const FundsReportsPage = lazy(() => import('@/features/official/OfficialPages.jsx').then((module) => ({ default: module.FundsReportsPage })));
const ProjectsAnnouncementsPage = lazy(() => import('@/features/official/OfficialPages.jsx').then((module) => ({ default: module.ProjectsAnnouncementsPage })));
const OfficialAnalyticsPage = lazy(() => import('@/features/official/OfficialPages.jsx').then((module) => ({ default: module.OfficialAnalyticsPage })));
const PagePlaceholder = lazy(() => import('@/pages/PagePlaceholder.jsx'));
const PublicProjectsPage = lazy(() => import('@/features/transparency/PublicTransparencyPages.jsx').then((module) => ({ default: module.PublicProjectsPage })));
const ProjectDetailPage = lazy(() => import('@/features/transparency/PublicTransparencyPages.jsx').then((module) => ({ default: module.ProjectDetailPage })));
const PublicReportPage = lazy(() => import('@/features/transparency/PublicTransparencyPages.jsx').then((module) => ({ default: module.PublicReportPage })));
const ChatWidget = lazy(() => import('@/features/assistant/ChatWidget.jsx'));
const LoginPage = lazy(() => import('@/features/auth/AuthPages.jsx').then((module) => ({ default: module.LoginPage })));
const RegisterPage = lazy(() => import('@/features/auth/AuthPages.jsx').then((module) => ({ default: module.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('@/features/auth/AuthPages.jsx').then((module) => ({ default: module.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('@/features/auth/AuthPages.jsx').then((module) => ({ default: module.ResetPasswordPage })));
const ProfilePage = lazy(() => import('@/features/auth/AuthPages.jsx').then((module) => ({ default: module.ProfilePage })));
const CitizenVerificationPage = lazy(() => import('@/features/identity/EligibilityPages.jsx').then((module) => ({ default: module.CitizenVerificationPage })));
const OfficialEligibilityPage = lazy(() => import('@/features/identity/EligibilityPages.jsx').then((module) => ({ default: module.OfficialEligibilityPage })));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage.jsx'));

function Placeholder({ titleKey, compact = false }) {
  return <PagePlaceholder titleKey={titleKey} compact={compact} />;
}

function PublicRoutes() {
  return (
    <Route element={<PublicLayout />}>
      <Route index element={<HomePage />} />
      <Route path="login" element={<LoginPage />} />
      <Route path="register" element={<RegisterPage />} />
      <Route path="forgot-password" element={<ForgotPasswordPage />} />
      <Route path="reset-password/:token" element={<ResetPasswordPage />} />
      <Route path="proposals" element={<ProposalsListPage />} />
      <Route path="proposals/:id" element={<ProposalDetailPage />} />
      <Route path="projects" element={<PublicProjectsPage />} />
      <Route path="projects/:id" element={<ProjectDetailPage />} />
      <Route path="reports/:cycleId" element={<PublicReportPage />} />
      <Route path="accessibility" element={<main className="mx-auto max-w-3xl px-4 py-14 sm:px-6"><h1 className="text-3xl font-bold text-civic-ink dark:text-white">Accessibility statement</h1><p className="mt-4 leading-7 text-civic-muted dark:text-slate-300">Civic Voice aims to make it possible for everyone to take part in local decisions. The service supports keyboard navigation, visible focus, responsive text and layouts, and reduced motion preferences. If you encounter an accessibility barrier, please contact your local community support team.</p></main>} />
      <Route path="contact" element={<main className="mx-auto max-w-3xl px-4 py-14 sm:px-6"><h1 className="text-3xl font-bold text-civic-ink dark:text-white">Contact community support</h1><p className="mt-4 leading-7 text-civic-muted dark:text-slate-300">For help taking part, contact your local government’s community engagement team. They can help with account access, residency verification, accessibility needs, and questions about the budget cycle.</p></main>} />
      <Route path="unauthorized" element={<Placeholder titleKey="pages.unauthorized" />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  );
}

function ProtectedRoleRoutes({ role, prefix, children }) {
  return (
    <Route element={<ProtectedRoute />}>
      <Route element={<RoleRoute roles={[role]} />}>
        <Route path={prefix} element={<DashboardLayout />}>
          {children}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Route>
  );
}

function SessionExpiredDialog() {
  const expired = useAuthStore((state) => state.sessionExpired);
  const setExpired = useAuthStore((state) => state.setSessionExpired);
  const navigate = useNavigate();
  return <Modal open={expired} onClose={() => { setExpired(false); navigate('/login', { replace: true }); }} title="Your session has expired">
    <p className="text-sm text-civic-muted dark:text-slate-300">For your security, we signed you out. Sign in again to continue.</p>
    <div className="mt-6 flex justify-end"><Button onClick={() => { setExpired(false); navigate('/login', { replace: true }); }}>Sign in again</Button></div>
  </Modal>;
}

export default function AppRouter() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ErrorBoundary>
        <Suspense fallback={<main className="min-h-screen bg-civic-canvas dark:bg-slate-950" />}>
          <Routes>
            {PublicRoutes()}
            <Route element={<ProtectedRoute />}>
              <Route element={<DashboardLayout />}>
                <Route path="notifications" element={<NotificationPage />} />
                <Route path="notification-preferences" element={<NotificationPreferencesPage />} />
              </Route>
            </Route>
            {ProtectedRoleRoutes({
              role: 'citizen',
              prefix: 'citizen',
              children: (
                <>
                  <Route index element={<Navigate to="dashboard" replace />} />
                  <Route path="dashboard" element={<CitizenDashboardPage />} />
                  <Route path="my-proposals" element={<MyProposalsPage />} />
                  <Route path="proposals/new" element={<ProposalEditorPage />} />
                  <Route path="proposals/:id/edit" element={<ProposalEditorPage />} />
                  <Route path="vote" element={<VotingPage />} />
                  <Route path="verification" element={<CitizenVerificationPage />} />
                  <Route path="notifications" element={<Navigate to="/notifications" replace />} />
                  <Route path="profile" element={<ProfilePage />} />
                </>
              )
            })}
            {ProtectedRoleRoutes({
              role: 'official',
              prefix: 'official',
              children: (
                <>
                  <Route index element={<Navigate to="dashboard" replace />} />
                  <Route path="dashboard" element={<OfficialDashboardPage />} />
                  <Route path="review-queue" element={<ReviewQueuePage />} />
                  <Route path="moderation" element={<ModerationPage />} />
                  <Route path="review/:proposalId" element={<ReviewDetailPage />} />
                  <Route path="shortlist" element={<ShortlistPage />} />
                  <Route path="funds" element={<FundsReportsPage />} />
                  <Route path="analytics" element={<OfficialAnalyticsPage />} />
                  <Route path="reports" element={<FundsReportsPage />} />
                  <Route path="projects" element={<ProjectsAnnouncementsPage />} />
                  <Route path="announcements" element={<ProjectsAnnouncementsPage kind="announcements" />} />
                  <Route path="eligibility" element={<OfficialEligibilityPage />} />
                  <Route path="profile" element={<ProfilePage />} />
                </>
              )
            })}
            {ProtectedRoleRoutes({
              role: 'admin',
              prefix: 'admin',
              children: (
                <>
                  <Route index element={<Navigate to="dashboard" replace />} />
                  <Route path="dashboard" element={<AdminDashboardPage />} />
                  <Route path="users" element={<AdminUsersPage />} />
                  <Route path="cycles" element={<AdminCyclesPage />} />
                  <Route path="identity-methods" element={<IdentityMethodSettingsPage />} />
                  <Route path="categories" element={<AdminCategoriesPage />} />
                  <Route path="audit-logs" element={<AdminAuditLogsPage />} />
                  <Route path="moderation" element={<ModerationPage />} />
                  <Route path="settings" element={<AdminSettingsPage />} />
                  <Route path="analytics" element={<AdminAnalyticsPage />} />
                  <Route path="profile" element={<ProfilePage />} />
                </>
              )
            })}
          </Routes>
          <SessionExpiredDialog />
          <Suspense fallback={null}><ChatWidget /></Suspense>
        </Suspense>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
