## Session start — do this before anything else

Every session, no exceptions. Run before reading the rest of this file or responding to the user.

1. Pull from protected branches (defined in PROJECT.md → Git and GitHub):
   ```bash
   git fetch origin && git checkout main && git pull origin main
   ```
   If the project uses an integration branch (e.g. develop), pull that too:
   ```bash
   git checkout [integration-branch] && git pull origin [integration-branch]
   ```
2. Check dependencies — run only if `node_modules` is absent:
   ```bash
   test -d node_modules || npm install
   ```
3. Start the dev server in the background — read `package.json` for the dev script, fall back to `README.md`.

Report to the user: current branch, any pull errors, and the dev server URL.

---

@AGENTS.md
