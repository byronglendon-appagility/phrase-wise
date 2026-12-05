---
name: precheck
description: Run a full developer environment precheck, then verify the live Firebase project actually matches every step in SERVICE_SETUP.md — not just that the local tooling is installed. Work through every item in order and report pass/fail.
---

Do not skip any item, except the ones marked conditional below (Storage, Functions, additional Auth providers) — skip those only when PROJECT.md → Tech stack confirms they're unused on this project.

Read PROJECT.md → Git and GitHub to get the expected GitHub username, organisation, and Firebase project ID before starting. Also read PROJECT.md → Tech stack (to know whether Storage/Functions/AI apply) and PROJECT.md → Database and auth → Google Sign-In (for the support email and whether extra providers are needed). Read ARCHITECTURE.md → Database architecture for any named Firestore database IDs. Use all of these values in the checks below wherever [FILL IN] appears.

Part A below checks your local machine is ready to work. Part B checks the actual Firebase project — created, configured, and deployed per SERVICE_SETUP.md — is in the state that document says it should be.

---

# Part A — Developer environment

---

## 1 · Git identity

```bash
git config user.name
git config user.email
```

**Pass:** name and email are set and match the expected project account
**Fail:** blank or wrong — fix with:
```bash
git config user.name "Your Name"
git config user.email "you@yourdomain.com"
```

---

## 2 · GitHub SSH authentication

```bash
ssh -T git@github.com
```

**Pass:** response includes `Hi [your-github-username]!`
**Fail:** permission denied or wrong account — check `~/.ssh/config` and confirm the correct SSH key is mapped to `Host github.com`.

---

## 3 · GitHub CLI authentication

```bash
gh auth status
```

**Pass:** logged in as the expected GitHub account
**Fail:** not logged in — run `gh auth login` and follow the prompts.

---

## 4 · GitHub write access

```bash
git ls-remote origin HEAD
```

**Pass:** returns a commit hash with no errors
**Fail:** write access error — the GitHub account needs the correct permissions on the repository. Go to: GitHub → repo → Settings → Collaborators → Add people → grant appropriate role.

---

## 5 · Node.js and npm

```bash
node --version
npm --version
```

**Pass:** Node 20 or higher
**Fail:** command not found — install from [nodejs.org](https://nodejs.org)

---

## 6 · node_modules

```bash
test -d node_modules && echo "exists" || echo "MISSING"
```

**Pass:** prints `exists`
**Fail:** run `npm install`

If the project uses Cloud Functions, also check:
```bash
test -d functions/node_modules && echo "functions: exists" || echo "functions: MISSING"
```
**Fail:** run `cd functions && npm install`

---

## 7 · jq (required for the pre-push build hook)

```bash
jq --version
```

**Pass:** prints a version number
**Fail:** command not found — install with `brew install jq` (Mac) or your platform's package manager. `.claude/settings.json` has a `PreToolUse` hook that uses `jq` to detect `git push` commands and run a build check first; without `jq` installed, every `git push` will error out.

---

## 8 · Build script (required for the pre-push build hook)

```bash
grep -q '"build"[[:space:]]*:' package.json && echo "exists" || echo "MISSING"
```

**Pass:** prints `exists`
**Fail:** missing — the pre-push hook in `.claude/settings.json` runs `npm run build` before every `git push`. Without a `build` script, every push will fail and be blocked. Add one to `package.json` (see AGENTS.md Rule 6 — it must run `tsc --noEmit` before bundling, e.g. `"build": "tsc --noEmit && vite build"`).

---

## 9 · Environment variables

```bash
test -f .env && echo "file exists" || echo "MISSING"
```

For each variable listed in PROJECT.md → Environment variables (server-only), check it has a value:
```bash
grep -E "^VARIABLE_NAME=.+" .env
```

**Pass:** file exists and all required variables have values
**Fail:** file missing → copy from `.env.example` and fill in the values. Variable blank → get the value from the relevant service console and paste it in.

---

## 10 · Firebase CLI

```bash
firebase --version
```

**Pass:** prints a version number
**Fail:** command not found — run `npm install -g firebase-tools`

```bash
firebase projects:list 2>&1 | grep [firebase-project-id]
```

**Pass:** project appears in the list
**Fail:** not listed — run `firebase login` and authenticate with the project Google account.

---

## 11 · Docker or OrbStack (required for GitHub MCP)

```bash
docker --version
```

**Pass:** prints a version number and Docker is running
**Fail:** not found — install OrbStack (recommended on Mac: orbstack.dev) or Docker Desktop.

---

## 12 · GITHUB_TOKEN

```bash
echo $GITHUB_TOKEN
```

**Pass:** prints a token value (not blank)
**Fail:** blank — add `export GITHUB_TOKEN=your_token` to `~/.zshrc` and run `source ~/.zshrc`.

---
---

# Part B — Firebase project & service setup (SERVICE_SETUP.md)

These checks confirm the live Firebase project is actually in the state SERVICE_SETUP.md describes — filling in PROJECT.md or having the CLI installed does not mean any of this has actually been done.

## 13 · Firebase project exists (SERVICE_SETUP.md → Before you start)

```bash
firebase projects:list --json 2>&1 | grep -q "\"YOUR_PROJECT_ID\"" && echo "exists" || echo "MISSING"
```

**Pass:** prints `exists`
**Fail:** run through SERVICE_SETUP.md → Before you start.

---

## 14 · Google Sign-In enabled (SERVICE_SETUP.md → Section 1)

```bash
curl -s -H "Authorization: Bearer $(gcloud auth print-access-token)" \
  "https://identitytoolkit.googleapis.com/admin/v2/projects/YOUR_PROJECT_ID/defaultSupportedIdpConfigs/google.com" | jq '.enabled'
```

**Pass:** prints `true`
**Fail:** prints `false` or a 404 — run through SERVICE_SETUP.md → Section 1.

If the project has already deployed at least once, also check the live domain is authorised:
```bash
curl -s -H "Authorization: Bearer $(gcloud auth print-access-token)" \
  "https://identitytoolkit.googleapis.com/admin/v2/projects/YOUR_PROJECT_ID/config" | jq '.authorizedDomains'
```
**Pass:** the live app URL (from ARCHITECTURE.md → Deployment → Production URL) appears in the list
**Fail:** missing — add it per SERVICE_SETUP.md → Section 1.

**Conditional — only if PROJECT.md → Database and auth → Google Sign-In → Additional sign-in providers is not "Google only":** confirm each listed provider manually in the [Authentication providers page](https://console.firebase.google.com/project/YOUR_PROJECT_ID/authentication/providers) — there's no API check for third-party provider credentials.

---

## 15 · Firestore database(s) created (SERVICE_SETUP.md → Section 2)

```bash
gcloud firestore databases list --project=YOUR_PROJECT_ID --format="value(name)"
```

**Pass:** `(default)` is listed (plus every named database ID from ARCHITECTURE.md → Database architecture, if Pattern B)
**Fail:** missing one — run through SERVICE_SETUP.md → Section 2 for that database.

---

## 16 · Billing / Blaze plan (SERVICE_SETUP.md → Section 3) — conditional, only if Storage or Functions are used

```bash
gcloud billing projects describe YOUR_PROJECT_ID --format="value(billingEnabled)"
```

**Pass:** prints `True`
**Fail:** prints `False` — run through SERVICE_SETUP.md → Section 3.

---

## 17 · Firebase Storage enabled (SERVICE_SETUP.md → Section 4) — conditional, only if PROJECT.md → Tech stack lists Storage

```bash
gcloud storage buckets describe gs://YOUR_PROJECT_ID.firebasestorage.app --project=YOUR_PROJECT_ID 2>&1 | head -1
```

**Pass:** returns bucket metadata
**Fail:** "not found" or permission error — run through SERVICE_SETUP.md → Section 4.

---

## 18 · Cloud Functions deployed (SERVICE_SETUP.md → Section 5) — conditional, only if PROJECT.md → Tech stack lists a backend using Functions

```bash
gcloud functions list --project=YOUR_PROJECT_ID --format="value(name)"
```

**Pass:** the expected function(s) from ARCHITECTURE.md → Cloud Functions pattern are listed
**Fail:** empty or missing one — run through SERVICE_SETUP.md → Section 5.

---

## 19 · Firebase config populated (SERVICE_SETUP.md → Section 6)

```bash
grep -c "FILL IN" [firebase config file path from PROJECT.md → Key file locations] 2>&1
```

**Pass:** prints `0` (no placeholders left) and the file contains an `apiKey` field
**Fail:** placeholders remain, or the file doesn't exist — run through SERVICE_SETUP.md → Section 6.

---

## 20 · AI provider secret set (SERVICE_SETUP.md → Section 7) — conditional, only if PROJECT.md → Tech stack lists AI

```bash
gcloud secrets describe GEMINI_API_KEY --project=YOUR_PROJECT_ID --format="value(name)" 2>&1
```
(substitute the actual secret name from ARCHITECTURE.md → Environment variables, e.g. `OPENAI_API_KEY`)

**Pass:** prints the secret's name
**Fail:** "NOT_FOUND" — run through SERVICE_SETUP.md → Section 7.

> Never use `firebase functions:secrets:access` for this check — it prints the raw secret value to the terminal. `gcloud secrets describe` only confirms the secret exists, without exposing it.

---

## 21 · GitHub Actions deploy authentication (SERVICE_SETUP.md → Section 10)

```bash
gcloud iam workload-identity-pools describe github-actions --location=global --project=YOUR_PROJECT_ID --format="value(state)"
gcloud iam workload-identity-pools providers describe github --workload-identity-pool=github-actions --location=global --project=YOUR_PROJECT_ID --format="value(state)"
```
(if Section 10 used different pool/provider names, list them first: `gcloud iam workload-identity-pools list --location=global --project=YOUR_PROJECT_ID`)

**Pass:** both print `ACTIVE`
**Fail:** not found or not active — run through SERVICE_SETUP.md → Section 10.

---

## 22 · Firebase MCP registered (SERVICE_SETUP.md → Section 11)

```bash
claude mcp list 2>&1 | grep -i firebase
```

**Pass:** shows a `firebase` entry
**Fail:** missing — run through SERVICE_SETUP.md → Section 11, then restart the Claude Code session (registration alone isn't enough — it only takes effect after a restart). Note: `github` and `chrome-devtools` are already provided via the committed `.mcp.json` and don't need per-machine registration — only `firebase` needs this step, since it depends on a per-machine absolute path.

---

## Summary

After running all checks, produce a table:

| Check | Status | Action needed |
|-------|--------|--------------|
| Git identity | ✅/❌ | |
| GitHub SSH | ✅/❌ | |
| GitHub CLI | ✅/❌ | |
| GitHub write access | ✅/❌ | |
| Node.js + npm | ✅/❌ | |
| node_modules | ✅/❌ | |
| jq | ✅/❌ | |
| Build script | ✅/❌ | |
| Environment variables | ✅/❌ | |
| Firebase CLI | ✅/❌ | |
| Docker / OrbStack | ✅/❌ | |
| GITHUB_TOKEN | ✅/❌ | |
| Firebase project exists | ✅/❌ | |
| Google Sign-In enabled | ✅/❌ | |
| Firestore database(s) created | ✅/❌ | |
| Billing / Blaze plan | ✅/❌/N/A | |
| Firebase Storage enabled | ✅/❌/N/A | |
| Cloud Functions deployed | ✅/❌/N/A | |
| Firebase config populated | ✅/❌ | |
| AI provider secret set | ✅/❌/N/A | |
| GitHub Actions deploy auth | ✅/❌ | |
| Firebase MCP registered | ✅/❌ | |

Fix every ❌ before starting development work. Rows marked N/A are fine to leave blank when PROJECT.md confirms that service isn't used on this project.
