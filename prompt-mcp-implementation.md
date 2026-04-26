# Task: Implement MCP MVP with Advanced Elicitation

## Objective
Implement a Model Context Protocol (MCP) support layer in `nano-gemini`. This will allow the agent to connect to external MCP servers via Stdio, discover their tools, and interact with them dynamically. You will also implement the **Elicitation** pattern (Bi-directional RPC) where the server can request information from the user.

---

## 1. Reference: Claude Code Implementation Snippets
Since you do not have access to the reference source code, use these extracted patterns as your implementation guide.

### Snippet A: Client Setup (Stdio)
Claude Code uses the official MCP SDK and `StdioClientTransport` to connect to local servers.
```typescript
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

async function connectToMcpServer(name: string, config: any) {
  const transport = new StdioClientTransport({
    command: config.command,
    args: config.args,
    env: { ...process.env, ...config.env }
  });

  const client = new Client({
    name: "nano-gemini-client",
    version: "1.0.0"
  }, {
    capabilities: {
      tools: {},
      elicitation: {} // Required for advanced Bi-directional RPC
    }
  });

  await client.connect(transport);
  return client;
}
```

### Snippet B: Advanced Elicitation (Bi-directional RPC)
This is how Claude Code handles requests **from** the server to the client (e.g., asking for a password or confirmation).
```typescript
import { ElicitRequestSchema } from '@modelcontextprotocol/sdk/types.js';

function registerElicitationHandler(client: Client, serverName: string) {
  client.setRequestHandler(ElicitRequestSchema, async (request, extra) => {
    // 1. Log the request for debug
    console.log(`[MCP ${serverName}] Elicitation Request:`, request.params);

    // 2. Pause the agent and ask the real human user in the terminal
    // (You will need to implement a readline-based prompt here)
    const answer = await promptUserInTerminal(request.params.prompt);

    // 3. Return the result back to the MCP server
    return {
      action: 'accept',
      content: answer
    };
  });
}
```

### Snippet C: Tool Discovery
After connecting, fetch the tools and map them to your agent's format.
```typescript
const { tools } = await client.listTools();
const mappedTools = tools.map(t => ({
  name: `mcp_${serverName}_${t.name}`,
  description: t.description,
  parameters: t.inputSchema,
  execute: async (args) => {
    const result = await client.callTool({
      name: t.name,
      arguments: args
    });
    return result.content;
  }
}));
```

---

## 2. Implementation Requirements for nano-gemini

### I. The `McpManager` (`src/agent/mcpManager.ts`)
- Manage a `Map<string, Client>` of connected MCP servers.
- Load server configurations from a hardcoded object or a local `mcp-config.json`.
- Implement `start()` and `stop()` methods for the lifecycle.

### II. The Executor Bridge (`src/agent/executor.ts`)
- Update `AgentExecutor` to initialize `McpManager` and call `mcpManager.discoverTools()`.
- **Manual Approval:** Before calling any `mcp_` tool, the executor MUST ask the user:
  `[MCP] Allow 'mcp_sqlite_query'? (y/n) > `
- If the user denies, the tool execution should return an error message: `"Tool execution denied by user."`

### III. Bi-directional Elicitation
- Implement the `setRequestHandler` logic in `mcpManager.ts`.
- Ensure the terminal prompt is clean and doesn't conflict with the `AgentExecutor`'s output.

## 3. Recommended Test
Connect to the `@modelcontextprotocol/server-everything` server. It provides a variety of test tools (some that echo, some that fail) and is perfect for verifying your implementation.

## Implementation Hint
The bi-directional RPC (`setRequestHandler`) requires the client to be initialized with `elicitation` capabilities. If you don't declare it, the server won't know it can ask you questions!
