# GitHub deployment

Repository: https://github.com/samir-dzhafari/technofacture-ai-landing.

## CI and environment

The `CI` workflow installs the lockfile with Node 22, runs type/style checks and unit tests, then builds the standalone
Next.js app. Verification uses local delivery doubles and does not send real leads or email. Production credentials are
not needed by this workflow and are not passed into the browser build.

Deployment settings belong in GitHub Actions Variables and Secrets, never committed `.env` files. `.env.example`
contains only safe local defaults; `.env.ci`, local env files, generated reports and research checkouts are ignored.

| Setting                               | Storage  | Purpose                                                           |
| ------------------------------------- | -------- | ----------------------------------------------------------------- |
| `PUBLIC_URL`                          | Variable | Actual public landing URL; set for the selected deployment target |
| `SUBMISSIONS_API_URL`                 | Variable | Existing dev/prod Go backend base URL                             |
| `NEXT_PUBLIC_YANDEX_CAPTCHA_SITE_KEY` | Variable | Public build-time CAPTCHA key                                     |
| `CAPTCHA_ENABLED`                     | Variable | Keep `false` until CAPTCHA is enabled and verified                |
| `CONSENT_VERSION`                     | Variable | Approved consent text version                                     |
| `SUBMISSIONS_REPORT_EMAIL_ONLY`       | Variable | Set `true` after deploying the compatible backend                 |
| `DATABASE_URL`                        | Secret   | PostgreSQL for the current Next.js API and worker                 |
| `REPORT_EMAIL_API_TOKEN`              | Secret   | Shared with the new Go PDF-email endpoint; server-only            |
| `YANDEX_CAPTCHA_SERVER_KEY`           | Secret   | Server-side CAPTCHA verification; never a public build variable   |

The main frontend's `NEXT_PUBLIC_YANDEX_CAPTCHA_CLIENT_KEY` maps to this project's
`NEXT_PUBLIC_YANDEX_CAPTCHA_SITE_KEY`. Only the relevant backend URL and CAPTCHA settings are copied from the read-only
reference; SMTP stays on the Go backend. PostgreSQL, the new report-email token and the approved consent version are not
supplied by that frontend's environment.

Production runtime also requires `DELIVERY_MODE=live`, `ALLOW_LOCAL_STORAGE=false`, a running worker and applied
migrations. The same runtime secrets must be injected into web and worker. `scripts/check-runtime-env.mjs` verifies
configuration without sending external requests.

## GitHub Pages boundary

GitHub Pages serves static HTML, CSS and JavaScript. The current project also implements `/api/diagnostic`,
`/api/result`, `/api/pdf`, `/api/requests`, session ownership, snapshot persistence and PDF generation inside Next.js.
The existing Go backend implements submissions and the new respondent-email endpoint, not these diagnostic APIs.

A full Pages deployment therefore requires moving those server capabilities to the existing Go backend and adapting the
frontend contract, or providing a separate runtime for the current Next.js API. Until that is agreed, a Pages build may
only publish an explicitly identified demonstration. It must not expose server secrets or pretend to submit real forms.
The existing Go PDF-email feature MR must also be deployed before that endpoint is available.

## Static Pages preview

`npm run build:pages` builds an isolated route tree under `tmp/pages-build` and writes static HTML/assets to `out`. The
full local Next.js app and its API routes remain unchanged. The export includes home, demo and privacy pages;
diagnostic/result routes explicitly state that the server workflow is unavailable. Analytics and submission forms are
disabled in preview. PDF on the demo page uses browser printing.

`PUBLIC_URL` and `NEXT_PUBLIC_BASE_PATH` come from `actions/configure-pages`; no server secrets are passed to this
build. After CI verification, GitHub Actions uploads only `out` and deploys through the `github-pages` environment. The
preview lives at https://samir-dzhafari.github.io/technofacture-ai-landing/.
