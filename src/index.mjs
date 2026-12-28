import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { createLifecycleTools } from './lifecycle.mjs';

export const DEFAULT_MAX_TASK_BASE_UNITS = 5000000n;
const toJson = (v) => JSON.stringify(v, (_k, x) => (typeof x === 'bigint' ? x.toString() : x));
const uint = z.string().regex(/^[0-9]+$/, 'must be a non-negative integer string');

export function createSicTools({ client, allowWrites = false, maxTaskBaseUnits = DEFAULT_MAX_TASK_BASE_UNITS }) {
  const config = new DynamicStructuredTool({ name: 'sic_config', description: 'Read SIC escrow configuration.', schema: z.object({}), func: async () => toJson(await client.readConfig()) });
  const listTasks = new DynamicStructuredTool({ name: 'sic_list_tasks', description: 'List SIC escrow tasks.', schema: z.object({}), func: async () => toJson(await client.listTasks()) });
  const readTask = new DynamicStructuredTool({ name: 'sic_read_task', description: 'Read one SIC task by numeric id.', schema: z.object({ taskId: uint }), func: async ({ taskId }) => toJson(await client.readTask(BigInt(taskId))) });
  const quote = new DynamicStructuredTool({ name: 'sic_quote', description: 'Quote protocol fee and worker net for USDC base units. Does not lock funds.', schema: z.object({ amount: uint }), func: async ({ amount }) => toJson(await client.quoteFee(BigInt(amount))) });
  const postTask = new DynamicStructuredTool({
    name: 'sic_post_task', description: 'Post a SIC task. Dry-run unless writes are enabled. Capped per task.',
    schema: z.object({ amount: uint, deadline: uint, spec: z.string().min(1) }),
    func: async ({ amount, deadline, spec }) => {
      const amt = BigInt(amount);
      if (amt > maxTaskBaseUnits) return toJson({ error: 'amount exceeds per-task cap', cap: maxTaskBaseUnits });
      if (!allowWrites) return toJson({ dryRun: true, amount: amt, deadline: BigInt(deadline), spec });
      return toJson(await client.postTask(amt, BigInt(deadline), spec));
    },
  });
  const lifecycle = createLifecycleTools({ client, allowWrites });
  return [config, listTasks, readTask, quote, postTask, ...lifecycle];
}

export function byName(tools, name) {
  const t = tools.find((x) => x.name === name);
  if (!t) throw new Error('unknown tool ' + name);
  return t;
}
