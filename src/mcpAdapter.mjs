import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

// Connects to the published sic-escrow-mcp server over stdio (npx -y sic-escrow-mcp).
// Writes stay dry-run unless the caller explicitly sets SIC_MCP_ALLOW_WRITES=true.
export async function connectSicMcp({ env = process.env, command = 'npx', args = ['-y', 'sic-escrow-mcp'] } = {}) {
  const transport = new StdioClientTransport({ command, args, env: { ...env } });
  const client = new Client({ name: 'sic-escrow-langchain', version: '0.1.0' });
  await client.connect(transport);
  return client;
}

export async function callSicMcp(client, name, args = {}) {
  const res = await client.callTool({ name, arguments: args });
  const text = (res.content || []).map((c) => c.text).join('\n');
  if (res.isError) throw new Error(text);
  return text;
}
