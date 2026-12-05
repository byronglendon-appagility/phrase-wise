---
name: session-start
description: Run the session-start checklist in order. Do not skip any step. This checklist protects two things at once - protected branches must be current, and a developer's in-progress feature branch must never be abandoned or silently rewritten.
---

## Step 1 — Read state before touching anything

Run these (all read-only, safe to run unconditionally):

```bash
git fetch origin
git branch --show-current
git status --porcelain=v2 --branch
```

From the output, determine:
- **Current branch** — is it `main`, the integration branch (e.g. `develop`), or something else (a feature/fix/ui/phase branch)?
- **Dirty working tree?** — any modified, staged, or untracked files (`status --porcelain` is non-empty).
- **Ahead/behind** — is the current branch ahead of and/or behind its upstream (from the `branch.ab` line)?

Do not check out anything yet. Branch the rest of this checklist on what you find.

---

## Step 2a — Current branch is `main` or the integration branch

This is the simple case — same as before, with one guard:

- If the working tree is **dirty**: stop. Nobody should have uncommitted edits sitting directly on a protected branch (per AGENTS.md Rule 2). Tell the user exactly what files are modified/untracked and ask what they want to do (move the changes to a new branch, stash them, or commit them) before pulling. Do not pull over a dirty protected branch without asking.
- If the working tree is **clean**: pull as normal.
  ```bash
  git checkout main && git pull origin main
  git checkout [integration-branch] && git pull origin [integration-branch]   # if this project uses one
  ```
  Return to whichever of these the user was actually on.
  If any pull fails, report the error before continuing.

---

## Step 2b — Current branch is a feature/fix/ui/phase branch (someone's in-progress work)

**Never check out `main` or the integration branch in this case.** Doing so silently strands the developer off their branch — that is the bug this checklist exists to prevent. The goal here is to bring the feature branch up to date with the integration branch *in place*, via rebase, without touching or losing anything uncommitted.

1. **Dirty working tree?**
   If `git status` shows modified, staged, or untracked files, **do not rebase automatically.** Uncommitted work and rebases don't mix safely, and only the developer knows whether they're mid-thought.
   Tell the user plainly what's uncommitted, and ask — don't decide for them:
   > "You've got uncommitted changes on `[branch]`: [list files]. Want me to (a) leave everything as-is and just start the dev server, (b) stash your changes, sync with [integration branch], and restore them, or (c) hold off entirely so you can commit first?"
   Proceed based on their answer. If they choose to stash-and-restore, use `git stash push -u` before rebasing and `git stash pop` immediately after — and if the pop conflicts, stop and show them exactly what's conflicting rather than resolving it yourself.

2. **Clean working tree — check if a sync is even needed.**
   If the current branch is not behind `origin/[integration-branch]`, skip rebase entirely and say so — nothing to sync.

3. **Clean working tree, behind the integration branch — check for an open PR before rebasing.**
   ```bash
   gh pr view --json state,number -q '.state' 2>/dev/null
   ```
   A rebase rewrites commit history. If this branch already has commits pushed to `origin/[branch]` (i.e. it's ahead of its own upstream) **and** an open PR exists, rewriting history means a force-push will eventually be needed, which can disrupt an in-review PR. In that case, ask first:
   > "`[branch]` has an open PR (#N) and already has commits pushed. Rebasing now means you'll need to force-push before that PR reflects the update. Want me to rebase anyway, merge instead, or leave it alone for now?"
   Otherwise (no open PR, or nothing pushed yet), proceed automatically — this is the routine, low-risk case:
   ```bash
   git rebase origin/[integration-branch]
   ```

4. **Rebase result:**
   - **Clean:** report success. If the branch was already pushed to origin, note that it has now diverged from `origin/[branch]` and will need a force-push next time it's shared — do not force-push yourself; that happens later, with confirmation, as part of `/finalise` or an explicit user request.
   - **Conflicts:** stop immediately. Do not attempt to resolve them yourself. Run `git status` to list the conflicting files, show them to the user, and ask whether they want to resolve manually (you can help once they've told you the intended resolution) or abort with `git rebase --abort`. Never guess at a conflict resolution on someone else's in-progress code.

---

## Step 3 — Dependencies

Same regardless of branch:

```bash
test -d node_modules || npm install
```

## Step 4 — Dev server

Read `package.json` for the `dev` script (fall back to `README.md` if absent) and start it in the background.

---

## Step 5 — Report back in plain English

Always include:
- Which branch is active now (confirm it's the **same branch the user was on**, unless they asked you to switch).
- What happened with sync: nothing needed / rebased cleanly / rebase paused on conflicts / skipped and why / waiting on the user's answer to a question above.
- Whether anything needed installing.
- The dev server URL, or the error output if it failed to start.
