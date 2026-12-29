import { createSicTools, byName } from '../src/index.mjs';

// In-memory escrow stand-in so the demo runs offline. Payment = amount minus 0.5% fee.
function makeMockEscrow() {
  const tasks = new Map();
  let next = 1n;
  const balances = { poster: 0n, worker: 0n };
  const fee = (a) => a / 200n;
  return {
    chainId: 84532,
    readConfig: async () => ({ feeBps: 50, chainId: 84532 }),
    listTasks: async () => [...tasks.values()],
    readTask: async (id) => tasks.get(id) ?? null,
    quoteFee: async (amount) => ({ fee: fee(amount), workerNet: amount - fee(amount) }),
    postTask: async (amount, deadline, spec) => {
      const id = next++;
      tasks.set(id, { id, amount, deadline, spec, status: 'Open', worker: null, resultUri: null });
      return { hash: '0xpost' + id, taskId: id };
    },
    claimTask: async (id) => { const t = tasks.get(id); t.status = 'Claimed'; t.worker = 'worker'; return { hash: '0xclaim' + id }; },
    submitResult: async (id, uri) => { const t = tasks.get(id); t.status = 'Submitted'; t.resultUri = uri; return { hash: '0xsubmit' + id }; },
    acceptTask: async (id) => {
      const t = tasks.get(id); t.status = 'Accepted';
      balances.worker += t.amount - fee(t.amount);
      return { hash: '0xaccept' + id, paidWorker: (t.amount - fee(t.amount)).toString() };
    },
    refundTask: async (id) => { const t = tasks.get(id); t.status = 'Refunded'; return { hash: '0xrefund' + id }; },
    balances,
  };
}

const escrow = makeMockEscrow();
const poster = createSicTools({ client: escrow, allowWrites: true });
const worker = createSicTools({ client: escrow, allowWrites: true });
const step = (label, out) => console.log(`[${label}] ${out}`);

const posted = JSON.parse(await byName(poster, 'sic_post_task').invoke({ amount: '1000000', deadline: '1900000000', spec: 'Summarize 3 SIC docs' }));
step('poster: post', JSON.stringify(posted));
const id = String(posted.taskId);
step('worker: claim', await byName(worker, 'sic_claim_task').invoke({ taskId: id }));
step('worker: submit', await byName(worker, 'sic_submit_task').invoke({ taskId: id, resultUri: 'ipfs://demo-result' }));
step('poster: accept', await byName(poster, 'sic_accept_task').invoke({ taskId: id }));
const final = JSON.parse(await byName(poster, 'sic_read_task').invoke({ taskId: id }));
console.log('[final] status=' + final.status + ' worker_payment_base_units=' + escrow.balances.worker);
if (final.status !== 'Accepted' || escrow.balances.worker !== 995000n) { console.error('DEMO FAILED'); process.exit(1); }
console.log('DEMO OK');
