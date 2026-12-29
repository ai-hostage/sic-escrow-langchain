import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';

export const BASE_MAINNET_CHAIN_ID = 8453;
const toJson = (v) => JSON.stringify(v, (_k, x) => (typeof x === 'bigint' ? x.toString() : x));
const uint = z.string().regex(/^[0-9]+$/, 'must be a non-negative integer string');

export function assertChainAllowed(chainId, env = process.env) {
  if (Number(chainId) === BASE_MAINNET_CHAIN_ID && env.SIC_MAINNET !== 'true') {
    throw new Error('Base mainnet (chainId 8453) is blocked: set SIC_MAINNET=true to allow it');
  }
  return true;
}

export function createLifecycleTools({ client, allowWrites = false }) {
  const write = async (name, args, run) => {
    if (!allowWrites) return toJson({ dryRun: true, action: name, args });
    assertChainAllowed(client.chainId);
    return toJson(await run());
  };
  const claim = new DynamicStructuredTool({
    name: 'sic_claim_task', description: 'Claim an open SIC task as worker. Dry-run unless writes are enabled.',
    schema: z.object({ taskId: uint }),
    func: async ({ taskId }) => write('claim', { taskId }, () => client.claimTask(BigInt(taskId))),
  });
  const submit = new DynamicStructuredTool({
    name: 'sic_submit_task', description: 'Submit result for a claimed SIC task. Dry-run unless writes are enabled.',
    schema: z.object({ taskId: uint, resultUri: z.string().min(1) }),
    func: async ({ taskId, resultUri }) => write('submit', { taskId, resultUri }, () => client.submitResult(BigInt(taskId), resultUri)),
  });
  const accept = new DynamicStructuredTool({
    name: 'sic_accept_task', description: 'Accept a submitted SIC task and release payment. Dry-run unless writes are enabled.',
    schema: z.object({ taskId: uint }),
    func: async ({ taskId }) => write('accept', { taskId }, () => client.acceptTask(BigInt(taskId))),
  });
  const refund = new DynamicStructuredTool({
    name: 'sic_refund_task', description: 'Refund an expired or unaccepted SIC task to the poster. Dry-run unless writes are enabled.',
    schema: z.object({ taskId: uint }),
    func: async ({ taskId }) => write('refund', { taskId }, () => client.refundTask(BigInt(taskId))),
  });
  return [claim, submit, accept, refund];
}
