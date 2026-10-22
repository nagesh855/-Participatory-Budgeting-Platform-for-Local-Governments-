import {
  Bell,
  BriefcaseBusiness,
  ClipboardCheck,
  FileText,
  FolderKanban,
  Gauge,
  Landmark,
  ListChecks,
  Megaphone,
  FileBarChart,
  ChartNoAxesCombined,
  Settings,
  ShieldCheck,
  ShieldAlert,
  SlidersHorizontal,
  Users,
  Wallet
} from 'lucide-react';

export const sidebarMenus = {
  citizen: [
    { label: 'pages.dashboard', to: '/citizen/dashboard', icon: Gauge },
    { label: 'nav.proposals', to: '/citizen/my-proposals', icon: FileText },
    { label: 'pages.newProposal', to: '/citizen/proposals/new', icon: ClipboardCheck },
    { label: 'pages.vote', to: '/citizen/vote', icon: ListChecks },
    { label: 'pages.verification', to: '/citizen/verification', icon: ShieldCheck },
    { label: 'nav.notifications', to: '/citizen/notifications', icon: Bell },
    { label: 'nav.profile', to: '/citizen/profile', icon: Users }
  ],
  official: [
    { label: 'pages.dashboard', to: '/official/dashboard', icon: Gauge },
    { label: 'pages.reviewQueue', to: '/official/review-queue', icon: ClipboardCheck },
    { label: 'pages.moderation', to: '/official/moderation', icon: ShieldAlert },
    { label: 'pages.shortlist', to: '/official/shortlist', icon: ListChecks },
    { label: 'pages.funds', to: '/official/funds', icon: Wallet },
    { label: 'pages.analytics', to: '/official/analytics', icon: ChartNoAxesCombined },
    { label: 'nav.reports', to: '/official/reports', icon: FileBarChart },
    { label: 'nav.projects', to: '/official/projects', icon: FolderKanban },
    { label: 'pages.announcements', to: '/official/announcements', icon: Megaphone },
    { label: 'pages.eligibility', to: '/official/eligibility', icon: ShieldCheck }
  ],
  admin: [
    { label: 'pages.dashboard', to: '/admin/dashboard', icon: Gauge },
    { label: 'pages.users', to: '/admin/users', icon: Users },
    { label: 'pages.cycles', to: '/admin/cycles', icon: Landmark },
    { label: 'pages.identityMethods', to: '/admin/identity-methods', icon: ShieldCheck },
    { label: 'pages.categories', to: '/admin/categories', icon: SlidersHorizontal },
    { label: 'pages.auditLogs', to: '/admin/audit-logs', icon: ClipboardCheck },
    { label: 'pages.moderation', to: '/admin/moderation', icon: ShieldAlert },
    { label: 'pages.settings', to: '/admin/settings', icon: Settings },
    { label: 'pages.analytics', to: '/admin/analytics', icon: BriefcaseBusiness }
  ]
};
