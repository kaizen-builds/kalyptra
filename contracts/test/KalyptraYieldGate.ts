import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { network } from "hardhat";
import { keccak256, toHex, zeroAddress, type Address } from "viem";

// Cleartext/mock FHEVM suite for the yield gate. Amounts are euint64 base
// units with 6 decimals. The mock token moves min(requested, balance).
const USDC = 1_000_000n;
const DAY = 86_400n;
const YEAR = 365n * DAY;

void describe("KalyptraYieldGate", async function () {
  const connection = await network.create();
  const { fhevm, viem } = connection;
  const [curator, alice, bob, auditor, stranger] = await viem.getWalletClients();
  const publicClient = await viem.getPublicClient();
  const testClient = await viem.getTestClient();

  const terms = (over: Partial<Record<string, unknown>> = {}) => ({
    name: "Hestia",
    apyBps: 500, // 5% simulated
    risk: 0,
    lockSeconds: 7 * 86_400,
    entryFeeBps: 0,
    exitFeeBps: 0,
    gated: true,
    auditor: auditor.account.address as Address,
    strategyCommitment: keccak256(toHex("hestia: 70% T-bill mock, 30% cash mock, salt 1")),
    minTicket: 0n,
    ...over,
  });

  async function deploy() {
    const token = await viem.deployContract("MockConfidentialToken");
    const gate = await viem.deployContract("KalyptraYieldGate", [token.address]);
    return { token, gate };
  }
  type D = Awaited<ReturnType<typeof deploy>>;

  const as = (name: "KalyptraYieldGate" | "MockConfidentialToken", c: { address: Address }, w: typeof alice) =>
    viem.getContractAt(name as "KalyptraYieldGate", c.address, { client: { wallet: w } });
  const tokenAs = (c: { address: Address }, w: typeof alice) =>
    viem.getContractAt("MockConfidentialToken", c.address, { client: { wallet: w } });

  async function now() {
    return (await publicClient.getBlock()).timestamp;
  }
  async function warp(seconds: bigint) {
    await testClient.increaseTime({ seconds: Number(seconds) });
    await testClient.mine({ blocks: 1 });
  }
  const dec = (handle: `0x${string}`, contractAddress: Address, userAddress: Address) =>
    fhevm.helpers.decryptUint64({ euint64: handle, contractAddress, userAddress });

  async function fund({ token, gate }: D, w: typeof alice, amount: bigint) {
    await token.write.mint([w.account.address, amount]);
    await (await tokenAs(token, w)).write.setOperator([gate.address, Number((await now()) + 30n * DAY)]);
  }
  async function create({ gate }: D, over = {}) {
    await gate.write.createVault([terms(over)]);
    return (await gate.read.vaultCount()) - 1n;
  }
  async function deposit({ gate }: D, w: typeof alice, id: bigint, amount: bigint) {
    const enc = await fhevm.helpers.encryptUint64({ value: amount, contractAddress: gate.address, userAddress: w.account.address });
    await (await as("KalyptraYieldGate", gate, w)).write.deposit([id, enc.externalEuint64, enc.inputProof]);
  }
  async function fundReserve({ gate }: D, id: bigint, amount: bigint) {
    const enc = await fhevm.helpers.encryptUint64({ value: amount, contractAddress: gate.address, userAddress: curator.account.address });
    await gate.write.fundReserve([id, enc.externalEuint64, enc.inputProof]);
  }
  const position = ({ gate }: D, id: bigint, who: Address, reader: Address = who) =>
    gate.read.positionOf([id, who]).then((h) => dec(h, gate.address, reader));
  const balance = ({ token }: D, who: Address) =>
    token.read.confidentialBalanceOf([who]).then((h) => dec(h, token.address, who));

  void it("terms: bounded at creation and readable by anyone", async function () {
    const d = await deploy();
    await assert.rejects(d.gate.write.createVault([terms({ apyBps: 5_001 })]), /BadTerms/);
    await assert.rejects(d.gate.write.createVault([terms({ exitFeeBps: 1_001 })]), /BadTerms/);
    await assert.rejects(d.gate.write.createVault([terms({ lockSeconds: 366 * 86_400 })]), /BadTerms/);
    await assert.rejects(d.gate.write.createVault([terms({ minTicket: 1_000_001n * USDC })]), /BadTerms/);
    await assert.rejects(d.gate.write.createVault([terms({ strategyCommitment: `0x${"00".repeat(32)}` })]), /BadTerms/);
    const id = await create(d);
    const v = await d.gate.read.getVault([id]);
    assert.equal(v.terms.name, "Hestia");
    assert.equal(v.terms.apyBps, 500);
    assert.equal(v.curator.toLowerCase(), curator.account.address.toLowerCase());
    assert.equal(v.terms.strategyCommitment, terms().strategyCommitment);
    await assert.rejects(d.gate.read.getVault([9n]), /UnknownVault/);
  });

  void it("gate: refuses a wallet that is not eligible, a paused vault and a stranger curator", async function () {
    const d = await deploy();
    const id = await create(d);
    await fund(d, alice, 100n * USDC);
    await assert.rejects(deposit(d, alice, id, 10n * USDC), /NotEligible/);
    await d.gate.write.setEligible([id, [alice.account.address], true]);
    await d.gate.write.setPaused([id, true]);
    await assert.rejects(deposit(d, alice, id, 10n * USDC), /VaultPaused/);
    const gateAsStranger = await as("KalyptraYieldGate", d.gate, stranger);
    await assert.rejects(gateAsStranger.write.setPaused([id, false]), /NotCurator/);
    await assert.rejects(gateAsStranger.write.setEligible([id, [stranger.account.address], true]), /NotCurator/);
    await d.gate.write.setPaused([id, false]);
    await deposit(d, alice, id, 10n * USDC);
    assert.equal(await position(d, id, alice.account.address), 10n * USDC);
  });

  void it("open vault: anyone may enter; the entry fee comes off the position", async function () {
    const d = await deploy();
    const id = await create(d, { gated: false, entryFeeBps: 100 });
    await fund(d, bob, 200n * USDC);
    await deposit(d, bob, id, 200n * USDC);
    assert.equal(await position(d, id, bob.account.address), 198n * USDC);
    assert.equal((await d.gate.read.getVault([id])).depositors, 1);
  });

  void it("ACL: depositor and auditor read the position; curator and stranger cannot", async function () {
    const d = await deploy();
    const id = await create(d, { gated: false });
    await fund(d, alice, 50n * USDC);
    await deposit(d, alice, id, 50n * USDC);
    assert.equal(await position(d, id, alice.account.address, alice.account.address), 50n * USDC);
    assert.equal(await position(d, id, alice.account.address, auditor.account.address), 50n * USDC);
    await assert.rejects(position(d, id, alice.account.address, curator.account.address));
    await assert.rejects(position(d, id, alice.account.address, stranger.account.address));
  });

  void it("ACL: with no auditor named, only the depositor can read", async function () {
    const d = await deploy();
    const id = await create(d, { gated: false, auditor: zeroAddress });
    await fund(d, alice, 50n * USDC);
    await deposit(d, alice, id, 50n * USDC);
    assert.equal(await position(d, id, alice.account.address), 50n * USDC);
    await assert.rejects(position(d, id, alice.account.address, auditor.account.address));
  });

  void it("lock: exit refused before unlock, allowed after; pause never blocks exit", async function () {
    const d = await deploy();
    const id = await create(d, { gated: false, apyBps: 0, lockSeconds: 86_400 });
    await fund(d, alice, 100n * USDC);
    await deposit(d, alice, id, 100n * USDC);
    const gateAsAlice = await as("KalyptraYieldGate", d.gate, alice);
    await assert.rejects(gateAsAlice.write.exit([id]), /Locked/);
    await d.gate.write.setPaused([id, true]);
    await warp(DAY);
    await gateAsAlice.write.exit([id]);
    assert.equal(await balance(d, alice.account.address), 100n * USDC);
    assert.equal(await position(d, id, alice.account.address), 0n);
  });

  void it("yield: a funded reserve pays the simulated APY, minus the exit fee", async function () {
    const d = await deploy();
    const id = await create(d, { gated: false, apyBps: 5_000, exitFeeBps: 50, lockSeconds: 0 });
    await fund(d, curator, 1_000n * USDC);
    await fundReserve(d, id, 1_000n * USDC);
    await fund(d, alice, 100_000n * USDC);
    await deposit(d, alice, id, 100_000n * USDC);
    await warp(2n * DAY);
    await (await as("KalyptraYieldGate", d.gate, alice)).write.exit([id]);
    const got = await balance(d, alice.account.address);
    // 100,000 at 50% for 2 days is about 273.97 yield; exit fee 0.5% of the gross.
    const yieldDue = (100_000n * USDC * 500_000n * 2n * DAY) / YEAR / 1_000_000n;
    const gross = 100_000n * USDC + yieldDue;
    const expected = gross - (gross * 50n) / 10_000n;
    assert.ok(got >= expected - 1n * USDC && got <= expected + 1n * USDC, `got ${got}, expected about ${expected}`);
    const fees = await d.gate.read.feesOf([id]).then((h) => dec(h, d.gate.address, curator.account.address));
    assert.ok(fees > 501n * USDC && fees < 503n * USDC, `fees ${fees}`);
  });

  void it("yield: an empty reserve pays principal and 0 yield, never part", async function () {
    const d = await deploy();
    const id = await create(d, { gated: false, apyBps: 2_000, lockSeconds: 0 });
    await fund(d, curator, 1n * USDC);
    await fundReserve(d, id, 1n * USDC); // far too small for the yield due
    await fund(d, alice, 100_000n * USDC);
    await deposit(d, alice, id, 100_000n * USDC);
    await warp(2n * DAY); // about 109 yield due, reserve holds 1
    await (await as("KalyptraYieldGate", d.gate, alice)).write.exit([id]);
    assert.equal(await balance(d, alice.account.address), 100_000n * USDC);
    const reserve = await d.gate.read.reserveOf([id]).then((h) => dec(h, d.gate.address, curator.account.address));
    assert.equal(reserve, 1n * USDC);
  });

  void it("caps: a deposit above the position cap moves 0; no position means NoPosition", async function () {
    const d = await deploy();
    const id = await create(d, { gated: false });
    const cap = await d.gate.read.MAX_POSITION();
    await fund(d, alice, cap + 1n);
    await deposit(d, alice, id, cap + 1n);
    assert.equal(await position(d, id, alice.account.address), 0n);
    assert.equal(await balance(d, alice.account.address), cap + 1n);
    await assert.rejects((await as("KalyptraYieldGate", d.gate, bob)).write.exit([id]), /NoPosition/);
  });

  void it("fees: only the curator collects them", async function () {
    const d = await deploy();
    const id = await create(d, { gated: false, entryFeeBps: 1_000 });
    await fund(d, alice, 100n * USDC);
    await deposit(d, alice, id, 100n * USDC);
    await assert.rejects((await as("KalyptraYieldGate", d.gate, stranger)).write.collectFees([id]), /NotCurator/);
    await d.gate.write.collectFees([id]);
    assert.equal(await balance(d, curator.account.address), 10n * USDC);
  });

  void it("ticket gate: under the minimum, the whole amount comes straight back; only the depositor reads why", async function () {
    const d = await deploy();
    const id = await create(d, { gated: false, minTicket: 100n * USDC, entryFeeBps: 0 });
    await fund(d, alice, 1_000n * USDC);
    await deposit(d, alice, id, 99n * USDC);
    assert.equal(await position(d, id, alice.account.address), 0n);
    assert.equal(await balance(d, alice.account.address), 1_000n * USDC, "refunded in full");
    const okHandle = await d.gate.read.lastTicketOk([id, alice.account.address]);
    assert.equal(await fhevm.helpers.decryptBool({ ebool: okHandle, contractAddress: d.gate.address, userAddress: alice.account.address }), false);
    await assert.rejects(
      fhevm.helpers.decryptBool({ ebool: okHandle, contractAddress: d.gate.address, userAddress: stranger.account.address }),
    );
    // The count moves either way, so it does not reveal the result.
    assert.equal((await d.gate.read.getVault([id])).depositors, 1);

    await deposit(d, alice, id, 100n * USDC);
    assert.equal(await position(d, id, alice.account.address), 100n * USDC);
    assert.equal(await balance(d, alice.account.address), 900n * USDC);
    const ok2 = await d.gate.read.lastTicketOk([id, alice.account.address]);
    assert.equal(await fhevm.helpers.decryptBool({ ebool: ok2, contractAddress: d.gate.address, userAddress: alice.account.address }), true);
  });
});
