# Search intent and implementation

Russian search results were inspected on 24 December 2026 for «диагностика готовности бизнеса к внедрению ИИ оценка зрелости» and «аудит ИИ в компании готовность данных внедрение».

The recurring needs are understanding readiness across data/processes/technology, identifying barriers, choosing the first practical step and assessing measured benefit. Public copy addresses these intents through title/description, the methodology explanation and the six-direction result description. Questionnaire wording and scoring are unchanged.

Representative pages reviewed: [Проектная Практика](https://ai.pmpractice.ru/diagnostics/), [КОРУС](https://korusconsulting.ru/services/audit-it/ai/), [Practico](https://www.practico.ai/blog/gotovnost-kompanii-k-vnedreniyu-ii). This is qualitative intent research, not a keyword-volume study or evidence of research outcomes.

The landing is server-rendered, has one H1, canonical, Open Graph image, Twitter metadata, Russian language, WebPage/Organization JSON-LD, favicon, robots and sitemap. Diagnostic, demo, result and API responses are excluded from indexing. Only `/` belongs in the sitemap. Domain-dependent canonical/social URLs must be rebuilt with the approved `PUBLIC_URL` before deployment. Staging authentication belongs at ingress.

Service HTML routes remain crawlable so search engines can see their noindex metadata; they are omitted from sitemap. API access is protected by session ownership and response headers. This follows [Google noindex guidance](https://developers.google.com/search/docs/crawling-indexing/block-indexing). Robots is not an access-control mechanism.
