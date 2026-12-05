---
name: sync-template
description: Pull in new or updated files from the upstream template repo this project was cloned from (appagility-firebase-agent-template). Every file in the template is a sync candidate.
---

Files meant to diverge per project (`PROJECT.md`, `ARCHITECTURE.md`, etc.) are handled by reasoning about what changed rather than being skipped or overwritten wholesale. Work through every step below in order.

**Usage:** `/sync-template` checks every file. `/sync-template $ARGUMENTS` restricts the check to one file — e.g. `/sync-template setup-project` or `/sync-template .claude/skills/setup-project/SKILL.md` both work; the extension is optional. See Step 1a for matching rules.

**Fixed values for this command:**
```
TEMPLATE_SOURCE = https://github.com/AppAgility-Limited/appagility-firebase-agent-template.git
SNAPSHOT_DIR    = .claude/.template-sync/base/
META_PATH       = .claude/.template-sync/meta.json
```

## Step 1 — Preconditions

1. Read `PROJECT.md` → Git and GitHub → Integration branch. Use that as the base branch; fall back to `main` if trunk-based or if `PROJECT.md` is still an unfilled template.
2. Check the working tree is clean (`git status --porcelain`). If dirty, stop and ask the user to commit or stash first — never run this over uncommitted work.
3. `git fetch origin && git checkout [base branch] && git pull origin [base branch]`.
4. Guard against docs-folder casing drift: run `find . -maxdepth 1 -iname docs` to check for a local top-level directory that matches `Docs` case-insensitively but not exactly (e.g. `DOCS`, `docs`). The template's canonical casing is `Docs/` — if the local folder has drifted from that, the file walk in Step 2 would otherwise treat every `Docs/...` path as "doesn't exist locally" (a case-sensitive path check) and create a second, correctly-cased `Docs/` folder side by side with the mismatched one, silently reintroducing the exact casing bug this convention exists to prevent. If a mismatch is found, tell the user plainly and offer to fix it before continuing: `git mv` the mismatched folder to `Docs` (via a temporary intermediate name, e.g. `Docs_tmp_rename`, since a direct rename that only changes case fails on a case-insensitive filesystem). Do not proceed to Step 2 until the local casing matches `Docs` exactly.

## Step 1a — Resolve a single-file scope (only if `$ARGUMENTS` is non-empty)

If the command was invoked with no argument, skip this step — sync every file as normal.

Otherwise, treat `$ARGUMENTS` as a file name or path fragment, extension optional, and resolve it against the template's file list (from the clone in Step 2 — clone first if you need the file list to resolve this):

1. Strip any extension from `$ARGUMENTS`. Compare case-insensitively against every template file's basename (also extension-stripped) — for a skill file at `.claude/skills/<name>/SKILL.md`, match against `<name>` (the directory name), not the literal `SKILL` filename, so `/sync-template setup-project` still resolves correctly.
2. Exactly one basename match → that's the file. Use it.
3. No basename match → fall back to a case-insensitive substring match against full relative paths. Exactly one match → use it.
4. Zero matches → tell the user no template file matches `$ARGUMENTS` and stop.
5. More than one match at either step → list the matching relative paths and ask the user which one they meant. Do not guess.

Once resolved to a single path `P`, restrict every remaining step to just that file — skip the walk in Step 2, apply Step 3 to `P` alone, and in Step 4 only stage/report that one file.

## Step 2 — Get the template's current state

```bash
git clone --depth 1 https://github.com/AppAgility-Limited/appagility-firebase-agent-template.git <tmpdir>
```

If Step 1a resolved a single file, apply Step 3 to just that path and skip ahead to Step 4. Otherwise, walk every file in `<tmpdir>` (skip `.git/`). For each relative path `P`, apply Step 3.

## Step 3 — Per-file decision

**P doesn't exist locally at all:**
- No snapshot yet at `SNAPSHOT_DIR/P` (first time this path has been considered) — before judging relevance as a plain new file, check whether this is actually a **mechanism migration** rather than a fresh addition: if `P` matches `.claude/skills/<name>/SKILL.md` and a legacy `.claude/commands/<name>.md` exists locally (same `<name>`), this is the same workflow moving to the current packaging format, not a new capability. Handle it as its own case (below) instead of the generic Added/decline judgment.
  - Otherwise, judge relevance before copying anything in — this is not an unconditional copy. If it's unambiguously useful to this project as reflected in its filled-in `PROJECT.md`/`ARCHITECTURE.md`, copy it in verbatim and record **Added**. If relevance is unclear, or the file conflicts with something this project has already decided (e.g. it assumes a secrets-management approach, a target audience, or a CI policy that `PROJECT.md`/`ARCHITECTURE.md` contradicts), do not add it and do not silently skip it either — ask the user directly in this same session, explain what the file does and why you're unsure, and apply their answer. Either way, write the template's current content to `SNAPSHOT_DIR/P` afterward — an add and a considered decline are both a decision worth remembering, not just an applied change.
- Snapshot already exists at `SNAPSHOT_DIR/P` from a prior run (this path was already considered, added or declined, and doesn't exist locally now — because it was declined, or was added and later deleted on purpose) — diff the snapshot against the template's current content for `P`:
  - Unchanged → this exact version was already decided on. Record **Skipped (previously declined, unchanged)** and move on without asking again.
  - Changed → the template's file evolved since the last decision. Treat it like a fresh candidate: apply the same relevance judgment above, ask if unsure, and update the snapshot to the template's current content afterward regardless of the outcome.

**Mechanism migration (a `.claude/skills/<name>/SKILL.md` with a matching local `.claude/commands/<name>.md`):**
Tell the user plainly what's happening — this is a packaging change, not new functionality:
> "The template has moved `/[name]` from a `.claude/commands/[name].md` file to a Skill at `.claude/skills/[name]/SKILL.md` — same workflow, current format. I'll add the new skill file and remove the old command file so you're not running two versions of it side by side. OK?"

- If the user agrees: copy the skill file in verbatim, `git rm` the legacy `.claude/commands/<name>.md`, and record **Migrated**.
- If the user has customized the legacy command file and wants to keep their changes instead: do not add the skill file. Ask whether they'd rather (a) keep the old file as-is and skip this migration for now, or (b) have you re-apply their customization on top of the new skill file. Apply their answer and record **Migrated (custom)** or **Skipped (user declined)** accordingly.
- Either way, write the template's current skill content to `SNAPSHOT_DIR/P` afterward, so this exact migration is never re-asked next run.

**P exists locally but has no snapshot yet at `SNAPSHOT_DIR/P` (first time this path has ever been seen by this command):**
Leave the local file untouched. Write the *template's current* content to `SNAPSHOT_DIR/P` — this establishes the baseline for future runs; it does not imply the local file matches it. Record it as **Baseline recorded**. If the local file's content already differs from the template's, note that as information only (e.g. "PROJECT.md already differs from the template — expected, nothing changed").

**P exists locally and a snapshot already exists at `SNAPSHOT_DIR/P` (normal case):**
- Diff `SNAPSHOT_DIR/P` (base) against the template's current version of `P` → the **upstream delta**.
- Diff `SNAPSHOT_DIR/P` (base) against the local file → the **local customization**.
- Upstream delta empty → nothing to do. Record **Unchanged** (or **Customized, no upstream change** if local customization is non-empty).
- Upstream delta non-empty, local customization empty → apply the template's current version verbatim. Record **Updated**. Update the snapshot to match.
- Both deltas non-empty (upstream changed AND the user customized it) → read both deltas and decide. Be picky here — the bar is not just "can this be applied cleanly" but "is this genuinely useful to this project's actual setup":
  - Apply it into the local file *in context* only if **both** hold: (a) the upstream change is clearly additive and structurally separable from what the user customized (a new table row, a new section, a new bullet that doesn't touch text the user rewrote), and (b) it's actually relevant to this project as reflected in its filled-in `PROJECT.md`/`ARCHITECTURE.md` (e.g. don't add a Cloud Storage section to a project that doesn't use Storage). When both hold, apply it, preserving the user's existing customizations around it. Record **Merged** and describe exactly what was added and where.
  - If either is unclear — you can't tell where it structurally belongs, it touches text the user already rewrote in their own words, applying it could conflict with the user's intent, **or you're not confident it's actually relevant to this project's setup** — do not guess in either direction. Never silently drop a change just because it looks irrelevant; uncertainty about relevance is a reason to ask, not a reason to decide on your own. Stop and ask the user directly, in this same session: show the specific upstream change (a short diff or plain-English description), say why you're unsure (structural fit, relevance, or both), and ask whether/how to apply it. Apply their answer, then record **Merged** or **Skipped (user declined)** accordingly.
  - Regardless of outcome, update `SNAPSHOT_DIR/P` to the template's current content afterward — including on a decline — so the same resolved delta is never re-asked next run.

## Step 4 — Finish up

1. Update `META_PATH` with the template clone's current commit SHA and today's date — **only when this was a full sync (Step 1a not triggered)**. A single-file run only checked one path against upstream, not the whole tree, so bumping the global `lastSyncedRef` would wrongly make a future full sync think every other file was already checked as of that commit. For a single-file run, leave `META_PATH` untouched; only that file's entry under `SNAPSHOT_DIR` gets updated (per Step 3's own rules).
   ```json
   { "source": "https://github.com/AppAgility-Limited/appagility-firebase-agent-template.git", "lastSyncedRef": "<sha>", "lastSyncedAt": "<date>" }
   ```
2. Delete the temp clone directory.
3. If nothing was **Added**, **Updated**, **Merged**, or **Migrated**, tell the user "Already up to date with the template" (or "`<file>` is already up to date with the template" for a single-file run) and stop — do not create a branch, commit, or PR. (**Baseline recorded** and **Unchanged** don't count as changes.)
4. Otherwise, create and check out `chore/sync-template-<YYYY-MM-DD>` off the base branch (for a single-file run, `chore/sync-template-<file-basename>-<YYYY-MM-DD>` instead, to keep it distinguishable from a full sync). Stage every changed file (additions, updates, and any `git rm` from a migration) plus the updated `SNAPSHOT_DIR` (and `META_PATH`, full syncs only).
5. Present a plain-English summary grouped by outcome (Added / Updated / Merged / Migrated / Skipped / Baseline recorded). Then follow the normal Rule 2 flow: ask for go-ahead, commit, open a PR targeting the integration branch, and merge it immediately (`gh pr merge --merge --delete-branch`) — no reviewer at this stage, same as `/finalise`. Peer review only happens later, when the integration branch is promoted to main via `/release`.

## Things to avoid
- Never overwrite a file with local customizations without either confirming the upstream change is cleanly additive and relevant, or asking the user — even for a small-looking change.
- Never silently skip an upstream change because it seems irrelevant to this project. Low confidence about relevance is a reason to ask, never a reason to decide unilaterally in either direction.
- Never skip updating the snapshot after a decline — otherwise the same declined change gets re-asked every run. This applies equally to a declined **Added** file (one that doesn't exist locally), a declined **Migrated** file, and a declined merge into an existing file.
- Never treat "doesn't exist locally" as an unconditional copy — a missing file still needs the same relevance judgment as a merge, and a prior decline on it still needs to be remembered via its snapshot.
- Never treat a mechanism migration (`.claude/commands/<name>.md` → `.claude/skills/<name>/SKILL.md`) as an ordinary new-file addition — leaving both in place means two copies of the same workflow are live at once, which is worse than either alone.
- Never create a branch/PR when there is nothing to sync.
- Never commit sync changes directly to a protected branch.
