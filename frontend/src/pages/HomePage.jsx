import { useMemo } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  Landmark,
  Lightbulb,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  Users,
  Vote
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import axiosClient from '@/api/axiosClient.js';
import {
  CategoryGrid,
  CycleStatusCard,
  FaqSection,
  FeaturedProposals,
  FinalCallToAction,
  FundedProjects,
  HowItWorks,
  LiveStats,
  TransparencyBanner
} from '@/features/home/HomeSections.jsx';
import { useHomeQueries } from '@/features/home/homeData.js';
import { unwrapList } from '@/features/home/homeData.js';

const activeCycleStatus = (cycle) =>
  cycle && !['closed', 'draft'].includes(cycle.status);

export default function HomePage() {
  const { t } = useTranslation();
  const queries = useHomeQueries();
  const cycle = useMemo(
    () => (queries.cycles.data || []).find(activeCycleStatus) || null,
    [queries.cycles.data]
  );
  const reportCycle = cycle || (queries.cycles.data || []).find((item) => item.status === 'closed');
  const categoryStatsQuery = useQuery({
    queryKey: ['public', 'home-category-stats', cycle?._id],
    queryFn: async () =>
      unwrapList(
        await axiosClient.get(`/proposals/stats/by-category?cycle=${encodeURIComponent(cycle._id)}`)
      ),
    enabled: Boolean(cycle?._id),
    staleTime: 60_000,
    retry: false
  });
  const heroPhase = {
    proposal_open: { cta: 'Submit an idea', href: '/citizen/proposals/new' },
    voting: { cta: 'Vote now', href: '/citizen/vote' }
  }[cycle?.status];
  const primaryHref = heroPhase?.href || '/proposals';
  const primaryLabel = heroPhase?.cta || 'Explore proposals';

  return (
    <>
      <Helmet>
        <title>Have a say in your community | Civic Voice</title>
        <meta
          name="description"
          content="Share ideas, vote on local priorities, and follow community funded projects. Your community. Your budget."
        />
        <meta property="og:title" content="Have a say in your community | Civic Voice" />
        <meta
          property="og:description"
          content="Help decide how public funds are invested. Share an idea, vote, and track local projects."
        />
        <meta property="og:type" content="website" />
        <meta name="theme-color" content="#123b46" />
      </Helmet>

      <section className="relative isolate overflow-hidden bg-[#f0f6f3] dark:bg-slate-950">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 opacity-40 [background-image:radial-gradient(#7aaca1_1px,transparent_1px)] [background-size:22px_22px] dark:opacity-10"
        />
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1.1fr_.9fr] lg:px-8 lg:py-20">
          <div className="animate-fade-in">
            <p className="inline-flex items-center gap-2 rounded-full border border-teal-900/10 bg-white/80 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-civic-teal-dark dark:border-teal-200/10 dark:bg-slate-900 dark:text-teal-300">
              <Landmark size={15} aria-hidden="true" />
              {t('home.eyebrow')}
            </p>
            <h1 className="mt-5 max-w-2xl text-4xl font-bold leading-[1.08] tracking-tight text-civic-ink sm:text-5xl lg:text-6xl dark:text-white">
              Your neighborhood.
              <br />
              <span className="text-civic-teal">Your say.</span> Your future.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-civic-muted dark:text-slate-300">
              Help decide how public funds are invested. Share local ideas, take part in community
              votes, and follow the projects shaping where you live.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to={primaryHref}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-civic-blue px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-civic-blue-dark motion-reduce:transform-none motion-reduce:transition-none"
              >
                {primaryLabel}
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-civic-line bg-white px-5 py-3 text-sm font-semibold text-civic-ink hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
              >
                How it works
                <ArrowDown size={16} aria-hidden="true" />
              </a>
            </div>
            <p className="mt-5 flex items-center gap-2 text-xs text-civic-muted dark:text-slate-400">
              <ShieldCheck size={15} className="text-civic-teal" aria-hidden="true" />
              Your vote is secret. Your community deserves a voice.
            </p>
          </div>

          <div className="relative mx-auto flex min-h-[300px] w-full max-w-lg items-center justify-center">
            <div className="absolute size-[18rem] rounded-full bg-[#d7ebe3] dark:bg-teal-950/50 sm:size-[22rem]" />
            <div className="absolute size-[14rem] rounded-full border border-civic-teal/20 sm:size-[18rem]" />
            <div className="relative w-[80%] rounded-[2rem] border border-white/70 bg-white/85 p-5 shadow-xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/90">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="rounded-xl bg-teal-50 p-2 text-civic-teal dark:bg-teal-950">
                    <Users size={20} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs text-civic-muted">Community voice</p>
                    <p className="text-sm font-bold text-civic-ink dark:text-white">Ideas in action</p>
                  </div>
                </div>
                <Sparkles size={18} className="text-amber-500" aria-hidden="true" />
              </div>
              <div className="mt-5 space-y-3">
                <div className="rounded-xl bg-[#f2f7f5] p-3 dark:bg-slate-800">
                  <p className="text-xs font-semibold text-civic-ink dark:text-white">
                    Safer crossings near the library
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-civic-muted">
                    <span className="flex items-center gap-1">
                      <ThumbsUp size={12} aria-hidden="true" /> 248 neighbors support this
                    </span>
                    <span className="text-emerald-800 dark:text-emerald-300">Trending</span>
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-xl border border-civic-line p-3 dark:border-slate-700">
                  <span className="rounded-lg bg-amber-50 p-2 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                    <Vote size={18} aria-hidden="true" />
                  </span>
                  <p className="text-xs font-medium text-civic-ink dark:text-white">
                    Every voice helps set local priorities.
                  </p>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-3">
                <div className="flex shrink-0 -space-x-2" aria-label="Community members">
                  {['bg-cyan-600', 'bg-rose-600', 'bg-amber-600', 'bg-violet-600'].map((color, index) => (
                    <span
                      key={color}
                      className={`flex size-8 items-center justify-center rounded-full border-2 border-white text-[10px] font-bold text-white dark:border-slate-900 ${color}`}
                    >
                      {['A', 'M', 'R', '+'][index]}
                    </span>
                  ))}
                </div>
                <span className="min-w-0 text-xs leading-5 text-civic-muted">Made together</span>
              </div>
            </div>
            <span className="absolute left-0 top-8 rounded-2xl bg-white p-3 text-civic-teal shadow-lg dark:bg-slate-900">
              <Lightbulb size={22} aria-hidden="true" />
            </span>
            <span className="absolute bottom-8 right-0 rounded-2xl bg-white p-3 text-emerald-800 shadow-lg dark:bg-slate-900 dark:text-emerald-300">
              <CheckCircle2 size={22} aria-hidden="true" />
            </span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8" aria-label={t('homeSections.cycle.kicker')}>
        <CycleStatusCard query={queries.cycles} />
      </section>

      <HowItWorks />
      <LiveStats cyclesQuery={queries.cycles} proposalsQuery={queries.proposals} />

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-7">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-civic-teal-dark dark:text-teal-300">
            {t('homeSections.proposals.kicker')}
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-civic-ink sm:text-3xl dark:text-white">
            {t('homeSections.proposals.title')}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-civic-muted dark:text-slate-300">
            {t('homeSections.proposals.description')}
          </p>
        </div>
        <FeaturedProposals query={queries.proposals} />
      </section>

      <section className="bg-[#f5f8f7] py-16 dark:bg-slate-900/50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-7">
            <p className="text-xs font-bold uppercase tracking-[.18em] text-civic-teal-dark dark:text-teal-300">
              {t('homeSections.categories.kicker')}
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-civic-ink sm:text-3xl dark:text-white">
              {t('homeSections.categories.title')}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-civic-muted dark:text-slate-300">
              {t('homeSections.categories.description')}
            </p>
          </div>
          <CategoryGrid query={queries.categories} statsQuery={categoryStatsQuery} />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.18em] text-civic-teal-dark dark:text-teal-300">
              {t('homeSections.projects.kicker')}
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-civic-ink sm:text-3xl dark:text-white">
              {t('homeSections.projects.title')}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-civic-muted dark:text-slate-300">
              {t('homeSections.projects.description')}
            </p>
          </div>
        </div>
        <FundedProjects query={queries.projects} />
      </section>

      <TransparencyBanner cycleId={reportCycle?._id} />
      <FaqSection />
      <FinalCallToAction />
    </>
  );
}
