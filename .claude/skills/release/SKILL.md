---
name: release
description: Promote everything merged into develop since the last release into main, with peer review. This is the only step in the whole workflow where a merge is gated on review.
---

Work through each step in order.

---

**Step 1 — Sync**

```bash
git fetch origin
git checkout develop && git pull origin develop
git checkout main && git pull origin main
```

(Substitute the actual integration branch name from `PROJECT.md` → Git and GitHub if it isn't literally `develop`.)

---

**Step 2 — Determine what's shipping**

```bash
git log origin/main..origin/develop --oneline
```

Cross-reference `Docs/release-notes/` for files whose "Release tracking" table shows `Merged to main: Pending` — these are the release notes for what's about to ship. If the commit list and the pending release notes don't line up (commits with no corresponding note, or a pending note for something not actually ahead of main), flag it to the user before continuing rather than guessing.

If `origin/main` and `origin/develop` already point to the same commit, tell the user there's nothing to release and stop — do not open an empty PR.

---

**Step 3 — Open the release PR**

```bash
gh pr create --base main --head develop --title "Release: [date or short summary]" --body "..."
```

The PR description must list every feature/fix going out, in plain English, each linked to its release note in `Docs/release-notes/`.

---

**Step 4 — Ask about a reviewer**

> "Would you like this release PR reviewed by the other director before merging?"

If yes, add the reviewer defined in `PROJECT.md` → Git and GitHub. If no, proceed without one — but this is the one PR in the entire workflow that actually gates on review, so lean toward recommending a reviewer here even for a user who normally skips it on regular feature merges.

---

**Step 5 — Report and hand back**

Give the user the PR URL:

> "Release PR is up: [URL]. Once it's approved and merged on GitHub, come back and tell me — I'll verify it's merged, switch us to main, and deploy."

Do not treat it as merged on the user's word alone.

---

**Step 6 — When the user returns after merging**

Verify yourself:

```bash
gh pr view --json state --jq '.state'
```

Only if the output is `MERGED`:

```bash
git checkout main && git pull origin main
```

Deploy per `/deploy` from `main`. Do not update any release notes yet — `main` never receives direct commits, not even docs-only ones; the bookkeeping happens on `develop` in the next step.

---

**Step 7 — Switch back to develop and record what happened**

```bash
git checkout develop && git pull origin develop
```

Branch off for the bookkeeping, because nobody pushes directly to `develop`, not even docs-only changes:

```bash
git checkout --no-track -b chore/release-notes-YYYY-MM-DD origin/develop
```

Update every release note that just shipped: set `Merged to main` and `Deployed` to today's date in its "Release tracking" table. Commit it, naming the paths. Push the branch, then open a PR into `develop` and merge it immediately, as in `/finalise`.

Tell the user: "Confirmed merged and deployed — switched back to develop, and updated the release notes to reflect it."
