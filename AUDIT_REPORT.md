# FileSn4p Repository Audit Report

**Branch:** `chore/repo-audit-and-cleanup`  
**Audit Date:** December 22, 2026  
**Live Deployment:** `https://filesn4p.vercel.app`  
**Auditor:** Senior Software Architect & DevOps Engineer (Automated Audit)

---

## 1. Executive Summary

FileSn4p is an end-to-end encrypted, short-lived file and clipboard sharing application deployed on **Vercel**. The repository was carrying a mixed root directory containing both the active **Next.js 16** production application and a legacy **Flask/Python** implementation, alongside leftover runtime artifacts (`secure_vault.sqlite3`), backup files (`style.css.bak`), and an unreferenced raw image PNG.

During this audit, the repository was cleaned, scanned line-by-line for leaked/hardcoded secrets, and reorganized into a strict layered **`src/` architecture** (`src/app`, `src/app/api`, `src/frontend`, `src/backend`, `src/shared`) on branch `chore/repo-audit-and-cleanup`—without altering core business logic or breaking Vercel/Docker deployments.

### Tech Stack Detected
- **Production Runtime (Vercel):** Next.js `16.2.4` (App Router, Turbopack), React `19.2.1`, TypeScript `5.9.3`, Node.js `>=22.0.0`
- **State & Storage:** Upstash Redis (`@upstash/redis` `1.37.0`), Vercel Blob (`@vercel/blob` `2.3.3`)
- **UI & Motion:** `framer-motion` `12.38.0`, `lucide-react` `0.554.0`, custom CSS (`src/app/globals.css`)
- **Legacy / Fallback Runtime (Archived under `legacy/flask/`):** Python `3.12.3`, Flask `3.0.3`, Gunicorn `22.0.0`, SQLite, `cryptography` `44.0.1`
- **CI/CD:** GitHub Actions (`.github/workflows/security-ci.yml`), Vercel (`vercel.json`)

### Build, Lint, Type-Check & Live Status
| Check | Result | Notes |
| --- | --- | --- |
| **TypeScript (`npm run typecheck`)** | ✅ **Pass** | Exit code `0` (`tsc --noEmit`) |
| **Production Build (`npm run build`)** | ✅ **Pass** | Exit code `0` (Turbopack compiled in `4.5s`, TS in `7.9s`, all 10 API routes built from `src/app/`) |
| **ESLint (`npm run lint`)** | ❌ **Fail** | Pre-existing: `2` errors (`@typescript-eslint/no-explicit-any`), `1` warning (`@typescript-eslint/no-unused-vars`) in `src/frontend/components/SecureShareApp.tsx` |
| **Python Syntax (`py_compile`)** | ✅ **Pass** | Exit code `0` for `legacy/flask/{app,wsgi,crypto_utils}.py` |
| **Secret & History Scan** | ✅ **Pass** | `0` real secrets found across all 51 tracked files, full git history, and 6 local `.log` files |
| **Dependency Audit (`npm audit`)** | ⚠️ **Not Completed** | Timed out/stalled in this environment; must be re-run in CI or locally |
| **Live Production (`https://filesn4p.vercel.app`)** | ❌ **Degraded** | `/api/health` returns `200 OK`, but `POST /api/rooms` and `GET /api/cleanup` return `500 {"error":"fetch failed"}` due to unreachable Upstash Redis |

---

## 2. Line-by-Line Secret & Credential Audit

All **51 tracked files**, **every commit in full Git history**, **`.env.local`** (inspected without printing secret values), and **all 6 local `*.log` files** were scanned against 15 credential patterns (AWS, GCP, GitHub, Slack, Vercel, Upstash/Redis, OpenAI/Anthropic, JWT, private keys, basic-auth URLs, long hex literals, base64-ish key assignments, and generic password/secret literals).

> `requirements.txt` and `package-lock.json` were excluded from hex/hash matching only because they contain package integrity SHA hashes.

### Result: **No real secrets leaked or hardcoded in Git.**

#### Flagged Lines Reviewed (All Verified Safe / False Positives)
| File:Line | Pattern | Classification |
| --- | --- | --- |
| `.env.example:1,3,5` | `BLOB_READ_WRITE_TOKEN`, `UPSTASH_REDIS_REST_TOKEN`, `CLEANUP_SECRET` | Safe placeholder strings in template |
| `README.md:54,56,57` | Same as `.env.example` | Safe documentation placeholders |
| `docs/UPDATE_GUIDE.md:150,152,179` | `FLASK_SECRET_KEY`, `RATELIMIT_STORAGE_URI` | Safe doc examples (`"<generate-32-byte-random-value>"`, `redis://localhost:6379`) |
| `legacy/flask/app.py:48` | `FLASK_SECRET_KEY` | Safe env lookup with random fallback (`os.environ.get(...) or os.urandom(32)`) |
| `next.config.ts:30,35,36` | `key: "Strict-Transport-Security"`, `Cross-Origin-*` | False positive (HTTP header names, not secrets) |

#### Local-Only & History Checks
- **Full Git history (`git log --all -p`):** `0` hits.
- **`.env.local` (untracked & gitignored):**
  - `BLOB_READ_WRITE_TOKEN` = placeholder/local
  - `UPSTASH_REDIS_REST_URL` = placeholder/local (`localhost`)
  - `UPSTASH_REDIS_REST_TOKEN` = placeholder/local
  - `CLEANUP_SECRET` = set (local `test...` value, 35 chars)
- **Local log files (`flask-server.{out,err}.log`, `next-dev.{out,err}.log`, `next-server.{out,err}.log`):** `0` secret hits in all 6 files.

---

## 3. Deleted Files Log

Every removed file was verified via `git grep`, import inspection, template references, and deployment configs (`vercel.json`, `Dockerfile`, `Procfile`, `.github/workflows/security-ci.yml`) before deletion.

| Deleted File | Size | Reason for Removal |
| --- | --- | --- |
| `Gemini_Generated_Image_hlbg7uhlbg7uhlbg-removebg-preview.png` | 95.6 KB | Unreferenced raw AI-generated PNG left in the repository root. Zero imports or references anywhere in the repo. |
| `static/style.css.bak` | 20.3 KB | Leftover backup stylesheet. Zero references anywhere in the repo. |
| `static/logo.svg` | 1.3 KB | Unreferenced duplicate logo asset. Next.js uses `public/logo-dark.svg` & `public/logo-light.svg`; legacy Flask templates & `channel.js` only use `logo-dark.svg` & `logo-light.svg`. |
| `instance/clipboard/secure_vault.sqlite3` | 53.2 KB | Tracked runtime SQLite database from the legacy Flask app. Should never be committed to Git; auto-created at runtime by `legacy/flask/app.py:init_db()` (line 736). |

> **Local `.gitignore` protection added:** Updated `.gitignore` to ignore `.env.*` (while keeping `!.env.example`), `instance/`, `*.sqlite`, `*.sqlite3`, `*.db`, `*.bak`, `out/`, `coverage/`, and OS/editor junk (`.DS_Store`, `Thumbs.db`, `Desktop.ini`, `*.swp`, `*.swo`, `*~`).

---

## 4. Restructuring Changes (Layered Architecture)

All active Next.js code was organized into explicit layers inside `src/`, with legacy Flask archived under `legacy/flask/` and secondary documentation moved under `docs/`.

### Before (Mixed Root)
```text
/
├── app/                         # Next.js routes + API routes
├── components/                  # React UI
├── lib/                         # Mixed server + shared files
├── public/                      # Static assets
├── templates/ & static/         # Legacy Flask templates/assets + style.css.bak
├── instance/clipboard/          # Tracked runtime SQLite DB (removed)
├── app.py / crypto_utils.py / wsgi.py
├── Gemini_Generated_Image...png # Unreferenced PNG (removed)
├── UPDATE_GUIDE.md / WORKFLOW.md / security.md / README.md
└── deployment configs
```

### After (Clean Layered Layout)
```text
/
├── src/
│   ├── app/                              # Routing & API Layer (Next.js App Router)
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── globals.css
│   │   └── api/                          # All HTTP API routes grouped together
│   │       ├── cleanup/route.ts
│   │       ├── health/route.ts
│   │       ├── upload/route.ts
│   │       ├── clips/[clipId]/download/route.ts
│   │       └── rooms/
│   │           ├── route.ts
│   │           └── [roomId]/
│   │               ├── clips/route.ts
│   │               ├── heartbeat/route.ts
│   │               ├── logout/route.ts
│   │               ├── users/route.ts
│   │               └── users/search/route.ts
│   ├── frontend/                         # Frontend UI Layer
│   │   └── components/
│   │       └── SecureShareApp.tsx
│   ├── backend/                          # Backend Services Layer
│   │   ├── http.ts
│   │   ├── store.ts
│   │   └── validation.ts
│   └── shared/                           # Shared Contracts (FE + BE)
│       ├── constants.ts
│       └── types.ts
├── public/                               # Static assets served by Next.js
├── docs/                                 # Documentation
│   ├── UPDATE_GUIDE.md
│   ├── WORKFLOW.md
│   └── security.md
├── legacy/
│   └── flask/                            # Archived Flask app (isolated from Vercel)
│       ├── app.py
│       ├── crypto_utils.py
│       ├── wsgi.py
│       ├── templates/
│       └── static/
├── .github/workflows/security-ci.yml
├── .dockerignore                         # Excludes src/, docs/, node_modules/, .next/, DBs
├── .env.example
├── .gitignore
├── AUDIT_REPORT.md
├── Dockerfile / Procfile / runtime.txt / req.in / requirements.txt
└── next.config.ts / next-env.d.ts / tsconfig.json / eslint.config.mjs / vercel.json / package*.json
```

### Layer Dependency Direction (Verified Zero Violations)
- `src/app/api/**` → `src/backend/*`, `src/shared/*`
- `src/app/page.tsx` → `src/frontend/*`
- `src/frontend/**` → `src/shared/*` *(never imports `src/backend/*`)*
- `src/backend/**` → `src/shared/*` *(never imports `src/frontend/*`)*
- `src/shared/**` → *(zero internal layer imports)*

### Updated Configs & References
- **`tsconfig.json`**: Updated `"@/*"` path alias from `["./*"]` to `["./src/*"]`.
- **16 files under `src/`**: Pure 1-to-1 import path rewrites (`@/components/*` → `@/frontend/components/*`, `@/lib/{http,store,validation}` → `@/backend/*`, `@/lib/{constants,types}` → `@/shared/*`). Diff verified: `16 files changed, 42 insertions(+), 42 deletions(-)`.
- **`Dockerfile` & `Procfile`**: Updated to run `gunicorn --chdir legacy/flask wsgi:app ...` and `COPY legacy/flask/ ./legacy/flask/` with `SECURE_VAULT_DATA_DIR=/app/instance/clipboard`.
- **`.dockerignore`**: Updated to exclude `src/`, `docs/`, `public/`, `node_modules/`, `.next/`, `.vercel/`, `instance/`, `*.sqlite*`, `*.db`, `*.bak`, `*.tsbuildinfo`, and `.env.*`.
- **`eslint.config.mjs`**: Updated ignore glob from `"static/**"` to `"legacy/**"`.
- **`README.md`**: Updated Architecture section, doc links (`./docs/WORKFLOW.md`, `./docs/security.md`), and legacy path note (`legacy/flask/`).

---

## 5. Bugs & Errors Found

Findings are verified against the current codebase and live deployment. Because core business logic was left untouched during restructuring, these items are documented for targeted follow-up fixes.

### Critical

| # | Issue | Location | Details & Impact |
| --- | --- | --- | --- |
| C1 | **Live Redis outage breaking all login & API routes** | `src/backend/store.ts:30-31`, `src/app/api/rooms/route.ts:10`, `src/app/api/cleanup/route.ts:15` | Live `POST https://filesn4p.vercel.app/api/rooms` and `GET /api/cleanup` hang ~3.5–4.5s and fail with `500 {"error":"fetch failed"}` inside `enforceRateLimit()` → `redis.incr()`. Either the Upstash Redis DB is paused/deleted/archived, or `UPSTASH_REDIS_REST_KV_REST_API_URL` (checked *first*, overriding `UPSTASH_REDIS_REST_URL`) / `UPSTASH_REDIS_REST_URL` is invalid. |
| C2 | **No authenticated session binding (full user impersonation & IDOR)** | `src/app/api/rooms/[roomId]/clips/route.ts:30,43`, `src/app/api/clips/[clipId]/download/route.ts:17`, `src/app/api/rooms/[roomId]/logout/route.ts:14`, `src/app/api/rooms/[roomId]/heartbeat/route.ts:14`, `src/app/api/rooms/[roomId]/users/search/route.ts:20` | Every protected API route trusts a caller-supplied `userId` / `senderId` with no secret session token or signed HttpOnly cookie. Because `users/search` returns other active users' `id` values, any lobby participant can read another user's inbox, download/burn their clips, spoof uploads as them, or call `logout` with `purgeData: true` to wipe their shares. |

### High

| # | Issue | Location | Details & Impact |
| --- | --- | --- | --- |
| H1 | **Vercel Blob uploads configured as `access: "public"` while docs claim private store** | `src/frontend/components/SecureShareApp.tsx:595,854` vs `README.md`, `docs/security.md` | Both `upload()` calls specify `access: "public"`, exposing ciphertext blobs publicly at their URLs even though documentation requires a private Vercel Blob store. |
| H2 | **Arbitrary `BLOB_READ_WRITE_TOKEN` forwarding risk** | `src/app/api/clips/[clipId]/download/route.ts:46-50`, `src/backend/validation.ts:145` | `validateBlobUrl()` allows *any* hostname ending in `.blob.vercel-storage.com`, and `/api/clips/[clipId]/download` forwards `Authorization: Bearer ${BLOB_READ_WRITE_TOKEN}` to that URL. Pin validation to the exact configured store hostname. |
| H3 | **HTTP response header overflow on `"both"` mode (files + clipboard)** | `src/app/api/clips/[clipId]/download/route.ts:74-76` | Encrypted clipboard text (plaintext limit: 100 KB) is base64-encoded and then JSON+base64url-encoded into the `X-Clipboard-Text` HTTP response header. Large clipboard notes (> ~12–24 KB) will exceed Vercel/Node/browser header limits and fail downloads. |
| H4 | **ESLint errors breaking GitHub Actions CI (`security-ci.yml`)** | `src/frontend/components/SecureShareApp.tsx:586,827` | Two `@typescript-eslint/no-explicit-any` errors (`let blobResp: any = null` and `encrypted = result as any`) cause `npm run lint` to exit `1`, blocking the CI workflow. |
| H5 | **Hardcoded `UPSTASH_REDIS_REST_URL` check order & silent in-memory fallback** | `src/backend/store.ts:30-39` | If `UPSTASH_REDIS_REST_KV_REST_API_URL` is stale from an old integration, it silently shadows `UPSTASH_REDIS_REST_URL`. When neither is set, the store silently falls back to `globalThis.__filesn4pMemoryStore`, which loses state across serverless invocations. |

### Medium

| # | Issue | Location | Details & Impact |
| --- | --- | --- | --- |
| M1 | **Health check gives false positives** | `src/app/api/health/route.ts:7-13`, `src/backend/store.ts:588-594` | `isDurableStoreConfigured()` only checks env var presence and `!!redis`, never calling `redis.ping()`. As a result, `/api/health` currently reports `{"status":"ok","durableStore":true}` on production while Redis is completely unreachable. |
| M2 | **Non-constant-time secret comparison on cleanup endpoint** | `src/app/api/cleanup/route.ts:22` | Compares `auth !== cleanupSecret` directly instead of `crypto.timingSafeEqual`. |
| M3 | **Raw internal error messages returned on HTTP 500** | `src/backend/http.ts:18-19` | `jsonError()` returns `error.message` directly to clients for unexpected 500 errors (exposing internal details like `"fetch failed"` without structured server-side logging). |
| M4 | **Auto-upload on file selection leaks unreferenced Blobs & breaks multi-file updates** | `src/frontend/components/SecureShareApp.tsx:504-508,522-682,861` | Selecting files immediately encrypts and uploads to Vercel Blob before recipients or clipboard text are finalized. Adding/removing files triggers duplicate uploads with no cleanup of previously uploaded orphaned Blobs. Also, `sendFile()` creates a second `window.setTimeout` at line 861 whose timer ID is never cleared. |
| M5 | **TOCTOU race conditions in `createUser()`** | `src/backend/store.ts:242-254` | Checking `activeUsers.length >= MAX_ROOM_USERS` and username uniqueness via `smembers` + `kvGet` before `kvSet` is non-atomic; concurrent joins can register duplicate usernames or exceed `MAX_ROOM_USERS`. |
| M6 | **Unbounded `smembers` + `Promise.all` cleanup & missing `sizeBytes` cross-check** | `src/backend/store.ts:520-586`, `src/app/api/rooms/[roomId]/clips/route.ts:94-104` | `periodicCleanup()` loads all users, shares, and clips into memory at once. In `POST /api/rooms/[roomId]/clips`, `sizeBytes` is not checked against the sum of `files[].sizeBytes`, and `encryptedSizeBytes` can be `0` for `file`/`both` shares. |
| M7 | **Rate limiter trusts first `x-forwarded-for` IP** | `src/backend/store.ts:231-232` | Uses the first IP in `x-forwarded-for`, which can be client-spoofed if not behind a proxy that strictly overwrites it. |
| M8 | **Docs/security report mismatch on `dangerouslySetInnerHTML`** | `src/app/layout.tsx:25` vs `docs/security.md:72` | `docs/security.md` claims there are no `dangerouslySetInnerHTML` usages, but `src/app/layout.tsx:25` uses it for the static inline theme script (relies on `'unsafe-inline'` in CSP). |

### Low

| # | Issue | Location | Details & Impact |
| --- | --- | --- | --- |
| L1 | **Unused React state warning** | `src/frontend/components/SecureShareApp.tsx:383` | `isUploading` is assigned via `setIsUploading` but never rendered in JSX (`@typescript-eslint/no-unused-vars`). |
| L2 | **Debug `console.log` / emoji logs in client code** | `src/frontend/components/SecureShareApp.tsx:589,601,604,612,626,631,633,659` | Verbose upload debug logs remain in production client code. |
| L3 | **Tracked `next-env.d.ts` with dev types import** | `next-env.d.ts:3` | Changes between `next dev` (`.next/dev/types/routes.d.ts`) and `next build` (`.next/types/routes.d.ts`). Consider gitignoring `next-env.d.ts`. |
| L4 | **Dead/redundant duplicate encryption code** | `src/frontend/components/SecureShareApp.tsx:522-580` vs `189-265` | `uploadSelectedFiles()` duplicates manifest-packing and key-wrapping logic already implemented in `encryptForShare()`. |
| L5 | **Two stale local Python virtualenvs (`.venv` & `venv`)** | Local disk only (gitignored) | `.venv` (`377.6 MB`, 114 packages) and `venv` (`20.5 MB`, 8 packages) both point to the old `D:\Projects\secure\secure_vault` path. Neither is needed for Next.js/Vercel. |

---

## 6. Optimization & Feature Improvements

1. **Make `/api/health` verify live connectivity:** Run `await redis.ping()` (with a short timeout) and return `503` if Redis is unreachable.
2. **Add real session tokens:** Issue a cryptographically random `sessionToken` on `POST /api/rooms`, store its SHA-256 hash on the Redis user record, set it as an `HttpOnly; Secure; SameSite=Strict` cookie (or `Authorization: Bearer`), and verify it on every authenticated route.
3. **Eliminate `X-Clipboard-Text` header for `"both"` shares:** Pack encrypted clipboard text inside the encrypted Blob payload alongside the file manifest so header size limits never break large clipboard shares.
4. **Move `access: "public"` → `"private"` & tighten `validateBlobUrl()`:** Align with `README.md` / `docs/security.md` and validate blob URLs against your exact store host.
5. **Upload on final Send (or clean up abandoned Blobs):** Defer Blob upload until the user clicks *Send Encrypted*.
6. **Add structured server logging & constant-time secret checks:** Log full `error` + `error.cause` server-side in `src/backend/http.ts` while returning generic messages on 500s, and use `crypto.timingSafeEqual` in `src/app/api/cleanup/route.ts`.
7. **Automate cleanup via Vercel Cron:** Add a `crons` entry in `vercel.json` (or an external scheduler passing `x-cleanup-secret`) calling `/api/cleanup` every 5–15 minutes.
8. **Modularize `src/frontend/components/SecureShareApp.tsx`:** At 1,627 lines, extract Web Crypto helpers (`src/frontend/lib/crypto.ts`), API client (`src/frontend/lib/api.ts`), and UI views (`LoginView`, `SendPanel`, `InboxPanel`).
9. **Fix CI lint errors & run `npm audit` in CI:** Replacing the 2 `any` casts lets `.github/workflows/security-ci.yml` pass.

---

## 7. Skipped / Uncertain Files

| File / Path | Why Kept |
| --- | --- |
| `src/app/api/rooms/[roomId]/users/route.ts` | Not called by `SecureShareApp.tsx`, but it is a valid self-only API route that external clients or integrations may hit. |
| `Dockerfile`, `Procfile`, `runtime.txt`, `req.in`, `requirements.txt`, `legacy/flask/*` | `README.md` notes legacy Flask files are kept for reference, and `Dockerfile`/`Procfile` provide an alternate container deployment path. Preserved safely under `legacy/flask/` with updated paths. |
| `.github/workflows/security-ci.yml` | Active CI workflow. |
| `.env.example`, `package-lock.json`, `vercel.json`, `next.config.ts`, `next-env.d.ts`, `tsconfig.json` | Essential deployment, dependency lock, and config files. |
| `public/favicon.svg`, `public/logo-dark.svg`, `public/logo-light.svg` | Actively referenced by `src/app/layout.tsx` and `src/frontend/components/SecureShareApp.tsx`. |

---

## 8. Deployment Checklist

1. **Fix Upstash Redis on Vercel (resolves current 500 login error):**
   - Check **Vercel → Deployments → Logs** for `/api/rooms` to confirm the exact `fetch failed` cause (`ENOTFOUND`, `ECONNREFUSED`, etc.).
   - Open **Upstash Console** (or **Vercel → Storage**) and verify the Redis database is active (unpause/recreate if archived).
   - In **Vercel → Settings → Environment Variables (Production)**, set clean values (no quotes/whitespace) for `UPSTASH_REDIS_REST_URL` (`https://<db>.upstash.io`) and `UPSTASH_REDIS_REST_TOKEN`.
   - Remove or update any stale `UPSTASH_REDIS_REST_KV_REST_API_URL` / `UPSTASH_REDIS_REST_KV_REST_API_TOKEN` variables (they take precedence over `UPSTASH_REDIS_REST_*`).
   - Confirm `BLOB_READ_WRITE_TOKEN` and `CLEANUP_SECRET` are also configured for Production.
2. **Merge & Deploy:**
   - Review changes on `chore/repo-audit-and-cleanup`: `git diff main --stat`
   - Push the branch and open a PR to `main` so Vercel creates a Preview Deployment and GitHub Actions runs.
   - *(Note: Vercel automatically detects `src/app/` with zero extra `vercel.json` changes. GitHub Actions will continue to fail on `npm run lint` until the 2 pre-existing `any` errors in `src/frontend/components/SecureShareApp.tsx:586,827` are fixed.)*
   - Merge to `main` and redeploy after updating Vercel env vars.
3. **Post-Deploy Smoke Test:**
   - `GET https://filesn4p.vercel.app/api/health` → expect `200 OK` with `durableStore: true`, `blobConfigured: true`.
   - `POST https://filesn4p.vercel.app/api/rooms` with `{}` → expect `400` validation error (NOT `500 {"error":"fetch failed"}`).
   - Test joining the lobby, searching for a second browser tab's username, sending a file, sending clipboard text, and opening/downloading.
   - Verify `GET https://filesn4p.vercel.app/api/cleanup` with header `x-cleanup-secret: <CLEANUP_SECRET>` returns `200 {"status":"ok"}`.
4. **Optional Docker Verification (only if deploying legacy Flask):**
   - Run `docker build -t filesn4p-legacy:audit .` and verify Gunicorn starts cleanly from `legacy/flask`.
