# Security and deployment guide

## Content security policy

Set CSP as an HTTP response header at the edge or in the web server (a header is stronger than a meta policy). Start with `Content-Security-Policy-Report-Only` and collect violations while validating production integrations. Then enforce a policy tailored to the deployed API and identity-provider origins. A strict baseline is:

```text
default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; img-src 'self' data: blob: https:; font-src 'self' data:; style-src 'self' 'nonce-{PER_RESPONSE_NONCE}'; script-src 'self' 'nonce-{PER_RESPONSE_NONCE}'; connect-src 'self' https://api.example.gov wss://api.example.gov; media-src 'self' blob:; upgrade-insecure-requests
```

Generate a fresh cryptographically random nonce per response and apply it to scripts and styles that need it. Do not use `unsafe-inline` or `unsafe-eval`. Add only the specific HTTPS/WebSocket origins required by the configured API, maps, analytics, or identity provider. The current React app has no CSP meta tag so deployments can set one policy consistently for HTML and every route.

## Environment and secrets

- `VITE_API_URL` is the public API base URL. Any `VITE_*` value is compiled into browser assets; never put credentials, provider secrets, private keys, Aadhaar data, or tokens there.
- Keep backend values such as `GEMINI_API_KEY`, signing keys, database credentials, and provider secrets in the deployment secret manager and server environment only.
- Auth access tokens are held in the in-memory Zustand store. Locale and announcement dismissal are preferences; proposal draft content uses `sessionStorage` on the same device. Never extend browser persistence to auth or identity tokens, Aadhaar values, or ballot contents.
- `captureException` accepts an optional global `Sentry` SDK integration. Configure its DSN through the hosting integration or a public DSN only; scrub personal data and secrets before sending events.

## SPA deployment

Build with `cd frontend && npm ci && npm run build`, then serve `frontend/dist`. The root `nginx.conf` and `vercel.json` supply SPA history fallback and static asset caching. Keep `index.html` revalidated and ensure authenticated API endpoints are never cached by a CDN or service worker. Configure HTTPS before enabling production WebAuthn.

## Verification

Run `npm run lint`, `npm test`, `npm run build`, and `npm run test:e2e` from `frontend`. Playwright installs Chromium in CI. The app bundle is browser-visible by design; verify generated assets for accidental secret values before release.
