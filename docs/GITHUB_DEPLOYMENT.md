# GitHub deployment

Source: https://github.com/samir-dzhafari/technofacture-ai-landing.
Pages: https://samir-dzhafari.github.io/technofacture-ai-landing/.

## CI and secrets

The `CI` workflow uses Node 22 and `npm ci`, runs checks/tests and a standalone Next.js build, then exports and deploys
`out` on `main`. Verification uses local delivery doubles; it never sends real leads or email. Server secrets are not
passed to the Pages job. `.env.example` contains safe local defaults; local env files, reports and research checkouts
are ignored.

The main frontend's `NEXT_PUBLIC_YANDEX_CAPTCHA_CLIENT_KEY` maps to the public
`NEXT_PUBLIC_YANDEX_CAPTCHA_SITE_KEY`. SMTP and CRM credentials stay in the existing Go backend.

| Actions variable | Purpose |
| --- | --- |
| `PAGES_DIAGNOSTIC_ENABLED` | `false` publishes the explicit preview; `true` enables the Go API bridge. |
| `DIAGNOSTIC_API_URL` | HTTPS base URL of the deployed Go backend; falls back to `SUBMISSIONS_API_URL`. |
| `SUBMISSIONS_API_URL` | Existing dev/prod backend URL, also used by legacy Next.js runtime configuration. |
| `NEXT_PUBLIC_YANDEX_CAPTCHA_SITE_KEY` | Public CAPTCHA key, required only when enabled. |
| `CAPTCHA_ENABLED` | Keep `false` until both the backend verifier and the public widget/domain are configured. |

`actions/configure-pages` supplies `PUBLIC_URL` and `NEXT_PUBLIC_BASE_PATH`. Every public value is baked into the static
build; changing it requires a new deployment. PostgreSQL, SMTP, CRM and CAPTCHA server keys belong in backend runtime
configuration, not in public variables or JavaScript.

## Preview currently published

`PAGES_DIAGNOSTIC_ENABLED=false` is the current repository setting. The export includes home, demo and privacy;
diagnostic/result pages identify the unavailable workflow. Tracking and intake forms are disabled. The demo PDF action
uses browser printing. This mode does not call either the Next.js or Go diagnostic API.

`npm run build:pages` builds an isolated tree under `tmp/pages-build` and writes `out`. It removes API routes only from
that copy; the full local Next.js application is retained. The export is noindex and robots-disallowed while it serves
as a review deployment.

## Enable the complete Go-backed workflow

Backend work is in `feature/ai-diagnostic-pdf-email`, MR
https://git.develophost.ru/inner/sheverev-backend/-/merge_requests/2 targeting `dev`. The MR must be reviewed, merged and
deployed separately; publishing this frontend does not release backend APIs.

1. Apply the backend's explicit `migrations/0001_diagnostic.sql` to its designated PostgreSQL database.
2. Configure `DIAGNOSTIC_DATABASE_URL`, `DIAGNOSTIC_ALLOWED_ORIGINS=https://samir-dzhafari.github.io`, the approved
   `DIAGNOSTIC_CONSENT_VERSION`, and `DIAGNOSTIC_PUBLIC_URL=https://samir-dzhafari.github.io/technofacture-ai-landing/`.
3. Keep `DIAGNOSTIC_DELIVERY_MODE=simulated` for the first check. The Go application starts its durable worker through
   Fx. Verify result ownership, PDF and request statuses in staging. Configure existing CRM/SMTP and set `live` only for
   the approved delivery check. Optional CAPTCHA must agree with the frontend flag.
4. Set `DIAGNOSTIC_API_URL` to that backend's HTTPS origin and `PAGES_DIAGNOSTIC_ENABLED=true`, then rerun the workflow
   or push a reviewed frontend change. No Next.js server is required for this deployment.

For a local export, use `PAGES_DIAGNOSTIC_ENABLED=true NEXT_PUBLIC_DIAGNOSTIC_API_URL=https://<backend> npm run build:pages`.
The builder validates HTTPS URLs and the Pages subpath. Do not set the flag against the old deployed backend revision:
it does not implement these routes yet. See [the API contract](BACKEND_CONTRACT.md).

## Legacy standalone runtime

Without `NEXT_PUBLIC_DIAGNOSTIC_API_URL`, the client keeps using the existing local Next.js API. Its DB, worker and
delivery settings are documented in the main README. Those server processes and secrets are unnecessary for Pages
with the Go bridge. They remain available for local comparison and regression tests.
