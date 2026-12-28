# Настройка Codex для лендинга

Изучены 40 публикаций и материалов разработчиков, включая исследование об эффективности файлов инструкций. Ниже приведены ссылки на просмотренные материалы по темам. Синтаксис и приоритет настроек сверены с руководством OpenAI для [проектных инструкций](https://learn.chatgpt.com/docs/agent-configuration/agents-md), [конфигурации](https://learn.chatgpt.com/docs/config-file/config-basic) и [субагентов](https://learn.chatgpt.com/docs/agent-configuration/subagents).

## Что применили

- В [эксперименте Vercel](https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals) помог компактный указатель на документацию Next.js. [Исследование на репозиториях](https://arxiv.org/abs/2602.11988) показывает, что лишние инструкции могут увеличить объём работы агента. Поэтому в AGENTS.md оставлены команды, ограничения и ссылки на тематические разделы. ТЗ и результаты исследования читаются по задаче.
- При поиске достаточно получить пути и короткие фрагменты. Вывод установщика, сборки и тестов сокращаем до причины ошибки, пути и команды воспроизведения. Большие файлы анкеты загружаем выборочно.
- Одновременно допускаем два вспомогательных потока. Небольшие задачи выполняет основная сессия. Чтение и точечные проверки получает Luna, реализацию и сложное ревью — Sol. Ограничение на запись для исследователя задано инструкцией. Права наследуются от родительской сессии.
- Для проверки экономии сравнивать сходные задачи по входным токенам, числу вызовов инструментов и успешности проверок, включая работу субагентов. Фактическая экономия пока не измерена.

## Контекст и расход токенов

- [What You Should Know About Tokens, Context, and AI Cost - DEV Community](https://dev.to/edisonpappi/what-you-should-know-about-tokens-context-and-ai-cost-57b2)
- [What does Codex remember between sessions, and what does your team actually share? - DEV Community](https://dev.to/mindmux/what-does-codex-remember-between-sessions-and-what-does-your-team-actually-share-lh2)
- [First few days with Codex CLI - DEV Community](https://dev.to/amanhimself/first-few-days-with-codex-cli-3570)
- [How to Give Claude Code, Cursor, and Codex the Architecture Context They Need - DEV Community](https://dev.to/vladzoff/how-to-give-claude-code-cursor-and-codex-the-architecture-context-they-need-1hjo)
- [I Read OpenAI Codex's Source and Built My Workflow Around It - DEV Community](https://dev.to/ji_ai/i-read-openai-codexs-source-and-built-my-workflow-around-it-51mc)
- [Use AI Coding Agents Like a Pro: Fewer Tokens, Better Code - DEV Community](https://dev.to/papansarkar101/use-ai-coding-agents-like-a-pro-fewer-tokens-better-code-4j36)
- [How I Use Codex to Build Applications Without Losing Control - DEV Community](https://dev.to/eleonorarocchi/how-i-use-codex-to-build-applications-without-losing-control-18l7)
- [Practical Guide to OpenAI Codex CLI in 2026: AGENTS.md, Context Discipline & Multi-Provider Setup - DEV Community](https://dev.to/haoran_xv/practical-guide-to-openai-codex-cli-in-2026-agentsmd-context-discipline-multi-provider-setup-2nmb)
- [My LLM coding workflow going into 2026 | AddyOsmani.com](https://addyosmani.com/blog/ai-coding-workflow/)
- [Audit your Agent files | AddyOsmani.com](https://addyosmani.com/blog/audit-your-agent-files/?source=bokelianmeng.com)
- [How to Review AGENTS.md for GPT-6 Astra in Codex / Habr](https://habr.com/en/articles/1084676/)
- [Как экономить токены в Codex с помощью AGENTS.md и ripgrep (−12,4% кредитов на одной задаче) / Хабр](https://habr.com/ru/articles/1122800/)

## Файлы инструкций и настройки проекта

- [Awesome AGENTS.md for Any Agent and Any Stack - DEV Community](https://dev.to/khasky/awesome-agentsmd-for-any-agent-and-any-stack-1d90)
- [Codex CLIまとめ](https://zenn.dev/onionchief/articles/58aaf3ce56152b)
- [A Practical Guide to Migrating from Claude Code to Codex App](https://zenn.dev/minewo/articles/claude-code-to-codex-app-migration?locale=en)
- [Claude Code利用者がCodexを使い始めるときに最低限やっておきたい設定・コマンド比較まとめ #ClaudeCode - Qiita](https://qiita.com/C_HERO/items/270cff58c0367affba10)
- [Claude CodeとCodexの「指示書」を一元化したら、AI開発環境がすっきりした話 #ClaudeCode - Qiita](https://qiita.com/Noble_Laurel031212/items/33659459002f366b29f0)
- [CodexのSKILL.md入門 ─ ~/.codex/skills に全プロジェクト共通の『AI開発チーム』を作ってみる #SKILLS - Qiita](https://qiita.com/cherrygnb12120404/items/784a729063f65f07f76f)
- [CodexでAGENTS.mdがないときにCLAUDE.mdを読む設定を知った #ClaudeCode - Qiita](https://qiita.com/yuto0623/items/a2e1310a4708936563f0)
- [エージェントと開発する　第II部　第5章　実践編　エージェントへの指示ファイルの書き方 #GitHubCopilot - Qiita](https://qiita.com/spumoni/items/924b8fbca085bd59ab1d)
- [20万スター超のCLAUDE.mdに学ぶ、Codexを暴走させないAGENTS.md運用術 #codex - Qiita](https://qiita.com/TakanobuSano/items/35630b71f07b06bb2b35)
- [CodexAGENTS.mdについて #AI - Qiita](https://qiita.com/tanukitchen/items/19f9422d99b7a5e94961)
- [Lesson 15: AGENTS.md - giving agents project context | AddyOsmani.com](https://addyosmani.com/agents/15-agents-md/)
- [AGENTS.md outperforms skills in our agent evals - Vercel](https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals?trk=article-ssr-frontend-pulse_publishing-image-block)
- [Codex Next.js: Practical Guide for Coding Agents | AgentVera](https://agentvera.dev/en/blog/codex-for-nextjs/)
- [Evaluating AGENTS.md: Are Repository-Level Context Files Helpful for Coding Agents?](https://arxiv.org/abs/2602.11988)
- [Context engineering for IDEs: Agents.md & agent skills - LogRocket Blog](https://blog.logrocket.com/context-engineering-for-ides-agents-md-agent-skills)
- [Context Engineering for Coding Agents: Structure Your Repo](https://www.derar.dev/blog/context-engineering-coding-agents)
- [Почему AI‑агент забывает правила проекта между сессиями и как это исправить с помощью AGENTS.md / Хабр](https://habr.com/ru/companies/otus/articles/1101906/)
- [Ультимативный гид по Codex CLI: от первой установки до воркфлоу / Хабр](https://habr.com/ru/articles/1040296/)

## Делегирование и проверка результата

- [Mastering Codex Subagents: Maximizing Development Efficiency with Parallel Processing](https://zenn.dev/headwaters/articles/codex-subagents-parallel-workflow?locale=en)
- [Codexのエージェントオーケストレーションを試してみた : Codex Multi-Agent V2](https://zenn.dev/mm_ai/articles/codex-agent-orchestration)
- [Codexにもマルチエージェント機能が登場！](https://zenn.dev/aliyell/articles/66283c210f31f5)
- [Codex Subagent Wrote Files Despite "read-only" Setting: Holes Found by Aligning Config with Claude Code, and How to Fix Them](https://zenn.dev/yomitoka/articles/claude-code-codex-shared-config?locale=en)
- [CodexのサブエージェントにGPT-5.6 Lunaを指定したのに、実際はSolが動いていた件](https://zenn.dev/hayatosc/articles/codex-agent-issue)
- [Autonomous coding agents: A Codex example](https://martinfowler.com/articles/exploring-gen-ai/autonomous-agents-codex-example.html)
- [Your AI coding agents need a manager | AddyOsmani.com](https://addyosmani.com/blog/coding-agents-manager/?trk=article-ssr-frontend-pulse_little-text-block)
- [Long-running Agents | AddyOsmani.com](https://addyosmani.com/blog/long-running-agents/?trk=article-ssr-frontend-pulse_little-text-block)
- [Codex Subagents Explained: Build Your AI Coding Team / Habr](https://habr.com/en/articles/1054956/)
- [Harness engineering: как за год собрать фабрику из десятка конвейеров / Хабр](https://habr.com/ru/articles/1062822/)
