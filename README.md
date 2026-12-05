# Firebase Agent-First Project Template

A starting point for Firebase projects built with AI agent workflows (Claude Code, Gemini Code Assist, Cursor).
Clone this, complete the one-time setup below, and your AI assistant is immediately oriented to your project.

**Not a developer?** Read [VIBECODER.md](VIBECODER.md) first — it explains your role in plain English.

---

## First thing to do

Open Claude Code in this folder and type:

```
/precheck
```

Claude will walk you through everything that needs to be installed or configured on your machine.
You only do this once per machine.

---

## Starting every session

Every time you open Claude Code to work on this project, type:

```
/session-start
```

---

## The commands you will use most

| Command | When to use it |
|---------|---------------|
| `/setup-project` | First time only — Claude asks questions and fills in your project details |
| `/feature` | You want to build something new |
| `/bugfix` | Something is broken |
| `/finalise` | The feature is implemented — commit and open a pull request |
| `/deploy` | Deploy the latest version to your live URL |
| `/sync-template` | Pull in improvements from the template this project started from |

---

## What is included

| File / folder | Purpose |
|---------------|---------|
| `VIBECODER.md` | Plain English guide for the non-technical user — start here |
| `AGENTS.md` | Workflow rules for your AI agent (Claude reads this, not you) |
| `PROJECT.md` | Your project's specific details — filled in via `/setup-project` |
| `ARCHITECTURE.md` | Firebase architecture reference — fill in once, keep current |
| `SERVICE_SETUP.md` | One-time Firebase service setup with You / Claude Code roles clearly labelled |
| `.mcp.json` | GitHub and Chrome DevTools MCP servers, pre-configured, project-scoped |
| `.claude/settings.json` | Permissions and hooks (e.g. a build check before every push) |
| `.claude/skills/` | All slash commands for the full workflow, packaged as Claude Code Skills |
| `Docs/features/` | Implementation documents created during planning (one per feature) |
| `Docs/bugfixes/` | Fix plans created during bug investigation (one per bugfix/hotfix) |
| `.env.example` | Environment variable placeholders — copy to `.env` and fill in |

## What is not included

Application source code. Your frontend framework (React, Angular, Vue, etc.) and Firebase config files live alongside these files — added during project setup.

---

## Setting up a new project

1. Use the **Use this template** button on GitHub to create your repo
2. Clone your new repo and open it in Claude Code
3. Run `/precheck` — Claude walks you through machine setup
4. Run your framework scaffold command (e.g. `npm create vite@latest`) to add the frontend
5. Follow `SERVICE_SETUP.md` to configure Firebase in the browser
6. Run `/setup-project` — Claude asks you questions and fills in `PROJECT.md`
7. Run `/session-start` and start building with `/feature`
