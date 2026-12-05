# MCP Server Setup Guide

Lessons learned from debugging the Salesforce MCP server connection in Claude Code.
Use the lessons learned here when setting up your own MCP's.

## Rules

### 1. Don't use `npx -y package@latest` for MCP servers

`npx` has to resolve and potentially download the package on every startup. This silently delays the server past Claude Code's MCP connection timeout, leaving the server stuck in "still connecting" with no useful error.

**Instead:** Install the package globally first, then use the absolute binary path in `.mcp.json`.

```bash
npm install -g @salesforce/mcp@latest
which sf-mcp-server  # get the absolute path
```

### 2. Use explicit absolute paths for both node and the binary

`npx` and `#!/usr/bin/env node` shebangs both rely on `PATH` being set correctly in Claude Code's process environment — which isn't guaranteed (e.g. nvm isn't initialised in non-interactive shells).

**Instead:** Specify node and the binary both by absolute path:

```json
{
  "mcpServers": {
    "salesforce": {
      "command": "/Users/you/.nvm/versions/node/v22.17.0/bin/node",
      "args": ["/Users/you/.nvm/versions/node/v22.17.0/bin/sf-mcp-server", "--orgs", "sc-prod", "--toolsets", "all"]
    }
  }
}
```

### 3. Do a manual dry-run before touching `.mcp.json`

Run the server directly in a terminal and send it a test `initialize` message. Confirm you get a valid JSON-RPC response before adding anything to the config.

```bash
echo '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"test","version":"1.0"}}}' | \
  /path/to/node /path/to/sf-mcp-server --orgs sc-prod --toolsets all
```

A working server responds immediately with something like:

```json
{"result":{"protocolVersion":"2024-11-05","capabilities":{"tools":{"listChanged":true}},...},"jsonrpc":"2.0","id":1}
```

If it errors, you see it immediately — not as a silent "still connecting" in Claude Code.

### 4. Check `--help` before assuming flag names

MCP server packages evolve. Don't assume the flags from documentation or examples are current — always run `--help` first to confirm the actual CLI signature.

```bash
sf-mcp-server --help
```
