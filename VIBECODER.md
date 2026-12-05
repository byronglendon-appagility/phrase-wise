# Your Guide to Working with Claude Code

This is written for you — the person describing what to build. You do not need to read or understand any other file in this project. Claude Code reads those.

---

## Your role vs Claude's role

You and Claude are a team. Here is how it works:

| Your job | Claude's job |
|----------|-------------|
| Describe what you want to build | Read the codebase and figure out how to build it |
| Answer questions about what the app should do | Make all technical decisions |
| Approve the plan before anything is built | Write the implementation document |
| Test the feature in your browser | Write all the code |
| Merge the pull request on GitHub | Commit the code and open the pull request |
| Tell Claude when the PR is merged | Switch branches and prepare for the next feature |

You never need to write code, run terminal commands (except the scaffold command when starting a new project), or understand how the code works.

---

## Every piece of work follows the same four steps

Whether you are building a new feature or fixing a bug, it always goes like this:

**Step 1 — You describe, Claude asks questions**
Tell Claude what you want. Claude will ask you questions in plain English until it fully understands. Answer honestly — there are no wrong answers.

**Step 2 — Claude shows you a plan, you approve it**
Claude writes a clear plan of what it intends to build. Read it and say yes, or ask for changes. Nothing gets built until you say the word.

**Step 3 — Claude builds it, you test it**
Claude writes the code itself — there's no separate build tool involved. When Claude says it's done, open your browser, try the feature, and tell Claude what you see.

**Step 4 — Claude saves the work and opens a pull request, you merge it**
Claude commits everything and opens a pull request on GitHub. You click the green **Merge** button on GitHub. Then come back and tell Claude: *"The PR is merged."* Claude will confirm and get ready for the next thing.

---

## The commands — what each one does

Type these into Claude Code to start each task:

| Command | What it does |
|---------|-------------|
| `/precheck` | One-time setup check — run this the first time on any machine |
| `/setup-project` | Fills in your project details — run this once per new project |
| `/session-start` | Starts your working session — run this every time you open Claude Code |
| `/feature` | Start planning and building a new feature |
| `/bugfix` | Investigate and fix something that is broken |
| `/finalise` | Commit the finished work and open a pull request |
| `/deploy` | Deploy the latest version of the app to the live URL |
| `/mcp-check` | Check that all AI tool connections are working |

---

## Things that are always your job

These are the steps Claude cannot do for you — either because they require a browser login, or because they are decisions only you can make:

1. **Run the framework scaffold command** when starting a brand new project (your team lead will give you the exact command — it is one copy-paste)
2. **Turn on Cloud Storage** in the Firebase Console, if your app uses file uploads — SERVICE_SETUP.md shows you exactly which button to press. Almost everything else Firebase-related (creating the project, sign-in, the database, billing, Cloud Functions) Claude now sets up itself from the terminal.
3. **Create a brand-new billing account** if you don't already have one (only needed for Storage, Cloud Functions, or other paid features) — entering payment details for the first time has to be you
4. **Generate your AI API key** on the provider's website (Google AI Studio or OpenAI) — Claude can't create this on your behalf, but it stores it securely once you paste it in
5. **Merge pull requests** on GitHub — Claude opens them, you click the green button
6. **Tell Claude "the PR is merged"** — Claude needs to hear this before it starts the next piece of work
7. **Test the feature in your browser** after each build — Claude cannot use your browser

---

## What to say when things go wrong

**If Claude seems confused or stuck:**
Type `/session-start` — this resets Claude's context and pulls the latest code.

**If Claude goes off in the wrong direction:**
Say: *"Stop. That is not what I meant. Let me explain again."* Then describe what you wanted from the beginning. Claude responds well to being redirected clearly.

**If something in the app is broken:**
Type `/bugfix` and describe what you see in plain English — what you clicked, what happened, and what you expected to happen instead.

**If a deploy fails:**
Claude will show you the error output. Read it to your team lead or paste it into a message — do not try to fix it yourself.

---

## A note on approvals

Claude will always ask for your approval before:
- Writing any code
- Committing code to the repository
- Opening a pull request

This is deliberate. You are in control. Claude will wait for your go-ahead at each of these moments — never assume silence means proceed.
