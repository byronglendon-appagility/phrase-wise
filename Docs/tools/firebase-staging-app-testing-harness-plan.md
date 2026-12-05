# Plan: Local-Frontend / Firebase-Staging Test Harness for Agent-Driven App Runs

**Status:** planning only — no implementation yet.
**Scope:** Firebase-stack projects (Firebase Auth, Firestore, Storage,
optionally Cloud Functions) that have a **dedicated staging Firebase
project**, separate from production. The frontend runs on localhost and
talks to that real staging project over the network — no emulator, no
production access at all.

This is the middle-risk variant of this pattern: real Firebase services,
real network calls, real security-rules enforcement (good fidelity), but
with an actual environment boundary — staging holds no real customer
data, so a harness bug can't leak or corrupt anything a customer would
notice. That's a meaningfully different risk profile from a "wired to
prod" variant, so don't reuse this doc's guardrails as an argument that
prod access is fine — it isn't, and this doc doesn't cover that case.

## Problem this solves

Today, an agent asked to "run the app and check X" (via a `/run`-style
command) has two failure modes for any app that sits behind auth:

1. It has no project skill to follow, so it re-derives the launch/login
   flow from scratch every time — slow, and it may get the flow wrong.
2. It has no credentials, so it either stalls waiting on the user to paste
   a password into chat (bad: secrets in a transcript) or gives up and
   reports it can't verify anything live.

The fix is a **standing test harness**, set up once, so any future
run/verify request can authenticate against staging and drive the app
without a human in the loop for credentials each time.

## Design decisions (fixed for this variant)

- **Auth: a dedicated test account in the staging Firebase project.** Not
  a shared developer login, not a mocked auth layer, not the emulator —
  a real staging-project account, used only by automated runs.
- **Target: localhost frontend, staging backend.** The frontend (Auth,
  Firestore, Storage SDKs) points at the staging project's
  `firebaseConfig` — a separate config from production's, not a flag on
  the same one. No backend needs to run locally.
- **Staging is the environment boundary.** Because staging is a separate
  Firebase project from prod, this doc doesn't need production-grade
  security-rule namespacing to prevent customer-data exposure — that
  problem doesn't exist here. What it still needs: not colliding with
  other people's manual QA use of the same staging project, and not
  triggering any third-party integration that isn't itself sandboxed
  (Section 6).

## Components

### 1. Local launch target

One documented command that serves the frontend on localhost, using the
project's existing staging environment config (e.g. `environment.staging.ts`
/ a `.env.staging`-style file with the staging project's `firebaseConfig`).
Document the exact start command, port, and stop command in the project's
run skill.

### 2. Dedicated test account

- Create a real Firebase Auth user in the **staging** project, used only
  by the harness — not a personal dev account, not shared with manual QA.
- Grant it only the role(s) the harness's flows actually need.
- Rotate credentials periodically. Lower urgency than a prod-facing
  variant, but still real credentials worth not leaving stale.

### 3. Credential storage

- `.env.local` at the repo root, **gitignored**; `.env.local.example`
  checked in with placeholder names:
  ```
  E2E_TEST_EMAIL=
  E2E_TEST_PASSWORD=
  E2E_BASE_URL=http://localhost:PORT
  FIREBASE_STAGING_PROJECT_ID=
  ```
- The run skill fails loudly with a setup pointer if these are missing —
  it never asks the user to paste a password into chat.

### 4. Login/session helper

A single script that logs in against staging Auth (real login form, or a
custom token minted via the Admin SDK for speed) using the env-var
credentials, and persists the resulting session (e.g. Playwright
`storageState`) to a local, gitignored file for reuse by later runs. Add
a freshness check (re-login after N hours) rather than assuming the
cached session is valid forever.

### 5. Seed / fixture data

- One idempotent seed script that creates deterministic, clearly-named
  records (e.g. prefixed `harness_` or tagged `_harness: true`) tied to
  the test account, so screenshots/assertions are stable across runs.
- Namespacing here is about **tidiness and collision-avoidance** (staging
  is often shared with manual QA/other engineers), not a security
  boundary — but it's still worth doing so cleanup is easy and nobody's
  manual testing gets stepped on.
- Pair it with a cleanup step so staging doesn't accumulate harness
  clutter over time; doesn't need to be as strict as a "mandatory
  teardown or bust" rule, but a periodic sweep is good hygiene.

### 6. Third-party integration check

Staging Cloud Functions often still call real third-party services (SMS,
email, payment sandboxes) unless explicitly stubbed. Before wiring any
flow into the run skill:

- Confirm which third-party integrations staging actually uses —
  sandbox/test credentials (ideal) or the same live credentials as prod
  (not ideal, treat those specific flows as off-limits for automation).
- Never let an automated run send a real SMS/email/push to anything that
  isn't a test-owned address/number, regardless of which project it's
  running against.

### 7. The project's run skill

Once the above works manually, capture it via `/run-skill-generator` into
`.claude/skills/run/SKILL.md`, including:

- Exact local start command + port + stop command.
- "Auth" section pointing at the login helper (Section 4), not a raw
  username/password pair.
- One representative interaction ending in a screenshot.
- Known gotchas hit while building it.

### 8. Drift detection (optional, do last)

A scheduled CI job re-running the same smoke path against staging on a
fixed interval, alerting if it breaks — catches a changed selector/route
or a staging outage before a human notices.

## Implementation checklist

1. [ ] Confirm a staging Firebase project exists and get its
       `firebaseConfig` / project ID.
2. [ ] Create the dedicated staging test account; record where/how it was
       provisioned.
3. [ ] Confirm which third-party integrations staging's Cloud Functions
       use, and whether they're sandboxed.
4. [ ] Add `.env.local.example`; confirm `.env.local` is gitignored.
5. [ ] Write the login/session helper; verify it produces a reusable
       authenticated session.
6. [ ] Write the seed script and a matching cleanup/sweep step.
7. [ ] Manually drive one representative flow end-to-end using the above.
8. [ ] Run `/run-skill-generator` to capture the working flow as a
       project skill.
9. [ ] (Optional) Wire the drift-detection CI job.

## Explicit non-goals

- Not a full E2E regression suite — this exists to make "launch and
  drive the app to check one thing" reliable and credential-free for an
  agent.
- Not a substitute for any production monitoring/alerting — staging
  behavior doesn't guarantee prod behavior, especially where third-party
  integrations differ between the two.
- Doesn't cover load/perf testing or cross-browser matrices.

## Open items to resolve per project

- Whether staging is shared with manual QA/other engineers, and if so,
  what collision-avoidance convention (naming prefix, dedicated test
  users) keeps the harness from stepping on their work.
- Which Cloud Functions/integrations in staging use real third-party
  credentials versus sandboxed ones.
- Who owns the staging test account and its credential rotation.
