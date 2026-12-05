---
name: feature
description: Start the feature planning workflow. Work through every phase in order.
---

**Phase A — Listen**

Ask the user to describe the feature they want. If their description is a single sentence, ask them to elaborate before moving on.

---

**Phase B — Read the codebase and observe the live app silently**

Before asking any questions:

1. Read `PROJECT.md` and `AGENTS.md` to understand where the feature fits and which module it belongs to.
2. Read the relevant source files the feature will touch — components, services, and API routes most likely affected.
3. Read the shared types file for the current data model.
4. Check `Docs/features/` for any prior plan that overlaps with this feature.
5. Run `git log --oneline -10 -- [relevant files]` on the files most likely to be touched — spot any in-progress work or recent changes in the area.
6. Check whether the dev server is running. If it is and `chrome-devtools-mcp` is available, open the app and observe the current UI — find where this feature would live, what the existing navigation looks like, and what design patterns are already in use. This is faster than inferring it from code alone.

Work through this checklist silently — do not ask questions that reading the code or observing the app would answer:
- Does the feature require a new Firestore collection or field? (data model change)
- Does it require a new API endpoint or Cloud Function?
- Does it introduce a new dependency?
- Does it change who can access what? (security rule change)
- Does it need new environment variables?
- Does it have a UI component? Are there design tokens for all required colours and fonts?
- Must it work on both mobile and desktop?

---

**Phase C — Ask everything in one message**

Gather everything still unknown after Phase B, then send a single message structured as:

- **What I found** — one short paragraph, in plain English or in concise technical language if PROJECT.md says the user is technically informed: what the existing app already does that is relevant to this feature. Give the user a chance to correct any misreading before questions are asked.
- **Scope** — one sentence: is this a small change (1–2 files, no data model impact), a medium feature (one module, one service), or a large feature (data model changes, new API endpoint, multiple files)? This helps the user calibrate expectations before approving.
- **Questions** — numbered list, in plain English or concise technical language per PROJECT.md. Omit anything the code already answered. For a technically informed user, include every architectural decision the feature needs (see AGENTS.md Rule 1, Phase C), each with options, trade-offs and your recommendation. If there are no genuine unknowns, say so.
- **Heads up** — flag any of these if they apply: a new dependency is needed (ask for approval), a security rule change is required, the feature changes who can access what, there is a meaningful risk of regression in adjacent functionality, or the scope is larger than the request implied. Omit this section if nothing applies.

Wait for the user's answers before continuing.

---

**Phase D — Write the implementation document**

Create the plan in `Docs/features/`, named per `AGENTS.md` Rule 15, using the template in `AGENTS.md`.

Show it to the user and wait for explicit approval. Do not proceed until the user says yes.

---

**Phase E — Create the branch**

Choose the branch name per the conventions in `AGENTS.md` Rule 2 and check it out. Tell the user which branch is active.

Confirm the dev server is still running after the branch switch. If it stopped, restart it.

---

**Phase F — Build it**

Implement the feature yourself, immediately — there is no handoff to a separate build tool:

1. Follow the implementation document written in Phase D step by step. It is the sole source of truth for this build.
2. Do not deviate from the plan without flagging it to the user first.
3. If chrome-devtools-mcp is available and the dev server is running, exercise the feature in the browser as you go, not just at the end.

---

**Phase G — Verify**

Before calling the feature done:

1. Check off every acceptance criterion from the implementation document — do not report completion until each one genuinely passes.
2. If chrome-devtools-mcp is available, walk through the feature in the browser and confirm no new console errors appear. For any new route/page added, also verify it via a fresh reload or direct URL navigation, not just by clicking to it from within the app — in-app navigation alone won't catch state that's fed by an async listener/service (e.g. a real-time database subscription) racing a component that reads it synchronously on first load.
3. If chrome-devtools-mcp errors when it should be available (the tool is present and the dev server is running), that is not the same as the tool being unavailable. A stale browser-profile lock is a common cause (an error like "The browser is already running for ... Use a different `userDataDir`") — confirm no orphaned browser process actually remains, then remove the stale lock files (`~/.cache/chrome-devtools-mcp/chrome-profile/Singleton{Lock,Socket,Cookie}`) and retry, before falling back to asking the user to verify manually.
4. Report to the user which acceptance criteria passed.

---

**Phase H — Finalise**

Summarise what was built in plain English, then use `/finalise` to commit and merge it straight into develop — no review at this stage; peer review happens later when develop is promoted to main via `/release`.
