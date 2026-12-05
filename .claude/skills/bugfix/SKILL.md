---
name: bugfix
description: Run the bug investigation and fix workflow. Work through every phase in order.
---

**Phase A — Reproduce before touching anything**

Ask the user for:
- Exact steps to trigger the bug
- Expected vs actual behaviour
- Any error message shown in the UI or browser
- When it first appeared (after a recent deploy? always been there? specific data?)
- Whether it affects all users or only specific accounts / data

Do not skip this even if the bug sounds obvious. An imprecise reproduction leads to a fix that misses the real cause.

---

**Phase B — Observe the live app**

Ensure the dev server is running (check `package.json` for the dev script; start it in the background if not already running).

Then check whether the `chrome-devtools-mcp` tool is available in your toolset:

- **If yes:** Open the app in the browser via the MCP, navigate through the reproduction steps, and capture:
  - Console errors and warnings
  - Failing or unexpected network requests (status codes, payloads, response bodies)
  - Any relevant DOM state
  Record everything before reading a single line of source code.

- **If no:** You can see server-side terminal output but not browser console or network traffic. Note this limitation and proceed with what is observable. Tell the user:
  > "I can see server logs but not the browser console or network tab. For future bugs, installing the Chrome DevTools MCP (https://github.com/ChromeDevTools/chrome-devtools-mcp) would let me observe client-side errors directly."

- **If it errors mid-session** (the tool is installed and the dev server is running, but a call fails): that is not the same as "not available." A stale browser-profile lock is a common cause (an error like "The browser is already running for ... Use a different `userDataDir`") — confirm no orphaned browser process actually remains, then remove the stale lock files (`~/.cache/chrome-devtools-mcp/chrome-profile/Singleton{Lock,Socket,Cookie}`) and retry, before falling back to the server-logs-only path above.

---

**Phase C — Read the code silently**

- Read `PROJECT.md` and `AGENTS.md` to understand the module the bug lives in
- Read the files most likely involved based on the reproduction steps and any errors observed
- Read the shared types file for data shape mismatches
- Run `git log --oneline -20 -- <affected-file>` on the most likely files — if a recent commit introduced the bug, that narrows the root cause immediately
- Check Firestore security rules if the bug involves missing or blocked data

Do not ask questions that reading the code or git log would answer.

---

**Phase D — Identify root cause and assess scope**

Before writing any fix, state explicitly in one message:

1. **Root cause** — what is broken and exactly why (one sentence)
2. **Scope** — how many files does the fix touch? Does it require a data model or security rule change?
3. **Branch type decision:**

| Situation | Branch |
|-----------|--------|
| 1–2 files, no data model or rule changes, low regression risk | `hotfix/short-description` |
| Multiple files, data model change, security rule change, or systemic cause | `bugfix/short-description` |

Tell the user: *"This is a [hotfix / bugfix] because [one-sentence reason]. I'll branch as `[type]/[name]`."*

Wait for the user to confirm before continuing.

---

**Phase E — Write a short fix plan**

Not a full implementation document — just enough to confirm the approach before writing code:

- Root cause (one sentence)
- Each file that changes and what changes in it
- Any security rule or data model change
- Regression risk: what adjacent behaviour might this affect?

Write this plan to a file in `Docs/bugfixes/`, named per `AGENTS.md` Rule 15, before showing it to the user.

Show the plan and wait for explicit approval.

---

**Phase F — Create the branch and implement**

Create and check out the branch. Then implement the fix:

- Make the **minimal change** that addresses the root cause. Do not refactor, clean up, or improve surrounding code — that belongs in a separate PR.
- If the fix requires a security rule change, update the rules file in the same branch.
- If the fix requires a data model change, update the data model doc before writing code (Rule 10).
- Never use `any` or disable TypeScript checks as a shortcut.

---

**Phase G — Verify**

After implementing:

1. Walk through the exact reproduction steps from Phase A — confirm the bug no longer occurs.
2. If `chrome-devtools-mcp` is available, confirm no new console errors appear on the affected flow. If the affected flow involves a route/page that's new or was recently changed, also verify it via a fresh reload or direct URL navigation, not just in-app navigation — that's what catches state fed by an async listener/service racing a component that reads it synchronously on first load.
3. If chrome-devtools-mcp errors when it should be available, the same stale browser-profile lock issue from Phase B often applies — retry after clearing it before falling back to whatever's observable without it.
4. Test one or two adjacent flows for regressions — if you fixed a save, check that load still works; if you fixed a list, check that detail view still works.
5. Report to the user: what you tested and the outcome of each check.

Do not mark the fix as done until you have verified the original reproduction steps pass.

---

**Phase H — Finalise**

When verification passes:

- Summarise what changed in plain English (two sentences max)
- Ask for the go-ahead before committing
- Use `/finalise` to commit and merge it straight into develop — hotfix and bugfix branches both skip review at this stage; peer review only happens later, when develop is promoted to main via `/release`

The PR description must include:
- What the bug was (from the user's perspective, not the code)
- Root cause (one technical sentence)
- What was changed
- How it was verified
