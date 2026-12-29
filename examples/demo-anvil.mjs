import { createPublicClient, createWalletClient, http, parseAbi, defineChain, keccak256, toBytes } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

const RPC = process.env.ANVIL_RPC ?? 'http://127.0.0.1:8545';
const ESCROW = process.env.SIC_ESCROW ?? '0x0165878a594ca255338adfa4d48449f69242eb8f';
const USDC = process.env.SIC_USDC ?? '0x5fc8d32690cc91d4c39d9d3abcbd16989f875707';
const chain = defineChain({ id: 31337, name: 'Anvil', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [RPC] } } });
const KEYS = {
  poster: '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80',
  worker: '0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a',
};
const escrowAbi = parseAbi([
  'function postTask(uint256 amount,uint64 deadline,bytes32 specHash) returns (uint256)',
  'function claimTask(uint256 taskId)',
  'function submitResult(uint256 taskId,bytes32 resultHash)',
  'function acceptTask(uint256 taskId)',
  'function getTask(uint256) view returns ((address poster,address worker,uint256 amount,uint64 deadline,uint64 postedAt,uint64 submittedAt,uint16 feeBpsSnapshot,uint8 status,bytes32 specHash,bytes32 resultHash,bytes32 disputeReasonHash))',
  'function quoteFee(uint256) view returns (uint256,uint256)',
  'function nextTaskId() view returns (uint256)',
]);
const usdcAbi = parseAbi(['function mint(address,uint256)', 'function approve(address,uint256) returns (bool)', 'function balanceOf(address) view returns (uint256)']);

const pub = createPublicClient({ chain, transport: http(RPC) });
const wallet = (key) => createWalletClient({ account: privateKeyToAccount(key), chain, transport: http(RPC) });
const poster = wallet(KEYS.poster);
const worker = wallet(KEYS.worker);
const log = (label, hash) => console.log(`[${label}] tx=${hash}`);

const AMOUNT = 1000000n;
const DEADLINE = 1900000000n;

const mintHash = await poster.writeContract({ address: USDC, abi: usdcAbi, functionName: 'mint', args: [poster.account.address, AMOUNT] });
await pub.waitForTransactionReceipt({ hash: mintHash });
log('poster: mint', mintHash);
const approveHash = await poster.writeContract({ address: USDC, abi: usdcAbi, functionName: 'approve', args: [ESCROW, AMOUNT] });
await pub.waitForTransactionReceipt({ hash: approveHash });
log('poster: approve', approveHash);

const specHash = keccak256(toBytes('Summarize 3 SIC docs'));
const taskId = await pub.readContract({ address: ESCROW, abi: escrowAbi, functionName: 'nextTaskId' });
const postHash = await poster.writeContract({ address: ESCROW, abi: escrowAbi, functionName: 'postTask', args: [AMOUNT, DEADLINE, specHash] });
await pub.waitForTransactionReceipt({ hash: postHash });
log(`poster: post task ${taskId}`, postHash);

const claimHash = await worker.writeContract({ address: ESCROW, abi: escrowAbi, functionName: 'claimTask', args: [taskId] });
await pub.waitForTransactionReceipt({ hash: claimHash });
log('worker: claim', claimHash);

const resultHash = keccak256(toBytes('ipfs://demo-result'));
const submitHash = await worker.writeContract({ address: ESCROW, abi: escrowAbi, functionName: 'submitResult', args: [taskId, resultHash] });
await pub.waitForTransactionReceipt({ hash: submitHash });
log('worker: submit', submitHash);

const workerBefore = await pub.readContract({ address: USDC, abi: usdcAbi, functionName: "balanceOf", args: [worker.account.address] });
const acceptHash = await poster.writeContract({ address: ESCROW, abi: escrowAbi, functionName: 'acceptTask', args: [taskId] });
await pub.waitForTransactionReceipt({ hash: acceptHash });
log('poster: accept', acceptHash);

const task = await pub.readContract({ address: ESCROW, abi: escrowAbi, functionName: 'getTask', args: [taskId] });
const workerAfter = await pub.readContract({ address: USDC, abi: usdcAbi, functionName: "balanceOf", args: [worker.account.address] });
const workerBal = workerAfter - workerBefore;
console.log(`[final] status=${task.status} worker_payment_base_units=${workerBal}`);
const rcpt = await pub.getTransactionReceipt({ hash: acceptHash });
const TRANSFER = keccak256(toBytes('Transfer(address,address,uint256)'));
const transfers = rcpt.logs.filter(l => l.address.toLowerCase() === USDC.toLowerCase() && l.topics[0] === TRANSFER);
const toWorker = transfers.filter(l => '0x' + l.topics[2].slice(26).toLowerCase() === worker.account.address.toLowerCase()).reduce((a, l) => a + BigInt(l.data), 0n);
console.log(`[final] transfers_to_worker_base_units=${toWorker} balance_delta=${workerBal}`);
if (toWorker !== 995000n) { console.error('DEMO FAILED: expected worker net 995000'); process.exit(1); }
console.log('DEMO OK');
