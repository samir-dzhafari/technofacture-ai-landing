# Local verification — 2026-12-25

This record covers the local implementation. A public release, real delivery and a respondent pilot have not taken
place.

## Automated evidence

| Check                                           | Result                                                                            | Evidence                                                                                                                                                             |
| ----------------------------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript, ESLint, Stylelint, Prettier         | Passed                                                                            | `npm run check`, `.research/final-polish-check.log`; final calendar change also passed targeted ESLint/formatting and build typecheck                                |
| Unit/integration tests                          | 40/40 passed                                                                      | `npm test`, `.research/final-polish-tests.log`                                                                                                                       |
| PostgreSQL integration tests                    | 4/4 passed                                                                        | `.research/postgres-tests.log`, project PostgreSQL on port 55432                                                                                                     |
| HTTP tests with a configured deployment origin  | 3/3 passed                                                                        | `.research/http-origin-tests.log`; fixture origins are isolated from deployment variables                                                                            |
| PDF raster verification                         | 10 reports / 41 pages passed                                                      | `node scripts/verify-pdf.mjs tmp/pdfs/verification/*.pdf`, `.pdf-visual-output`                                                                                      |
| Production build                                | Passed                                                                            | `npm run build`, `.research/final-polish-build.log`                                                                                                                  |
| Production Docker baseline                      | Built successfully before the latest UI changes; rebuild images before deployment | `.docker-build-output`; Node 22 Alpine, unprivileged runtime, fresh `npm ci`                                                                                         |
| Browser scenarios in production mode            | 20/20 passed                                                                      | `.research/final-polish-e2e.log`, `E2E_BASE_URL=http://127.0.0.1:3001 npm run test:e2e`; isolated local storage and safe delivery doubles                            |
| Runtime configuration and worker package        | Passed with fixtures; hosted jobs remain UNVERIFIED                               | `.research/runtime-config-check.log`; five configuration cases, complete worker archive with migrations and no env files, no server secrets in 20 client asset files |
| Actual HTTP PDF download raster verification    | 4 pages passed                                                                    | `.research/e2e-pdf-visual.log`                                                                                                                                       |
| Separate worker container and graceful shutdown | Passed, exit 0                                                                    | `.research/docker-worker-build.log`, `.research/worker-shutdown.log`; direct Node process receives SIGTERM and closes the PostgreSQL pool                            |

Unknown-direction radar edges pass through the center in red dashes; known-direction edges remain solid red. Labels
identify missing assessments, and stored values remain null. Six isolated browser examples also verify that displayed
paragraphs contain no internal axis-option codes. A shared presentation helper expands coded recommendation explanations
according to the actual answer, including the distinction between economic comparison and investment decisions.
Methodology source data, scoring and stored snapshots remain unchanged. The capture tool is
`npx tsx scripts/capture-radar-examples.mjs`; it mocks demo responses in an isolated browser and writes PNGs under
`.research/screenshots/radar-examples/` without changing the user's session or sending events.

PDF fixtures cover all six archetypes, an unknown profile, a partial profile with two unknown directions, the example
answers and maximum-length comments. Standard reports have four pages; the long-comment fixture has five. The raster
gate checks that extracted Cyrillic words actually paint on the page. It rejects the previous WOFF2 rendering
regression, which plain text extraction did not detect. PDFKit now uses decompressed TrueType fonts. Template cache
invalidation preserves the immutable calculation snapshot.

## Browser and rendering checks

The 20 browser tests cover the questionnaire at ten viewport widths, restoration and conditional cleanup, selection
limits, conflict confirmation, private access, actual PDF download, independent snapshot downloads, local request
delivery, lost-response retries after reload, custom dropdown keyboard behavior, 320 px menus, reduced-motion reveals
and explicit unknown-value labels on the radar. Disclosure tests check keyboard/focus, continuity under rapid reversals,
runtime reduced-motion changes, intrinsic height restoration and native FAQ interaction without JavaScript.
Asynchronously loaded report sections are included in scroll-reveal checks. Step-navigation tests verify preserved
answers, legacy-draft restoration, invalidated stale navigation, required-field checks before submission and visibility
of the active item on narrow screens.

The header uses a compact outlined action with a red circular arrow and a secondary information link. Shared maximum
width and responsive gutters align the header, footer and homepage sections. The header stays on one row; at widths up
to 480 px the information link moves to the footer. A focused Chromium check passed at 13 widths from 320 to 2560 px,
including 481 px: no page overflow, matching left/right content edges, 77–85 px header height, correct keyboard order
and working action navigation (`.research/compact-header-preview.log`, `.research/screenshots/header/compact-*.png`).

The header now stays at the top while scrolling. Beyond 24 px it transitions to black with white navigation and logo
over 240 ms; reduced motion removes transitions. A centered SVG replaces the font arrow in the circle. Five-width checks
verified sticky positioning, unchanged height, full-width background, reverse transition, keyboard skip link and anchor
offsets (`.research/sticky-header-preview.log`). Report checks at 320/662/1440 px verified a 24 px disclosure gap,
stacked company answers, a 32 px plan gap and separators only between the six statuses
(`.research/report-spacing-preview.log`).

Meeting preferences use a custom Russian calendar and paired hour/minute selectors; any valid HH:mm remains available.
Native browser validation bubbles are replaced with inline Russian errors, linked to fields, and focus moves to the
first invalid field. Phone formatting preserves caret editing and international numbers; Russian numbers must be
complete, using the same validator on client and server. The browser flow verifies date navigation, minimum date, 320 px
positioning, arbitrary minutes, time reset, required/email/phone errors without POST and conflict confirmation with one
pair of actions. Opening the calendar cancels pending automatic anchor scrolling; queued scroll events that do not move
its anchor no longer close it. Read-only checks on the live local preview confirmed no CAPTCHA widget or network request
(`.research/form-appearance-preview.log`).

The questionnaire uses a frameless numbered track: completed steps remain available, the current step is red, and future
steps stay disabled. Navigation metadata is stored separately and bound to the exact original draft; the
`{answers, step}` contract is unchanged. Before submission the client returns to the first missing company/question
step; server validation remains authoritative. Responsive captures at 320/390/640/768/1440 show no page overflow
(`.research/redesign-preview.log`, `.research/screenshots/header/modern-*.png`).

Scroll reveals run once, last 420 ms and apply a 12 px translation only to informational blocks. The three homepage
report items enter individually with 0/90/180 ms delays. Interactive blocks fade in place, keeping click targets
stationary; keyboard focus makes content visible immediately. The first viewport is never hidden. Native details open
and close over 240 ms, dropdown menus enter over 160 ms, and reduced motion disables these effects. Forms retain their
state. CAPTCHA is disabled by the requested `CAPTCHA_ENABLED=false`; its widget and server verification can be enabled
together later.

The two dark surfaces reuse the original Technofactura homepage artwork with mobile/tablet/desktop sources. Native
picture markup uses optimized lazy images and object-fit: cover. White-on-source contrast at opacity 0.72 is at least
6.0:1. Optimized variants measured 6–160 KiB across the sampled sizes. Desktop/mobile screenshots and hover/keyboard
checks are under `.research/screenshots/brand/` and `.research/brand-ui.log`. Text links underline only their labels;
decorative arrows are excluded. Dark-surface buttons have a white keyboard-focus underline, with an outline fallback in
forced-colors mode.

Manual inspection confirmed that the landing hero contains only the six-axis illustration on the right, with all labels
visible at desktop and 320 px widths. The illustration has an accessible title and description. Programmatic heading
focus has no decorative rectangle; keyboard focus on controls remains visible.

Source v4 dictionaries are retained. The public explanations expand internal option codes through a shared presentation
helper. The hero, supporting copy, form framing and PDF framing use edited copy. The methodology remains server-side;
the web report, PDF and lead summary refer to one versioned result.

## Performance and SEO

Lighthouse 12.8.2 measured the production homepage at http://127.0.0.1:3001. Three cold runs per profile completed
without runtime errors or warnings. Values below are medians, recorded at 2026-12-25 10:45–10:46 UTC, including the
redesigned header and staggered items, before the final shared-gutter, sticky-header and form adjustments. Those changes
passed the focused responsive, keyboard and production browser checks above; current Lighthouse scores after those
changes remain UNVERIFIED. Raw reports and `summary.json` are in `.research/lighthouse/`.

| Profile | Performance | Accessibility | Best Practices | SEO | FCP    | LCP     | TBT    | CLS | Initial JS transfer |
| ------- | ----------- | ------------- | -------------- | --- | ------ | ------- | ------ | --- | ------------------- |
| Mobile  | 100         | 100           | 100            | 100 | 907 ms | 1887 ms | 6.5 ms | 0   | 142.5 KiB           |
| Desktop | 100         | 100           | 100            | 100 | 248 ms | 506 ms  | 0 ms   | 0   | 142.5 KiB           |

The architecture release budgets pass: Performance >=95, other categories 100, LCP <=2500 ms, CLS <=0.1 and JS <=180
KiB. Mobile Performance runs scored 100, 100 and 98; desktop scored 100 in all three. Laboratory scores are not field
Core Web Vitals. Field INP, the 28-day traffic window and search-engine indexing remain UNVERIFIED until publication.

The public page has server-rendered content, one H1, canonical/Open Graph/Twitter metadata, JSON-LD, a sitemap and local
subset fonts. The current hero uses an original generated illustration, stored as a 1200×1200 WebP (39,306 bytes), with
explicit dimensions, responsive sources and eager/high-priority loading. It is decorative and adds no client component.
Browser checks at 320, 390, 768, 1024, 1440 and 1920 pixels confirmed image loading, no horizontal overflow and no
header/title/image overlap. The Lighthouse medians above predate this image; its production LCP impact remains
UNVERIFIED. Private results and PDF responses use private/no-store and noindex headers. Service HTML pages have noindex
and are excluded from the sitemap; robots permits crawling them so crawlers can see noindex. The final public origin
must be supplied at build and runtime.

## Operational limits and release inputs

- **UNVERIFIED: live Submissions API / CRM / team email.** Deploy the compatible backend feature first, then configure
  `SUBMISSIONS_REPORT_EMAIL_ONLY=true`. Email-only REPORT and MEETING use the same submissions endpoint, with separate
  CRM/team processing from the respondent PDF email. Actual lead creation, source visibility and external reconciliation
  still need approved staging recipients. Automated tests use doubles and send no real leads. Production live delivery
  requires PostgreSQL and the separate worker.
- **UNVERIFIED: backend PDF mail / CAPTCHA.** Respondent PDF delivery now uses the backend's authenticated
  `/api/v1/report-emails` endpoint and existing SMTP transport. Configure the same `REPORT_EMAIL_API_TOKEN` on both
  servers and confirm backend sender credentials. No direct landing SMTP is used. SMTP acceptance does not prove inbox
  delivery. CAPTCHA remains disabled at the user's request; verify its domain/challenges when enabling it.
- **UNVERIFIED: public deployment and hosted CI.** Provide the public HTTPS origin and runner/deployment access. The
  GitLab template has not run on a hosted runner. Configure staging authentication at the reverse proxy; verify
  canonical, sitemap and noindex on the actual public host.
- Approve operator details, privacy and consent text, retention/deletion policy and access procedures. `/privacy` is a
  draft. Approve an expert's identity/photo and available meeting intervals; the current form collects preferred times
  without promising a booking.
- Exercise backups/recovery and define manual reconciliation of blocked, failed or uncertain deliveries. The
  first-release JSONB store serializes mutations; throughput/load testing remains a deployment task. Local disk storage
  supports one web process only.
- Complete a 5–10 respondent pilot and review the first 20–30 valid responses. Approve research thresholds/segments
  before enabling public aggregates. No real sample or field metrics exists yet.
- Manual screen-reader testing with VoiceOver and the latest motion changes in Safari/Firefox remain UNVERIFIED.
  Automated Chromium accessibility scores and keyboard checks do not replace them.
- Dependency audit at verification: production dependencies have no reported advisories (`.audit.json`); the development
  toolchain has 30 advisories (20 moderate, 10 high; `.research/audit-final.json`), including transitive audit-tool
  dependencies. A forced downgrade was not applied. Reassess the toolchain before hosted release.

The local website remains available at http://127.0.0.1:3000. No commit, push, public deployment or real lead/email
transmission was performed.

## Roadmap status

Stages 1–3 are implemented and locally verified. Stage 4 has working PDF/forms/jobs and local delivery doubles; live
delivery is pending staging verification. Stage 5 has SEO, events and automated checks; approvals, pilot and public
release are pending. Stage 6 awaits a real sample; public aggregate output is disabled. See [ROADMAP.md](../ROADMAP.md)
and [README.md](../README.md) for sequencing and launch commands.
