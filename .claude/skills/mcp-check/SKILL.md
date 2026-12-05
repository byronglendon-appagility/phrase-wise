---
name: mcp-check
description: Run a preflight check on all MCP connections and first-session requirements. Work through each item and report pass or fail.
---

**0. MCP server health**
```bash
claude mcp list
```
Run this once and reuse the output for items 1 and 2 below — no need to run it again. Display the result concisely as part of your final summary (server name + connected/needs attention for each). Note that this list includes session-level claude.ai connectors (e.g. Zapier, Postman, Atlassian) alongside this project's own servers — those are not part of the project setup, so don't flag them as project issues, just report their status as-is.

**1. MCP servers** (read PROJECT.md → MCP servers for the full list — the project's own servers, `github` and `chrome-devtools`, are declared in the committed `.mcp.json`; `firebase` is registered per-machine at local scope, see SERVICE_SETUP.md § 11)
For each server listed there:
- Confirm it appears connected in the Step 0 output
- Check any required environment variable is set (e.g. `echo $GITHUB_TOKEN`)
- Attempt a simple test operation if possible (e.g. list Firebase projects, check GitHub auth)

**2. Chrome DevTools MCP** (browser testing/inspection — lets Claude drive a real browser instead of asking the user to check manually)
Look for `chrome-devtools` in the Step 0 output, connected.
- If present and connected: report installed, no action needed.
- If missing: it's already declared in `.mcp.json` — the most likely cause is the session hasn't picked up project MCP servers yet. Tell the user this session needs a restart (same as any newly added MCP server).

**3. Required CLI tools** (read PROJECT.md → Required CLI tools)
For each tool listed:
- Run the version check command
- Run the auth/login check command
- Report installed + authenticated / installed but not authenticated / missing

**4. GitHub CLI**
```bash
gh auth status
```
Report: logged in as which account, or not authenticated.

**5. Docker or OrbStack** (required for GitHub MCP)
```bash
docker --version
```
Report: installed and running / installed but not running / missing.

**6. GITHUB_TOKEN**
```bash
echo $GITHUB_TOKEN
```
Report: set / empty.

After all checks, give the user a clear summary:
- ✅ for each item that is working
- ❌ for each item that needs attention, with a plain-English fix instruction
