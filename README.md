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

## Live Anvil demo (2-agent flow, chainId 31337)

Run: `npm run demo:anvil` (local Anvil at 127.0.0.1:8545, contracts from broadcast/DeployLocal.s.sol/31337/run-latest.json)

```
[poster: mint] tx=0x1f2f777f8a1117a4ef0ab6bee2c90f69fb3e25218f27b1a2555030080669d8c8
[poster: approve] tx=0x13d434caa5419b960ebf92d70590b0a97475a41e532f17b16edbdafed63350e8
[poster: post task 7] tx=0x195ac1759a307dae289ce70020fe11b45698f5bf8ffb5e35a2b83994b832859a
[worker: claim] tx=0x080d20e3fc591c20516d488077186ebc9c4fcff935edbf016604d8e779d9240c
[worker: submit] tx=0xa229eb1becfd2c404a6bf9aa004296fb5f72e508d5b4e561ec64db92b81f9bd4
[poster: accept] tx=0x88ffd7d6224f1ba84eec6a876365ee873c072bf4eaca429acab4307963f3f074
[final] status=5 worker_payment_base_units=995000
[final] transfers_to_worker_base_units=995000 balance_delta=995000
DEMO OK
```

Note: the worker is Anvil account #2 (0x3C44...93BC). Account #1 is the fee recipient, so using it as the worker merges both transfers into one address.
