# Plan: Firebase Agent-First Project Template

**Status:** Draft
**Created:** June 2026
**Source project:** `appagility-system`

---

## What this is

A standalone local repo — `appagility-firebase-agent-template` — that any Firebase-based project clones as its starting point. It contains **only the AI agent orchestration layer**: the files that Claude Code, Gemini Code Assist, Cursor, and other AI tools read at session start to understand the project, the workflow, and the rules. No application source code is included, because the tech stack (React, Angular, Vue, plain JS, etc.) varies per project.

When a developer starts a new Firebase project, they clone this template, fill in the `[FILL IN]` placeholders across the agent files, and their AI tools are immediately oriented — workflow rules, planning phases, branch conventions, security rules, deployment pattern — without any manual onboarding.

---

## Template file structure

```
appagility-firebase-agent-template/
├── .claude/
│   ├── settings.json          ← Firebase MCP + GitHub MCP pre-configured
│   └── commands/
│       ├── session-start.md
│       ├── new-feature.md
│       ├── bugfix.md
│       ├── finalise.md
│       ├── deploy.md
│       ├── mcp-check.md
│       ├── precheck.md
│       └── setup-project.md
├── Docs/
│   └── features/
│       └── .gitkeep           ← placeholder so the directory commits
├── AGENTS.md                  ← universal workflow rules (generic)
├── ARCHITECTURE.md            ← Firebase architecture template (fill-in)
├── CLAUDE.md                  ← session-start for Claude Code (generic)
├── GEMINI.md                  ← session-start for Gemini (generic)
├── PROJECT.md                 ← project-specific fill-in template
├── SERVICE_SETUP.md           ← Firebase service setup guide (generic)
├── VIBECODER.md               ← plain English guide for the non-technical user
├── README.md                  ← how to use this template
├── .env.example               ← environment variable placeholders
└── .gitignore                 ← Node/Firebase standard + .info.md
```

**Not included:** `src/`, `functions/`, `firebase.json`, `firestore.rules`, `package.json`, `tsconfig.json`, any build config. Those belong to the project, not the template.

---

## Step-by-step execution

### Step 1 — Create the new local repo

```bash
mkdir ~/code/appagility-firebase-agent-template
cd ~/code/appagility-firebase-agent-template
git init
git checkout -b main
```

Create a `README.md` immediately so the first commit is meaningful. See the README spec in Step 9 below.

---

### Step 2 — Create the `.claude/` directory and `settings.json`

**Source:** `.claude/settings.json` from this project
**Action:** Copy, then strip the `PreToolUse` hook — that hook runs `npm install` before every Bash call, which is a project-specific convenience, not a universal default.

**Result — `settings.json` should contain only:**

```json
{
  "mcpServers": {
    "firebase": {
      "command": "npx",
      "args": ["-y", "firebase-tools@latest", "mcp"]
    },
    "github": {
      "command": "docker",
      "args": [
        "run", "-i", "--rm",
        "-e", "GITHUB_PERSONAL_ACCESS_TOKEN",
        "ghcr.io/github/github-mcp-server"
      ],
      "env": {
        "GITHUB_PERSONAL_ACCESS_TOKEN": "${GITHUB_TOKEN}"
      }
    }
  }
}
```

Add a third MCP for browser debugging — required by `/bugfix` to observe console errors and network failures:

```json
    "chrome-devtools": {
      "command": "npx",
      "args": ["-y", "@chrome-devtools/mcp@latest"]
    }
```

> Verify the exact package name from https://github.com/ChromeDevTools/chrome-devtools-mcp before publishing the template — the npm package name may differ from the repo name.

All three MCP servers are universal — Firebase MCP for project management, GitHub MCP for PR automation, Chrome DevTools MCP for browser-side debugging on every bug investigation.

---

### Step 3 — Copy `.claude/commands/` as-is

**Source:** All files from `.claude/commands/` in this project, plus two new ones to write.
**Action:** Copy the existing six verbatim — they contain no project-specific content. Write two new commands from scratch.

Files to copy:
- `session-start.md`
- `new-feature.md`
- `bugfix.md` ← already written during appagility-system development
- `finalise.md`
- `deploy.md`
- `mcp-check.md`
- `precheck.md`

Files to write new:
- `setup-project.md` ← guided interactive session that fills in `PROJECT.md` for the VibeCoder in plain English. Claude asks questions ("What does your app do?", "Who will sign in?", "Will it use AI?") and writes the answers into the placeholders. This is the highest-value command for a non-technical user — it replaces the "20–30 minutes of honest writing" with a conversation.

These slash commands implement the full workflow defined in `AGENTS.md`. They are already written generically and reference `PROJECT.md` and `AGENTS.md` for any project-specific details.

---

### Step 4 — `AGENTS.md`

**Source:** `AGENTS.md` from this project
**Action:** Copy, then make the following targeted edits:

1. **MCP servers section** — the current text says "See PROJECT.md → MCP servers". Keep this — it's already generic.
2. **Rule 2 — Branches** — currently references `develop` as an example integration branch. Change all specific branch names to `[integration-branch]` and add a note that the project's protected branches are defined in `PROJECT.md`.
3. **Rule 15 (commit messages)** — the current file references "Rule 14" as the commit rule. Check for any numbered-rule references that assume a specific rule count and make them relative ("see the commit message rule below") if needed.
4. **No other changes needed** — `AGENTS.md` was written generically from the start. All project-specific details (reviewer name, GitHub remote, build agent name, stack) already say "defined in `PROJECT.md`".

---

### Step 5 — `CLAUDE.md`

**Source:** `CLAUDE.md` from this project
**Action:** Copy, then edit the session-start pull commands.

Current (project-specific):
```bash
git fetch origin && git checkout main && git pull origin main && git checkout develop && git pull origin develop
```

Replace with a generic version that defers to `PROJECT.md`:
```bash
# Pull all protected branches defined in PROJECT.md (typically main and an integration branch):
git fetch origin && git checkout main && git pull origin main
# If the project uses a develop or staging branch:
# git checkout develop && git pull origin develop
```

Add a note after the pull block:
> The protected branches for this project are defined in `PROJECT.md` → Git and GitHub.

Everything else in `CLAUDE.md` (`@AGENTS.md` include, dependency check, dev server check) stays unchanged.

---

### Step 6 — `GEMINI.md`

**Source:** `GEMINI.md` from this project
**Action:** Apply the same branch edit as Step 5. The file is otherwise already generic.

---

### Step 7 — `PROJECT.md`

**Source:** `PROJECT.template.md` from this project
**Action:** Copy verbatim, renamed to `PROJECT.md`.

This file already exists as a complete fill-in template. No changes needed beyond the rename. It contains `[FILL IN]` placeholders for every section: stack, key file locations, GitHub settings, design system, database and auth, AI gateway, environment variables, data model, telemetry, domain rules, and running locally.

The only addition to consider: add a **Firebase-specific hints** callout at the top of the Database and Auth section, since this is explicitly a Firebase template:

> **Firebase projects:** your database init file is typically `src/lib/firebase.ts` or similar. Export named instances (`crmDb`, `pmDb`, etc.) from that single file. Never call `getFirestore()` directly in a component.

---

### Step 8 — `ARCHITECTURE.md`

**Source:** `ARCHITECTURE.md` from this project
**Action:** Complete rewrite. This is the file that is most AppAgility-specific and needs the most work.

The rewritten file should be a **Firebase architecture template** with `[FILL IN]` sections. It should explain the common Firebase patterns so that a build agent reading it understands the shape of any Firebase project, not just this one.

**Sections to include in the rewritten file:**

#### 1. Overview
```
[FILL IN — what is this app, who uses it, what does it do]
```

#### 2. Firebase services in use
A checklist-style table — tick which Firebase services the project uses:
- Firebase Hosting (SPA or SSR)
- Firestore (single database vs multiple named databases)
- Firebase Auth (providers: Google / Email / etc.)
- Cloud Functions
- Firebase Storage
- Firebase Extensions (if any)

Each checked service gets one line describing how it's used in this project.

#### 3. Database architecture
Two options documented as named patterns, with guidance on when to choose each:

**Pattern A — Single Firestore database** (default)
One `db` export from the firebase init file. All collections in one database. Simpler — right for most projects.

**Pattern B — Multiple named Firestore databases**
Separate database instances per logical module (e.g. `crmDb`, `pmDb`). Provides data isolation at the Firebase level. Right for larger projects with clear module boundaries and distinct access patterns. Each module's service layer imports only its own db instance.

The project fills in which pattern it uses and why.

#### 4. Source code structure
```
[project-root]/
├── src/                 ← [FILL IN — frontend framework structure]
├── functions/           ← Cloud Functions (if used)
│   └── src/
│       └── index.ts     ← exports all functions
├── firebase.json        ← Hosting + Functions routing config
├── firestore.rules      ← Security rules for all databases
└── [framework config]   ← vite.config.ts / angular.json / etc.
```

#### 5. Cloud Functions pattern
Generic documentation of the `/api/**` → Cloud Functions routing pattern, with a template for how to add a new endpoint. References `firebase.json` rewrite rule pattern.

#### 6. Authentication flow
Generic Firebase Auth flow: sign-in → Firebase User → ID token → Firestore rules validate. Notes on Google OAuth scopes, how to pass tokens to Cloud Functions.

#### 7. Security model
Generic Firebase security model checklist:
- Firestore rules enforce auth (never leave collections open)
- AI API keys server-only (Cloud Functions env vars)
- Client-side keys are only Firebase config (safe to expose)
- Module isolation (if using Pattern B — no cross-database writes)

#### 8. Deployment commands
Standard Firebase CLI commands — these are identical across all Firebase projects:
```bash
npm run build            # build frontend
firebase deploy          # deploy everything
firebase deploy --only hosting
firebase deploy --only functions
firebase deploy --only firestore:rules
```

#### 9. Environment variables
Generic table: which variables are client-visible (Firebase config — safe), which are server-only (API keys — Cloud Functions env).

---

### Step 9 — `SERVICE_SETUP.md`

**Source:** `SERVICE_SETUP.md` from this project
**Action:** Rewrite, stripping AppAgility-specific account names, project IDs, and services.

The rewritten file covers the standard Firebase service setup that every Firebase project needs to walk through once:

1. **Firebase project creation** — console.firebase.google.com, choosing a project ID
2. **Firebase Authentication** — enabling providers (Google OAuth, Email/Password, etc.), adding authorised domains after deployment
3. **Firestore** — enabling the database, choosing a region, creating named databases if using Pattern B
4. **Firebase Storage** — enabling, setting default rules
5. **Cloud Functions** — enabling billing (required for Functions), setting environment variables via `firebase functions:secrets:set` or the console
6. **Firebase Hosting** — automatic with `firebase.json`, just needs the build output directory filled in
7. **Optional: AI provider key** — generic section for whichever AI provider the project uses (Gemini, OpenAI, etc.). Emphasises server-only placement.
8. **GitHub Actions CI/CD** — optional section on setting up `FIREBASE_TOKEN` or Workload Identity for automated deploys

Remove: AppAgility-specific account names, admin@appagility.ai references, and project IDs.

**Keep:** The "Responsible" column that distinguishes what the VibeCoder does in the browser/console from what Claude does via the CLI. This is exactly the clarity a non-technical user needs — it tells them precisely which steps are theirs to own and which ones Claude handles automatically. It should be re-framed generically (replace "Vibe Coder" role label with "You" and "Claude Code" stays as-is).

---

### Step 10 — `README.md`

**Action:** Create fresh. This file explains the template to whoever clones it.

The README is the first thing a VibeCoder reads. It must answer three questions immediately: what is this, what do I do first, and what do I say to Claude?

**Content:**

```markdown
# Firebase Agent-First Project Template

A starting point for Firebase projects built with AI agent workflows (Claude Code, Gemini Code Assist, Cursor).
Clone this, complete the one-time setup below, and your AI assistant is immediately oriented to your project.

**Not a developer?** Read VIBECODER.md first — it explains your role in plain English.

## First thing to do

Open Claude Code in this folder and type:

    /precheck

Claude will walk you through everything that needs to be installed or configured on your machine.
You only do this once per machine.

## Starting a new session

Every time you open Claude Code to work on this project, type:

    /session-start

## The four commands you'll use most

| Type this | When |
|-----------|------|
| `/setup-project` | First time only — Claude asks questions and fills in your project details |
| `/feature` | You want to build something new |
| `/bugfix` | Something is broken |
| `/finalise` | The build agent says it's done and you want to commit and open a PR |

## What's included

- AGENTS.md — workflow rules for your AI agent (Claude reads this, not you)
- PROJECT.md — your project's specific details (filled in via /setup-project)
- VIBECODER.md — your plain English guide to working with Claude Code
- SERVICE_SETUP.md — one-time Firebase service setup (browser tasks vs Claude tasks clearly labelled)
- .claude/settings.json — Firebase, GitHub, and Chrome DevTools MCPs pre-configured

## What's not included

Application source code. Your framework (React, Angular, Vue, etc.) and Firebase config
live here too — added during project setup.
```

---

### Step 11 — `VIBECODER.md`

**Action:** Create fresh. This is the human-facing companion to `AGENTS.md` — written for the non-technical person, not the AI.

`AGENTS.md` is a rulebook for Claude. `VIBECODER.md` is a plain English explanation of the workflow for the person sitting at the keyboard. It should cover:

1. **Your role vs Claude's role** — two columns: "Your job" (describe, approve, run the one step Claude can't) vs "Claude's job" (read the code, make decisions, write everything, open PRs).

2. **The four phases of every piece of work** — described in plain English with no jargon:
   - You describe what you want → Claude asks questions → you answer
   - Claude shows you a plan → you approve it
   - The build agent builds it → you test it in the browser
   - Claude commits and opens a PR → you merge it on GitHub → you tell Claude it's merged

3. **The commands — what each one does in one sentence** (same table as README but with "what happens" column).

4. **Things that are always your job** — the procedural steps Claude cannot own reliably:
   - Running the framework scaffold command when starting a new project
   - Clicking buttons in the Firebase Console to enable services
   - Adding secrets to `.env`
   - Merging PRs on GitHub
   - Telling Claude when a PR has merged

5. **When something goes wrong** — what to do if Claude seems confused or goes in the wrong direction: type `/session-start` to reset, or describe the problem and ask Claude to stop and reassess.

---

### Step 12 — `.gitignore`

**Action:** Create fresh using the standard Node/Firebase template.

Key entries to include:
```
# Dependencies
node_modules/

# Build output
dist/
.next/
build/

# Firebase
.firebase/
firebase-debug.log
firestore-debug.log
ui-debug.log

# Environment
.env
.env.local
.env.*.local

# IDE
.DS_Store
*.swp
.vscode/settings.json

# Agent working files — not committed
*.info.md
```

The `.info.md` exclusion carries over from this project's convention.

---

### Step 13 — `.env.example`

**Action:** Create fresh. An empty file with commented placeholders so the VibeCoder knows where secrets go from day one.

```bash
# Firebase config is NOT stored here — it lives in firebase-applet-config.json (safe to commit)

# AI provider key — server-side only, never expose to the browser
# GEMINI_API_KEY=

# Add any other server-only secrets below
```

The comment on the first line is important — VibeCoder users often try to put Firebase config in `.env` because they don't understand the distinction. Pre-empting that confusion saves a support conversation.

---

### Step 14 — `Docs/features/.gitkeep`

**Action:** Create an empty `.gitkeep` file so the `Docs/features/` directory commits to git. This is where implementation documents land during the planning phase (Rule 1 of AGENTS.md), so the directory needs to exist from the start.

---

### Step 15 — Initial commit

```bash
git add .
git commit -m "chore: initial Firebase Agent-First template

Universal AI agent orchestration layer for Firebase projects.
Includes AGENTS.md workflow rules, CLAUDE.md/GEMINI.md session-start,
PROJECT.md fill-in template, ARCHITECTURE.md Firebase reference,
SERVICE_SETUP.md onboarding guide, and .claude/ commands + MCP config."
```

---

### Step 16 — GitHub repo (optional, do when ready)

Create a new GitHub repo under the AppAgility organisation named `appagility-firebase-agent-template`. Push `main`. Set the repo as a **GitHub Template Repository** in Settings → General → Template repository — this allows any future project to use "Use this template" rather than cloning manually.

---

## Acceptance criteria

- [ ] A non-technical user who has just cloned the template knows exactly what to type into Claude Code as their first message — it is on the first screen they see
- [ ] Cloning the template into a new directory and opening it in Claude Code produces a working `/session-start` without errors
- [ ] Every `[FILL IN]` placeholder is clearly marked and documented with a guidance note
- [ ] No AppAgility-specific content remains in any file (project name, account names, module names, Firebase project IDs)
- [ ] `ARCHITECTURE.md` documents both the single-database and multi-database patterns so a build agent can identify which one the project uses from reading PROJECT.md
- [ ] `.claude/settings.json` MCP servers load without modification on a fresh machine (environment variable references only, no hardcoded tokens)
- [ ] `SERVICE_SETUP.md` clearly labels every step as "You" (browser/console) or "Claude Code" (CLI) so a non-technical user knows their role at each step
- [ ] `VIBECODER.md` explains the four phases of every piece of work in plain English with no jargon
- [ ] The `.gitignore` excludes `.info.md`, `node_modules/`, `.env`, `.firebase/`, and `dist/`
- [ ] The `Docs/features/` directory exists and is tracked by git

---

## What to do after this template is live

When starting any new Firebase project:

1. Clone `appagility-firebase-agent-template`
2. Fill in `PROJECT.md` — 20–30 minutes of honest writing
3. Update `ARCHITECTURE.md` — tick which Firebase services you're using and choose a database pattern
4. Add your framework scaffolding (`npm create vite@latest`, `ng new`, etc.) into the same directory
5. Run `/mcp-check` to confirm the Firebase MCP is connected to the new Firebase project
6. Start building with `/feature`
