# ValueLens Repository Instructions

## Product and architecture

- ValueLens is a local-first, single-user Next.js investment-research application.
- Analyses must run through the user's authenticated `codex` or `claude` CLI. Do not add OpenAI/Anthropic SDKs, API-key flows, telemetry, cloud persistence, or browser-supplied executable paths/flags.
- Market price is the one exception to the no-external-data rule: `src/server/quotes.ts` may call keyless public quote endpoints so both CLIs report the same price. It must never require a key, must never throw, and must return `null` on any failure so the run degrades to CLI research.
- Model and thinking mode are selected in the browser but resolved through the allowlists in `src/lib/models.ts` and `src/lib/effort.ts`. Never pass a browser-supplied string straight into `providerArguments`.
- Keep runtime data under the gitignored `.data/` directory. Preserve isolated run workspaces, `shell: false`, constrained provider permissions, schema validation, and terminal-state protections.

## Localization and typography

- English (`en`) and Vietnamese (`vi`) are the only supported languages. Add interface copy to the typed dictionary in `src/lib/i18n.ts`; do not inline new user-facing strings.
- Keep the shared locale preference synchronized between `valuelens.locale` in `localStorage` and the `valuelens_locale` cookie. New analyses must persist their target language, and retries must preserve it.
- Provider prompts may translate narrative fields only. JSON keys, enum values, tickers, currencies, units, URLs, attachment names, provider identifiers, official company names, and source titles remain unchanged.
- Use Noto Sans for headings, controls, and narrative text, with both `latin` and `vietnamese` subsets. Use Fira Code only for tickers, numeric values, currencies, and technical diagnostics such as source IDs or CLI versions; never use it for Vietnamese narrative copy.

## UI implementation

- Build with shadcn/ui primitives, Tailwind semantic tokens, and Lucide icons. Do not use emoji as structural icons or invent unsupported financial visualizations.
- Preserve all analytical content through accessible progressive disclosure. Interactive targets must be at least 44×44 px, keyboard reachable, visibly focused, and meaningful without color alone.
- Keep layouts functional at 375, 768, 1024, and 1440 px, with enlarged text and no horizontal overflow. Long English and Vietnamese titles must wrap without overlapping icons, badges, headings, or controls.
- Use scoped GSAP/ScrollTrigger animations with cleanup. Respect `prefers-reduced-motion` and keep content readable before animation initializes.
- Follow `design-system/valuelens/MASTER.md` and its page overrides. Update the design-system documentation when typography or other durable visual rules change.

## Working practices

- Preserve unrelated user changes and use additive SQLite migrations for persisted schema changes.
- Use `rg` for search and `apply_patch` for hand edits. Do not use destructive Git or filesystem commands.
- Before delivery, run `corepack pnpm typecheck`, `corepack pnpm lint`, `corepack pnpm test`, `corepack pnpm test:e2e`, and `corepack pnpm build`.
