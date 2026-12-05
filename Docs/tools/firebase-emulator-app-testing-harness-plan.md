# Plan: Local Firebase-Emulator Test Harness for Agent-Driven App Runs

**Status:** planning only — no implementation yet.
**Scope:** Firebase-stack projects (Firebase Auth, Firestore, Storage,
optionally Cloud Functions), using the **Firebase Local Emulator Suite**
for everything — frontend on localhost, backend also on localhost. No
staging project, no production access, no network dependency at all.

This is the lowest-risk, highest-repeatability variant of this pattern:
fully hermetic, safe to run unattended, cheap enough to run on every PR.
The tradeoff is fidelity, not safety — the emulator doesn't perfectly
replicate every production behavior (Section 6 covers what to watch for).

## Problem this solves

Today, an agent asked to "run the app and check X" (via a `/run`-style
command) has two failure modes for any app that sits behind auth:

1. It has no project skill to follow, so it re-derives the launch/login
   flow from scratch every time — slow, and it may get the flow wrong.
2. It has no credentials, so it either stalls waiting on the user to paste
   a password into chat (bad: secrets in a transcript) or gives up and
   reports it can't verify anything live.

The emulator variant removes problem 2 entirely: there is no real
credential to wait for, because there's no real backend. A test user is
created fresh inside the emulator every time the harness runs.

## Design decisions (fixed for this variant)

- **Auth: a test user seeded directly in the Auth Emulator.** No real
  Firebase project, no real credentials, nothing to rotate or leak. The
  "account" only exists for the lifetime of the emulator process.
- **Target: localhost frontend + localhost Firebase Emulator Suite**
  (Auth, Firestore, Storage, and Functions if the app uses them). Fully
  hermetic — no network egress to any Firebase project at all once the
  emulators are running.
- **Fixed, unmistakable project ID.** Use a `demo-`-prefixed project ID
  (Firebase's own convention for emulator-only projects) so the SDKs
  refuse to accidentally reach a real project even if a config mistake
  points somewhere unexpected — the emulator SDKs treat `demo-*` project
  IDs as never resolving to a real backend.

## Components

### 1. Local launch target

Start the whole stack with one command:

```
firebase emulators:start --import=./fixtures --export-on-exit=./fixtures
```

This brings up Auth, Firestore, Storage, and Functions emulators (per
`firebase.json`'s `emulators` block) plus the Emulator UI (default port
`4000`) for interactive debugging. Then start the frontend dev server
pointed at the emulator hosts (see Section 3). Document the exact ports
and both start/stop commands in the project's run skill.

**The one real gotcha:** the app's Firebase SDK initialization needs a
code path that connects to the emulators instead of a real project —
`connectAuthEmulator()`, `connectFirestoreEmulator()`,
`connectStorageEmulator()` (or the equivalent for whatever SDK wrapper
the app uses), gated behind an env var so this never accidentally
activates in a real build.

### 2. Test user (Auth Emulator)

- Create the test user programmatically at harness startup — either via
  the Admin SDK pointed at `FIREBASE_AUTH_EMULATOR_HOST`, or via the
  emulator's REST API (`identitytoolkit.googleapis.com`-shaped endpoints,
  served locally by the emulator).
- No manual provisioning, no out-of-band console step, nothing to rotate.
  If the emulator resets, recreate the user — that's expected, not an
  incident.

### 3. Local config (no secrets, but still configuration)

- `.env.local` (or the project's existing local-env convention) holds
  emulator hostports and the fixed `demo-` project ID — not secrets, but
  still worth keeping separate from real environment files so it's
  obvious at a glance which mode the app is running in:
  ```
  FIREBASE_PROJECT_ID=demo-test
  FIREBASE_AUTH_EMULATOR_HOST=localhost:9099
  FIRESTORE_EMULATOR_HOST=localhost:8080
  FIREBASE_STORAGE_EMULATOR_HOST=localhost:9199
  E2E_BASE_URL=http://localhost:PORT
  ```
- The run skill fails loudly if these are missing or if the app's config
  resolves to a real (non-`demo-`) project ID while this variant is
  active — that mismatch means the emulator-connect code path didn't
  activate, and continuing would silently hit a real project.

### 4. Login/session helper

Two options, in order of preference:

1. **Mint a session directly** — call the Auth Emulator's REST sign-in
   endpoint with the seeded test user's credentials and inject the
   resulting ID token/cookie into the browser context. Fast, no UI
   flakiness, good default for repeated runs.
2. **Drive the real login form** against the emulator — slower, but
   exercises the actual login UI/code path. Worth doing once when first
   building the harness, and periodically after, to confirm the UI login
   flow itself still works — token injection alone wouldn't catch a
   broken login form.

Persist whichever session gets used (e.g. Playwright `storageState`) for
reuse within a run; since the emulator resets between fresh starts, don't
bother caching sessions across runs the way a live-backend variant would.

### 5. Seed / fixture data

Use the emulator's native import/export instead of a custom script:

```
firebase emulators:export ./fixtures
firebase emulators:start --import=./fixtures
```

Check the exported fixture snapshot into the repo (or regenerate it via a
documented seed script if the data needs to vary). This gives every run
— local or CI — the exact same starting state, which is the main reason
this variant is good for stable screenshots and assertions.

### 6. Known emulator-vs-production parity gaps

The emulator is very good, not perfect. Before relying on it for a given
flow, check whether that flow touches one of these:

- **Third-party integrations** (real SMS/email/payment providers) aren't
  emulated at all — Cloud Functions that call out to them will either
  fail, no-op, or need to be stubbed separately. This harness can't
  validate real delivery; that still needs the staging or prod variant.
- **Some Auth providers** (phone/SMS OTP, some federated providers) have
  limited or no emulator support — check current Firebase docs for the
  provider in question before assuming it works.
- **App Check, quota/billing behavior, and some Storage edge cases**
  (e.g. resumable upload semantics) aren't fully replicated.
- **Security rules are evaluated**, which is good fidelity for that one
  thing — but a passing emulator run doesn't guarantee the same rules
  behave identically against real project-level IAM/quota constraints.

Treat this harness as high-confidence for "does the UI flow and the
Firestore/Storage/Auth wiring work," and low-confidence for "does the
real-world integration behind it work" — the latter still needs an
occasional real (staging) check.

### 7. The project's run skill

Once the above works manually, capture it via `/run-skill-generator` into
`.claude/skills/run/SKILL.md`, including:

- The `emulators:start` command (with import/export flags), the frontend
  start command, ports, and stop commands for both.
- The login helper (Section 4) and the pre-flight project-ID check
  (Section 3).
- One representative interaction ending in a screenshot.
- Known gotchas — especially the emulator-connect code path (Section 1)
  and any parity gap (Section 6) actually hit while building it.

### 8. CI integration (this variant's real strength)

Because it's fully hermetic — no real credentials, no shared staging
contention, no risk to any live data — this is the one variant cheap and
safe enough to run **on every PR**, not just as optional drift detection:

- Start emulators + frontend in CI exactly as locally.
- Run the same seeded flow(s) headlessly.
- Fail the PR check on breakage, same as any other test suite.

## Implementation checklist

1. [ ] Add `firebase.json` emulator config for whichever emulators the
       app's flows actually need (Auth/Firestore/Storage/Functions).
2. [ ] Add the emulator-connect code path in app bootstrap, gated behind
       an env var, defaulting off.
3. [ ] Write the test-user seeding step (Admin SDK or REST, against the
       emulator).
4. [ ] Write the login/session helper (token-mint by default).
5. [ ] Build the fixture snapshot via `emulators:export`; check it in.
6. [ ] Add the pre-flight check confirming a `demo-*` project ID is in
       use before proceeding.
7. [ ] Manually drive one representative flow end-to-end using the above.
8. [ ] Run `/run-skill-generator` to capture the working flow as a
       project skill.
9. [ ] Wire the same flow into CI as a required PR check.

## Explicit non-goals

- Doesn't validate real third-party integrations, App Check, or
  billing/quota behavior — see Section 6.
- Not a full E2E regression suite by itself — good for the flows it
  covers, doesn't replace targeted staging checks for integration-heavy
  paths.
- Doesn't cover load/perf testing or cross-browser matrices.

## Open items to resolve per project

- Which emulators are actually needed (does the app use Functions? Is
  Storage even in scope?).
- Whether the CI image has the Java runtime the Firestore/Storage
  emulators require, and how that affects CI job startup time.
- Whether the app's bootstrap code already supports an emulator-connect
  flag, or whether that's new work this plan introduces.
- How often the fixture snapshot needs regenerating as the schema evolves.
