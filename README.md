# ИИ без иллюзий — 2027

Standalone Next.js App Router / React 19 / strict TypeScript / SCSS Modules. Server-side deterministic v4 scoring,
PostgreSQL through Drizzle, PDFKit and independent delivery jobs. Corporate `@ssheverev` quality configs are retained.

## Local launch

Node.js 22+, npm. Run from this directory:

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3000. No `.env` is required. Without `DATABASE_URL`, local development writes private data into
`.local/` inside this project. Delivery defaults to **simulation**: no CRM requests or emails are sent. The UI
distinguishes simulated delivery from an actual provider acceptance. The local adapter supports one web process only and
is not suitable for production.

Production preview:

```sh
npm run check
npm test
npm run build
ALLOW_LOCAL_STORAGE=true npm start
```

The `start` command is convenient for local preview. The production container runs the generated standalone server. Keep
the same hostname during a questionnaire: sessions are host-specific. When `PUBLIC_URL` is set, its origin must match
browser requests. Never put contact data or access tokens in URLs.

## PostgreSQL and jobs

```sh
docker compose up -d postgres
DATABASE_URL=postgresql://diagnostic:local-development-only@localhost:55432/diagnostic npm run db:migrate
DATABASE_URL=postgresql://diagnostic:local-development-only@localhost:55432/diagnostic npm run dev
DATABASE_URL=postgresql://diagnostic:local-development-only@localhost:55432/diagnostic npm run worker
```

The project uses port 55432 to avoid an existing local database. The migration is idempotent and creates a logical
record store with separate kinds for contacts, snapshots, jobs and anonymous events. Transactions take a PostgreSQL
advisory lock; immutable snapshots preserve results used by earlier requests. This deliberately simple first-release
repository serializes mutations. Revisit throughput and JSONB indexes after load testing.

In disk-backed development the web request processes jobs inline, scoped to that request ID. This also supports an
explicitly configured live development connection without processing unrelated queued requests. Production live delivery
requires PostgreSQL and a separately running worker. PDF, respondent email and external submission have independent
statuses. An expired external-delivery lease becomes `uncertain`, preventing a blind duplicate send. Reconciliation and
manual recovery of blocked/failed/uncertain operations require an operational runbook before launch; no public
administrative endpoint exists.

## Integration configuration

Copy deployment values into the secret manager; keep backend API tokens and DB credentials server-side.

- `PUBLIC_URL`: canonical public origin, HTTPS in production; also the source for server-generated `page_url`. HTTP
  loopback is accepted only in development, so local requests retain their actual source URL.
- `DATABASE_URL`: mandatory for production; apply the migration before starting web/worker.
- `DELIVERY_MODE=local` is safe by default. `live` enables actual network delivery and must only be used after staging
  approval.
- `SUBMISSIONS_API_URL`: existing API base. Dev uses `https://backend-dev.technofacture.ru`, prod uses
  `https://backend.technofacture.ru`, matching the main frontend's CI. Requests use multipart `/api/v1/submissions`.
  Only fields evidenced by the main site's adapter are sent. The source marker is the first line of `message`.
- `SUBMISSIONS_REPORT_EMAIL_ONLY=true`: required for the updated backend's email-only REPORT contract. Deploy the
  compatible backend first. REPORT's CRM and email operations retain independent states; no fake name/phone is supplied.
- `CONSENT_VERSION`: approved consent version required for live delivery.
- `CAPTCHA_ENABLED=false`: CAPTCHA is deferred. Set `true` later to enable both the form widget and server verification;
  the result route reads this setting at runtime. Both `NEXT_PUBLIC_YANDEX_CAPTCHA_SITE_KEY` (build time) and
  `YANDEX_CAPTCHA_SERVER_KEY` (runtime) are then required.
- `REPORT_EMAIL_API_TOKEN`: shared server-only token, at least 32 printable ASCII characters without spaces, configured
  identically in the landing web/worker and backend. Respondent PDFs use authenticated multipart
  `POST /api/v1/report-emails` on `SUBMISSIONS_API_URL`. SMTP stays on the backend; the landing does not send a second
  email directly. Backend SMTP acceptance means `sent`, not confirmed inbox delivery.
- `PUBLISH_AGGREGATES=false`: research output remains hidden. Review thresholds, segments, privacy and approval before
  enabling.
- `LOCAL_STORAGE_NAMESPACE`: an optional subdirectory name under `.local/`; only letters, digits, underscores and
  hyphens are accepted.

`processing_failed` with `submission_id` retains the correlation ID but is marked `uncertain`. Lost responses and 5xx
are also uncertain and are never automatically resent. The mail API must confirm `status=success` and the exact local
request ID. External idempotency, lookup/reconciliation and live source display in amoCRM/mail remain **UNVERIFIED**. No
live leads or emails have been sent by automated checks.

GitLab keeps `verify` and `browser` in simulated mode. Manual `package-dev` (branch `dev`) and `package-prod` (branches
`main`/`master`) select the corresponding backend and environment-scoped variables. Set `PUBLIC_URL`, `DATABASE_URL`,
`CONSENT_VERSION` and `REPORT_EMAIL_API_TOKEN` in GitLab CI/CD Variables for each environment; mask/protect server
secrets. CAPTCHA defaults to disabled; add both keys when enabling it. `scripts/check-runtime-env.mjs` rejects
incomplete live configuration before packaging. The `.env.ci` file is a runtime template, not a credential file; inject
these values into both web and worker at deployment, including `NODE_ENV=production`. The public CAPTCHA site key is
needed during the web build; server secrets stay runtime-only.

The jobs produce a standalone web bundle and `worker-runtime.tar.gz`. The worker archive includes source, fonts/assets,
migrations, lockfiles and TypeScript configuration. Unpack it in a separate worker directory, run `npm ci` (including
development dependencies required by `tsx`), apply `npm run db:migrate`, and run `npm run worker` with the same runtime
environment as web. Start the standalone web server with its static/public directories in place. These jobs prepare
artifacts; no host, deployment command or automatic live delivery is configured.

## Checks

```sh
npm run check
npm test
npm run build
npm run test:e2e
```

E2E expects the production preview on port 3000 and installed Google Chrome on macOS (path in `playwright.config.ts`).
It runs actual browser flows and saves representative screenshots under `.research/screenshots/`. In CI the configured
Playwright browser is used; local macOS runs use the installed Chrome. The application itself does not depend on that
path. Unit/integration tests isolate disk storage in dedicated `.local/` namespaces and use test doubles.

Lighthouse JSON reports are stored under `.research/lighthouse/`. Run three cold profiles each for mobile/desktop
against a production build; results and limitations are documented in `docs/QUALITY.md`. These are lab metrics; field
INP and 28-day Core Web Vitals require a public release and actual traffic.

## Build and deployment

```sh
docker build --target production -t technofacture-ai-web .
docker build --target worker -t technofacture-ai-worker .
```

Run web and worker against the same PostgreSQL, supply approved environment variables, put the web server behind HTTPS,
and configure health monitoring, backups and restricted database access. The production image runs as the `node` user.
Start only one worker initially; mutations and job claims are serialized in PostgreSQL. Run migrations from the worker
image using `npm run db:migrate` before web rollout.

## Before public launch

The app is locally reviewable; release remains gated on external inputs and verification:

1. Approve public domain, canonical URL, privacy/consent text, operator details, retention and deletion policy.
   `/privacy` is an explicit draft, not an approved legal policy.
2. Provide approved expert name, role, photo and meeting intervals. The current form collects preferred date/time in
   Moscow within 90 days; it does not promise a booked slot.
3. Provide staging Submissions API access and SMTP. Explicitly approve staging test recipients and verify email-only,
   source marker and CRM behavior.
4. Exercise PostgreSQL/worker and the production container in the deployment environment, establish backup/recovery and
   reconcile uncertain deliveries.
5. Approve research thresholds and segmentation; perform a 5–10 respondent pilot, then review the first 20–30 valid
   responses.
6. Configure staging authentication at the reverse proxy and verify public indexing only after release. Check Search
   Console/Webmaster and actual field metrics after publishing.

The GitHub Pages review deployment is available; live backend release and delivery checks remain separate.

Live intake additionally requires `NEXT_PUBLIC_YANDEX_CAPTCHA_SITE_KEY` at build time and `YANDEX_CAPTCHA_SERVER_KEY` at
runtime. The widget loads only within the request form when configured. Tokens are verified server-side and are excluded
from persisted pending operations, contacts and analytics. Identical accepted retries recover the stored request without
reusing a one-time token. Validate the approved domain/CSP and accessible challenge on staging with actual keys. A
cookie-independent global budget complements per-session limits; configure ingress IP limits for production traffic as
well.

Web fonts are subsets of the copied original Suisse Intl files (Latin U+0000–00FF, Cyrillic U+0400–052F, punctuation
U+2000–206F, numero sign and arrows). Original fonts are retained as sources. PDF uses decompressed TrueType copies with
glyph order preserved; WOFF2 is used only in the browser. FontTools 4.69.1 with Brotli 1.2.1 generated the committed
`*-ui.woff2` files; Python is not a runtime dependency. Regenerate with
`pyftsubset input.woff2 --unicodes=U+0000-00FF,U+0400-052F,U+2000-206F,U+2116,U+2190-21FF --flavor=woff2 --output-file=output-ui.woff2`.

The GitLab CI template runs checks, tests, production build, browser flows and six Lighthouse measurements.
`npm run audit:lighthouse` enforces the architecture release budgets using medians. The hosted pipeline itself is
UNVERIFIED until connected to the repository runner. Pass the approved public URL and public CAPTCHA key as build
arguments for Docker, and supply PUBLIC_URL again at runtime.

PDF verification: `node scripts/verify-pdf.mjs tmp/pdfs/verification/*.pdf` requires Poppler (`pdftotext` and
`pdftoppm`). It compares extracted Cyrillic word boxes with rasterized glyphs, detecting the blank-paint font regression
that plain text extraction misses. PDF tests generate all six profiles, unknown, partial-profile and maximum-comment
cases. Template cache versions are independent of immutable v4 calculation snapshots.

## GitHub

Source and CI are hosted at https://github.com/samir-dzhafari/technofacture-ai-landing. See
[GitHub deployment](docs/GITHUB_DEPLOYMENT.md) for variable/secret mapping and the Pages/server boundary.

The published Pages preview uses `PAGES_DIAGNOSTIC_ENABLED=false`. The complete static workflow targets the Go backend
in [MR !2](https://git.develophost.ru/inner/sheverev-backend/-/merge_requests/2). After that backend and its PostgreSQL
migration are deployed, set the API URL and enable the flag in Actions. Scoring, snapshots, PDF and delivery then run in
Go; Pages needs no Next.js server. The standalone runtime described above remains available for local comparison.
