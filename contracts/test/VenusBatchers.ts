import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { network } from "hardhat";
import { type Address, type Hex } from "viem";

// Mock FHEVM suite for the Venus batchers. MockVToken stands in for Venus: 8
// decimals, a settable rate, and both ways Venus can fail. The run against the
// real Venus market on BSC testnet is app/scripts/venus-vault-run.mjs.
const U = 10n ** 18n; // the asset has 18 decimals
const C = 1_000_000n; // confidential tokens have 6
const MIN_AGE = 120;
const MAX_WAIT = 600;
const DAY = 86_400;
const State = { Pending: 0, Dispatched: 1, Finalized: 2, Canceled: 3 } as const;
const Mode = { Ok: 0, Code: 1, Revert: 2 } as const;
type Name = "VenusDepositBatcher" | "VenusRedeemBatcher";

void describe("Venus batchers", async function () {
  const { fhevm, viem } = await network.create();
  const [alice, bob, carol] = await viem.getWalletClients();
  const test = await viem.getTestClient();

  async function deploy() {
    const asset = await viem.deployContract("MockAsset");
    const vToken = await viem.deployContract("MockVToken", [asset.address]);
    const cAsset = await viem.deployContract("LatticeWrapper", [asset.address, "Confidential U", "cU"]);
    const cShare = await viem.deployContract("LatticeWrapper", [vToken.address, "Confidential vU", "cvU"]);
    const dep = await viem.deployContract("VenusDepositBatcher", [
      cAsset.address, cShare.address, MIN_AGE, MAX_WAIT, 2,
    ]);
    const red = await viem.deployContract("VenusRedeemBatcher", [
      cShare.address, cAsset.address, MIN_AGE, MAX_WAIT, 2,
    ]);
    return { asset, vToken, cAsset, cShare, dep, red };
  }
  type Kit = Awaited<ReturnType<typeof deploy>>;
  type Wallet = typeof alice;

  const wrapperAs = (a: Address, wallet: Wallet) =>
    viem.getContractAt("LatticeWrapper", a, { client: { wallet } });
  const batcherAs = (a: Address, wallet: Wallet) =>
    viem.getContractAt("VenusDepositBatcher", a, { client: { wallet } });

  async function wrap(k: Kit, wallet: Wallet, amount: bigint) {
    const asset = await viem.getContractAt("MockAsset", k.asset.address, { client: { wallet } });
    await asset.write.faucet([amount]);
    await asset.write.approve([k.cAsset.address, amount]);
    await (await wrapperAs(k.cAsset.address, wallet)).write.wrap([wallet.account.address, amount]);
  }

  async function join(token: Address, batcher: Address, wallet: Wallet, value: bigint) {
    const e = await fhevm.helpers.encryptUint64({
      value, contractAddress: token, userAddress: wallet.account.address,
    });
    const t = await wrapperAs(token, wallet);
    await t.write.confidentialTransferAndCall([
      batcher, e.externalEuint64 as Hex, e.inputProof as Hex, "0x",
    ]);
  }

  async function balance(token: Address, user: Address) {
    const t = await viem.getContractAt("LatticeWrapper", token);
    const euint64 = await t.read.confidentialBalanceOf([user]);
    if (BigInt(euint64) === 0n) return 0n;
    return fhevm.helpers.decryptUint64({ euint64, contractAddress: token, userAddress: user });
  }

  async function publicTotal(name: Name, batcher: Address, id: bigint) {
    const b = await viem.getContractAt("VenusDepositBatcher", batcher);
    const from = await viem.getContractAt("LatticeWrapper", await b.read.fromToken());
    const euint64 = await from.read.unwrapAmount([await b.read.unwrapRequestId([id])]);
    const r = await fhevm.helpers.decryptPublicUint64WithSignatures({ euint64 });
    return { total: r.clearValue, proof: r.checkSignaturesArgs.decryptionProof as Hex, name };
  }

  const wait = async (seconds: number) => {
    await test.increaseTime({ seconds });
    await test.mine({ blocks: 1 });
  };

  async function settle(name: Name, batcher: Address, id: bigint, by: Wallet = carol) {
    const b = await batcherAs(batcher, by);
    await b.write.dispatchBatch();
    const { total, proof } = await publicTotal(name, batcher, id);
    await b.write.dispatchBatchCallback([id, total, proof]);
    return total;
  }

  void it("supplies only the batch total to the market and pays encrypted shares", async function () {
    const k = await deploy();
    await wrap(k, alice, 300n * U);
    await wrap(k, bob, 200n * U);
    await join(k.cAsset.address, k.dep.address, alice, 250n * C);
    await join(k.cAsset.address, k.dep.address, bob, 100n * C);
    assert.equal(await k.dep.read.joiners([1n]), 2);
    await wait(MIN_AGE);
    // Carol is not in the batch. Any wallet can close and settle it.
    assert.equal(await settle("VenusDepositBatcher", k.dep.address, 1n), 350n * C);
    assert.equal(await k.dep.read.settledTotal([1n]), 350n * C);
    assert.equal(await k.dep.read.batchState([1n]), State.Finalized);
    assert.equal(await k.asset.read.balanceOf([k.vToken.address]), 350n * U);

    await k.dep.write.claim([1n, alice.account.address]);
    await k.dep.write.claim([1n, bob.account.address]);
    assert.equal(await balance(k.cShare.address, alice.account.address), 250n * C);
    assert.equal(await balance(k.cShare.address, bob.account.address), 100n * C);
    assert.equal(await balance(k.cAsset.address, alice.account.address), 50n * C);
  });

  void it("returns deposit plus interest through the redeem batcher", async function () {
    const k = await deploy();
    await wrap(k, alice, 100n * U);
    await wrap(k, bob, 300n * U);
    await join(k.cAsset.address, k.dep.address, alice, 100n * C);
    await join(k.cAsset.address, k.dep.address, bob, 300n * C);
    await wait(MIN_AGE);
    await settle("VenusDepositBatcher", k.dep.address, 1n);
    for (const w of [alice, bob]) await k.dep.write.claim([1n, w.account.address]);

    // The market earns 5%, paid in by a donation so the mock stays solvent.
    await k.vToken.write.setExchangeRate([105n * 10n ** 26n]);
    await k.asset.write.faucet([20n * U]);
    await k.asset.write.transfer([k.vToken.address, 20n * U]);

    await join(k.cShare.address, k.red.address, alice, 100n * C);
    await join(k.cShare.address, k.red.address, bob, 300n * C);
    await wait(MIN_AGE);
    await settle("VenusRedeemBatcher", k.red.address, 1n);
    for (const w of [alice, bob]) await k.red.write.claim([1n, w.account.address]);
    assert.equal(await balance(k.cAsset.address, alice.account.address), 105n * C);
    assert.equal(await balance(k.cAsset.address, bob.account.address), 315n * C);
  });

  void it("one wallet cannot read another wallet's amount, and the total is closed until dispatch", async function () {
    const k = await deploy();
    await wrap(k, alice, 100n * U);
    await join(k.cAsset.address, k.dep.address, alice, 70n * C);
    const mine = await k.dep.read.deposits([1n, alice.account.address]);
    const read = (userAddress: Address, euint64: Hex) =>
      fhevm.helpers.decryptUint64({ euint64, contractAddress: k.dep.address, userAddress });
    assert.equal(await read(alice.account.address, mine), 70n * C);
    await assert.rejects(read(bob.account.address, mine));
    // Alone, the total is Alice's own amount. With Bob in, nobody can read it.
    await wrap(k, bob, 100n * U);
    await join(k.cAsset.address, k.dep.address, bob, 30n * C);
    const total = await k.dep.read.totalDeposits([1n]);
    await assert.rejects(read(alice.account.address, total));
    await assert.rejects(read(bob.account.address, total));
    await assert.rejects(fhevm.helpers.decryptPublicUint64WithSignatures({ euint64: total }));
  });

  void it("closes at two wallets after the minimum age, and one wallet only after the longer wait", async function () {
    const k = await deploy();
    await assert.rejects(k.dep.write.dispatchBatch(), /BatchEmpty/);
    await wrap(k, alice, 10n * U);
    await wrap(k, bob, 10n * U);
    await join(k.cAsset.address, k.dep.address, alice, C);
    await assert.rejects(k.dep.write.dispatchBatch(), /BatchTooYoung/);
    await wait(MIN_AGE);
    // Same wallet twice is still one wallet.
    await join(k.cAsset.address, k.dep.address, alice, C);
    assert.equal(await k.dep.read.joiners([1n]), 1);
    await assert.rejects(k.dep.write.dispatchBatch(), /BatchTooYoung/);
    await join(k.cAsset.address, k.dep.address, bob, C);
    await k.dep.write.dispatchBatch();

    await join(k.cAsset.address, k.dep.address, alice, C); // batch 2, alone
    await wait(MIN_AGE);
    await assert.rejects(k.dep.write.dispatchBatch(), /BatchTooYoung/);
    await wait(MAX_WAIT - MIN_AGE);
    await k.dep.write.dispatchBatch();
    assert.equal(await k.dep.read.currentBatchId(), 3n);
  });

  void it("lets a wallet leave an open batch in full, and resets the clock when it empties", async function () {
    const k = await deploy();
    await wrap(k, alice, 100n * U);
    await join(k.cAsset.address, k.dep.address, alice, 60n * C);
    await (await batcherAs(k.dep.address, alice)).write.quit([1n]);
    assert.equal(await balance(k.cAsset.address, alice.account.address), 100n * C);
    assert.equal(await k.dep.read.joiners([1n]), 0);
    assert.equal(await k.dep.read.readyAt([1n]), 0n);
    // A second quit moves nothing and does not underflow the count.
    await (await batcherAs(k.dep.address, alice)).write.quit([1n]);
    assert.equal(await balance(k.cAsset.address, alice.account.address), 100n * C);
    await assert.rejects(k.dep.write.dispatchBatch(), /BatchEmpty/);
  });

  void it("blocks leaving after dispatch and a second claim pays nothing", async function () {
    const k = await deploy();
    await wrap(k, alice, 10n * U);
    await wrap(k, bob, 10n * U);
    await join(k.cAsset.address, k.dep.address, alice, 4n * C);
    await join(k.cAsset.address, k.dep.address, bob, 6n * C);
    await wait(MIN_AGE);
    await k.dep.write.dispatchBatch();
    await assert.rejects((await batcherAs(k.dep.address, alice)).write.quit([1n]), /BatchUnexpectedState/);
    await assert.rejects(k.dep.write.claim([1n, alice.account.address]), /BatchUnexpectedState/);
    const { total, proof } = await publicTotal("VenusDepositBatcher", k.dep.address, 1n);
    await assert.rejects(k.dep.write.dispatchBatchCallback([1n, total + 1n, proof]));
    await k.dep.write.dispatchBatchCallback([1n, total, proof]);
    await assert.rejects(k.dep.write.dispatchBatchCallback([1n, total, proof]), /BatchUnexpectedState/);
    await k.dep.write.claim([1n, alice.account.address]);
    await k.dep.write.claim([1n, alice.account.address]);
    assert.equal(await balance(k.cShare.address, alice.account.address), 4n * C);
  });

  for (const [label, mode] of [["returns an error code", Mode.Code], ["reverts", Mode.Revert]] as const) {
    void it(`when the market ${label}: retries for a day, then refunds everyone`, async function () {
      const k = await deploy();
      await wrap(k, alice, 10n * U);
      await wrap(k, bob, 10n * U);
      await join(k.cAsset.address, k.dep.address, alice, 4n * C);
      await join(k.cAsset.address, k.dep.address, bob, 6n * C);
      await wait(MIN_AGE);
      await k.vToken.write.setMode([mode]);
      await k.dep.write.dispatchBatch();
      const { total, proof } = await publicTotal("VenusDepositBatcher", k.dep.address, 1n);
      await assert.rejects(k.dep.write.dispatchBatchCallback([1n, total, proof]), /MarketRefused/);
      assert.equal(await k.dep.read.batchState([1n]), State.Dispatched);
      await wait(DAY);
      await k.dep.write.dispatchBatchCallback([1n, total, proof]);
      assert.equal(await k.dep.read.batchState([1n]), State.Canceled);
      assert.equal(await k.asset.read.allowance([k.dep.address, k.vToken.address]), 0n);
      for (const w of [alice, bob]) {
        await (await batcherAs(k.dep.address, w)).write.quit([1n]);
        assert.equal(await balance(k.cAsset.address, w.account.address), 10n * C);
      }
    });
  }

  void it("settles on retry with the same proof once the market recovers", async function () {
    const k = await deploy();
    await wrap(k, alice, 10n * U);
    await join(k.cAsset.address, k.dep.address, alice, 10n * C);
    await wait(MAX_WAIT);
    await k.vToken.write.setMode([Mode.Code]);
    await k.dep.write.dispatchBatch();
    const { total, proof } = await publicTotal("VenusDepositBatcher", k.dep.address, 1n);
    await assert.rejects(k.dep.write.dispatchBatchCallback([1n, total, proof]), /MarketRefused/);
    await k.vToken.write.setMode([Mode.Ok]);
    await k.dep.write.dispatchBatchCallback([1n, total, proof]);
    assert.equal(await k.dep.read.batchState([1n]), State.Finalized);
  });

  void it("a refused redeem gives the shares back after a day", async function () {
    const k = await deploy();
    await wrap(k, alice, 10n * U);
    await join(k.cAsset.address, k.dep.address, alice, 10n * C);
    await wait(MAX_WAIT);
    await settle("VenusDepositBatcher", k.dep.address, 1n);
    await k.dep.write.claim([1n, alice.account.address]);
    await join(k.cShare.address, k.red.address, alice, 10n * C);
    await wait(MAX_WAIT);
    await k.vToken.write.setMode([Mode.Code]);
    await k.red.write.dispatchBatch();
    const { total, proof } = await publicTotal("VenusRedeemBatcher", k.red.address, 1n);
    await wait(DAY);
    await k.red.write.dispatchBatchCallback([1n, total, proof]);
    await (await batcherAs(k.red.address, alice)).write.quit([1n]);
    assert.equal(await balance(k.cShare.address, alice.account.address), 10n * C);
  });

  void it("cancels a dust or zero batch instead of getting stuck", async function () {
    const k = await deploy();
    await wrap(k, alice, U);
    await join(k.cAsset.address, k.dep.address, alice, 1n);
    await wait(MAX_WAIT);
    await settle("VenusDepositBatcher", k.dep.address, 1n);
    assert.equal(await k.dep.read.batchState([1n]), State.Canceled);
    await (await batcherAs(k.dep.address, alice)).write.quit([1n]);
    assert.equal(await balance(k.cAsset.address, alice.account.address), C);
  });

  void it("joining with more than the wallet holds moves nothing and reveals nothing", async function () {
    const k = await deploy();
    await wrap(k, alice, 5n * U);
    await join(k.cAsset.address, k.dep.address, alice, 50n * C);
    assert.equal(await balance(k.cAsset.address, alice.account.address), 5n * C);
    // It still counts as a wallet, which is why the count is a hint, not a guarantee.
    assert.equal(await k.dep.read.joiners([1n]), 1);
  });

  void it("accepts only its own token and a matching market", async function () {
    const k = await deploy();
    await wrap(k, alice, 5n * U);
    await assert.rejects(join(k.cAsset.address, k.red.address, alice, C));
    const other = await viem.deployContract("MockAsset");
    const cOther = await viem.deployContract("LatticeWrapper", [other.address, "x", "x"]);
    await assert.rejects(
      viem.deployContract("VenusDepositBatcher", [cOther.address, k.cShare.address, MIN_AGE, MAX_WAIT, 2]),
      /WrongMarket/,
    );
    await assert.rejects(
      viem.deployContract("VenusDepositBatcher", [k.cAsset.address, k.cShare.address, 600, 120, 2]),
      /BadTiming/,
    );
  });
});
