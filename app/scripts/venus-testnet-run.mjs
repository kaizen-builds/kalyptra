#!/usr/bin/env node
// Supply to and redeem from Venus's vUSDT market on BSC testnet, from a test
// wallet, and record the receipts. Plain USDT, not Kalyptra's encrypted
// cUSDC: this checks the planned mainnet route exists and works on testnet.
// It is NOT connected to the gate.
//
//   KEY_FILE=/path/outside/repo/key node app/scripts/venus-testnet-run.mjs
//
// Addresses: VenusProtocol/venus-protocol deployments/bsctestnet_addresses.json.
// The key is read from KEY_FILE and never printed.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, http, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = join(ROOT, "contracts/deployments/venus-testnet.json");
const SOURCE = "https://github.com/VenusProtocol/venus-protocol/blob/main/deployments/bsctestnet_addresses.json";
const COMPTROLLER = "0x94d1820b2D1c7c7452A163983Dc888CEC546b77D";
const VUSDT = "0xb7526572FFE56AB9D7489838Bf2E18e3323b441A";
const USDT = "0xA11c8D9DC9b66E209Ef60F0C8D969D3CD988782c";
const AMOUNT = 100_000_000n; // 100 test USDT, 6 decimals

const abi = parseAbi([
  "function allocateTo(address,uint256)",
  "function approve(address,uint256) returns (bool)",
  "function balanceOf(address) view returns (uint256)",
  "function mint(uint256) returns (uint256)",
  "function redeem(uint256) returns (uint256)",
  "function underlying() view returns (address)",
  "function supplyRatePerBlock() view returns (uint256)",
  "function markets(address) view returns (bool,uint256,bool)",
  "function actionPaused(address,uint8) view returns (bool)",
]);
const account = privateKeyToAccount(readFileSync(process.env.KEY_FILE, "utf8").trim());
const transport = http(process.env.RPC_BSC_TESTNET || "https://bsc-testnet.bnbchain.org");
const pub = createPublicClient({ chain: bscTestnet, transport });
const wal = createWalletClient({ account, chain: bscTestnet, transport });
const read = (address, functionName, args = []) => pub.readContract({ address, abi, functionName, args });

async function send(step, address, functionName, args) {
  const { request } = await pub.simulateContract({ address, abi, functionName, args, account });
  const tx = await wal.writeContract(request);
  const r = await pub.waitForTransactionReceipt({ hash: tx });
  if (r.status !== "success") throw new Error(`${step} reverted: ${tx}`);
  console.log(`ok   ${step}  ${tx}  gas ${r.gasUsed}`);
  return { step, tx, block: Number(r.blockNumber), gasUsed: String(r.gasUsed) };
}

const before = {
  underlying: await read(VUSDT, "underlying"),
  listed: (await read(COMPTROLLER, "markets", [VUSDT]))[0],
  mintPaused: await read(COMPTROLLER, "actionPaused", [VUSDT, 0]),
  redeemPaused: await read(COMPTROLLER, "actionPaused", [VUSDT, 1]),
  supplyRatePerBlock: String(await read(VUSDT, "supplyRatePerBlock")),
};
if (before.underlying.toLowerCase() !== USDT.toLowerCase() || !before.listed) throw new Error("vUSDT is not the listed USDT market");
console.log("market", before);

const steps = [];
const usdt0 = await read(USDT, "balanceOf", [account.address]);
steps.push(await send("get 100 test USDT (allocateTo)", USDT, "allocateTo", [account.address, AMOUNT]));
steps.push(await send("approve vUSDT", USDT, "approve", [VUSDT, AMOUNT]));
steps.push(await send("supply 100 USDT (mint vUSDT)", VUSDT, "mint", [AMOUNT]));
const vBal = await read(VUSDT, "balanceOf", [account.address]);
steps.push(await send("redeem all vUSDT", VUSDT, "redeem", [vBal]));
const usdt1 = await read(USDT, "balanceOf", [account.address]);
const back = usdt1 - usdt0;
console.log(`USDT back after redeem: ${Number(back) / 1e6} (supplied ${Number(AMOUNT) / 1e6})`);

writeFileSync(
  OUT,
  JSON.stringify(
    {
      chainId: 97,
      date: new Date().toISOString().slice(0, 10),
      what: "A test wallet supplied 100 test USDT to Venus vUSDT on BSC testnet and redeemed it. Plain USDT, not connected to KalyptraYieldGate.",
      source: SOURCE,
      comptroller: COMPTROLLER,
      vUSDT: VUSDT,
      USDT,
      wallet: account.address,
      market: before,
      vUSDTReceived: String(vBal),
      usdtBackAfterRedeem: String(back),
      steps,
    },
    null,
    2,
  ) + "\n",
);
console.log("wrote", OUT);
