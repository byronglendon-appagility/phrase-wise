# Feature: `/sync-template` command
**Status:** Draft
**Branch:** chore/sync-template-command
**Plan created:** 2026-07-10

---

## Part 1 — Overview

### Summary
A new slash command, `/sync-template`, that a user runs inside a project that was originally cloned from `appagility-firebase-agent-template`. It compares the entire template repo against the current project and, for every file:
- adds anything genuinely new,
- applies anything changed upstream that the user never touched locally,
- and for files the user *has* customized (expected for `PROJECT.md`, `ARCHITECTURE.md`, etc.) — reasons about what actually changed upstream and either merges it into the local version in context, or, if it's not confident that's the right call, asks the user directly.

This solves the problem that once a project is cloned from the template, it has no ongoing link back to it, so template improvements never reach existing projects automatically — including improvements to files that are *meant* to diverge per project, which a simple "sync only generic files" approach would permanently miss.

### Who uses it
Any developer or VibeCoder working in a project that was bootstrapped from this template, once they want to pick up improvements made to the template since they cloned it.

### Methodology fit
This is tooling/process work, not a change to any project's core domain workflow. Not applicable.

### Concerns raised
- **No allow-list or deny-list.** Every file in the template is a sync candidate — not just the files that never deviate. This is safe here specifically because the template repo only ever contains the orchestration layer (no application source), so there's nothing in it that could end up somewhere it shouldn't.
- **Files meant to deviate need real reasoning, not just hash comparison.** A binary "did this change / didn't it" check can't decide whether an upstream change to `PROJECT.md`'s structure should be woven into an already-filled-in project file. This requires an actual three-way diff — what the file looked like in the template last time it was synced (base), what it looks like now (upstream), and what the local project's version looks like now (local) — followed by a judgment call.
- **How to store the "base" reference.** Approved approach: keep a mirrored snapshot of every synced file as it looked at the time of last sync, rather than just a hash. This makes the three-way diff a straightforward file comparison instead of needing template git history.
- **Ambiguous merges.** Approved approach: if Claude is confident an upstream change is additive and doesn't touch content the user customized, apply it in context (not verbatim replacement) and note it in the summary. If it's genuinely unclear how — or whether — an upstream change should land in a customized file, stop and ask the user directly, in the same session, rather than deferring the decision to a sibling file for later manual review.
- **Relevance, not just structural fit.** Added after initial implementation: being structurally safe to merge isn't sufficient on its own — Claude should also judge whether the change is genuinely relevant to this project's actual setup (per its filled-in `PROJECT.md`/`ARCHITECTURE.md`) before auto-applying it. Critically, low confidence about relevance is a reason to *ask*, never a reason to *silently skip* — the risk of quietly dropping a change that was meant to apply everywhere is worse than asking one extra question.
- **First run, nothing synced before.** Every file is a "first encounter." Resolution: treat the current template content as the baseline snapshot going forward, but don't touch any locally existing file on this first pass — there's no prior state to diff against yet, so there's no way to know whether an existing local file already diverged on purpose. Only genuinely missing files get added on the first run.

### Acceptance criteria
1. A user can run `/sync-template` in any project cloned from this template and get a clear, grouped report: Added / Updated / Merged / Unchanged / Needs your input.
2. Running it with nothing to change reports "already up to date" and creates no branch, commit, or PR.
3. Files unchanged locally since last sync are updated automatically when the template's version differs — no questions asked.
4. Files customized locally are never silently overwritten. Upstream changes to them are either merged in context or the user is asked directly during the run — never guessed at.
5. The first run on an existing project only adds missing files; it does not touch any file that already exists locally.
6. The command creates its own branch and follows the normal Rule 2 commit/PR flow (summary → approval → commit → PR → optional reviewer) rather than committing directly to a protected branch.
7. The command and its snapshot mechanism are themselves part of what gets synced, so future improvements to `/sync-template` propagate to projects that already have it.

---

## Part 2 — Execution guide

> Written for the build agent (in this repo's case, likely Claude Code itself, since this repo has no application stack of its own).

### Prerequisites
- None beyond a normal git checkout of the consuming project, `gh` CLI available, and network access to `github.com`.

### Step-by-step instructions

#### Step 1 — Create the command file
**File:** `.claude/commands/sync-template.md`
**Action:** Create

Plain markdown, no frontmatter, matching the style of `.claude/commands/session-start.md`. Must contain the following, spelled out concretely — this is executed by Claude reasoning through it live, not a deterministic script, so the instructions need to make the judgment calls explicit rather than hand-waving "merge intelligently":

**Fixed values baked into this file:**
```
TEMPLATE_SOURCE = https://github.com/AppAgility-Limited/appagility-firebase-agent-template.git
SNAPSHOT_DIR    = .claude/.template-sync/base/
META_PATH       = .claude/.template-sync/meta.json
```

**Algorithm:**

1. Determine the base branch: read `PROJECT.md` → Git and GitHub → Integration branch (fall back to `main` if trunk-based, or if `PROJECT.md` is still an unfilled template). Confirm the working tree is clean before proceeding — if dirty, stop and ask the user to commit or stash first, per Rule 2.
2. Fetch and pull the base branch to latest.
3. Clone the template into a temp directory:
   ```bash
   git clone --depth 1 https://github.com/AppAgility-Limited/appagility-firebase-agent-template.git <tmpdir>
   ```
4. Walk every file in the template clone (skip `.git/`).
5. **For a path P that doesn't exist locally at all:**
   Copy it in verbatim. Mark "Added". Write the same content to `SNAPSHOT_DIR/P` as the new base reference.
6. **For a path P that exists locally but has no snapshot at `SNAPSHOT_DIR/P` yet (first encounter):**
   Leave the local file untouched. Write the *template's current* content to `SNAPSHOT_DIR/P` (this establishes the base for future runs — it does not mean the local file matches it). Mark "Baseline recorded (not compared)". Optionally, if the local file's content already differs from the template's, note that in the summary purely as information (e.g. "PROJECT.md already differs from the template — this is expected and nothing was changed").
7. **For a path P that exists locally and already has a snapshot at `SNAPSHOT_DIR/P` (normal case, second run onward):**
   - Diff `SNAPSHOT_DIR/P` (base) against the template clone's current version of P → this is the **upstream delta**.
   - Diff `SNAPSHOT_DIR/P` (base) against the local file → this is the **local customization**.
   - If upstream delta is empty: nothing to do. Mark "Unchanged" (or "Customized, no upstream change" if local customization is non-empty).
   - If upstream delta is non-empty and local customization is empty (file untouched by the user since last sync): apply the template's current version verbatim. Mark "Updated". Update the snapshot to match.
   - If both deltas are non-empty (upstream changed AND the user customized it): read both deltas and decide:
     - If the upstream change is clearly additive and structurally separable from what the user customized (e.g. a new row in a table, a new section, a new bullet point that doesn't touch text the user rewrote) — apply it into the local file *in context*, preserving the user's existing customizations around it. Mark "Merged" and describe in the summary exactly what was added and where.
     - If it's genuinely unclear where the change belongs, if it touches text the user has already rewritten in their own words, or if applying it could plausibly conflict with the user's intent — do not guess. Stop and ask the user directly, in this same session: show them the specific upstream change (a short diff or plain-English description) and ask whether/how to apply it. Apply their answer, then mark "Merged" or "Skipped (user declined)" accordingly.
   - After handling, update `SNAPSHOT_DIR/P` to the template's current content — regardless of whether the change was applied or the user declined — so the same already-resolved delta doesn't get re-asked next run.
8. Update `META_PATH` with the template clone's current commit SHA and today's date, for reporting purposes only.
9. Delete the temp clone directory.
10. If nothing was Added, Updated, or Merged, report "Already up to date with the template" and stop — do not create a branch, commit, or PR. (Files marked "Baseline recorded" or "Unchanged" don't count as changes for this purpose.)
11. Otherwise, create and check out a new branch `chore/sync-template-<YYYY-MM-DD>` off the base branch, stage every changed file plus the updated snapshot directory and meta file.
12. Present the user a plain-English summary grouped by outcome (Added / Updated / Merged / Skipped / Baseline recorded), then follow the normal Rule 2 flow: ask for go-ahead, commit, open a PR targeting the integration branch, and ask whether to add the designated reviewer from `PROJECT.md`.

#### Step 2 — Add the `chore/` branch type to `AGENTS.md`
**File:** `AGENTS.md`
**Action:** Modify

In the "Branch naming conventions" table under Rule 2, add a row:

| Type | Format | Example |
|------|--------|---------|
| Maintenance/sync | `chore/short-description` | `chore/sync-template-2026-07-10` |

#### Step 3 — Register the command in the command vocabulary table
**File:** `AGENTS.md`
**Action:** Modify

Add a row to the "Command vocabulary" table near the top:

| Slash command | Conversational phrase | What it does |
|--------------|----------------------|-------------|
| `/sync-template` | "sync template" or "check for template updates" | Pull in new or updated files from the upstream template repo this project was cloned from — merging intelligently into files that are meant to diverge, asking first if unsure |

#### Step 4 — Mention it in `README.md`
**File:** `README.md`
**Action:** Modify

Add `/sync-template` to the "commands you'll use most" table with a plain-English description: "Pull in improvements from the template this project started from."

### Data model changes
None — this feature has no application database involved.

### New environment variables
None.

### New API endpoints
None.

### Things to avoid
- Never overwrite a file that has local customizations without either confirming the upstream change is cleanly additive, or asking the user — even if the change looks small.
- Don't skip writing/updating the snapshot after a "Skipped (user declined)" outcome — if the snapshot isn't updated, the same declined change will be re-asked every future run.
- Don't create a branch/PR when there is nothing to sync — an empty PR is noise.
- Don't commit sync changes directly to `main` or the integration branch — always via the normal branch → review → PR flow.
- Don't treat the snapshot directory (`.claude/.template-sync/`) as disposable — it must be committed to git so the base reference is shared across machines and teammates, not just the one that ran the sync.
