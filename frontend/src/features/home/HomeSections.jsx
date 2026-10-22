import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Accessibility,
  ArrowRight,
  ArrowUpRight,
  Bike,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  CircleDollarSign,
  Clock3,
  Droplets,
  HeartPulse,
  Landmark,
  Lightbulb,
  MessageCircle,
  MessagesSquare,
  ShieldCheck,
  ThumbsUp,
  Trees,
  Users,
  Vote,
  Wallet,
  Wrench
} from 'lucide-react';
import axiosClient from '@/api/axiosClient.js';
import { EmptyState, Skeleton } from '@/components/ui/index.jsx';
import { useAuthStore } from '@/store/authStore.js';
import { formatCurrency, formatDate, formatNumber } from '@/utils/formatters/index.js';
import {
  sampleCategories,
  sampleCycle,
  sampleProjects,
  sampleProposals
} from './homeData.js';

function SectionHeading({ kicker, title, description, action }) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.18em] text-civic-teal-dark dark:text-teal-300">
          {kicker}
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-civic-ink sm:text-3xl dark:text-white">
          {title}
        </h2>
        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-6 text-civic-muted dark:text-slate-300">
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

function QueryError({ visible }) {
  const { t } = useTranslation();
  if (!visible) return null;
  return (
    <p role="status" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
      {t('homeSections.sampleNotice')}
    </p>
  );
}

export function HowItWorks() {
  const { t } = useTranslation();
  const steps = [
    { key: 'verify', Icon: ShieldCheck },
    { key: 'propose', Icon: Lightbulb },
    { key: 'discuss', Icon: MessagesSquare },
    { key: 'vote', Icon: Vote },
    { key: 'track', Icon: CheckCircle2 }
  ];

  return (
    <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeading
        kicker={t('homeSections.process.kicker')}
        title={t('homeSections.process.title')}
        description={t('homeSections.process.description')}
      />
      <ol className="relative grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <span aria-hidden="true" className="absolute bottom-8 left-[2.35rem] top-8 w-px bg-civic-teal/30 sm:hidden" />
        <span aria-hidden="true" className="absolute left-6 top-8 hidden h-px w-[calc(100%-3rem)] bg-civic-teal/30 lg:block" />
        {steps.map(({ key, Icon }, index) => (
          <li key={key} className="relative flex gap-4 rounded-2xl border border-civic-line bg-white p-5 dark:border-slate-700 dark:bg-slate-900 lg:flex-col">
            <span className="relative z-10 flex size-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-civic-teal-dark dark:bg-teal-950 dark:text-teal-300">
              <Icon aria-hidden="true" size={22} />
            </span>
            <div>
              <p className="text-xs font-bold text-civic-teal-dark dark:text-teal-300">{t('homeSections.process.step', { number: index + 1 })}</p>
              <h3 className="mt-1 font-bold text-civic-ink dark:text-white">{t(`homeSections.process.steps.${key}.title`)}</h3>
              <p className="mt-1 text-sm leading-5 text-civic-muted dark:text-slate-300">{t(`homeSections.process.steps.${key}.description`)}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const cyclePhases = {
  proposal_open: { label: 'proposalOpen', deadline: 'proposalWindow.end', action: 'submitIdea', href: '/citizen/proposals/new' },
  review: { label: 'review', deadline: 'reviewWindow.end', action: 'exploreIdeas', href: '/proposals' },
  voting: { label: 'voting', deadline: 'votingWindow.end', action: 'voteNow', href: '/citizen/vote' },
  tallying: { label: 'tallying', deadline: 'fundingStart', action: 'exploreIdeas', href: '/proposals' },
  funded: { label: 'funded', deadline: 'fundingStart', action: 'trackProjects', href: '/projects' },
  implementation: { label: 'implementation', deadline: null, action: 'trackProjects', href: '/projects' },
  closed: { label: 'closed', deadline: null, action: 'exploreIdeas', href: '/proposals' }
};

function cycleDeadline(cycle, path) {
  if (!path) return null;
  return path.split('.').reduce((value, key) => value?.[key], cycle) || null;
}

function Countdown({ deadline }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  if (!deadline || Number.isNaN(new Date(deadline).getTime())) return <>{t('homeSections.cycle.datePending')}</>;
  const remaining = Math.max(0, new Date(deadline).getTime() - now);
  if (!remaining) return <>{t('homeSections.cycle.deadlineReached')}</>;
  const days = Math.floor(remaining / 86_400_000);
  const hours = Math.floor((remaining % 86_400_000) / 3_600_000);
  const minutes = Math.floor((remaining % 3_600_000) / 60_000);

  return <>{t('homeSections.cycle.countdown', { days, hours, minutes })}</>;
}

export function CycleStatusCard({ query }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const available = useMemo(() => query.data || [], [query.data]);
  const cycle = query.isError ? sampleCycle : available.find((item) => item.status !== 'closed' && item.status !== 'draft') || null;
  const lastCycle = available.find((item) => item.status === 'closed');

  if (query.isPending) {
    return <div className="rounded-3xl border border-civic-line bg-white p-6 dark:border-slate-700 dark:bg-slate-900" aria-label={t('common.loading')}><Skeleton lines={4} /></div>;
  }

  if (!cycle) {
    return (
      <div className="rounded-3xl border border-dashed border-civic-line bg-white p-6 sm:p-8 dark:border-slate-700 dark:bg-slate-900">
        <QueryError visible={query.isError} />
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-civic-teal-dark dark:text-teal-300">{t('homeSections.cycle.kicker')}</p>
            <h2 className="mt-2 text-xl font-bold text-civic-ink dark:text-white">{t('homeSections.cycle.noActive')}</h2>
            <p className="mt-1 text-sm text-civic-muted dark:text-slate-300">{t('homeSections.cycle.noActiveDescription')}</p>
          </div>
          <button
            type="button"
            onClick={() => navigate(user ? '/notification-preferences' : '/register?updates=cycle')}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-civic-blue px-4 py-2 text-sm font-bold text-white hover:bg-civic-blue-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal focus-visible:ring-offset-2"
          >
            {t('homeSections.cycle.notifyMe')}
          </button>
        </div>
        {lastCycle?._id && (
          <Link to={`/reports/${lastCycle._id}`} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-civic-blue hover:underline dark:text-sky-300">
            {t('homeSections.cycle.lastResults')} <ArrowRight aria-hidden="true" size={16} />
          </Link>
        )}
      </div>
    );
  }

  const phase = cyclePhases[cycle.status] || cyclePhases.closed;
  const deadline = cycleDeadline(cycle, phase.deadline);

  return (
    <div className="relative overflow-hidden rounded-3xl bg-[#123b46] p-6 text-white shadow-lg sm:p-8">
      <QueryError visible={query.isError} />
      <div aria-hidden="true" className="absolute -right-10 -top-20 size-64 rounded-full border border-white/10" />
      <div className="relative grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-300/15 px-3 py-1 text-xs font-semibold text-emerald-100">{t(`homeSections.cycle.phases.${phase.label}`)}</span>
            {cycle.fiscalYear && !cycle.isSample && <span className="text-xs text-white/75">{cycle.fiscalYear}</span>}
            {cycle.isSample && <span className="rounded-full bg-white/10 px-2 py-1 text-xs">{t('homeSections.sampleData')}</span>}
          </div>
          <h2 className="mt-3 text-2xl font-bold sm:text-3xl">{cycle.isSample ? t('homeSections.cycle.titleFallback') : cycle.title || t('homeSections.cycle.titleFallback')}</h2>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/80">
            <span className="inline-flex items-center gap-2"><Clock3 aria-hidden="true" size={16} /><Countdown deadline={deadline} /></span>
            {deadline && <span>{t('homeSections.cycle.nextDeadline', { date: formatDate(deadline, undefined, { month: 'short', day: 'numeric', year: 'numeric' }) })}</span>}
          </div>
        </div>
        <div className="flex flex-col items-start gap-3 md:items-end">
          <div className="md:text-right">
            <p className="text-xs uppercase tracking-wider text-white/75">{t('homeSections.cycle.budget')}</p>
            <p className="mt-1 text-2xl font-bold">{formatCurrency(cycle.totalBudget)}</p>
          </div>
          <Link to={phase.href} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-[#123b46] hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#123b46]">
            {t(`homeSections.cycle.actions.${phase.action}`)} <ArrowRight aria-hidden="true" size={17} />
          </Link>
        </div>
      </div>
    </div>
  );
}

function useCountUp(value) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const target = Math.max(0, Number(value) || 0);
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || !target) {
      setDisplay(target);
      return undefined;
    }

    let frame;
    let start;
    const animate = (time) => {
      if (start === undefined) start = time;
      const progress = Math.max(0, Math.min(1, (time - start) / 900));
      setDisplay(Math.round(target * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = window.requestAnimationFrame(animate);
    };
    frame = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frame);
  }, [value]);

  return display;
}

function StatCard({ Icon, label, value, note, currency = false }) {
  const count = useCountUp(value);
  const { i18n } = useTranslation();
  return (
    <article className="rounded-2xl border border-civic-line bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
      <span className="inline-flex rounded-xl bg-teal-50 p-2.5 text-civic-teal-dark dark:bg-teal-950 dark:text-teal-300"><Icon aria-hidden="true" size={20} /></span>
      <p className="mt-4 text-2xl font-bold tabular-nums text-civic-ink dark:text-white">{value === null ? '—' : currency ? formatCurrency(count, i18n.resolvedLanguage) : formatNumber(count, i18n.resolvedLanguage)}</p>
      <h3 className="mt-1 text-sm font-semibold text-civic-ink dark:text-slate-100">{label}</h3>
      <p className="mt-1 text-xs text-civic-muted dark:text-slate-400">{note}</p>
    </article>
  );
}

export function LiveStats({ cyclesQuery, proposalsQuery }) {
  const { t } = useTranslation();
  const cycle = cyclesQuery.isError ? sampleCycle : (cyclesQuery.data || []).find((item) => item.status !== 'closed' && item.status !== 'draft');
  const turnoutQuery = useQuery({
    queryKey: ['public', 'home-turnout', cycle?._id],
    queryFn: async () => (await axiosClient.get(`/votes/${cycle._id}/turnout`)).data?.data,
    enabled: Boolean(cycle?._id && !cycle.isSample),
    retry: false,
    staleTime: 60_000
  });
  const fundsQuery = useQuery({
    queryKey: ['public', 'home-funds', cycle?._id],
    queryFn: async () => (await axiosClient.get(`/funds/${cycle._id}/breakdown`)).data?.data,
    enabled: Boolean(cycle?._id && !cycle.isSample),
    retry: false,
    staleTime: 60_000
  });
  const loading = cyclesQuery.isPending || proposalsQuery.isPending || (cycle && !cycle.isSample && (turnoutQuery.isPending || fundsQuery.isPending));
  const anyError = cyclesQuery.isError || proposalsQuery.isError || turnoutQuery.isError || fundsQuery.isError;
  const sample = Boolean(cyclesQuery.isError || proposalsQuery.isError || turnoutQuery.isError || fundsQuery.isError);
  const values = [
    { Icon: Users, label: t('homeSections.stats.residents'), value: sample ? 12840 : turnoutQuery.data?.eligibleVotersCount ?? null, note: t('homeSections.stats.residentsNote') },
    { Icon: Lightbulb, label: t('homeSections.stats.proposals'), value: proposalsQuery.isError ? 86 : proposalsQuery.data?.total ?? proposalsQuery.data?.items?.length ?? null, note: t('homeSections.stats.proposalsNote') },
    { Icon: Vote, label: t('homeSections.stats.votes'), value: sample ? 4628 : turnoutQuery.data?.turnoutCount ?? null, note: t('homeSections.stats.votesNote') },
    { Icon: CircleDollarSign, label: t('homeSections.stats.allocated'), value: sample ? 1850000 : fundsQuery.data?.totalAllocated ?? null, note: t('homeSections.stats.allocatedNote'), currency: true }
  ];

  return (
    <section className="bg-[#f5f8f7] py-14 dark:bg-slate-900/50">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading kicker={t('homeSections.stats.kicker')} title={t('homeSections.stats.title')} description={t('homeSections.stats.description')} />
        <QueryError visible={anyError} />
        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((key) => <div key={key} className="rounded-2xl border border-civic-line bg-white p-5 dark:border-slate-700 dark:bg-slate-900"><Skeleton lines={3} /></div>)}</div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {values.map(({ Icon, label, value, note, currency }) => (
              <StatCard key={label} Icon={Icon} label={label} value={value} note={value === null ? t('homeSections.stats.unavailable') : note} currency={currency} />
            ))}
          </div>
        )}
        {sample && !loading && <p className="mt-3 text-xs text-civic-muted dark:text-slate-400">{t('homeSections.sampleData')}</p>}
      </div>
    </section>
  );
}

export function FeaturedProposals({ query }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  if (query.isPending) return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((key) => <div key={key} className="rounded-2xl border border-civic-line bg-white p-5 dark:border-slate-700 dark:bg-slate-900"><Skeleton lines={5} /></div>)}</div>;

  const fallback = query.isError;
  const items = fallback ? sampleProposals : query.data?.items || [];
  if (!items.length) return <EmptyState title={t('homeSections.proposals.emptyTitle')} description={t('homeSections.proposals.emptyDescription')} />;
  const visible = Array.from({ length: Math.min(3, items.length) }, (_, offset) => items[(index + offset) % items.length]);
  const move = (direction) => setIndex((current) => (current + direction + items.length) % items.length);

  return (
    <>
      <QueryError visible={fallback} />
      {fallback && <p className="mb-3 text-xs text-civic-muted dark:text-slate-400">{t('homeSections.sampleData')}</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((proposal) => (
          <article key={proposal._id} className="flex min-h-52 min-w-0 flex-col rounded-2xl border border-civic-line bg-white p-5 transition hover:-translate-y-1 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none dark:border-slate-700 dark:bg-slate-900">
            <div className="flex min-w-0 items-center justify-between gap-3">
              <span className="min-w-0 max-w-[70%] truncate rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-900 dark:bg-teal-950 dark:text-teal-200">{proposal.sampleKey ? t(`homeSections.samples.categories.${proposal.category?.sampleKey}`) : proposal.category?.name || t('homeSections.proposals.category')}</span>
              <span className="inline-flex shrink-0 items-center gap-1 text-xs text-civic-muted dark:text-slate-400"><ThumbsUp aria-hidden="true" size={14} />{formatNumber(proposal.supportersCount || 0)}</span>
            </div>
            <h3 className="mt-4 line-clamp-2 text-lg font-bold text-civic-ink dark:text-white">{proposal.sampleKey ? t(`homeSections.samples.proposals.${proposal.sampleKey}.title`) : proposal.title}</h3>
            <p className="mt-2 line-clamp-3 flex-1 text-sm leading-6 text-civic-muted dark:text-slate-300">{proposal.sampleKey ? t(`homeSections.samples.proposals.${proposal.sampleKey}.description`) : proposal.description}</p>
            <p className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-civic-muted dark:text-slate-400">
              <span>{proposal.sampleKey ? t(`homeSections.samples.areas.${proposal.location.area}`) : proposal.location?.area || t('homeSections.proposals.location')}</span>
              <span>{proposal.estimatedCost ? formatCurrency(proposal.estimatedCost) : t('homeSections.proposals.costPending')}</span>
            </p>
          </article>
        ))}
      </div>
      {items.length > 3 && (
        <div className="mt-5 flex items-center justify-end gap-3">
          <button type="button" aria-label={t('homeSections.proposals.previous')} onClick={() => move(-1)} className="rounded-full border border-civic-line p-2 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal dark:border-slate-700 dark:hover:bg-slate-800"><ArrowRight aria-hidden="true" className="rotate-180" size={18} /></button>
          <span aria-live="polite" className="text-xs text-civic-muted dark:text-slate-300">{t('homeSections.proposals.range', { start: index + 1, end: Math.min(index + 3, items.length), total: items.length })}</span>
          <button type="button" aria-label={t('homeSections.proposals.next')} onClick={() => move(1)} className="rounded-full border border-civic-line p-2 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal dark:border-slate-700 dark:hover:bg-slate-800"><ArrowRight aria-hidden="true" size={18} /></button>
        </div>
      )}
      <Link to="/proposals" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-civic-blue hover:underline dark:text-sky-300">{t('homeSections.proposals.all')} <ArrowUpRight aria-hidden="true" size={17} /></Link>
    </>
  );
}

const categoryIcons = {
  trees: Trees,
  bike: Bike,
  landmark: Landmark,
  heart: HeartPulse,
  book: BookOpen,
  water: Droplets,
  parks: Trees,
  transport: Bike,
  health: HeartPulse,
  environment: Droplets,
  infrastructure: Wrench
};
const categoryColors = ['bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200', 'bg-blue-50 text-blue-900 dark:bg-blue-950 dark:text-blue-200', 'bg-violet-50 text-violet-900 dark:bg-violet-950 dark:text-violet-200', 'bg-rose-50 text-rose-900 dark:bg-rose-950 dark:text-rose-200', 'bg-amber-50 text-amber-950 dark:bg-amber-950 dark:text-amber-200', 'bg-cyan-50 text-cyan-950 dark:bg-cyan-950 dark:text-cyan-200'];

function CategoryIcon({ name }) {
  const key = String(name || '').toLowerCase();
  const match = Object.keys(categoryIcons).find((item) => key.includes(item));
  const Icon = categoryIcons[match] || Lightbulb;
  return <Icon aria-hidden="true" size={21} />;
}

export function CategoryGrid({ query, statsQuery }) {
  const { t } = useTranslation();
  if (query.isPending) return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((key) => <div key={key} className="rounded-2xl border border-civic-line bg-white p-5 dark:border-slate-700 dark:bg-slate-900"><Skeleton lines={2} /></div>)}</div>;
  const categories = query.isError ? sampleCategories : query.data || [];
  if (!categories.length) return <EmptyState title={t('homeSections.categories.emptyTitle')} description={t('homeSections.categories.emptyDescription')} />;
  const stats = statsQuery?.data || [];
  const countsById = new Map(stats.map((item) => [String(item.categoryId), item.totalProposals]));

  return (
    <>
      <QueryError visible={query.isError || statsQuery?.isError} />
      {query.isError && <p className="mb-3 text-xs text-civic-muted dark:text-slate-400">{t('homeSections.sampleData')}</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categories.slice(0, 9).map((category, index) => {
          const Icon = categoryIcons[String(category.icon || '').toLowerCase()] || CategoryIcon;
          const count = countsById.get(String(category._id)) ?? category.count;
          return (
            <Link key={category._id || category.slug || category.name} to={`/proposals?category=${encodeURIComponent(category._id || category.slug || '')}`} className="group flex min-h-20 items-center justify-between gap-3 rounded-2xl border border-civic-line bg-white p-4 transition hover:border-civic-teal hover:shadow-sm motion-reduce:transition-none dark:border-slate-700 dark:bg-slate-900">
              <span className="flex min-w-0 items-center gap-3">
                <span className={`shrink-0 rounded-xl p-3 ${categoryColors[index % categoryColors.length]}`}><Icon name={category.icon || category.name} /></span>
                <span className="min-w-0"><span className="block truncate font-semibold text-civic-ink dark:text-white">{category.sampleKey ? t(`homeSections.samples.categories.${category.sampleKey}`) : category.name}</span><span className="mt-0.5 block text-xs text-civic-muted dark:text-slate-400">{count === undefined ? t('homeSections.categories.browse') : t('homeSections.categories.count', { count: Number(count), formattedCount: formatNumber(count) })}</span></span>
              </span>
              <ArrowRight aria-hidden="true" size={17} className="shrink-0 text-civic-muted transition group-hover:translate-x-1 group-hover:text-civic-teal motion-reduce:transition-none" />
            </Link>
          );
        })}
      </div>
    </>
  );
}

export function FundedProjects({ query }) {
  const { t } = useTranslation();
  const fallback = query.isError;
  const projects = fallback ? sampleProjects : query.data || [];
  const updateQueries = useQueries({
    queries: (!query.isPending && !fallback ? projects.slice(0, 3) : []).map((project) => ({
      queryKey: ['public', 'project-timeline', project._id],
      queryFn: async () => (await axiosClient.get(`/projects/${project._id}/timeline`)).data?.data,
      staleTime: 60_000,
      retry: false
    }))
  });

  if (query.isPending) return <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((key) => <div key={key} className="rounded-2xl border border-civic-line bg-white p-5 dark:border-slate-700 dark:bg-slate-900"><Skeleton lines={4} /></div>)}</div>;
  if (!projects.length) return <EmptyState title={t('homeSections.projects.emptyTitle')} description={t('homeSections.projects.emptyDescription')} action={<Link to="/projects" className="font-semibold text-civic-blue hover:underline dark:text-sky-300">{t('homeSections.projects.all')}</Link>} />;

  return (
    <>
      <QueryError visible={fallback} />
      {fallback && <p className="mb-3 text-xs text-civic-muted dark:text-slate-400">{t('homeSections.sampleData')}</p>}
      <div className="grid gap-4 md:grid-cols-3">
        {projects.slice(0, 3).map((project, index) => {
          const timeline = updateQueries[index]?.data;
          const latest = timeline?.updates?.[0];
          const progress = Math.min(100, Math.max(0, Number(project.progress ?? project.progressPercent ?? 0)));
          const title = project.sampleKey ? t(`homeSections.samples.projects.${project.sampleKey}.title`) : project.title || project.name;
          return (
            <article key={project._id} className="rounded-2xl border border-civic-line bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-center gap-2 text-xs font-semibold text-civic-teal-dark dark:text-teal-300"><Wrench aria-hidden="true" size={15} />{t(`homeSections.projects.status.${project.status}`, { defaultValue: project.status || t('homeSections.projects.inProgress') })}</div>
              <h3 className="mt-3 font-bold text-civic-ink dark:text-white">{title}</h3>
              <p className="mt-2 line-clamp-2 text-sm text-civic-muted dark:text-slate-300">{project.sampleKey ? t(`homeSections.samples.projects.${project.sampleKey}.description`) : project.description || t('homeSections.projects.descriptionFallback')}</p>
              <div className="mt-5 flex justify-between gap-3 text-xs text-civic-ink dark:text-slate-200"><span>{t('homeSections.projects.progress')}</span><span>{Math.round(progress)}%</span></div>
              <div role="progressbar" aria-label={t('homeSections.projects.progressFor', { title })} aria-valuenow={Math.round(progress)} aria-valuemin="0" aria-valuemax="100" className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700"><div className="h-full rounded-full bg-civic-teal" style={{ width: `${progress}%` }} /></div>
              <p className="mt-4 border-t border-civic-line pt-3 text-xs leading-5 text-civic-muted dark:border-slate-700 dark:text-slate-300">
                <span className="font-semibold text-civic-ink dark:text-slate-100">{t('homeSections.projects.latestUpdate')}: </span>
                {latest?.message || latest?.body || (project.sampleKey ? t(`homeSections.samples.projects.${project.sampleKey}.update`) : project.latestUpdate) || (project.updatedAt ? t('homeSections.projects.updated', { date: formatDate(project.updatedAt) }) : t('homeSections.projects.noUpdate'))}
              </p>
            </article>
          );
        })}
      </div>
      {updateQueries.some((item) => item.isError) && <p role="status" className="mt-3 text-xs text-civic-muted dark:text-slate-400">{t('homeSections.projects.updateUnavailable')}</p>}
      <Link to="/projects" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-civic-blue hover:underline dark:text-sky-300">{t('homeSections.projects.all')} <ArrowUpRight aria-hidden="true" size={17} /></Link>
    </>
  );
}

export function TransparencyBanner({ cycleId }) {
  const { t } = useTranslation();
  return (
    <section className="bg-[#123b46] py-14 text-white">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 md:grid-cols-[1fr_auto] md:items-center lg:px-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.18em] text-teal-200">{t('homeSections.transparency.kicker')}</p>
          <h2 className="mt-2 text-2xl font-bold sm:text-3xl">{t('homeSections.transparency.title')}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/80">{t('homeSections.transparency.description')}</p>
        </div>
        {cycleId ? (
          <Link to={`/reports/${cycleId}`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-[#123b46] hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#123b46]">
            <Wallet aria-hidden="true" size={17} />{t('homeSections.transparency.action')}<ArrowRight aria-hidden="true" size={16} />
          </Link>
        ) : (
          <p className="text-sm text-white/80">{t('homeSections.transparency.reportUnavailable')}</p>
        )}
      </div>
    </section>
  );
}

const faqKeys = ['eligibility', 'privacy', 'selection', 'tracking'];

export function FaqSection() {
  const { t } = useTranslation();
  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-[.8fr_1.2fr]">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.18em] text-civic-teal-dark dark:text-teal-300">{t('homeSections.story.kicker')}</p>
          <h2 className="mt-2 text-3xl font-bold text-civic-ink dark:text-white">{t('homeSections.story.title')}</h2>
          <div className="mt-6 rounded-3xl bg-[#f0f6f3] p-6 dark:bg-slate-900">
            <MessageCircle aria-hidden="true" size={22} className="text-civic-teal-dark dark:text-teal-300" />
            <blockquote className="mt-4 text-lg font-medium leading-7 text-civic-ink dark:text-white">{t('homeSections.story.quote')}</blockquote>
            <p className="mt-4 text-sm font-semibold text-civic-muted dark:text-slate-300">{t('homeSections.story.byline')}</p>
            <p className="mt-1 text-xs text-civic-muted dark:text-slate-400">{t('homeSections.story.disclaimer')}</p>
          </div>
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-[.18em] text-civic-teal-dark dark:text-teal-300">{t('homeSections.faq.kicker')}</p>
          <h2 className="mt-2 text-2xl font-bold text-civic-ink dark:text-white">{t('homeSections.faq.title')}</h2>
          <div className="mt-5 divide-y divide-civic-line rounded-2xl border border-civic-line bg-white px-5 dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-900">
            {faqKeys.map((key) => (
              <details key={key} className="group py-4">
                <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-4 font-semibold text-civic-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal dark:text-white">
                  <span>{t(`homeSections.faq.items.${key}.question`)}</span>
                  <ChevronDown aria-hidden="true" size={18} className="shrink-0 transition group-open:rotate-180 motion-reduce:transition-none" />
                </summary>
                <p className="mt-3 pr-7 text-sm leading-6 text-civic-muted dark:text-slate-300">{t(`homeSections.faq.items.${key}.answer`)}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function FinalCallToAction() {
  const { t } = useTranslation();
  return (
    <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
      <div className="flex flex-col items-start justify-between gap-5 rounded-3xl border border-civic-line bg-white p-6 sm:flex-row sm:items-center sm:p-8 dark:border-slate-700 dark:bg-slate-900">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.15em] text-civic-teal-dark dark:text-teal-300"><Accessibility aria-hidden="true" size={17} />{t('homeSections.cta.kicker')}</p>
          <h2 className="mt-2 text-xl font-bold text-civic-ink dark:text-white">{t('homeSections.cta.title')}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-civic-muted dark:text-slate-300">{t('homeSections.cta.description')}</p>
        </div>
        <Link to="/register" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-civic-blue px-4 py-2 text-sm font-semibold text-white hover:bg-civic-blue-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal focus-visible:ring-offset-2">
          {t('homeSections.cta.action')} <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </div>
    </section>
  );
}
