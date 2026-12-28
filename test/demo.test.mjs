import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

test('npm run demo completes the post, claim, submit, accept flow', () => {
  const out = execFileSync(process.execPath, ['examples/demo.mjs'], { encoding: 'utf8' });
  assert.match(out, /\[poster: post\]/);
  assert.match(out, /\[worker: claim\]/);
  assert.match(out, /\[worker: submit\]/);
  assert.match(out, /\[poster: accept\] .*paidWorker/);
  assert.match(out, /status=Accepted worker_payment_base_units=995000/);
  assert.match(out, /DEMO OK/);
});
