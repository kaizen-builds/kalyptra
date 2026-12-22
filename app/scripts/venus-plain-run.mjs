#!/usr/bin/env node
// The control: 250 U supplied straight into Venus's U market on BSC testnet,
// without Lattice, then taken out again. Same token, same market and same
// amount as wallet A's private deposit, so the two can be compared.
//
//   KEY_FILE=/path/outside/repo/key node app/scripts/venus-plain-run.mjs
//
// The key is read from KEY_FILE and never printed.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, formatUnits, http, parseAbi, parseUnits } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const { market } = JSON.parse(readFileSync(join(ROOT, "contracts/deployments/venus-vault.json"), "utf8"));
const U = market.asset, vU = market.vToken;
const AMOUNT = parseUnits("250", 18);

const abi = parseAbi([
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function underlying() view returns (address)",
  "function faucet(uint256)",
  "function approve(address,uint256) returns (bool)",
  "function balanceOf(address) view returns (uint256)",
  "function mint(uint256) returns (uint256)",
  "function redeem(uint256) returns (uint256)",
]);
const key = readFileSync(process.env.KEY_FILE, "utf8").trim();
const account = privateKeyToAccount(key.startsWith("0x") ? key : `0x${key}`);
const transport = http(process.env.RPC_BSC_TESTNET || "https://bsc-testnet.bnbchain.org", { retryCount: 5 });
const pub = createPublicClient({ chain: bscTestnet, transport });
const wal = createWalletClient({ account, chain: bscTestnet, transport });
const read = (address, functionName, args = []) => pub.readContract({ address, abi, functionName, args });

async function send(address, functionName, args) {
  const { request } = await pub.simulateContract({ address, abi, functionName, args, account });
  const tx = await wal.writeContract(request);
  const r = await pub.waitForTransactionReceipt({ hash: tx });
  if (r.status !== "success") throw new Error(`${functionName} reverted: ${tx}`);
  console.log(`ok   ${functionName}  ${tx}`);
  return { tx, block: Number(r.blockNumber), gasUsed: String(r.gasUsed) };
}

if ((await read(vU, "underlying")).toLowerCase() !== U.toLowerCase()) throw new Error("vU does not hold U");
const token = { address: U, symbol: await read(U, "symbol"), name: await read(U, "name") };
const vToken = { address: vU, symbol: await read(vU, "symbol"), name: await read(vU, "name") };
const steps = {};
steps.faucet = await send(U, "faucet", [AMOUNT]);
steps.approve = await send(U, "approve", [vU, AMOUNT]);
const u0 = await read(U, "balanceOf", [account.address]), v0 = await read(vU, "balanceOf", [account.address]);
steps.supply = await send(vU, "mint", [AMOUNT]);
const got = (await read(vU, "balanceOf", [account.address])) - v0;
steps.redeem = await send(vU, "redeem", [got]);
const back = (await read(U, "balanceOf", [account.address])) - (u0 - AMOUNT);

writeFileSync(join(ROOT, "contracts/deployments/venus-plain.json"), JSON.stringify({
  chainId: 97,
  date: new Date().toISOString().slice(0, 10),
  what: "250 U supplied straight into Venus's U market, without Lattice, then redeemed.",
  token, vToken, wallet: account.address, amount: String(AMOUNT), vTokenReceived: String(got), back: formatUnits(back, 18), steps,
}, null, 2) + "\n");
console.log(token.symbol, token.name, "back", formatUnits(back, 18));
