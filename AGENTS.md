# Technofacture AI landing

- Reply in Russian. Write instructions and code comments in English.
- This is a standalone Next.js project. Consult only the relevant section of TZ.md (product) or docs/ARCHITECTURE.md (boundaries and quality targets). ROADMAP.md tracks sequencing.
- Treat ../technofactura-frontend as a read-only design and submission reference. Keep all changes here. Never read secrets, submit real leads, commit or push without explicit user authorization.
- Keep scoring v4 server-side. Reuse one versioned result for web, PDF and lead summaries. Never expose contacts or free text in analytics or URLs.
- Use npm ci for setup, npm run check for verification. npm run format and npm run lint:fix modify files. Check package.json before using additional scripts.
- Search with rg first. Delegate bulk reads (5+ files) to explorer. Give narrow paths and request concise evidence. Avoid re-reading returned files, lockfiles, generated output and full logs.
- Use implementer for isolated changes, verifier for focused checks, seo_auditor for rendering and metrics, reviewer for complex risks. Delegate only when useful. Give each writer exclusive paths. No nested delegation.
- If a role cannot be loaded by name, read its .codex/agents TOML and apply its model, effort and instructions explicitly. Report fallbacks. Mark missing contracts UNVERIFIED.

## Dynamic workflow

Select the smallest applicable path at the start of each task. Combine rows for cross-cutting changes. Reassess after discovery, scope changes or failed checks. Keep the parent responsible for integration.

| Trigger | Actions and exit evidence |
| --- | --- |
| Question or investigation | Inspect only relevant evidence. Answer with paths and uncertainty. |
| Docs or copy | Edit directly. Check references and consistency. For rendered copy also check wrapping and metadata. |
| UI or public route | Verify responsive layout, keyboard access and interaction. For indexable HTML, images, fonts or bundle changes use seo_auditor to assess relevant metrics. |
| Scoring, persistence, PDF or submissions | Trace contracts first. Check affected fixtures, validation and retry behavior using local doubles. Use reviewer for high-risk changes. |
| Tooling or shared infrastructure | Check clean setup when dependencies change. Exercise affected tools on representative inputs. |
| Release | Run all available checks, production build and the launch checklist in docs/ARCHITECTURE.md. Report missing evidence. |

For multi-step work, state the intended outcome and update the plan only when decisions change. Parallelize independent reads or disjoint work. On failure, isolate the cause, fix and rerun affected checks. Broaden checks only for new risks. Stop when acceptance criteria are met or the remaining blocker is explicit.
