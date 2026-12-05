# PROJECT.md — [Project Name]

> **How to use this template**
> Copy this file, rename it `PROJECT.md`, and fill in every section marked `[FILL IN]`.
> Delete all `> guidance` lines once filled in.
> Where a section is not applicable (e.g. no AI, no telemetry), write "Not used" rather than deleting the section — AGENTS.md expects every section to exist.
> Where this file conflicts with AGENTS.md, **this file wins**.

Read this alongside [AGENTS.md](AGENTS.md). AGENTS.md defines the universal workflow rules. This file defines what is specific to this project.

---

## What this project is

> One paragraph. What does this app do, who uses it, and why does it exist?
> Keep it short — one paragraph is enough.

[FILL IN]

**Users:** [FILL IN — who are the actual users of the app?]

**User technical level:** The person giving instructions to the AI agents is non-technical. Explain all decisions in plain English. Never ask them to choose between technical approaches — make the call and explain what it means in plain terms.

> If the person IS technically informed, replace the above with:
> "The person giving instructions to the AI agents is technically informed — they understand architecture and design principles and will push back on decisions that don't make sense. Make the call and explain the reasoning concisely."

---

## Tech stack

> List every layer of the stack. Be specific — version numbers help.
> The build agent will use this table to decide what to import and how to structure code.

| Layer | Technology | Notes |
|-------|-----------|-------|
| Frontend | [FILL IN e.g. React 19 · TypeScript · Tailwind CSS · Vite] | |
| Backend | [FILL IN e.g. Node.js · Express / Cloud Functions / none] | |
| Database | [FILL IN e.g. Firebase Firestore / PostgreSQL / Supabase] | |
| Auth | [FILL IN e.g. Firebase Auth / Clerk / Auth.js] | |
| AI | [FILL IN e.g. Google Gemini / OpenAI / none] | |
| Storage | [FILL IN e.g. Firebase Storage / S3 / none] | |
| Hosting | [FILL IN e.g. Firebase Hosting / Vercel / Railway] | |

---

## Stack rules

> Use this section to override or clarify any AGENTS.md rules for your specific stack.
> Common overrides: auth client import path, database client import path, env var prefix, routing conventions.

[FILL IN — or write "No overrides — follow AGENTS.md rules as written." if none apply]

---

## Key file locations

> List the files the build agent will need to find quickly.
> At minimum include: the database/auth init file, the shared types file, the data model doc, and the AI endpoint (if any).

| File | Purpose |
|------|---------|
| [FILL IN path] | Database and auth initialisation — import all clients from here |
| [FILL IN path] | Shared TypeScript types — single source of truth for all data shapes |
| [FILL IN path] | Data model documentation (see Data model section below) |
| [FILL IN path] | AI gateway endpoint (see AI gateway section below) |
| [FILL IN path] | Design token file (see Design system section below) |

---

## Git and GitHub

| Setting | Value |
|---------|-------|
| Remote | [FILL IN e.g. `git@github.com:org/repo.git`] |
| Main branch | `main` — stable, deployed. Only ever changes via a peer-reviewed release PR from the integration branch (see `/release`) |
| Integration branch | `develop` — feature/bugfix/hotfix branches merge here automatically, no peer review at this stage |
| Designated reviewer | [FILL IN — who reviews the develop → main release PR? Choose one: `byronglendon-appagility`, `stevemunford-appagility`, or `none`] |
| Designated build agents | [FILL IN e.g. GitHub Copilot, Gemini Code Assist, Cursor] |
| Env example file | [FILL IN e.g. `.env.example` — or write "None — see **Environment variables** below" if this project doesn't use `.env` files] |
| Deploy | [FILL IN — how does this project deploy? e.g. "Automated: a GitHub Action runs on every push to `main` (i.e. every merged release PR)" — name the workflow file and any conditional logic (e.g. functions only redeploy when `functions/**` changed) — or "Manual: run `/deploy` when ready." Note any known-flaky steps and their workarounds here too.] |

---

## Design system

> If the project has a design system with a token file, fill this in.
> If not, write "Not used — no design system on this project."

**Token file:** [FILL IN path e.g. `src/index.css`]

> List the key colour tokens and what they are used for.
> The build agent will use these instead of hard-coded hex values.

| Token class | Hex | Usage |
|-------------|-----|-------|
| [FILL IN] | [FILL IN] | Primary actions |
| [FILL IN] | [FILL IN] | Page background |
| [FILL IN] | [FILL IN] | Primary text |
| [FILL IN] | [FILL IN] | Destructive actions / errors |
| [FILL IN] | [FILL IN] | Success states |

---

## Database and auth

> Tell the build agent exactly how to access the database and auth — what to import and from where.
> If the project uses multiple database instances (e.g. one per module), list each one.

> **Firebase hint:** your database init file is typically `src/lib/firebase.ts`. Export named client instances (`db`, or named instances like `crmDb`, `pmDb`) from that single file. Never call `getFirestore()` or `getAuth()` directly in a component — always import from the init file. See ARCHITECTURE.md for the single-database vs multi-database pattern choice.

**Auth:**

| Action | What to use |
|--------|------------|
| Sign in | [FILL IN e.g. `googleSignIn()` from `src/lib/firebase.ts`] |
| Auth state | [FILL IN e.g. `onAuthStateChanged` via `initAuth()` from `src/lib/firebase.ts`] |
| Current user | [FILL IN e.g. `auth.currentUser` from `src/lib/firebase.ts`] |
| Sign out | [FILL IN] |

**Google Sign-In (this template's default and only required provider):**

| Field | Value |
|-------|-------|
| OAuth support email | [FILL IN — shown on the Google sign-in consent screen; must be an email the project owner administers] |
| Additional sign-in providers needed | [FILL IN — "Google only" unless the project needs e.g. email/password, Apple, Facebook, GitHub, phone, or SAML/OIDC] |

> Claude Code provisions Google Sign-In via the Firebase CLI (`firebase.json` → `auth.providers.googleSignIn`, then `firebase deploy --only auth`) — see SERVICE_SETUP.md → Section 1. Any provider beyond Google still requires manual console setup.

**Database:**

| Purpose | Import | Notes |
|---------|--------|-------|
| [FILL IN e.g. Main database] | [FILL IN e.g. `import { db } from '../lib/firebase'`] | |

**Security rules / access control:**

[FILL IN — where do security rules live? e.g. `firestore.rules`, Supabase RLS, etc.]

---

## AI gateway

> If the project has no AI features, write "Not used."
> If it does, fill in the endpoint and key details so the build agent knows the pattern.

**Endpoint:** [FILL IN e.g. `POST /api/ai/generate`]

**Provider:** [FILL IN e.g. Google Gemini via `@google/genai`]

**API key variable:** [FILL IN e.g. `GEMINI_API_KEY` — server-side only, never exposed to the client]

**Rule:** Client components must never call the AI provider SDK directly. All AI calls go through the endpoint above.

---

## Environment variables

> List every environment variable the project uses.
> Mark each one as client-visible (using the framework's public prefix) or server-only.
> The prefix convention for client-visible variables depends on the framework — e.g. `VITE_` for Vite, `NEXT_PUBLIC_` for Next.js, `REACT_APP_` for CRA.

**Client-visible prefix:** [FILL IN e.g. `VITE_` / `NEXT_PUBLIC_` / none]

| Variable | Client or server | Purpose |
|----------|-----------------|---------|
| [FILL IN] | [Client / Server] | [FILL IN] |

**Any new Cloud Functions secret backed by `defineSecret` needs one extra provisioning step, at creation time, not discovered later via a failed deploy:** grant the CI service account access to it before the first deploy that uses it —

```bash
gcloud secrets add-iam-policy-binding <SECRET_NAME> \
  --project=[FILL IN e.g. your-project-id] \
  --member="serviceAccount:firebase-adminsdk-fbsvc@[FILL IN e.g. your-project-id].iam.gserviceaccount.com" \
  --role="roles/secretmanager.admin"
```

Without this, `deploy-functions` fails on its first run against the new secret with `403: Permission 'secretmanager.secrets.get' denied` — a known first-time-secret gap. The grant is secret-scoped, not project-wide, so it doesn't widen what the CI pipeline can read elsewhere.

---

## Data model

> Point to where the data model is documented for this project.
> This is the file the build agent must update before writing any code that changes what the app reads or writes.

**Data model file:** [FILL IN e.g. `firebase-blueprint.json` / `schema.prisma` / `docs/data-model.md`]

> Briefly describe the main entities / collections / tables so the build agent has context.

[FILL IN — or point to the data model file and write "See that file for full details."]

---

## Telemetry

> If the project has no telemetry / analytics, write "Not used."
> If it does, list the collections or events so the build agent knows the pattern.

[FILL IN — or "Not used."]

---

## Domain rules

> List any rules specific to this project's domain that the build agent must follow.
> These are the things that cannot be derived from the code — business logic, workflow constraints, things that must be confirmed with the product owner before changing.

[FILL IN — e.g. "Never change the order of pipeline stages without confirming with the product owner."]

> If there are no special domain rules, write "No domain-specific rules — follow standard AGENTS.md conventions."

---

## Running locally

> How does a developer (or build agent) get the project running on their machine?

```bash
# [FILL IN — installation and startup commands]
```

[FILL IN — any additional setup steps, e.g. environment variables to add, accounts to create]
