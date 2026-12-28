# Backend integration

Target: `inner/sheverev-backend`, branch `feature/ai-diagnostic-pdf-email` from `dev` (`b0a9afb`),
[MR !2](https://git.develophost.ru/inner/sheverev-backend/-/merge_requests/2). Deploy this revision and its explicit
migration before enabling the Pages diagnostic flag. Existing ordinary/MEETING submissions retain their contract.

## Static frontend API

`NEXT_PUBLIC_DIAGNOSTIC_API_URL` selects the Go backend. With an empty value, the original same-origin Next.js API is
used. The browser bridge maps the existing calls to `/api/v1/diagnostic`:

| Method and suffix | Contract |
| --- | --- |
| `POST /session` | Empty JSON object; returns `{token}`. Exact allowed Origin is required. |
| `POST /complete` | `{answers,confirmConflict}`; returns `{status,result,snapshotId,answers}`, validation 400 or confirmation 409. |
| `GET /result` | Owned saved result; optional `X-Result-Version` selects an immutable snapshot. |
| `GET /pdf` | Owned PDF of that version; optional `X-Result-Version`; download window is 24 hours. |
| `POST /requests` | Existing camelCase REPORT/MEETING intake, consent and stable idempotency key. |
| `GET /requests?id=...` | `{requestId,pdfStatus,emailStatus,submissionStatus}` for an owned request. |
| `POST /events` | Allowlisted event/step only, no contacts or free text. |
| `GET /statistics` | Public disabled-state response until the research aggregate release is approved. |
| `GET /demo` | Public sample; never persisted as a respondent. |

Private calls use a random per-visitor Bearer token. The browser keeps it in sessionStorage with an in-memory fallback;
Go stores only its owner hash. This is not a shared API secret. Calls omit cross-origin cookies. A rejected token is
cleared without automatically replaying a write. CORS allows exact configured origins and the explicit request headers.
Reports and PDFs use no-store responses; IDs alone grant no access.

The Go engine implements `tf-ai-v4`; no scoring moves into the browser. Snapshot, normalized answers and rule version
are persisted together. Web, PDF and lead summary use that version. The PDF template has its own cache version and
embedded Suisse fonts. Unsupported glyphs are explicitly annotated rather than silently removed.

## Durable delivery

PostgreSQL stores sessions, immutable snapshots, requests, jobs and privacy-safe events. The migration is applied
explicitly. With no diagnostic DB configured the application starts normally and these new private routes return 503;
existing endpoints are retained. The Go worker runs through the application's Fx lifecycle.

REPORT requires email/consent and creates independent PDF, respondent-email and CRM jobs. MEETING additionally requires
the contact fields and a valid Russian working date/Moscow time. Repeating an identical intake key returns the original
request; changing the payload under that key is rejected. Email waits for its PDF; CRM does not depend on SMTP success.

The worker calls the existing Go `ReportEmails` and `Submissions` services internally. The browser never calls the
shared-token `/report-emails` endpoint. The team recipient stays `RECIPIENT_EMAIL`; only the respondent message overrides
its recipient. Email-only REPORT must not erase a contact's known name/phone. CRM messages are bounded summaries with
source/type/snapshot/rule version and meeting date/time; contacts/free text are excluded from analytics and URLs.

PDF work retries at most three attempts. Expired external-delivery leases become uncertain; they are not automatically
replayed because the side effect may already have occurred. SMTP success confirms acceptance, not inbox arrival.
Returned submission IDs are correlation references, not an upstream deduplication guarantee. Reconcile uncertain
deliveries before an operator retries them. Backups, retention and operational recovery need deployment runbooks.

## Legacy Next.js adapter

The local standalone runtime still posts multipart `/api/v1/submissions` and `/api/v1/report-emails`. The latter requires
server-only `REPORT_EMAIL_API_TOKEN` (at least 32 printable ASCII characters without spaces), saved consent/version and
`ai-diagnostic.pdf` up to 5 MiB. Its HTTP acknowledgement must contain `status=success` and the matching `submission_id`.
The Go bridge uses internal services instead and does not need that shared key in frontend configuration.

## Verification and release boundary

Tests cover v4 parity, validation, ownership, idempotency, independent job states and retry behavior with local doubles.
Real disposable PostgreSQL checks cover migration, JSONB roundtrip, rollback and transaction serialization. A complete
static browser flow exercises the actual Go engine/PDF with fake external delivery, including blocked browser storage.

Deployment still requires the approved consent version, exact CORS origin, PostgreSQL and existing SMTP/CRM runtime
configuration. The live deployed revision, actual CRM lead and inbox delivery remain UNVERIFIED until an approved staging
check. See [deployment instructions](GITHUB_DEPLOYMENT.md); do not merge the backend MR automatically.
