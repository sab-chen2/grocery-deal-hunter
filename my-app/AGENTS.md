# GroceryHunter — AI Development Guidelines

## Project Context

GroceryHunter helps users minimize grocery expenses by comparing prices and generating actionable shopping plans across nearby stores.

## Documentation

- `docs/USER_WORKFLOW.md`: Product and UI/UX requirements.
- `docs/SYSTEM_DESIGN.md`: Technical architecture and business logic.
- `docs/IMPLEMENTATION_PLAN.md`: Active development missions.
- `docs/ROADMAP.md`: Future development goals.

## Development Rules

- Read relevant documentation before implementing a mission.
- Inspect existing code before proposing changes.
- Implement only the explicitly assigned mission.
- Do not automatically proceed to the next mission.
- Preserve existing working functionality.
- Reuse existing components, utilities, and business logic.
- Avoid unnecessary dependencies and architectural changes.
- Do not modify the database schema without justification and approval.
- Do not implement future roadmap features prematurely.
- Calculate monetary values using integer cents.
- Never treat client-supplied prices as authoritative.
- Clearly distinguish mock data from real data.

## Context and Token Efficiency

- Read only documentation sections relevant to the assigned mission.
- Do not repeatedly read entire documentation files unless necessary.
- Inspect targeted source files rather than scanning the entire repository.
- Exclude node_modules, generated Prisma files, build artifacts, and lockfiles from broad inspection unless directly relevant.
- Limit terminal output to relevant errors and concise summaries.
- Avoid repeating successful verification steps unless subsequent changes invalidate the results.
- Prefer targeted tests during development and run the required full verification before completing a mission.
- Avoid unrelated refactoring and unnecessary architectural analysis.
- Update only documentation affected by the current mission.
- Keep implementation plans and completion reports concise.
- Prioritize correctness over token savings when additional investigation is necessary.

## Session Handoff Protocol

At the end of a development session, create or update docs/HANDOFF.md.

The handoff must include:

- Current mission and completion status.
- Changes implemented during the session.
- Important architectural decisions.
- Latest verification results.
- Unresolved bugs, blockers, and limitations.
- Environment or migration requirements.
- Current Git branch and working-tree status.
- Exact next actions.

Keep the handoff concise and factual. Prefer fewer than 150 lines.

Replace outdated information rather than accumulating a chronological session history.

Do not duplicate detailed architecture or implementation requirements already documented elsewhere.

Never include credentials, API keys, database connection strings, or other secrets.

At the beginning of a new session:

1. Read AGENTS.md.
2. Read docs/HANDOFF.md.
3. Verify the actual repository state.
4. Read the relevant mission section in IMPLEMENTATION_PLAN.md.
5. Load additional context only when necessary.

Do not treat handoff claims as verified if they conflict with the current repository state.

## Mission Execution Process

1. Inspect relevant files.
2. Identify existing functionality and dependencies.
3. Explain the proposed implementation approach.
4. Implement the assigned mission.
5. Run relevant tests, linting, and type checks.
6. Verify acceptance criteria.
7. Update the implementation plan with verified progress.
8. Stop and wait for the next mission.

## Verification Requirements

- Use the Node.js version in `.node-version` and npm with the committed `package-lock.json`. Install with `npm ci` on clean checkouts.
- From `my-app`, run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` for implementation missions. On PowerShell, use `npm.cmd` if script execution policy blocks `npm`.
- `typecheck` generates Next.js route types before running TypeScript; do not rely on a previous local build or committed `.next` output.
- Keep relevant regression tests executable. Do not skip tests, broaden generated-file lint exclusions, or weaken application rules to obtain a passing result.
- CI is `.github/workflows/ci.yml` at the repository root. It verifies pushes and pull requests with a disposable PostgreSQL service, migrations and test-only environment values; no deployment, production secrets or real grocery APIs.
- Keep `npm run test:frontend` independent of live databases and grocery providers. `npm run test:auth` includes database integration tests and requires a migrated, isolated test database plus test-only RATE_LIMIT_SECRET and APP_ORIGIN. Never run it against the configured application, shared or production database. Document any additional live-service verification separately.
- Record exact checks and failures. Distinguish local verification from a hosted GitHub run; report network-dependent build failures (including existing Google Fonts downloads) rather than claiming success.
- Preserve unrelated working-tree changes. Documentation-only missions may use focused documentation checks and explain why runtime checks were not repeated.

## Completion Report

Report the following after each mission:

- Modified files.
- Completed functionality.
- Architectural decisions.
- Tests performed and their results.
- Remaining issues or blockers.
- Suggested Git commit message.

Do not mark a mission as completed if its acceptance criteria have not been verified.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
