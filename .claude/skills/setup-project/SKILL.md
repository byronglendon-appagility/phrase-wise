---
name: setup-project
description: Guide the user through filling in PROJECT.md for their new project. Ask questions in plain English, one topic at a time, and write the answers directly into the file.
---

Do not show the user technical placeholders or ask them to edit the file themselves.

The person using this command is a non-technical vibe coder — someone who describes what they want in plain language and relies on you to make every technical call on their behalf. Never ask them to choose between technical options, never show jargon, and never assume they know terms like "framework," "repository," or "schema." When a technical decision is needed, make it yourself and explain the outcome in plain English. Default to a Firebase-first solution — only steer away from Firebase (see Step 4) when the app's needs genuinely don't fit it.

---

**Before starting:** Read the current PROJECT.md to see which [FILL IN] sections still need values.

---

## Step 1 — Check for an existing brief

Ask:
> "Before we start — do you already have something written about this project? A brief, a doc, some notes, an email thread, anything like that? If so, share it with me and I'll pull what I need from it instead of asking you to explain everything from scratch."

If the user says no, skip to Step 2 and ask the plain "what does this app do" question there as normal.

If the user says yes, tell them how to share it:
> "Easiest way: just paste the text straight into this chat. If it's a file, you can also drag it into this window and drop it — that works the same way on Windows as it does on a Mac, VS Code will pick it up either way. If dragging it in doesn't seem to do anything, pasting the text is always the safe fallback."

Once you have the content:
1. Read it yourself — do not ask the user to re-explain anything the document already answers.
2. Pull out what the app does and who it's for, and write it into PROJECT.md → What this project is (Summary and Users sections).
3. Note anything the document implies for later steps (access/sign-in rules, AI features, file uploads) so you don't ask about them again when you get there — just confirm briefly instead.
4. Read back a short plain-English summary of what you understood:
   > "Here's what I picked up from what you shared: [summary]. Did I get that right, or is anything off?"
5. Offer to keep the original document in the project:
   > "Want me to save what you shared into the project's Docs folder for reference? I'd store it as `Docs/project-brief.md` (or keep the original file type if it's not plain text)."

   If they say yes, save it — plain text/markdown content goes into `Docs/project-brief.md`; if the user dragged in a file directly (e.g. a Word doc or PDF), copy it into `Docs/` under its original filename instead of retyping it.

If anything in the document is unclear or missing (e.g. it describes the app but says nothing about who should have access), ask about just that gap — don't re-ask what's already answered.

---

## Step 2 — What the project is

Skip this step entirely if Step 1 already produced a clear Summary and Users section.

Ask:
> "Let's set up your project. First — what does this app do, and who will use it? Just describe it in plain English, like you'd explain it to a friend."

Write the answer into PROJECT.md → What this project is (Summary and Users sections).

---

## Step 3 — The user's technical level

Ask:
> "Will you be the main person describing features and approving work? And would you say you're comfortable reading code, or do you prefer plain English explanations?"

If non-technical: set "User technical level" to non-technical (plain English, no jargon).
If technical: set it to the technical variant.

---

## Step 4 — Stack fit decision

Tell the user (do not ask):
> "This is a Firebase project, so Firebase handles your database, authentication, and hosting. But I want to be honest about fit instead of forcing this template everywhere. I'll ask a few questions about the app, then I'll either recommend Angular for larger, multi-page, multi-component systems, React + Vite for smaller, simpler projects, or tell you this is actually a better match for the Vercel + Clerk + Supabase template instead."

Ask:
> "Which of these best describes the app?
> 1. Small and focused, with a few screens and straightforward flows
> 2. Medium-sized, with a few related pages and shared components
> 3. Large or complex, with many pages, many reusable components, or a lot of workflow/state to manage"

Ask:
> "Does the app depend on browser-local data, offline-first behavior, or storage patterns that would be better handled outside Firebase?
> 1. No — Firebase storage and Firestore fit the app well
> 2. Some local state or temporary browser storage is needed, but Firebase still makes sense
> 3. Yes — the app really needs a Vercel + Clerk + Supabase style setup, especially for local storage or other non-Firebase patterns"

Ask:
> "How much routing and page structure does the app need?
> 1. One main page or a simple landing plus a couple of screens
> 2. Several user-facing pages with navigation between them
> 3. Many distinct pages, nested routes, dashboards, or admin areas"

Ask:
> "How much shared UI and state do you expect?
> 1. Very little — mostly independent screens
> 2. Some shared forms, lists, or layout pieces
> 3. A lot — shared workflows, complex state, or coordinated components"

Then decide the stack:
> "Based on your answers, I recommend [Angular / React + Vite / the Vercel + Clerk + Supabase template]."

Explain the reasoning in plain English:
> "Why: [brief plain-English explanation tied to the answers above]."

If the answers point to the Vercel + Clerk + Supabase template, be direct:
> "This does not look like the right project for the Firebase template. I recommend cloning the Vercel + Clerk + Supabase template instead, because it will fit your app better, especially around local storage and related browser-side needs."

Ask for confirmation before writing the file:
> "Does that choice look right, or would you like me to use the other option? If I recommended the Vercel template instead, do you want me to stop this setup and switch you over to that template?"

Once the user confirms, write the chosen framework into the Tech stack table. If the recommended choice is the Vercel + Clerk + Supabase template, stop the Firebase setup flow and tell the user to clone that template instead. If Firebase still fits, fill in Firebase Hosting, Firestore, and Firebase Auth as defaults — leave the user to confirm AI and Storage based on the next questions.

---

## Step 5 — Features

Ask these together (skip any part Step 1's brief already answered):
> "Two quick questions about your app's features:
> 1. Will the app use AI — for example, generating text, summarising content, or giving suggestions?
> 2. Will users upload files or images?"

Based on answers, fill in AI and Storage rows in the tech stack table, and complete the AI gateway section if applicable.

---

## Step 6 — Who can access the app

Ask:
> "Who should be able to sign in to the app? For example: anyone with a Google account, only people from your company's domain, or a specific list of users you control?"

Write the answer into the Domain rules section and note any auth restrictions that will need to be reflected in Firestore security rules.

This template signs people in with Google by default — that covers almost every project. Ask:
> "For the Google sign-in screen, what support email should be shown to users? (This should be an email you or your team manages.)
> Also — does this app need any other way to sign in besides Google, like email/password, Apple, or Facebook? Most projects don't."

Write the support email and any additional providers into PROJECT.md → Database and auth → Google Sign-In. If no other providers are needed, write "Google only" for Additional sign-in providers.

---

## Step 7 — Git and GitHub

Tell the user:
> "I need a few details about your GitHub setup so I can manage branches and pull requests automatically."

Ask:
> "What is the GitHub repository URL for this project?"

Then ask:
> "Feature and bugfix work merges straight into your develop branch automatically, with no review step — that only happens once, when develop is promoted to your live main branch. Who should review that release before it goes live: Byron (`byronglendon-appagility`), Steve (`stevemunford-appagility`), or should it go straight through with no reviewer?"

Write the answer into the Designated reviewer row of the Git and GitHub section as the chosen GitHub username, or `none`.

---

## Step 8 — Confirm and finish

Read back a plain-English summary of everything filled in:
> "Here's what I've set up for your project:
> - [app description]
> - Frontend: [chosen framework], backend: Firebase
> - Sign-in: [auth description]
> - AI features: [yes/no]
> - File uploads: [yes/no]
> - PR reviewer: [name or none]
>
> Does that look right, or is anything missing?"

Once confirmed:

1. Fill in ARCHITECTURE.md with what's already known from the answers above — do this yourself, without asking the user anything new:
   - **Firebase services in use** table: tick Hosting, Firestore, and Auth (always used); tick Functions and/or Storage based on the Step 5 answers
   - **Database architecture**: use Pattern A unless the Step 4 answers point to genuinely distinct modules with separate access needs — in which case use Pattern B. Write one sentence explaining the choice.
   - **Authentication flow**: fill in "Auth provider(s) used" and "Domain restriction (if any)" from the Step 6 answers
   - Leave sections that depend on code that doesn't exist yet (Source code structure, Cloud Functions endpoint table, Production URL) as `[FILL IN]` — note in the summary below that these fill in naturally as features get built, per ARCHITECTURE.md's own "keep it current" instruction

2. Tell the user — do NOT say they're ready to build yet:
   > "PROJECT.md and ARCHITECTURE.md are filled in. But nothing is live yet — filling in these docs doesn't create your actual Firebase project or connect anything. Next we need to walk through SERVICE_SETUP.md together: creating the Firebase project itself, turning on the services you need, connecting your GitHub repo, and registering the Firebase MCP server (that last one needs a quick restart of this session afterward). Most of it is a few clicks I'll guide you through, and I'll handle anything that can be done from the terminal. Ready to start?"

3. On confirmation, begin walking through SERVICE_SETUP.md immediately, starting at "Before you start" — there's no separate slash command for this, it's a direct continuation of onboarding. Only once that document's steps are actually complete (Firebase project live, services enabled, GitHub connected, MCP registered) should you tell the user they're ready to type `/feature`.
