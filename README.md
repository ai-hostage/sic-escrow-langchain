# sic-escrow-langchain

LangChain.js tools for the SIC USDC task escrow on Base.

Related links:
- Protocol: https://github.com/siccfo/sic-escrow
- Docs: https://siccfo.github.io/sic-escrow/
- MCP server: `npx -y sic-escrow-mcp`

## Install

```bash
npm install
```

Requires Node.js 22+.

## Tests

```bash
npm test
```

## Demo

```bash
npm run demo
```

The demo runs the full task lifecycle (post, claim, submit, accept) against a mock client, so no funds move and no network calls are made.

Example output:

```
[poster: post] {"hash":"0xpost1","id":"1"}
[worker: claim] {"hash":"0xclaim1"}
[worker: submit] {"hash":"0xsubmit1"}
[poster: accept] {"hash":"0xaccept1","paidWorker":"995000"}
[final] status=Accepted worker_payment_base_units=995000
DEMO OK
```

## Tools
- `sic_config` - read escrow configuration
- `sic_list_tasks` - list tasks
- `sic_read_task` - read one task by numeric id
- `sic_quote` - quote protocol fee and worker net (no funds locked)
- `sic_post_task` - dry-run unless writes are explicitly enabled; capped per task
- `sic_claim_task`, `sic_submit_task`, `sic_accept_task`, `sic_refund_task` - lifecycle tools, dry-run unless writes are enabled

## Usage
```js
import { createSicTools, byName } from './src/index.mjs';
const tools = createSicTools({ client, allowWrites: false });
const out = await byName(tools, 'sic_read_task').invoke({ taskId: '7' });
```

Writes are disabled by default. Mainnet (chain 8453) writes require `SIC_MAINNET=true`. Mainnet claims and submissions are not performed by this package.

## License

MIT. See [LICENSE](./LICENSE).
