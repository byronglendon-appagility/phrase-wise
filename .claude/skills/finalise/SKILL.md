---
name: finalise
description: Implementation is complete. Follow the post-build workflow from AGENTS.md Rule 2.
---

1. **Review the diff**
   Read all changed files and confirm the work matches the implementation document in Docs/features/ (or the fix plan, for bugfix/hotfix work).

2. **Summarise in plain English**
   Tell the user in two or three sentences what was built. No jargon.

3. **Ask for the go-ahead**
   > "Ready to save this and merge it into develop? I'll commit everything and merge it straight in — no review needed at this stage; that happens later when develop is promoted to main."
   Wait for confirmation before running any git commands.

4. **Commit**

   **4a. Prepare the release note and close out the plan doc**
      - Determine which kind of plan doc this branch has: a feature implementation document (`Docs/features/`) or a bugfix/hotfix plan (`Docs/bugfixes/`).
      - Write the release note in `Docs/release-notes/`, named per `AGENTS.md` Rule 15, matching the branch/doc name. Written for a non-technical audience (management/stakeholders): Summary, What changed for users, Why we did this, Risk/Testing, What's next, and a "Release tracking" table (implementation plan link, feature branch, Merged to `develop`, Merged to `main`, Deployed). "Merged to develop" will be true by the merge step below, so date it rather than marking it Pending. "Merged to main" and "Deployed" stay `Pending` until `/release` does them. Match the tone and structure of the most recent file already in `Docs/release-notes/` — read one before writing.
      - Update the plan doc's `**Status:**` line to `Complete`, add a `**Completed:** YYYY-MM-DD` line, and add a `**Release note:**` line linking the file above.
      - Move the plan doc into its own `complete/` subfolder with plain `mv` (not `git mv`), creating the folder first with `mkdir -p`: `Docs/features/` → `Docs/features/complete/` for a feature doc, or `Docs/bugfixes/` → `Docs/bugfixes/complete/` for a bugfix/hotfix plan. For a bugfix/hotfix plan, then stage its removal from the old folder with `git add -u Docs/bugfixes/`. Feature plans need no staging, because all of `Docs/features/` is gitignored (see AGENTS.md → Local-only docs). The moved copy stays local-only either way: never `git add -f` it, and do not fix links that point into local-only folders.

   **4b. Commit**
      - Include the release note, the plan doc's removal from its old folder, and the code changes in this same commit — the docs document what the commit does.
      - Commit everything with a clear message (see Rule 14 for message style).

5. **Push and open a PR into develop**
   ```bash
   git push -u origin [branch-name]
   gh pr create --base [integration-branch] --title "..." --body "..."
   ```
   Target the integration branch defined in PROJECT.md — never main directly. PR description must include: what was built, why, and the acceptance criteria checklist. This PR exists for a visible diff and history on GitHub, not as a review gate.

6. **Merge immediately — no reviewer, no waiting**
   ```bash
   gh pr merge --merge --delete-branch
   ```
   Verify it actually merged:
   ```bash
   gh pr view --json state --jq '.state'
   ```
   Do not proceed to step 7 unless this reports `MERGED`.

7. **Switch back and clean up**
   ```bash
   git checkout [integration-branch] && git pull origin [integration-branch]
   ```
   If `--delete-branch` didn't already remove the local branch, delete it too:
   ```bash
   git branch -d [branch-name]
   ```

8. **Report**
   Give the user the PR URL and tell them it's merged into develop:
   > "That's merged into develop. Say the word whenever you want this — and anything else on develop — promoted to main; I'll open a reviewed release PR at that point (`/release`)."

Never ask about a reviewer in this command — peer review only happens on the develop → main release PR, handled by `/release`.
