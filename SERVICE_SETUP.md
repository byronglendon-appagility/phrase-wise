# Service Setup Guide
**Firebase Agent-First Project Template**
*Complete these steps once when setting up a new project. Claude Code runs almost all of it from the terminal.*

---

## Who does what

Claude Code does every step by default — via the Firebase CLI, `gcloud`, `gh`, and direct Google API calls. A small number of steps stay with **You**, and only for one of these reasons: they require entering payment details for the first time, minting a personal API key tied to your own account, registering an app with a third-party developer console, or restarting this session. Each one says exactly why.

| Label | Means |
|-------|-------|
| **Claude Code** | Claude runs this automatically via the terminal — no browser needed |
| **You** | This specific action can't be delegated — the doc explains why |

---

## Before you start

Create your Firebase project first — everything else connects to it.

**Claude Code — ~1 minute**

1. Proposes a project ID from your app's name (lowercase, hyphenated, e.g. `my-app`) — project IDs are permanent and globally unique, so Claude Code confirms it with you in chat before creating anything
2. Runs:
   ```bash
   firebase projects:create YOUR_PROJECT_ID --display-name "Your App Name" --non-interactive
   ```
3. Runs `firebase use --add` to register the project as the local default alias

No Google Analytics is attached by this command, so there's nothing to opt out of.

---

## 1 · Firebase Authentication

**Claude Code — automatic, via CLI**

This template's default and only required sign-in method is Google — that's what nearly every project needs:

1. Reads the OAuth support email from PROJECT.md → Database and auth → Google Sign-In (asks you for it first if it's still `[FILL IN]` — this is the one piece of information only you know). **If the repo is public**, don't commit the email: Claude Code adds the block to `firebase.json`, deploys auth once, and removes the block again before committing. Alternatively, you enable Google in the console's Authentication providers page.
2. Writes the `auth.providers.googleSignIn` block into `firebase.json`
3. Runs `firebase deploy --only auth --non-interactive --force` to apply it

This is a one-time setup step for a new project — it does not touch or disable any providers you may have already enabled by hand in the console.

**Claude Code — after your first deployment**

Adds your live app URL to authorised domains via the Identity Platform Admin API (there's no dedicated `firebase` CLI command for this, but it's a documented, stable Google API):

```bash
gcloud services enable identitytoolkit.googleapis.com --project=YOUR_PROJECT_ID
curl -s -X GET \
  -H "Authorization: Bearer $(gcloud auth print-access-token)" \
  "https://identitytoolkit.googleapis.com/admin/v2/projects/YOUR_PROJECT_ID/config"
# then PATCH with the existing authorizedDomains list plus your new domain appended —
# never overwrite the list outright, or you'll drop the existing defaults (localhost, *.firebaseapp.com, *.web.app)
curl -s -X PATCH \
  -H "Authorization: Bearer $(gcloud auth print-access-token)" \
  -H "Content-Type: application/json" \
  "https://identitytoolkit.googleapis.com/admin/v2/projects/YOUR_PROJECT_ID/config?updateMask=authorizedDomains" \
  -d '{"authorizedDomains": ["your-existing-domains...", "your-new-live-domain.com"]}'
```

> Claude Code deploys your Firestore security rules automatically. You do not need to configure anything else here.

---

**Only if this project needs sign-in beyond Google** (check PROJECT.md → Database and auth → Google Sign-In → Additional sign-in providers — e.g. Apple, Facebook, GitHub, phone, SAML/OIDC):

**You — ~3 minutes per provider**

1. Go to your project's [Authentication providers page](https://console.firebase.google.com/project/YOUR_PROJECT_ID/authentication/providers) (replace `YOUR_PROJECT_ID`)
2. Click the provider you need, toggle Enable, fill in whatever that provider requires, then click Save

> **Why this stays with you:** these providers need credentials (a Services ID, app ID and secret, etc.) issued by a third-party developer console — Apple's, Facebook's, GitHub's — under *your own* developer account there. Claude Code has no path to create those on your behalf, and even Email/Password (which Firebase's CLI can technically configure) is skipped here since this template treats Google as the only supported default.

---

## 2 · Firestore Database

**Claude Code — ~1 minute**

```bash
gcloud firestore databases create --location=YOUR_REGION --type=firestore-native --project=YOUR_PROJECT_ID
```

Choose `YOUR_REGION` close to your users — once set this cannot be changed.

If your project uses **multiple named databases** (Pattern B in ARCHITECTURE.md), repeat for each one with the database ID from ARCHITECTURE.md:

```bash
gcloud firestore databases create --location=YOUR_REGION --type=firestore-native --database=my-app-crm --project=YOUR_PROJECT_ID
```

**Claude Code** — deploys `firestore.rules` to all databases automatically when you run `/deploy`.

---

## 3 · Billing (Blaze plan) — required for Storage, Functions, or other paid APIs

Cloud Storage, Cloud Functions, and any other Google API with a paid tier all require your project to be on the **Blaze (pay-as-you-go)** plan — the free Spark plan can't provision them at all. This applies even to a brand-new Storage bucket with light usage (a policy change from September 2024); Blaze still includes a generous no-cost tier, so a small app usually pays close to nothing.

Skip this section entirely if your app only needs Firestore and Auth — those run fully on the free Spark plan.

**Claude Code — ~1 minute, if you already have a Cloud Billing account**

```bash
gcloud billing accounts list                          # find an existing account ID
gcloud billing projects link YOUR_PROJECT_ID --billing-account=YOUR_BILLING_ACCOUNT_ID
gcloud billing budgets create \
  --billing-account=YOUR_BILLING_ACCOUNT_ID \
  --display-name="YOUR_PROJECT_ID monthly budget" \
  --budget-amount=25 \
  --threshold-rule=percent=0.5 \
  --threshold-rule=percent=0.9 \
  --threshold-rule=percent=1.0 \
  --filter-projects="projects/YOUR_PROJECT_ID"
```

Linking a billing account upgrades the project to Blaze automatically — no separate console step needed.

**You — ~3 minutes, only if `gcloud billing accounts list` returns nothing**

Google has no API to create a brand-new Cloud Billing account — entering a payment method for the first time is unavoidably a human, console-only action:

1. Go to your project's [Usage and billing page](https://console.firebase.google.com/project/YOUR_PROJECT_ID/usage/details) (replace `YOUR_PROJECT_ID`)
2. Click **Details & settings → Modify plan**
3. Under **Blaze — Pay as you go**, click **Select plan** and continue
4. Firebase will prompt you to link or create a Cloud Billing account as part of the same flow — follow its on-screen steps; you do not need to go into Google Cloud console separately

> Do this before Section 4 (Storage) or Section 5 (Functions) below — you cannot enable Storage or deploy Functions on the Spark plan.

---

## 4 · Firebase Storage (if used)

**You — ~2 minutes**

> Requires the Blaze plan — see Section 3 above.

1. Go to your project's [Storage page](https://console.firebase.google.com/project/YOUR_PROJECT_ID/storage) (replace `YOUR_PROJECT_ID`)
2. Click **Get started**
3. Choose **Start in production mode**
4. Select the same region as your Firestore database
5. Click **Done**

> **Why this stays with you:** Google does expose a `projects.defaultBucket.create` REST endpoint, but it's `v1alpha` — undocumented in detail and not guaranteed stable. Scripting against it risks a silent failure or a bucket in a state the console wouldn't produce. The console's **Get started** flow is the only officially supported path today, so it stays manual until Google ships a stable API for it.

---

## 5 · Cloud Functions (if used)

**Claude Code — ~1 minute**

> Requires the Blaze plan — see Section 3 above. Firebase Functions usage for small-to-medium apps typically costs less than $1/month on Blaze.

Pre-enables the APIs a 2nd-gen Functions deploy needs, then deploys — no console visit required:

```bash
gcloud services enable cloudfunctions.googleapis.com cloudbuild.googleapis.com \
  artifactregistry.googleapis.com run.googleapis.com eventarc.googleapis.com \
  --project=YOUR_PROJECT_ID
firebase deploy --only functions --non-interactive --force
```

> **If this fails with "Permissions denied enabling cloudbilling.googleapis.com":** the Blaze upgrade in Section 3 normally enables this automatically, but if billing was linked another way (e.g. a project transfer or migration), it can be left disabled. Claude Code runs `gcloud services enable cloudbilling.googleapis.com --project=YOUR_PROJECT_ID` to fix it — one-time, no further action needed after that.

**Setting environment secrets:**

For each server-only secret (e.g. an AI API key), run this command — Claude Code will prompt you if needed:

```bash
firebase functions:secrets:set SECRET_NAME
```

You will be prompted to paste the value. It is stored in Google Secret Manager and never exposed in your code.

**Setting non-secret config values:**

Not everything a function needs is a secret — e.g. an OAuth client ID or tenant ID is usually fine to see in a browser network request, just not something you'd want hardcoded. For these, Claude Code uses `firebase-functions/params`'s `defineString()` instead of `defineSecret()`. Locally, Firebase CLI resolves these from a gitignored `functions/.env.<project-id>` file (it'll prompt you interactively the first time and save your answer there).

**This matters for CI:** that `.env.<project-id>` file is gitignored and only exists on whichever machine set it up — a GitHub Actions runner starts from a fresh checkout and won't have it, so a deploy will fail with "In non-interactive mode but have no value for the following environment variables: ...". Claude Code handles this by adding a step to `.github/workflows/deploy-production.yml` that writes that dotenv file fresh from GitHub Actions repo variables before the deploy step runs (see Section 10) — you do not need to do anything here beyond making sure the values exist as repo variables.

---

## 6 · Get your Firebase config

**Claude Code — ~1 minute**

```bash
firebase apps:create WEB "Your App Name" --project=YOUR_PROJECT_ID
firebase apps:sdkconfig WEB YOUR_APP_ID --project=YOUR_PROJECT_ID
```

Writes the returned `firebaseConfig` object into your project's Firebase config file (defined in PROJECT.md → Key file locations). This file is safe to commit — it contains only public identifiers.

---

## 7 · AI provider key (if used)

**You — ~5 minutes**

If your app uses AI features (defined in ARCHITECTURE.md), you need an API key from your AI provider. This key must never go in client-side code.

**For Google Gemini: Claude Code, not you**

Don't mint an unrestricted key in AI Studio. Claude Code creates a **service-account-bound key** in this project's own Google Cloud project, restricted to `generativelanguage.googleapis.com` only. The steps are in `Docs/evergreen/GEMINI_TTS_VOICES_GENERIC.md` §3: a no-role service account, then the key via the API Keys REST API. Some organisation policies block other key types, and Gemini TTS voices need this route anyway.

Claude Code reads the key string into a shell variable and pipes it straight into the secret, so the value never appears in chat, logs or files:

```bash
printf %s "$KEY" | firebase functions:secrets:set GEMINI_API_KEY --data-file=- --project=YOUR_PROJECT_ID
```

Then it grants the deploy service account access to the new secret (Section 10).

**For OpenAI:**
1. Go to [platform.openai.com/api-keys](https://platform.openai.com/api-keys)
2. Click **Create new secret key** and copy the value
3. Tell Claude Code the value — it runs `firebase functions:secrets:set OPENAI_API_KEY` and pastes it in for you

> **Why this stays with you:** an API key is a credential scoped to *your* account and *your* billing — neither Google nor OpenAI expose a way for anything other than you, logged into your own account, to mint one. Once you have it, Claude Code takes it from there — it's stored in Secret Manager and read automatically at deploy time; you never add it to `.env` yourself.

---

## 8 · GitHub repository

**Claude Code — ~1 minute**

```bash
gh repo create YOUR_ORG/YOUR_REPO --private --source=. --remote=origin --push
```

Use `--public` instead of `--private` if you want the repo public. This creates the repo, sets `origin`, and pushes `main` in one step — no browser needed. (Skip the flags above and use `gh repo create YOUR_ORG/YOUR_REPO --private` plus a manual `git remote add`/`git push` if the local repo already has a different remote configured.)

---

## 9 · Verify everything is connected

**Claude Code** — run `/mcp-check` in Claude Code. It will test every connection and tell you in plain English what is working and what needs attention.

---

## 10 · GitHub Actions deployment authentication

**Claude Code — via terminal (needs your GCP Owner access for the IAM grants)**

Production deploys are automatic (see ARCHITECTURE.md → Deployment) — every push to `main` triggers `.github/workflows/deploy-production.yml`. If your GCP org blocks service account key creation (`iam.disableServiceAccountKeyCreation`), the old "run `firebase login:ci`, paste the token into a repo secret" approach isn't viable. Deploys authenticate via **Workload Identity Federation** instead: GitHub Actions exchanges its own short-lived OIDC token for Google Cloud credentials, with no key or long-lived token stored anywhere.

Claude Code creates a Workload Identity Pool (e.g. `github-actions`) and Provider (`github`), scoped via `--attribute-condition` to your specific `your-org/your-repo` only — any other repo in your GitHub org is rejected. It then grants the impersonated service account (typically `firebase-adminsdk-fbsvc@YOUR_PROJECT_ID.iam.gserviceaccount.com`) the additional IAM roles a 2nd-gen Cloud Functions deploy needs: Cloud Functions Admin, Cloud Run Admin, Eventarc Admin, Artifact Registry Admin, Service Account User, Pub/Sub Editor.

> **If this project's Cloud Functions use `defineSecret()` (Section 5):** the deploy service account also needs explicit Secret Manager access on each secret used — this is easy to miss because it's a per-secret grant, not covered by the project-wide roles above. Two separate roles are needed, and the deploy will fail with two different 403 errors if either is missing:
> ```bash
> gcloud secrets add-iam-policy-binding SECRET_NAME \
>   --member="serviceAccount:firebase-adminsdk-fbsvc@YOUR_PROJECT_ID.iam.gserviceaccount.com" \
>   --role="roles/secretmanager.secretAccessor" \
>   --project=YOUR_PROJECT_ID
> gcloud secrets add-iam-policy-binding SECRET_NAME \
>   --member="serviceAccount:firebase-adminsdk-fbsvc@YOUR_PROJECT_ID.iam.gserviceaccount.com" \
>   --role="roles/secretmanager.viewer" \
>   --project=YOUR_PROJECT_ID
> ```
> `secretAccessor` grants reading the secret's payload; `viewer` grants reading the secret's metadata, which Firebase's predeploy validation checks separately. Missing just `viewer` fails with `Permission 'secretmanager.secrets.get' denied` even though `secretAccessor` is present — both are required.

**Claude Code** — the deploy workflow (`.github/workflows/deploy-production.yml`) authenticates via `google-github-actions/auth` against the pool/provider above; **no GitHub secret is needed for auth at all**. Add whatever build-time secrets your app needs as GitHub Actions repo secrets (e.g. `ENVIRONMENT_PROD_TS` for an Angular/Ionic app that builds `src/environments/environment.prod.ts` from one repository secret, or per-key `VITE_FIREBASE_*` variables for a Vite app) — Claude Code never sees their values.

If Cloud Functions use non-secret `defineString()` params (Section 5), the workflow's `deploy-functions` job also writes a `functions/.env.<project-id>` file from GitHub Actions repo variables immediately before the deploy step — `firebase-functions/params` only resolves these from a dotenv file on disk, never from the CI process's own environment, so setting them as a step-level `env:` block silently does nothing.

---

## 11 · Firebase MCP (one-time, per machine)

**Claude Code — ~2 minutes, via terminal**

This lets Claude Code query/manage this project's live Firebase data (Auth users, Firestore) directly instead of hand-writing scripts. It's registered per-machine, not shared via the repo — the command needs an absolute path to `node` and to firebase-tools' entry file, and that path differs by machine (nvm version, install method, etc.). A shared, committed path broke on the very first machine we tried this on, because it had two different `firebase` installs and PATH resolved to the wrong (older) one.

1. Finds its own paths:
   ```bash
   which node                                    # e.g. /Users/you/.nvm/versions/node/v22.17.0/bin/node
   readlink -f "$(which firebase)"               # resolves the real firebase-tools entry file, following symlinks
   ```
2. Confirms the resolved `firebase` actually has the `mcp` command (firebase-tools 14+; older global installs on some machines don't):
   ```bash
   firebase mcp --help
   ```
   If this errors with "unknown command," there's an older `firebase-tools` earlier in `PATH` than the one just resolved — Claude Code runs `npm install -g firebase-tools@latest` and re-resolves the paths.
3. Registers it at **local scope** (personal to you and this project, not committed):
   ```bash
   claude mcp add --scope local firebase -- <node path> <firebase.js path> mcp --dir <this repo's absolute path>
   ```

**You — 10 seconds**

Restart your Claude Code session — newly added MCP servers aren't available as callable tools in an already-running session, the same way permission changes in `settings.json` need a fresh session.

> **Why this stays with you:** Claude Code cannot restart its own running session from inside itself. This is the only step in this entire document that's a hard technical wall rather than an account/credential issue.

**Claude Code** — once connected, uses the Firebase MCP server for Auth/Firestore operations on this project instead of raw `firebase` CLI calls or hand-written Admin SDK scripts.

## Quick reference — what's autonomous vs what needs you

| Task | You | Claude Code |
|------|-----|-------------|
| Create Firebase project | | ✓ |
| Enable Google Sign-In | | ✓ |
| Add authorised domains (after first deploy) | | ✓ |
| Enable Auth providers beyond Google (if needed) | ✓ | |
| Create Firestore database(s) | | ✓ |
| Link an existing Cloud Billing account (Blaze) | | ✓ |
| Create a brand-new Cloud Billing account (if none exists) | ✓ | |
| Enable Storage | ✓ | |
| Deploy Cloud Functions | | ✓ |
| Set API key secrets (after you generate the key) | | ✓ |
| Generate the Gemini API key (bound, restricted) | | ✓ |
| Copy Firebase config | | ✓ |
| Create GitHub repo | | ✓ |
| Deploy Firestore rules | | ✓ |
| Deploy hosting | | ✓ |
| Manage branches and PRs | | ✓ |
| Register Firebase MCP | | ✓ |
| Restart session after MCP registration | ✓ | |
