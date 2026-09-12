# RUYA

**Understand what your dreams are trying to tell you.**

RUYA is a private dream journal and interpretation workspace. It records dreams
by text or dictation, extracts the symbols, emotions, people, places and themes
inside them, retrieves relevant passages from a curated reference library, and
produces a structured, uncertainty-aware reading with citations.

Interpretations are presented as **perspectives for reflection — never
predictions, and never medical advice.** The application is built so that this
constraint is enforced in code, not just in copy: forbidden certainty language is
filtered, safety-critical language is routed to a support path, and the
intuition module reports prediction statistics exactly as recorded.

---

## Table of contents

- [What is implemented](#what-is-implemented)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Installation](#installation)
- [Environment variables](#environment-variables)
- [Database setup](#database-setup)
- [Migrations](#migrations)
- [Seed](#seed)
- [Development admin](#development-admin)
- [Running locally](#running-locally)
- [Building](#building)
- [Testing](#testing)
- [AI providers](#ai-providers)
- [Reference ingestion (RAG)](#reference-ingestion-rag)
- [Corpus import](#corpus-import)
- [Themes](#themes)
- [Home exploration artwork](#home-exploration-artwork)
- [Internationalisation and RTL](#internationalisation-and-rtl)
- [PWA and offline](#pwa-and-offline)
- [Security model](#security-model)
- [Admin panel](#admin-panel)
- [Deployment](#deployment)
- [Remaining external integrations](#remaining-external-integrations)

---

## What is implemented

**Product**

- Landing page, authentication (sign up, sign in, sign out, forgot/reset
  password, email verification), seven-screen onboarding
- Home is a discovery page, not a dashboard: one heading, one universal way in,
  and eight large image cards for the kinds of things people bring RUYA. Tapping
  a card opens the same universal input with a matching placeholder — the
  categories are invitations, never modes, and no per-category tool exists
- Dream interpretation flow with text entry, browser dictation, optional
  prompts, interpretation-style selection, local draft autosave and a
  progressive (non-numeric) generation state
- Structured interpretation output: summary, key symbols, emotions, overall
  reading, symbol-by-symbol cards, psychological/Jungian/traditional/symbolic
  perspectives, reflection questions, recurring connections and references
- Dream journal with filters (all / interpreted / journal only / recurring /
  favourites / date / emotion / symbol), pagination, dream detail with notes,
  related dreams, duplicate, export, favourite, delete
- Symbol explorer with search, categories, cross-tradition meanings, related
  symbols, and the dreamer's own occurrences (owner-only)
- Insights: recurring symbols, emotional patterns, themes over time, frequent
  people and places, dream calendar, frequency chart, category breakdown, and
  category↔emotion correlations clearly labelled as *your own data*, never as
  cause
- Intuition: intuition journal, prediction journal with audit trail and
  objective statistics, synchronicity journal, exercises, and an honest
  perspectives section
- Profile, appearance, privacy, data, subscription and settings screens
- Notifications centre with per-category preferences
- Share cards rendered to PNG on the client, with private dream text excluded
  unless explicitly opted in
- Installable PWA with an offline shell and local drafting

**Platform**

- 27 Prisma models, PostgreSQL, indexed
- Auth.js v5 with JWT sessions, bcrypt (cost 12), hashed single-use tokens
- AI provider abstraction (DeepSeek, OpenAI, Gemini) plus a fully deterministic
  local strategy that runs when no provider is configured
- Reference-based RAG: chunking, embedding, symbol/keyword candidate
  generation, blended ranking, citation attachment
- Analytics event abstraction that strips free text
- Durable rate limiting, admin audit logging, feature flags, admin-configurable
  quotas and settings
- 229 automated tests, including explicit user-isolation and admin-
  authorisation coverage

---

## Architecture

```
app/                    Next.js App Router routes (route groups)
  (marketing)/          /, /about, /privacy, /terms, /help
  (auth)/               /login, /register, /forgot-password, ...
  (app)/                authenticated product shell
  (admin)/admin/        administrator panel
  onboarding/           standalone onboarding flow
  api/                  route handlers (search, export, auth)
components/
  ui/                   design-system primitives (button, card, dialog, ...)
  layout/               navigation and page chrome
  brand/                the RUYA wordmark
  theme/                atmosphere layers and the theme bootstrap script
features/               feature-scoped components + server actions
  auth/ dreams/ interpretation/ insights/ intuition/ notifications/
  navigation/ onboarding/ search/ settings/ subscription/ symbols/
  theme/ i18n/ pwa/ admin/
services/               all business logic (never inside components)
  ai/ auth/ admin/ analytics/ dreams/ email/ insights/ interpretation/
  journal/ notifications/ predictions/ rag/ safety/ search/ security/
  symbols/ usage/ users/
db/                     Prisma client + ownership helpers
lib/                    env, i18n, theme, validation, utils
content/                locales, curated symbols, reference library packs
prisma/                 schema, migrations, seed
public/                 manifest, service worker, generated icons, card artwork
scripts/                icon generator, Home card artwork generator
tests/                  unit, integration and component suites
```

**Layering rules enforced throughout**

- React components never contain business logic. They call server actions in
  `features/*/actions.ts`, which call services in `services/*`.
- Services are the only place that touches Prisma.
- Every user-owned read includes `userId` in the `WHERE` clause. There is no
  code path that resolves an owner from client input.
- Files in `services/` are framework-agnostic except where they must read
  cookies or headers.

---

## Tech stack

| Concern | Choice |
| --- | --- |
| Framework | Next.js 15.5 (App Router, React 19, server components) |
| Language | TypeScript 5.9, strict, `noUncheckedIndexedAccess` |
| Styling | Tailwind CSS v4 with a semantic CSS-variable token layer |
| Components | Hand-built shadcn-style primitives on Radix UI |
| Database | PostgreSQL 16+ |
| ORM | Prisma 6 |
| Auth | Auth.js (NextAuth v5) — JWT sessions, Credentials provider |
| Validation | Zod 3 |
| Tests | Vitest 3 (+ Testing Library / jsdom for component tests) |
| Icons | lucide-react |

---

## Installation

Requires Node 20.9+ and a PostgreSQL server.

```bash
npm install
cp .env.example .env     # then fill in DATABASE_URL and AUTH_SECRET
```

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

---

## Environment variables

See `.env.example` for the full list with comments. The essentials:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `TEST_DATABASE_URL` | Separate database used by the test suite |
| `APP_URL` / `NEXT_PUBLIC_APP_URL` | Public origin, used in emails and metadata |
| `AUTH_SECRET` | Session signing secret (required, min 16 chars) |
| `AI_PROVIDER` | `deepseek` \| `openai` \| `gemini` \| `mock` |
| `AI_MODEL` | Default model id |
| `DEEPSEEK_API_KEY` / `OPENAI_API_KEY` / `GEMINI_API_KEY` | Provider credentials |
| `EMBEDDING_PROVIDER` | `openai` \| `gemini` \| `local` |
| `EMBEDDING_DIMENSIONS` | Vector size for the local embedder |
| `RAG_ENABLED`, `RAG_TOP_K`, `RAG_MAX_CONTEXT_CHARS` | Retrieval tuning |
| `ALLOW_DEV_SEED` | Enables the development admin and demo data |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | Production admin bootstrap |

**API keys are read only on the server.** `lib/env.ts` exposes only
`NEXT_PUBLIC_*` values to the browser; `lib/env.server.ts` is the server-only
module and is never imported by a client component.

`AI_PROVIDER=mock` (the default) means *no provider*. RUYA then uses its
deterministic local interpretation strategy, so the whole product — including
RAG — works offline with no credentials. This is also what the test suite uses.

---

## Database setup

```bash
# create the databases
createdb ruya
createdb ruya_test

# apply migrations
npm run db:generate
npm run db:migrate        # development (creates + applies)
npm run db:deploy         # production (applies existing migrations only)
```

If you use Docker:

```bash
docker run --name ruya-pg -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=ruya -p 5432:5432 -d postgres:16
docker exec ruya-pg createdb -U postgres ruya_test
```

---

## Migrations

```bash
npm run db:migrate -- --name add_something   # create + apply in development
npm run db:deploy                            # apply in production
npm run db:push                              # prototype only, no migration file
npm run db:studio                            # browse the data
npm run db:reset                             # drop, re-migrate and re-seed
```

The initial migration is `prisma/migrations/*_init`. A second migration adds
`DreamInterpretation.symbolReadings`, which stores the model's per-symbol
readings so result pages can render symbol cards with their own citations.

---

## Seed

```bash
npm run db:seed
```

Three tiers, deliberately separated:

1. **Reference data — always seeded.** 83 curated symbols with 110 meanings
   across traditions, 9 reference documents (28 embedded chunks), 8 feature
   flags and all default settings. This is content, not mock data.
2. **Development data — only when `NODE_ENV !== 'production'` *and*
   `ALLOW_DEV_SEED=true`.** The development admin plus three demo accounts with
   their own distinct dreams, interpretations, journal entries and predictions.
3. **Production admin — only from explicit variables.** When
   `NODE_ENV=production`, an administrator is created solely from
   `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`, and the password must be at least
   12 characters. The development credentials are never used in production.

Demo accounts (development only, password `demo-password-1`):
`amira@example.com` (Arabic, PLUS), `camille@example.com` (French, FREE),
`jonas@example.com` (English, FREE).

---

## Development admin

For **local development and testing only**:

| Email | Password | Role |
| --- | --- | --- |
| `walid@gmail.com` | `123456` | `ADMIN` |

- Seeded by `prisma/seed.ts`, with the password hashed by bcrypt (cost 12).
- The password never appears in frontend code.
- It is **never** seeded in production. In production the seed requires
  `SEED_ADMIN_EMAIL` and a `SEED_ADMIN_PASSWORD` of at least 12 characters, and
  refuses to run otherwise.
- Admin sign-in uses the normal `/login` page. There is no separate admin
  branding. After authentication, `/admin` becomes available.

> ⚠️ **This is a development-only account with a weak password. Never enable
> `ALLOW_DEV_SEED` in production, and never reuse these credentials anywhere.**

---

## Running locally

```bash
npm run dev            # http://localhost:3000
```

Useful scripts:

```bash
npm run lint           # ESLint (flat config, next/core-web-vitals + TS rules)
npm run typecheck      # tsc --noEmit
npm run test           # Vitest (unit + integration + component)
npm run test:watch
npm run build          # production build
npm run verify         # lint && typecheck && test && build
```

### First-run walkthrough

1. Open `/` → landing page (adapts to your local time)
2. `Create account` → `/register`
3. Onboarding (7 screens) → `Interpret my first dream`
4. `/interpret` → describe a dream → `Interpret dream`
5. Structured result on `/dreams/<id>`
6. `/symbols` → open a detected symbol
7. `/insights` → patterns, or a designed empty state if there is not enough data
8. `/profile` → `/settings`
9. Sign in as the development admin → `/admin` → Overview, Users, References,
   Symbols, AI usage, Settings

---

## Building

```bash
npm run build
npm run start
```

Verified output: 50 routes build cleanly, shared first-load JS 103 kB, with
admin pages lazily split.

---

## Testing

```bash
npm run test
```

- `tests/setup/global-setup.ts` applies migrations to `TEST_DATABASE_URL` before
  the suite runs.
- `tests/setup/env.ts` refuses to run if `DATABASE_URL` does not look like a test
  database.
- Integration suites run against a **real PostgreSQL database** and truncate
  between suites; they never touch development data.

**229 tests across 9 files**, covering:

| Area | File |
| --- | --- |
| Time-theme boundaries, scheduler, greeting | `tests/unit/theme.test.ts` |
| AI response schema, coercion, safety-language filtering, prompt construction | `tests/unit/interpretation-schema.test.ts` |
| Symbol extraction (EN/FR/AR), taxonomy, safety detection | `tests/unit/symbol-extraction.test.ts` |
| Locale key parity, RTL, translator, embeddings, chunking | `tests/unit/i18n-and-retrieval.test.ts` |
| Registration, hashing, tokens, reset, suspension, schema validation | `tests/integration/auth.test.ts` |
| **User isolation** across dreams, journal, predictions, insights, notifications, exports, and forged ids in server actions | `tests/integration/user-isolation.test.ts` |
| RAG retrieval, the interpretation pipeline, usage limits, subscription permissions, insights | `tests/integration/interpretation-and-usage.test.ts` |
| Admin authorisation, audit logging, audited content access, dashboards, deletion, rate limiting | `tests/integration/admin.test.ts` |
| Mobile navigation and RTL rendering | `tests/components/navigation-and-rtl.test.tsx` |

The critical guarantee is stated directly as a test: *User A can never retrieve
User B's dream, by URL or by API parameter.*

---

## AI providers

`services/ai/types.ts` defines the transport-level `AIProvider` interface
(`complete`, `embed`, `isConfigured`, `rates`). Adapters live in
`services/ai/providers.ts` (OpenAI-compatible, used for both OpenAI and
DeepSeek) and `services/ai/providers-gemini.ts`.

```env
AI_PROVIDER=deepseek
AI_MODEL=deepseek-chat
DEEPSEEK_API_KEY=sk-...
```

**Two interpretation strategies**, selected at runtime in
`services/interpretation/service.ts`:

1. **Model strategy** — builds the prompt from extracted entities plus retrieved
   passages, calls the provider, parses the JSON response and validates it
   against the Zod schema. The response is then passed through a
   certainty-language filter.
2. **Local strategy** (`services/interpretation/heuristic.ts`) — deterministic
   synthesis from exactly the same inputs. It runs when no provider is
   configured, when the provider errors, and when schema validation fails.

Either way the result is validated, softened, stored, and cited. Every model call
is recorded in `AIRequest` with tokens, latency, status and estimated cost, which
is what `/admin/ai` reports.

**Embeddings** default to `local`: a dependency-free, deterministic hashing
embedder (word unigrams + character trigrams, L2-normalised). It is a lexical
model, not a semantic one — that limitation is documented and tested. Point
`EMBEDDING_PROVIDER` at OpenAI or Gemini for production-quality vectors; the
storage format and retrieval code are unchanged.

### Swapping in pgvector

`ReferenceChunk.embedding` is a `Float[]`, and cosine similarity is computed in
`services/rag/retrieval.ts`. To move to pgvector: enable the extension, change
the column to `vector(n)`, and replace the scoring step with an `ORDER BY
embedding <=> $1` query. Nothing else changes.

---

## Reference ingestion (RAG)

Pipeline (`services/rag/`):

1. **Normalise** the dream, then **extract** entities
   (`services/symbols/extractor.ts`)
2. **Identify themes** from a multilingual lexicon plus symbol categories
3. **Build retrieval queries** from symbols, themes and emotions
4. **Generate candidates** with a bounded SQL query keyed on `symbolSlugs` and
   `keywords` (both GIN-indexed)
5. **Rank** by a blend of vector similarity, lexical overlap and symbol
   agreement, plus three small biases (see *Ranking* below)
6. **Enforce diversity** — at most two passages per document
7. **Send only the surviving evidence** to the model, numbered
8. **Generate** the structured interpretation
9. **Attach citations** (`ReferenceCitation`) with title, author, tradition,
   chapter, section and source
10. **Store** the interpretation

### Ranking

The base weights are `0.5 × vector + 0.27 × lexical + 0.23 × symbol overlap`,
with a `+0.08` tradition bias from the chosen style and a `+0.06` bias toward
categories that suit the detected topic. Three details matter more than the
weights themselves:

- **Candidate generation fetches symbol matches first**, then tops up with
  keyword matches. A dream's terms include ordinary words ("dream", "water"), so
  a keyword-only query can select thousands of chunks; truncating that by
  insertion order used to drop the passages that actually answered the question.
- **A chunk with no vector is ranked on the signals it has**, with the vector
  weight redistributed to lexical and symbol. Without this, a freshly imported
  book would always lose to an older document that happened to be embedded,
  which would look like a relevance judgement but would only be an artefact of
  import order.
- **Lexical scoring is query *coverage*, not Jaccard overlap.** A retrieval-sized
  passage holds several hundred distinct terms, so a passage that answers the
  question exactly scores a few thousandths under Jaccard. Coverage asks how
  much of what was asked appears in the passage.

A chunk whose own chapter or section names one of the dream's symbols gets a
`+0.12` boost: symbol overlap saturates at one mention, so without this a novel
that happens to mention a wedding would rank level with a dictionary entry *about*
weddings.

### Corpus import

Bulk reference material is ingested by a dedicated pipeline
(`services/references/`) rather than pasted into the admin form:

```
npm run references:import -- "C:\path\to\folder-of-txt"
npm run references:import -- --dry-run          # analyse, write nothing
npm run references:reindex                      # compute missing embeddings
npm run references:verify                       # sample retrieval checks
```

`references:import` discovers `.txt` files, strips Project Gutenberg wrapper and
transcriber apparatus, cleans the text, detects language, classifies the
document, deduplicates, chunks it along the book's own chapter and section
structure, stores the chunks and reports. Every stage is deterministic: the same
input produces the same output.

- **Nothing is invented.** Metadata comes from the file's own header or stays
  null. A publication year is only recorded when the book states one; the
  Gutenberg *release* date is never used as one.
- **Nothing is faked.** With no embedding provider configured, chunks are stored
  with their vector state marked `PENDING`. Placeholder vectors would produce
  confident-looking similarity scores computed from nothing.
- **Sources stay in their own language.** Nothing is translated at ingest time.

Generated artifacts live in `data/references/`: `raw-manifest.json`,
`metadata/<slug>.json`, `cleaned/<slug>.txt` and `reports/validation-report.md`.
The cleaned text is gitignored because it is derivable from sources that already
exist; the manifest, metadata and reports are committed.

The first batch (16 Project Gutenberg books, ~7.5 M characters) produced 3,679
chunks averaging ~600 tokens across three languages. Three files were classified
`literary_only` and are held in the library but excluded from retrieval.

### Licensing

`content/references/` contains **original summaries written for RUYA**, marked
`ORIGINAL_SUMMARY`. No copyrighted text is reproduced. The model supports
`PUBLIC_DOMAIN`, `LICENSED`, `CREATIVE_COMMONS`, `ORIGINAL_SUMMARY` and
`CURATED_EXCERPT`, and `/admin/references` states which may be ingested.

To add a single document: create it in `/admin/references`, paste or upload the
text, and press process. Processing states are visible and honest:
`Discovered → Cleaning → Classified → Chunked → Indexed → Awaiting embeddings →
Ready` (or `Failed`, with the error shown and a re-index button). Embedding state
is tracked separately from processing state, because a document can be fully
chunked and searchable while its vectors are still outstanding.

**`ragEnabled` is the existing `enabled` column.** It already gated retrieval —
`retrievePassages` filters on it — so it is kept as the single source of truth
rather than adding a second flag that could disagree with it.

---

## Themes

RUYA has **two appearances**, Light and Dark — not a light mode bolted onto a
dark product, but two lighting conditions applied to one design system.
Typography, spacing, layout, component shapes and brand hierarchy are identical
across both. There is no automatic, scheduled or time-of-day switching: the
reader chooses, and RUYA stays there.

**Core logic** (`lib/theme/`, framework-free and unit-tested):

```ts
THEME_MODES            // ['light', 'dark']
DEFAULT_THEME_MODE     // 'light' — RUYA's canonical appearance
FALLBACK_THEME_MODE    // used before a preference is known, or if storage fails
isThemeMode(value)     // narrows unknown → ThemeMode
```

**Design tokens.** Components never check which appearance is active. They
consume semantic variables only — `--ruya-background`, `--ruya-surface`,
`--ruya-surface-elevated`, `--ruya-text`, `--ruya-text-muted`,
`--ruya-border`, `--ruya-accent`, `--ruya-accent-soft`, `--ruya-shadow`,
`--ruya-overlay` and friends — mapped into Tailwind utilities
(`bg-surface`, `text-muted`, `border-border`, …) in `app/globals.css`.
There are exactly two token blocks, one per appearance, and no hardcoded colours
anywhere else. A test asserts both blocks define the same token names, because a
token present in one and missing from the other is the classic cause of a control
rendering in the wrong colour after a switch.

**Contrast is tested, not eyeballed.** `tests/unit/theme-contrast.test.ts`
computes the WCAG ratio for every surface/label pairing the components actually
render — buttons, chips, badges, links, meta text, the active navigation item —
in both appearances, and fails below AA.

**Transition.** Two stacked gradient layers cross-fade. Only opacity changes,
which the compositor handles without repainting. A single
`ruya-theme-transition` class is applied to `<html>` for ~900 ms around an
actual change, so hover and press feedback are never hijacked. Under
`prefers-reduced-motion` the change is effectively instant and other animation
is suppressed.

**No flash, no hydration mismatch.** An inline, render-blocking bootstrap script
in `<head>` (`lib/theme/bootstrap.ts`) reads the stored mode and writes
`data-theme`, `data-theme-preference`, `color-scheme` and the
`theme-color` meta tag before the first paint, so the reader never sees a flash
of the wrong appearance. The same script applies the stored locale's `lang` and
`dir`, so an Arabic reader never sees a flash of left-to-right layout either.
`<html>` is marked `suppressHydrationWarning`.

**Preference.** Profile → Appearance offers Light and Dark. The choice is written
to `localStorage` first — so it applies instantly, on the very next frame, and
works offline — and synced to the account afterwards. The local value wins on the
device; the account value is only adopted when the device has none.

**Legacy values.** The account enum in Postgres still carries the retired
time-of-day values (`AUTOMATIC`, `DAWN`, `DAY`, `DUSK`, `NIGHT`) rather
than being migrated destructively: `NIGHT` maps to dark and everything else to
light, and new writes are `DAY`/`NIGHT`. A device still holding the old
`ruya.theme-preference` key is migrated once on first load and the key removed.

---

## Home exploration artwork

The eight Home cards are illustrated by `scripts/generate-explore-art.mjs`, which
draws each one as SVG (midnight gradient, a warm gold light source, a seeded star
field, gold line art for the motif, vignette, then composited film grain) and
encodes it to WebP through `sharp`. The set is deterministic: re-running the
script reproduces identical files.

**Provenance and licence.** The artwork is **generated in this repository**, so it
carries no third-party licence, no attribution requirement and no share-alike
obligation — nothing needs to be credited and nothing restricts commercial use.
That was a deliberate choice rather than a shortcut:

- The CC0 / public-domain pool is mostly snapshots — a dog in a living room for
  *Fortune telling*, a dead bird for *Clairvoyance*, a cartoon moon for
  *Dream interpretation*.
- Wikimedia Commons returns clinical ophthalmology macros for "eye" and material
  under CC BY-SA, which would add attribution and share-alike obligations.
- The Unsplash and Pexels APIs reject unauthenticated requests, and their sites
  block scraping, so no permissively licensed photograph could be fetched and
  bundled legitimately.

Generated art also keeps all eight cards tonally consistent — mixed stock
photography reads as a patchwork and makes a product look cheaper, not more
premium — and holds the whole set to ~117 KB.

**Swapping in photography later.** Artwork is data, not markup. Point an entry's
`image.src` in `features/reading/examples.ts` at a real photograph and nothing
else changes; the card is `next/image` with `fill` and a `sizes` hint, so any
landscape image at 1200px or wider is optimised automatically. The only caveat is
that a replacement should be dark enough for the gold arrow button to sit on it.

---

## Internationalisation and RTL

- Locales: `en`, `fr`, `ar` — `content/locales/*.json`, ~230 keys each.
- A unit test asserts that all three locales expose **exactly the same key set**
  and contain no empty strings, so a missing translation fails CI.
- `lib/i18n/` holds the locale-independent logic; `lib/i18n/server.ts` resolves
  the locale from a cookie; `features/i18n/i18n-provider.tsx` supplies the
  translator to client components.
- Arabic renders fully right-to-left. The bootstrap script sets `dir="rtl"`
  before first paint, so there is no flash of left-to-right layout, and route
  group layouts set `dir` on the shell as well.
- The UI uses CSS logical properties throughout (`ms-*`, `me-*`, `ps-*`, `pe-*`,
  `start-*`, `end-*`), so RTL needs no separate stylesheet.
- Adding a language means adding one JSON file with the same key set, one entry
  in `lib/i18n/config.ts`, and one line in the onboarding picker.

---

## PWA and offline

- `public/manifest.webmanifest` with `any` and `maskable` icons, shortcuts, and
  standalone display.
- Icons are **generated**, not hand-drawn: `scripts/generate-icons.mjs`
  rasterises the "R" monogram with analytic coverage and encodes PNGs by hand
  (IHDR/IDAT/IEND + CRC32), with no image dependency.
- `public/sw.js` caches the static shell and precaches `/offline`. It
  deliberately **never caches** `/api/*`, `/dreams`, `/insights`, `/profile`,
  `/settings`, `/notifications`, `/interpret` or `/admin` — private data is
  never written to a shared cache.
- The worker is registered in production only (`features/pwa/`).
- **Cloud interpretation genuinely requires a connection, and RUYA says so.**
  Offline users keep drafting: unfinished dreams autosave to `localStorage` and
  are restored with *Continue writing* / *Discard draft*.
- `theme-color` follows the active atmosphere so the installed app has no bright
  strip over the Night theme. Platform limitations (the static splash colour in
  the manifest) are accepted and documented rather than worked around with
  hacks.

---

## Security model

- **Password hashing** — bcrypt, cost 12. Hashes never leave the server;
  `SAFE_USER_SELECT` in `services/auth/session.ts` is the only user projection
  used by the app, and a test asserts it contains no `passwordHash`.
- **Sessions** — Auth.js JWT, `httpOnly`, `sameSite=lax`, 30-day maximum, with a
  per-request age refresh. "Keep me signed in" rewrites the cookie's persistence.
- **CSRF** — Auth.js protects its own endpoints; application mutations use
  Next.js server actions, which are origin-checked.
- **Route protection** — `middleware.ts` runs the database-free edge
  configuration for fast redirects, and every server component and API route
  re-checks identity itself. Middleware is never the only guard.
- **Ownership** — every user-scoped query includes `userId`. Writes use
  `updateMany`/`deleteMany` with a `userId` filter, so a forged id mutates zero
  rows. This is covered by tests that call server actions with another account's
  dream id.
- **Rate limiting** — durable, PostgreSQL-backed fixed windows, so limits hold
  across instances. Credential stuffing is throttled per email *and* per IP.
- **Tokens** — password reset and email verification tokens are single-use,
  stored only as SHA-256 digests, and issuing a new one invalidates the previous.
- **Input validation** — Zod schemas run in the browser *and* on the server.
  No AI output is persisted before passing schema validation.
- **Headers** — CSP, HSTS (production), `X-Content-Type-Options`,
  `X-Frame-Options`, `Referrer-Policy` and a restricted `Permissions-Policy`
  (microphone allowed for dictation, geolocation denied) in `next.config.ts`.
- **Audit logging** — every privileged administrator action is recorded with
  actor, target, metadata, IP and user agent. Reading a private dream's text
  requires a typed reason, is logged *before* the content is returned, and is
  unavailable to non-administrators.
- **Data controls** — delete one dream, delete interpretations, clear AI memory,
  export everything, delete the account (which cascades, and anonymises analytics
  events rather than deleting them, so aggregate counts stay correct).

---

## Admin panel

`/admin`, restricted to the `ADMIN` role by middleware *and* by `requireAdmin()`
in the layout.

Overview · Users · Dreams · AI · References · Symbols · Subscriptions · Content ·
Reports · Analytics · Settings · System

- **Overview** — total and active users, registrations, dreams, interpretations,
  AI requests, tokens, estimated cost, retention (day 1/7/30), top symbols and
  top interpretation styles.
- **Users** — search, filter by tier/status/role, pagination, per-user counts,
  suspend/unsuspend, change tier, promote/demote. Private dream text is not shown
  by default; the audited content dialog requires a reason and an explicit
  acknowledgement.
- **Dreams / Analytics** — aggregate only. Most common symbols and emotions,
  categories, style preferences, average length, dreams per day. Individual dream
  text is never rendered.
- **AI** — per provider/model requests, input/output/cached tokens, average
  latency, errors and estimated cost, plus the effective configuration. API keys
  are never exposed to the client.
- **References** — add, edit metadata, enable/disable, paste or upload text,
  process/index, view chunks, re-index, delete, and view retrieval statistics.
- **Symbols** — create, edit, aliases, categories, meanings, merge duplicates,
  delete.
- **Settings** — free and Plus interpretation quotas, AI model and temperature,
  retrieval chunk count, maximum context, rate limits, maintenance mode,
  registration, supported languages, and feature flags.

---

## Deployment

1. Provision PostgreSQL and set `DATABASE_URL`.
2. `npm ci && npx prisma migrate deploy`
3. Set the environment variables from `.env.example`, with `NODE_ENV=production`
   and **`ALLOW_DEV_SEED=false`**.
4. Create the production administrator: set a strong `SEED_ADMIN_EMAIL` and
   `SEED_ADMIN_PASSWORD` (≥ 12 characters) and run `npm run db:seed`, or promote
   a user from `/admin/users` after signing in.
5. `npm run build && npm run start`

The reference data tier of the seed is safe to run in production and is
idempotent. The development tier refuses to run there.

Any Node host works (Vercel, Fly, Render, a container). The service worker
requires HTTPS in production.

---

## Remaining external integrations

These are the boundaries the application is built up to and deliberately stops
at. None of them blocks local use.

| Integration | Status |
| --- | --- |
| **Production AI credentials** | Adapters for DeepSeek, OpenAI and Gemini are complete and exercised by the same code path as the local strategy. Add a key to switch. |
| **Email delivery** | `services/email/service.ts` defines the transport, and every flow sends through it. In development links are printed to the server log and flows are fully completable. Wiring SMTP (or a provider SDK) is a single implementation of `EmailTransport`. |
| **Payments** | Plans, quotas, `Subscription`, `UsageRecord` and the upgrade surface all exist, and quotas are admin-configurable. No payment provider is connected, and `/profile/subscription` says so plainly instead of showing a dead button that pretends otherwise. |
| **Web Push** | Preferences, the `pushSubscription` field, the service worker's `push`/`notificationclick` handlers, and `findDueReminders()` all exist. Delivery needs VAPID keys and a scheduler calling that selector. |
| **Scheduled jobs** | Weekly insights and dream reminders need a cron invoking `findDueReminders()` / a weekly-insight job. The queries are written. |
| **Reference library text** | The pipeline, licensing metadata and admin tooling are complete; the shipped library is original summary material. Real public-domain or licensed books plug straight in. |
| **pgvector** | Documented drop-in upgrade path above. |
| **Object storage** | Reference uploads reference a `filePath` and `mimeType`; a storage backend (S3/R2) is not connected, so text is pasted or uploaded through the form instead. |
| **Content reports** | `/admin/reports` exists and is honest about there being no report model or submission UI yet. |

---

## Licence and content notice

The RUYA application code is provided as-is for the project. The curated symbol
taxonomy and reference library in `content/` are original prose written for
RUYA; no copyrighted source text is reproduced. Any material added through
`/admin/references` must be public domain, licensed, Creative Commons, or an
original summary, and must be labelled as such.
