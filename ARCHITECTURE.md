# Architecture — [Project Name]

> Fill in every [FILL IN] section. Delete guidance lines (starting with >) once filled in.
> This file is read by your AI build agent at the start of every feature. Keep it current.
> Last updated: [date]

---

## Overview

> One paragraph: what the app does, who uses it, and how it is structured at a high level.

[FILL IN]

---

## Firebase services in use

> Tick every service this project uses and add one line describing how it is used.

| Service | Used? | How it is used in this project |
|---------|-------|-------------------------------|
| Firebase Hosting | ☐ Yes / ☐ No | [FILL IN e.g. serves the React SPA, all /api/** routed to Cloud Functions] |
| Firestore | ☐ Yes / ☐ No | [FILL IN e.g. primary database — single instance / multiple named databases] |
| Firebase Auth | ☐ Yes / ☐ No | [FILL IN e.g. Google OAuth, restricted to @yourdomain.com accounts] |
| Cloud Functions | ☐ Yes / ☐ No | [FILL IN e.g. server-side API routes, AI calls, third-party integrations] |
| Firebase Storage | ☐ Yes / ☐ No | [FILL IN e.g. user file uploads] |
| Firebase Extensions | ☐ Yes / ☐ No | [FILL IN or remove row] |

---

## Database architecture

> Choose one pattern and delete the other. If unsure, use Pattern A — it is right for most projects.

### Pattern A — Single Firestore database ✓ (default)

One `db` export from the Firebase init file. All collections live in one database.

```ts
// src/lib/firebase.ts
export const db   = getFirestore(app);
export const auth = getAuth(app);
```

Use this when: the app is a single domain, all users access the same data, or the project is small-to-medium in scope.

---

### Pattern B — Multiple named Firestore databases

Separate database instances per logical module. Each module's service layer imports only its own database — cross-module writes are structurally prevented.

```ts
// src/lib/firebase.ts
export const [module1]Db = getFirestore(app, '[project-id]-[module1]');
export const [module2]Db = getFirestore(app, '[project-id]-[module2]');
export const auth        = getAuth(app);
```

Use this when: the app has clearly distinct modules with separate access patterns, different security boundaries, or teams that should never write to each other's data.

**Which pattern this project uses:** [Pattern A / Pattern B — and one sentence why]

---

## Source code structure

> Fill in the frontend structure. Cloud Functions and Firebase config files are standard across all Firebase projects.

```
[project-root]/
├── src/                        ← [FILL IN — describe the frontend structure]
│   ├── [your modules]/
│   └── [shared utilities]/
│
├── functions/                  ← Cloud Functions (if used)
│   └── src/
│       └── index.ts            ← exports all API route handlers
│
├── firebase.json               ← Hosting rewrites + Functions config
├── firestore.rules             ← Security rules for all databases
├── firebase-applet-config.json ← Firebase SDK config (safe to commit)
└── [framework config]          ← vite.config.ts / angular.json / next.config.js / etc.
```

---

## Cloud Functions pattern

All server-side logic lives in Cloud Functions, exposed as a single Express app mounted at `/api/**`.

**`firebase.json` rewrite rule:**
```json
{ "source": "/api/**", "function": "api" }
```

**Adding a new endpoint:**
1. Create a new route file in `functions/src/`
2. Export the route handler and mount it in `functions/src/index.ts`
3. The client calls it via `fetch('/api/your-route')` — never imports Cloud Functions SDK directly

[FILL IN — list the API routes this project uses, or write "No Cloud Functions — client SDK only."]

| Method | Path | Purpose |
|--------|------|---------|
| [FILL IN] | [FILL IN] | [FILL IN] |

---

## Authentication flow

```
User clicks Sign In
        │
        ▼
Firebase Auth (Google OAuth popup / Email / other provider)
        │
        ├── Returns: Firebase User (uid, email, displayName)
        └── Returns: ID token (JWT)
                 │
                 ├── Stored by Firebase SDK (automatic)
                 ├── Validated by Firestore security rules on every read/write
                 └── Sent to Cloud Functions as Bearer token for server-side auth
```

**Auth provider(s) used:** [FILL IN e.g. Google OAuth restricted to @yourdomain.com]

**Domain restriction (if any):** [FILL IN e.g. Firestore rules reject users whose email does not end in @yourdomain.com]

---

## Security model

| Principle | Implementation in this project |
|-----------|-------------------------------|
| All Firestore reads/writes require auth | Security rules enforce `request.auth != null` on every collection |
| AI API keys never reach the browser | Stored in Cloud Functions environment — called server-side only |
| Firebase config is safe to expose | `firebase-applet-config.json` contains only public identifiers |
| No cross-module database writes (Pattern B only) | Each service imports only its own db instance |

**Firestore rules file:** `firestore.rules`

[FILL IN — note any collections with special access rules, e.g. public read, admin-only write]

---

## Deployment

Standard Firebase CLI commands — identical across all Firebase projects:

| Step | Command |
|------|---------|
| Build frontend | `npm run build` |
| Deploy everything | `firebase deploy` |
| Deploy hosting only | `firebase deploy --only hosting` |
| Deploy functions only | `firebase deploy --only functions` |
| Deploy rules only | `firebase deploy --only firestore:rules` |

**Production URL:** [FILL IN e.g. https://your-project.web.app]

After first deployment: add the hosting URL to **Firebase Console → Authentication → Settings → Authorised domains**.

---

## Environment variables

| Variable | Client or server | Purpose |
|----------|-----------------|---------|
| Firebase config values | Client (via `firebase-applet-config.json`) | SDK initialisation — safe to commit |
| [FILL IN] | Server (Cloud Functions env) | [FILL IN e.g. AI provider API key] |

> Client-visible variables use the framework prefix defined in PROJECT.md (e.g. `VITE_`).
> Server-only variables are set via `firebase functions:secrets:set VAR_NAME` or the Firebase console.
> Never put secret keys in client-visible variables.
