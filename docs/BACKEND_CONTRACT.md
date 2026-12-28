# Backend integration

The landing targets `inner/sheverev-backend` feature branch `feature/ai-diagnostic-pdf-email`, based on `dev`
(`b0a9afb`). Deploy that backend before enabling the updated landing. Existing regular/MEETING submissions retain their
contract.

## CRM and team notification

The landing posts multipart to `POST /api/v1/submissions` with `request_type`, a stable `submission_id`, email,
personal-data consent/version, and a server-generated `page_url`. The source marker is the first line of `message`.
MEETING supplies real name/phone; REPORT supplies email only. No fabricated contacts are used. The backend creates or
updates the email-matched contact, creates a lead and sends its existing team notification. An email-only request must
not erase a contact's known name/phone.

`message` is limited to 250 Unicode codepoints. Its required source, type, snapshot ID, rule version and selected Moscow
date/time survive compaction. Remaining space is shared across company, position, profile and segment. The full
immutable snapshot remains in the landing; the CRM message is a summary.

The `SUBMISSIONS_REPORT_EMAIL_ONLY=true` capability flag must be enabled only with the compatible backend. The packaged
configuration requires it so REPORT cannot silently skip CRM delivery.

## Respondent PDF email

The existing email job waits for the immutable PDF to be ready and posts multipart to `POST /api/v1/report-emails` on
the same backend:

- `submission_id`: the stable local request ID;
- `email`: the respondent address;
- `personal_data_consent=true` and the request's saved `consent_version`;
- `file`: `ai-diagnostic.pdf`, `application/pdf`, at most 5 MiB.

`Authorization: Bearer <REPORT_EMAIL_API_TOKEN>` is mandatory. The shared token has at least 32 printable ASCII
characters without spaces; surrounding whitespace is trimmed. It belongs only in backend and landing web/worker
runtime secrets. The API validates the recipient, consent, request body size and PDF. This operation sends the PDF
synchronously through the existing backend mail transport and does not create another CRM lead or team notification. The
landing no longer uses direct SMTP for respondent email.

Configure the backend's existing mail sender plus the new token. The team recipient remains `RECIPIENT_EMAIL`; the
respondent email overrides the recipient only for the report-email message. Existing team notifications retain their
configured recipient.

## Acknowledgements and retries

For CRM, a successful HTTP response with a nonempty `submission_id` is recorded as sent. `502 processing_failed` with an
ID is uncertain: the ID is assigned before CRM processing completes. Returned IDs are retained for reconciliation.

For respondent email, only a successful HTTP response with `status=success` and the exact local `submission_id` is sent.
It confirms SMTP acceptance, not delivery to the inbox. Validation/size errors fail; authentication errors block. A
malformed/mismatched acknowledgement, timeout or backend error is uncertain because mail may already have been accepted.
There is no automatic resend of uncertain writes.

The IDs are correlation references, not an upstream deduplication guarantee. Existing local request idempotency and job
state prevent already completed or uncertain jobs from being sent again. PDF, respondent email and CRM keep separate
states; failure in one delivery channel does not resend the other. The backend has no submission-status lookup, so an
operator must reconcile an ambiguous result before retrying.

## Deployment and verification

Production live delivery still requires PostgreSQL/migrations, a running worker, HTTPS
`PUBLIC_URL`/`SUBMISSIONS_API_URL`, `CONSENT_VERSION`, `SUBMISSIONS_REPORT_EMAIL_ONLY=true` and the shared token.
Backend SMTP configuration stays on the backend. The runtime checker rejects missing token or incompatible REPORT
configuration.

Automated tests use local mail/CRM doubles and mocked fetches; no real messages or leads are sent. They cover
multipart/PDF content, recipient separation, validation, independent job states and no automatic resend. The deployed
backend revision, runtime credentials, actual CRM lead creation and inbox delivery remain UNVERIFIED until an approved
staging test.
