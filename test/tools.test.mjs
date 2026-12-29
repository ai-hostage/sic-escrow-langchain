import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSicTools, byName } from '../src/index.mjs';

const mockClient = {
  readConfig: async () => ({ feeBps: 50, token: '0xusdc' }),
  listTasks: async () => [{ id: 1n, statusName: 'Open' }],
  readTask: async (id) => ({ id, statusName: 'Open', amount: 1000000n }),
  quoteFee: async (amount) => ({ fee: amount / 200n, workerNet: amount - amount / 200n }),
  postTask: async (amount, deadline, spec) => ({ hash: '0xmock', amount, deadline, spec }),
};

test('sic_read_task returns serialized task', async () => {
  const tools = createSicTools({ client: mockClient });
  const out = JSON.parse(await byName(tools, 'sic_read_task').invoke({ taskId: '7' }));
  assert.equal(out.statusName, 'Open');
  assert.equal(out.amount, '1000000');
});

test('sic_quote computes fee and net', async () => {
  const tools = createSicTools({ client: mockClient });
  const out = JSON.parse(await byName(tools, 'sic_quote').invoke({ amount: '2000000' }));
  assert.equal(out.fee, '10000');
  assert.equal(out.workerNet, '1990000');
});

test('sic_post_task is dry-run by default', async () => {
  const tools = createSicTools({ client: mockClient });
  const out = JSON.parse(await byName(tools, 'sic_post_task').invoke({ amount: '1000000', deadline: '1900000000', spec: 'do x' }));
  assert.equal(out.dryRun, true);
});

test('sic_post_task refuses amounts above cap even when writes enabled', async () => {
  const tools = createSicTools({ client: mockClient, allowWrites: true });
  const out = JSON.parse(await byName(tools, 'sic_post_task').invoke({ amount: '9000000', deadline: '1900000000', spec: 'big' }));
  assert.ok(out.error);
});

test('sic_post_task writes when enabled and under cap', async () => {
  const tools = createSicTools({ client: mockClient, allowWrites: true });
  const out = JSON.parse(await byName(tools, 'sic_post_task').invoke({ amount: '1000000', deadline: '1900000000', spec: 'ok' }));
  assert.equal(out.hash, '0xmock');
});

const lifecycleClient = { ...mockClient, chainId: 84532, claimTask: async (id) => ({ hash: '0xclaim', id }), submitResult: async (id, uri) => ({ hash: '0xsubmit', id, uri }), acceptTask: async (id) => ({ hash: '0xaccept', id }), refundTask: async (id) => ({ hash: '0xrefund', id }) };

test('lifecycle tools are dry-run by default', async () => {
  const tools = createSicTools({ client: lifecycleClient });
  for (const n of ['sic_claim_task', 'sic_submit_task', 'sic_accept_task', 'sic_refund_task']) {
    assert.ok(tools.find((t) => t.name === n), n + ' missing');
  }
  const out = JSON.parse(await byName(tools, 'sic_claim_task').invoke({ taskId: '3' }));
  assert.equal(out.dryRun, true);
});

test('lifecycle tools write when enabled on testnet', async () => {
  const tools = createSicTools({ client: lifecycleClient, allowWrites: true });
  const out = JSON.parse(await byName(tools, 'sic_submit_task').invoke({ taskId: '3', resultUri: 'ipfs://x' }));
  assert.equal(out.hash, '0xsubmit');
});

test('mainnet (8453) writes are blocked without SIC_MAINNET=true', async () => {
  const { assertChainAllowed } = await import('../src/lifecycle.mjs');
  assert.throws(() => assertChainAllowed(8453, {}), /blocked/);
  assert.equal(assertChainAllowed(8453, { SIC_MAINNET: 'true' }), true);
  assert.equal(assertChainAllowed(84532, {}), true);
});
