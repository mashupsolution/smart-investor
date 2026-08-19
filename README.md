# ValueLens

ValueLens is a local-first investment research dashboard. It launches an authenticated Codex or Claude CLI process, asks for a source-backed Buffett-style report, validates the result, and stores it locally for visualization.

It does **not** use the OpenAI API, Anthropic API, API keys, cloud storage, authentication, or telemetry. The one outbound call it makes is to keyless public quote endpoints (VNDirect for Vietnamese listings, Yahoo Finance otherwise) to fix the market price before the CLI runs, so both providers price the same company identically.

## How it helps an investor

```mermaid
flowchart TD
    A["Ticker, notes, filings you upload"] --> B["ValueLens resolves the market price<br/>VNDirect · Yahoo · keyless, no account"]
    B --> C{"Quote verified?"}
    C -- "Yes" --> D["Price and trade date pinned into the prompt"]
    C -- "No" --> E["CLI must research a quote<br/>dated within 5 days"]
    D --> F["Your authenticated CLI researches<br/>filings, IR material, press, your attachments"]
    E --> F
    F --> G["Buffett-style method:<br/>circle of competence · moat · management<br/>financial quality · bear/base/bull value"]
    G --> H{"Passes the report contract?"}
    H -- "No" --> I["One repair attempt<br/>same provider, same verified price"]
    I --> H
    H -- "Yes" --> J["Verified price re-applied<br/>margin of safety recomputed by ValueLens"]
    J --> K["Decision-ready report<br/>BUY · WATCH · HOLD · AVOID · SELL"]
    K --> L["Every claim links to its source<br/>stale or unverified prices are flagged"]
    L --> M["Stored locally, comparable across runs<br/>same price whichever CLI you pick"]
```

The point of the design is that the *judgement* is the model's, but the *market price*, the *margin-of-safety arithmetic*, and the *report structure* are the application's. That is what makes two runs comparable, and what stops an optimistic thesis from resting on a two-week-old price.

## Screenshots

| New Analysis | New Analysis (Vietnamese) |
| :---: | :---: |
| ![New Analysis](screenshots/analyse-new.png) | ![New Analysis (Vietnamese)](screenshots/analyse-new-vi.png) |
| **Analysis Detail** | **Analysis Detail (Vietnamese)** |
| ![Analysis Detail](screenshots/detail-analyse.png) | ![Analysis Detail (Vietnamese)](screenshots/detail-analyse-vi.png) |

## Requirements

- Node.js 20.9 or newer
- pnpm 10
- At least one authenticated CLI:
  - `codex`
  - `claude`

Both CLIs are detected from the server process `PATH`. Optional absolute overrides are documented in `.env.example`.

## Run locally

```bash
corepack pnpm install
corepack pnpm dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

For a production-mode local server:

```bash
corepack pnpm build
corepack pnpm start
```

The scripts bind to `127.0.0.1`, not all network interfaces.

## Data and safety model

- SQLite data, uploads, extracted PDF text, schemas, and provider diagnostics live under `.data/` and are ignored by Git.
- Each analysis gets an isolated run directory.
- Child processes use `shell: false`; prompts are sent over stdin.
- Codex runs with an ephemeral session and read-only sandbox.
- Claude is limited to read, file-discovery, and web-research tools. Bash and editing tools are omitted.
- Browser input cannot supply executable paths or CLI arguments. Model and thinking mode are chosen from a fixed allowlist, so only strings defined in the source can reach the process arguments.
- Provider logs remain local and are not presented as model reasoning.
- A report must pass the project-owned Zod/JSON Schema contract. One same-provider repair attempt is allowed.
- The market price is resolved by ValueLens from a keyless public quote endpoint, pinned into the prompt, and re-applied after validation. The margin of safety is then recomputed deterministically.
- When no quote can be verified, the CLI must research one dated within five days; otherwise the price is reported as unverified and flagged in the UI.
- Other public facts must come from CLI-accessible research or attachments. Missing values stay missing.

Deleting an analysis permanently removes its report and local run directory after confirmation.

## Supported inputs

- Ticker and optional company name
- Model, chosen per provider, or the provider default already configured in your CLI
- Thinking mode: Standard, Deep (default), or Maximum, mapped onto `claude --effort` and `codex -c model_reasoning_effort`
- English or Vietnamese report language; the shared browser preference also localizes the interface
- Optional notes, up to 10,000 characters
- Up to ten PDF, TXT, Markdown, or CSV files
- Maximum 25 MB per attachment

PDFs are converted to page-labelled text before the CLI run. Original files are retained alongside extracted text.

## Commands

```bash
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm test
corepack pnpm build
corepack pnpm test:e2e
```

Playwright browsers must be installed before running the end-to-end suite.

## Design system

The project-local UI/UX Pro Max skill is under `.agents/skills/ui-ux-pro-max`. Its generated source of truth is `design-system/valuelens/MASTER.md`, with dashboard-specific rules in `design-system/valuelens/pages/dashboard.md`.

The generated system is applied with two deliberate readability overrides:

- Noto Sans is self-hosted by `next/font` with Latin and Vietnamese subsets for interface and narrative text; Fira Code is reserved for tickers, financial values, and diagnostics.
- Neutral slate is used for body text instead of making all foreground copy blue.

## MVP boundaries

Included: provider readiness, analysis intake, file extraction, live stages over SSE, cancellation, validation and repair, report dashboard, full thesis, sources, history, retry, and deletion.

Deferred: comparison, sharing, export, Three.js, scheduled refresh, cloud hosting, authentication, and multi-user isolation.
