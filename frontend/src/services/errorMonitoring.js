/** Sentry-ready bridge. Configure Sentry externally, keeping its DSN out of source. */
export function captureException(error, context = {}) {
  const reporter = globalThis.Sentry;
  if (typeof reporter?.captureException !== 'function') return;
  reporter.captureException(error, { extra: context });
}
