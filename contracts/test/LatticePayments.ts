import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { network } from "hardhat";
import {
  encodeAbiParameters,
  keccak256,
  parseAbiParameters,
  toHex,
  zeroAddress,
  type Address,
  type Hex,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

// Cleartext/mock FHEVM suite (Hardhat plugin). Encryption, ACL and public
// decryption are simulated locally; the same flows must be re-run against
// the real protocol on BSC testnet before submission (docs/ARCHITECTURE.md
// "End-to-end test plan"). Amounts are euint64 base units, 6 decimals.
const USDC = 1_000_000n;

void describe("LatticePayments", async function () {
  const connection = await network.create();
  const { fhevm, viem } = connection;
  const [alice, bob, carol, dave] = await viem.getWalletClients();
  const publicClient = await viem.getPublicClient();
  const testClient = await viem.getTestClient();

  async function deploy() {
    const token = await viem.deployContract("MockConfidentialToken");
    const vault = await viem.deployContract("LatticePayments", [token.address]);
    return { token, vault };
  }

  // Rebind a deployed contract to another wallet (msg.sender).
  async function as(
    name: "LatticePayments",
    contract: { address: Address },
    wallet: typeof alice,
  ): ReturnType<typeof viem.getContractAt<"LatticePayments">>;
  async function as(
    name: "MockConfidentialToken",
    contract: { address: Address },
    wallet: typeof alice,
  ): ReturnType<typeof viem.getContractAt<"MockConfidentialToken">>;
  async function as(
    name: "MockConfidentialToken" | "LatticePayments",
    contract: { address: Address },
    wallet: typeof alice,
  ) {
    return viem.getContractAt(name, contract.address, {
      client: { wallet },
    });
  }

  async function now(): Promise<bigint> {
    return (await publicClient.getBlock()).timestamp;
  }

  async function encrypt64(value: bigint, contractAddress: Address, userAddress: Address) {
    return fhevm.helpers.encryptUint64({ value, contractAddress, userAddress });
  }

  async function tokenBalance(
    token: Awaited<ReturnType<typeof deploy>>["token"],
    user: Address,
  ): Promise<bigint> {
    return fhevm.helpers.decryptUint64({
      euint64: await token.read.confidentialBalanceOf([user]),
      contractAddress: token.address,
      userAddress: user,
    });
  }

  async function vaultBalance(
    vault: Awaited<ReturnType<typeof deploy>>["vault"],
    user: Address,
  ): Promise<bigint> {
    return fhevm.helpers.decryptUint64({
      euint64: await vault.read.vaultBalanceOf([user]),
      contractAddress: vault.address,
      userAddress: user,
    });
  }

  /** Mint to `user` and grant the vault a 1-hour operator window. */
  async function fund(
    token: Awaited<ReturnType<typeof deploy>>["token"],
    vault: Awaited<ReturnType<typeof deploy>>["vault"],
    user: typeof alice,
    amount: bigint,
  ) {
    await token.write.mint([user.account.address, amount]);
    const tokenAsUser = await as("MockConfidentialToken", token, user);
    await tokenAsUser.write.setOperator([vault.address, Number((await now()) + 3600n)]);
  }

  async function deposit(
    vault: Awaited<ReturnType<typeof deploy>>["vault"],
    user: typeof alice,
    amount: bigint,
  ) {
    const enc = await encrypt64(amount, vault.address, user.account.address);
    const vaultAsUser = await as("LatticePayments", vault, user);
    await vaultAsUser.write.deposit([enc.externalEuint64, enc.inputProof]);
  }

  // ---------------------------------------------------------------- token

  void it("token: confidential transfer moves min(requested, balance) silently", async function () {
    const { token } = await deploy();
    await token.write.mint([alice.account.address, 30n * USDC]);
    const enc = await encrypt64(50n * USDC, token.address, alice.account.address);
    // No revert despite requesting more than the balance: ERC-7984 semantics.
    await token.write.confidentialTransfer([bob.account.address, enc.externalEuint64, enc.inputProof]);
    assert.equal(await tokenBalance(token, bob.account.address), 30n * USDC);
    assert.equal(await tokenBalance(token, alice.account.address), 0n);
  });

  // -------------------------------------------------------------- deposit

  void it("deposit: credits the vault and debits the wallet", async function () {
    const { token, vault } = await deploy();
    await fund(token, vault, alice, 100n * USDC);
    await deposit(vault, alice, 40n * USDC);
    assert.equal(await vaultBalance(vault, alice.account.address), 40n * USDC);
    assert.equal(await tokenBalance(token, alice.account.address), 60n * USDC);
  });

  void it("deposit: underfunded deposit credits only what actually moved", async function () {
    const { token, vault } = await deploy();
    await fund(token, vault, alice, 50n * USDC);
    await deposit(vault, alice, 80n * USDC);
    assert.equal(await vaultBalance(vault, alice.account.address), 50n * USDC);
    assert.equal(await tokenBalance(token, alice.account.address), 0n);
  });

  void it("deposit: reverts without an operator grant, and after it expires", async function () {
    const { token, vault } = await deploy();
    await token.write.mint([alice.account.address, 10n * USDC]);
    const enc = await encrypt64(10n * USDC, vault.address, alice.account.address);
    await assert.rejects(vault.write.deposit([enc.externalEuint64, enc.inputProof]));

    await token.write.setOperator([vault.address, Number((await now()) + 10n)]);
    await testClient.increaseTime({ seconds: 20 });
    await testClient.mine({ blocks: 1 });
    const enc2 = await encrypt64(10n * USDC, vault.address, alice.account.address);
    await assert.rejects(vault.write.deposit([enc2.externalEuint64, enc2.inputProof]));
  });

  void it("withdraw: all-or-nothing, never a silent partial", async function () {
    const { token, vault } = await deploy();
    await fund(token, vault, alice, 50n * USDC);
    await deposit(vault, alice, 50n * USDC);

    const tooMuch = await encrypt64(80n * USDC, vault.address, alice.account.address);
    await vault.write.withdraw([tooMuch.externalEuint64, tooMuch.inputProof]);
    assert.equal(await vaultBalance(vault, alice.account.address), 50n * USDC);
    assert.equal(await tokenBalance(token, alice.account.address), 0n);

    const exact = await encrypt64(50n * USDC, vault.address, alice.account.address);
    await vault.write.withdraw([exact.externalEuint64, exact.inputProof]);
    assert.equal(await vaultBalance(vault, alice.account.address), 0n);
    assert.equal(await tokenBalance(token, alice.account.address), 50n * USDC);
  });

  void it("ACL: a third party cannot decrypt someone else's vault balance", async function () {
    const { token, vault } = await deploy();
    await fund(token, vault, alice, 10n * USDC);
    await deposit(vault, alice, 10n * USDC);
    await assert.rejects(
      fhevm.helpers.decryptUint64({
        euint64: await vault.read.vaultBalanceOf([alice.account.address]),
        contractAddress: vault.address,
        userAddress: carol.account.address,
      }),
    );
  });

  // -------------------------------------------------------------- payroll

  async function payroll(
    vault: Awaited<ReturnType<typeof deploy>>["vault"],
    employer: typeof alice,
    runId: Hex,
    lines: { to: Address; amount: bigint }[],
  ) {
    const encs = await Promise.all(
      lines.map((l) => encrypt64(l.amount, vault.address, employer.account.address)),
    );
    const vaultAsEmployer = await as("LatticePayments", vault, employer);
    await vaultAsEmployer.write.runPayroll([
      runId,
      lines.map((l) => l.to),
      encs.map((e) => e.externalEuint64),
      encs.map((e) => e.inputProof),
    ]);
  }

  void it("payroll: pays every line from the pre-funded vault balance", async function () {
    const { token, vault } = await deploy();
    await fund(token, vault, alice, 1_000n * USDC);
    await deposit(vault, alice, 1_000n * USDC);
    await payroll(vault, alice, keccak256(toHex("run-1")), [
      { to: bob.account.address, amount: 300n * USDC },
      { to: carol.account.address, amount: 250n * USDC },
      { to: dave.account.address, amount: 100n * USDC },
    ]);
    assert.equal(await tokenBalance(token, bob.account.address), 300n * USDC);
    assert.equal(await tokenBalance(token, carol.account.address), 250n * USDC);
    assert.equal(await tokenBalance(token, dave.account.address), 100n * USDC);
    assert.equal(await vaultBalance(vault, alice.account.address), 350n * USDC);
  });

  void it("payroll: underfunded run pays later lines zero, not a silent partial", async function () {
    const { token, vault } = await deploy();
    await fund(token, vault, alice, 100n * USDC);
    await deposit(vault, alice, 100n * USDC);
    await payroll(vault, alice, keccak256(toHex("run-short")), [
      { to: bob.account.address, amount: 60n * USDC },
      { to: carol.account.address, amount: 60n * USDC },
    ]);
    assert.equal(await tokenBalance(token, bob.account.address), 60n * USDC);
    assert.equal(await tokenBalance(token, carol.account.address), 0n);
    assert.equal(await vaultBalance(vault, alice.account.address), 40n * USDC);
  });

  void it("payroll: replayed run id, empty batch, oversized batch and length mismatch revert", async function () {
    const { token, vault } = await deploy();
    await fund(token, vault, alice, 100n * USDC);
    await deposit(vault, alice, 100n * USDC);
    const runId = keccak256(toHex("run-replay"));
    await payroll(vault, alice, runId, [{ to: bob.account.address, amount: 1n * USDC }]);
    await assert.rejects(
      payroll(vault, alice, runId, [{ to: bob.account.address, amount: 1n * USDC }]),
    );
    await assert.rejects(vault.write.runPayroll([keccak256(toHex("empty")), [], [], []]));
    const enc = await encrypt64(1n, vault.address, alice.account.address);
    await assert.rejects(
      vault.write.runPayroll([
        keccak256(toHex("mismatch")),
        [bob.account.address],
        [enc.externalEuint64, enc.externalEuint64],
        [enc.inputProof],
      ]),
    );
    const many = Array.from({ length: 21 }, () => bob.account.address);
    await assert.rejects(
      vault.write.runPayroll([
        keccak256(toHex("too-big")),
        many,
        many.map(() => enc.externalEuint64),
        many.map(() => enc.inputProof),
      ]),
    );
  });

  // --------------------------------------------------------------- claims

  function makeSecret(label: string): { secret: Hex; claimId: Hex } {
    const secret = keccak256(toHex(label));
    return { secret, claimId: keccak256(secret) };
  }

  async function createClaim(
    vault: Awaited<ReturnType<typeof deploy>>["vault"],
    funder: typeof alice,
    claimId: Hex,
    boundTo: Address,
    ephemeral: Address,
    expiry: bigint,
    amount: bigint,
  ) {
    const enc = await encrypt64(amount, vault.address, funder.account.address);
    const vaultAsFunder = await as("LatticePayments", vault, funder);
    await vaultAsFunder.write.createClaim([
      claimId,
      boundTo,
      ephemeral,
      expiry,
      enc.externalEuint64,
      enc.inputProof,
    ]);
  }

  void it("claim: bound claimant redeems once; replay and wrong claimant revert", async function () {
    const { token, vault } = await deploy();
    await fund(token, vault, alice, 100n * USDC);
    const { secret, claimId } = makeSecret("claim-bound");
    await createClaim(
      vault,
      alice,
      claimId,
      bob.account.address,
      zeroAddress,
      (await now()) + 3600n,
      25n * USDC,
    );
    // Carol knows the secret (e.g. saw it in the mempool) but is not bound.
    const vaultAsCarol = await as("LatticePayments", vault, carol);
    await assert.rejects(vaultAsCarol.write.claim([secret, "0x"]));

    const vaultAsBob = await as("LatticePayments", vault, bob);
    await vaultAsBob.write.claim([secret, "0x"]);
    assert.equal(await tokenBalance(token, bob.account.address), 25n * USDC);
    await assert.rejects(vaultAsBob.write.claim([secret, "0x"]));
  });

  void it("claim: ephemeral signature stops a front-runner and a wrong-chain signature", async function () {
    const { token, vault } = await deploy();
    await fund(token, vault, alice, 100n * USDC);
    const ephemeral = privateKeyToAccount(generatePrivateKey());
    const { secret, claimId } = makeSecret("claim-ephemeral");
    await createClaim(
      vault,
      alice,
      claimId,
      zeroAddress,
      ephemeral.address,
      (await now()) + 3600n,
      25n * USDC,
    );

    const signFor = async (claimant: Address, chainId = 31337n, at: Address = vault.address) => {
      const hash = keccak256(
        encodeAbiParameters(parseAbiParameters("bytes32, address, uint256, address"), [
          claimId,
          claimant,
          chainId,
          at,
        ]),
      );
      return ephemeral.signMessage({ message: { raw: hash } });
    };

    // Bob's link signature is useless to Carol: it names Bob as claimant.
    const sigForBob = await signFor(bob.account.address);
    const vaultAsCarol = await as("LatticePayments", vault, carol);
    await assert.rejects(vaultAsCarol.write.claim([secret, sigForBob]));
    // No signature at all also fails.
    const vaultAsBob = await as("LatticePayments", vault, bob);
    await assert.rejects(vaultAsBob.write.claim([secret, "0x"]));

    // Wrong chain: a signature made for BSC mainnet (56) or BSC testnet (97)
    // does not work here, and one made for another vault does not either.
    await assert.rejects(vaultAsBob.write.claim([secret, await signFor(bob.account.address, 56n)]), /BadClaimSignature/);
    await assert.rejects(vaultAsBob.write.claim([secret, await signFor(bob.account.address, 97n)]), /BadClaimSignature/);
    await assert.rejects(
      vaultAsBob.write.claim([secret, await signFor(bob.account.address, 31337n, carol.account.address)]),
      /BadClaimSignature/,
    );

    await vaultAsBob.write.claim([secret, sigForBob]);
    assert.equal(await tokenBalance(token, bob.account.address), 25n * USDC);
  });

  void it("claim: underfunded creation escrows zero and refunds the partial amount", async function () {
    const { token, vault } = await deploy();
    await fund(token, vault, alice, 10n * USDC);
    const { secret, claimId } = makeSecret("claim-short");
    await createClaim(
      vault,
      alice,
      claimId,
      bob.account.address,
      zeroAddress,
      (await now()) + 3600n,
      25n * USDC,
    );
    assert.equal(await tokenBalance(token, alice.account.address), 10n * USDC);
    const vaultAsBob = await as("LatticePayments", vault, bob);
    await vaultAsBob.write.claim([secret, "0x"]);
    assert.equal(await tokenBalance(token, bob.account.address), 0n);
  });

  void it("claim: expiry blocks redemption and unlocks funder refund exactly once", async function () {
    const { token, vault } = await deploy();
    await fund(token, vault, alice, 100n * USDC);
    const { secret, claimId } = makeSecret("claim-expiry");
    await createClaim(
      vault,
      alice,
      claimId,
      bob.account.address,
      zeroAddress,
      (await now()) + 100n,
      25n * USDC,
    );
    await assert.rejects(vault.write.refundClaim([claimId]));

    await testClient.increaseTime({ seconds: 200 });
    await testClient.mine({ blocks: 1 });
    const vaultAsBob = await as("LatticePayments", vault, bob);
    await assert.rejects(vaultAsBob.write.claim([secret, "0x"]));

    const vaultAsCarol = await as("LatticePayments", vault, carol);
    await assert.rejects(vaultAsCarol.write.refundClaim([claimId]));
    await vault.write.refundClaim([claimId]);
    assert.equal(await tokenBalance(token, alice.account.address), 100n * USDC);
    await assert.rejects(vault.write.refundClaim([claimId]));
  });

  void it("claim: duplicate id, past expiry and unknown secret revert", async function () {
    const { token, vault } = await deploy();
    await fund(token, vault, alice, 100n * USDC);
    const { claimId } = makeSecret("claim-dup");
    const expiry = (await now()) + 3600n;
    await createClaim(vault, alice, claimId, zeroAddress, zeroAddress, expiry, 1n * USDC);
    await assert.rejects(
      createClaim(vault, alice, claimId, zeroAddress, zeroAddress, expiry, 1n * USDC),
    );
    const other = makeSecret("claim-past");
    await assert.rejects(
      createClaim(vault, alice, other.claimId, zeroAddress, zeroAddress, (await now()) - 1n, 1n),
    );
    await assert.rejects(vault.write.claim([keccak256(toHex("nope")), "0x"]));
  });

  // ---------------------------------------------------------------- proof

  void it("proof: exact threshold is true, one base unit above balance is false", async function () {
    const { token, vault } = await deploy();
    await fund(token, vault, alice, 100n * USDC);
    await deposit(vault, alice, 100n * USDC);

    await vault.write.createProof([100n * USDC, 3600n]);
    const [, , , , resultTrue] = await vault.read.getProof([0n]);
    const pubTrue = await fhevm.helpers.decryptPublicBoolWithSignatures({ ebool: resultTrue });
    assert.equal(pubTrue.clearValue, true);

    await vault.write.createProof([100n * USDC + 1n, 3600n]);
    const [, , , , resultFalse] = await vault.read.getProof([1n]);
    const pubFalse = await fhevm.helpers.decryptPublicBoolWithSignatures({ ebool: resultFalse });
    assert.equal(pubFalse.clearValue, false);
  });

  void it("proof: reveal records the KMS-signed bit and rejects a forged outcome", async function () {
    const { token, vault } = await deploy();
    await fund(token, vault, alice, 100n * USDC);
    await deposit(vault, alice, 100n * USDC);
    await vault.write.createProof([50n * USDC, 3600n]);
    const [, , , , result] = await vault.read.getProof([0n]);
    const pub = await fhevm.helpers.decryptPublicBoolWithSignatures({ ebool: result });
    assert.equal(pub.clearValue, true);

    // Anyone may relay the reveal, but only with the true outcome + proof.
    const vaultAsCarol = await as("LatticePayments", vault, carol);
    await assert.rejects(
      vaultAsCarol.write.revealProof([0n, false, pub.checkSignaturesArgs.decryptionProof]),
    );
    await vaultAsCarol.write.revealProof([0n, true, pub.checkSignaturesArgs.decryptionProof]);
    const [, , , , , revealed, outcome] = await vault.read.getProof([0n]);
    assert.equal(revealed, true);
    assert.equal(outcome, true);
    await assert.rejects(
      vaultAsCarol.write.revealProof([0n, true, pub.checkSignaturesArgs.decryptionProof]),
    );
  });

  void it("proof: lock blocks withdraw and payroll until expiry", async function () {
    const { token, vault } = await deploy();
    await fund(token, vault, alice, 100n * USDC);
    await deposit(vault, alice, 100n * USDC);
    await vault.write.createProof([50n * USDC, 3600n]);

    const enc = await encrypt64(10n * USDC, vault.address, alice.account.address);
    await assert.rejects(vault.write.withdraw([enc.externalEuint64, enc.inputProof]));
    await assert.rejects(
      payroll(vault, alice, keccak256(toHex("locked-run")), [
        { to: bob.account.address, amount: 1n * USDC },
      ]),
    );

    await testClient.increaseTime({ seconds: 3700 });
    await testClient.mine({ blocks: 1 });
    const enc2 = await encrypt64(10n * USDC, vault.address, alice.account.address);
    await vault.write.withdraw([enc2.externalEuint64, enc2.inputProof]);
    assert.equal(await tokenBalance(token, alice.account.address), 10n * USDC);
  });

  void it("proof: lock bounds are enforced", async function () {
    const { vault } = await deploy();
    await assert.rejects(vault.write.createProof([1n, 59n]));
    await assert.rejects(vault.write.createProof([1n, 31n * 24n * 3600n]));
  });
});
