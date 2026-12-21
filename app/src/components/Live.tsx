import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  useConnection,
  useConnect,
  useDisconnect,
  usePublicClient,
  useReadContract,
  useSwitchChain,
  useWriteContract,
} from "wagmi";
import {
  useConfidentialBalance,
  useConfidentialIsOperator,
  useConfidentialSetOperator,
  useConfidentialTransfer,
  useDecryptPublicValues,
  useDecryptValues,
  useEncrypt,
  useGrantPermit,
  useHasPermit,
  useShield,
  useUnshield,
} from "@zama-fhe/react-sdk";
import {
  encodeAbiParameters,
  isAddress,
  keccak256,
  parseAbiParameters,
  parseEventLogs,
  toHex,
  zeroAddress,
  type Address,
  type Hex,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

import { CHAIN, CUSDC_MOCK, EXPLORER, REOWN_PROJECT_ID, USDC_MOCK, VAULT_ADDRESS, preferredConnector } from "../lib/config";
import { USDC_MOCK_ABI, VAULT_ABI } from "../lib/abi";
import {
  fromBaseUnits,
  parsePayrollCsv,
  parseUsdcAmount,
  parseWholeNumber,
  requireAmount,
  toBaseUnits,
} from "../lib/csv";
import { claimFromLink, payrollRunId } from "../lib/ids";
import { confirmTx, describeError } from "../lib/tx";
import { AmountField, Choice, Dots, I, More, Sheet, initials } from "./ui";
import { WalletHelp } from "./WalletHelp";

export type Tab = "balance" | "send" | "payroll" | "claims" | "prove" | "dashboard" | "vaults" | "portfolio" | "evidence";

function short(addr: string): string {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

function TxLink({ hash }: { hash: string }) {
  return (
    <a href={`${EXPLORER}/tx/${hash}`} target="_blank" rel="noreferrer">
      View on BscScan
    </a>
  );
}

/** Small async-action state: pending label, success note, error note. */
function useAction() {
  const [pending, setPending] = useState<string | null>(null);
  const [note, setNote] = useState<ReactNode>(null);
  const [error, setError] = useState<string | null>(null);
  async function run(label: string, fn: () => Promise<ReactNode>) {
    setPending(label);
    setError(null);
    setNote(null);
    try {
      setNote(await fn());
    } catch (e) {
      setError(describeError(e));
    } finally {
      setPending(null);
    }
  }
  return { pending, note, error, run };
}

/** Inline validation message under an input; renders nothing when valid. */
function FieldError({ check }: { check: { ok: true } | { ok: false; error: string } }) {
  return check.ok ? null : <p className="err">{check.error}</p>;
}

/** Status for one action, shown right under its button. */
function ActionStatus({ a }: { a: ReturnType<typeof useAction> }) {
  return (
    <>
      {a.pending && (
        <p className="status" role="status">
          <span className="spin" aria-hidden="true" />
          {a.pending}
        </p>
      )}
      {a.note && <p className="status ok">{a.note}</p>}
      {a.error && (
        <p className="status err" role="alert">
          {a.error}
        </p>
      )}
    </>
  );
}

function VaultGate({ children }: { children: ReactNode }) {
  if (!VAULT_ADDRESS) {
    return (
      <section className="card pad">
        <h3 className="ct">Not available yet</h3>
        <p className="hint">
          This needs the payments contract, which is not deployed on BNB Chain testnet in
          this build. Nothing on this page is simulated in Live mode.
        </p>
      </section>
    );
  }
  return <>{children}</>;
}

// ---------------------------------------------------------------------------

export function LiveApp({ tab, goTab, goSample }: { tab: Tab; goTab: (t: Tab) => void; goSample: () => void }) {
  const { address, chainId, isConnected } = useConnection();
  const { connect, isPending: connecting, error: connectError } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();

  if (!isConnected || !address) {
    return (
      <section className="card gate">
        <span className="gic">
          <I n="lock" />
        </span>
        <h2>Connect your wallet</h2>
        <p>
          Live mode makes real transactions on BNB Chain testnet. Everything is free test money.
        </p>
        <ol className="how">
          <li>Use a browser wallet like MetaMask, Rabby or Trust Wallet. On a phone, open Lattice inside MetaMask or Trust Wallet{REOWN_PROJECT_ID ? ", or connect any wallet app with the Reown QR" : ""}.</li>
          <li>
            Get free test BNB for fees from the{" "}
            <a href="https://www.bnbchain.org/en/testnet-faucet" target="_blank" rel="noreferrer">
              BNB testnet faucet
            </a>
            .
          </li>
          <li>Then get free test USDC on the Home page.</li>
        </ol>
        <button className="btn primary" disabled={connecting} onClick={() => connect({ connector: preferredConnector() })}>
          {connecting ? "Connecting…" : "Connect wallet"}
        </button>
        {connectError &&
          (/provider not found/i.test(connectError.message) ? (
            <WalletHelp />
          ) : (
            <p className="status err" role="alert">
              {connectError.message}
            </p>
          ))}
        <p className="hint">
          No wallet?{" "}
          <button type="button" className="lnk" onClick={goSample}>
            Try the sample
          </button>{" "}
          first. Nothing there touches the chain.
        </p>
      </section>
    );
  }
  if (chainId !== CHAIN.id) {
    return (
      <section className="card gate">
        <h2>Wrong network</h2>
        <p>Your wallet ({short(address)}) is on another network. Lattice runs on BNB Chain testnet.</p>
        <button className="btn primary" onClick={() => switchChain({ chainId: CHAIN.id })}>
          Switch to BNB Chain testnet
        </button>
      </section>
    );
  }

  return (
    <>
      <div className="acct-line">
        <i />
        <span className="mono">{short(address)}</span>
        <span>BNB Chain testnet</span>
        <button type="button" className="lnk" onClick={() => disconnect()}>
          Disconnect
        </button>
      </div>
      {tab === "balance" && <BalancePanel account={address} goTab={goTab} />}
      {tab === "send" && <SendPanel account={address} />}
      {tab === "payroll" && (
        <VaultGate>
          <PayrollPanel account={address} />
        </VaultGate>
      )}
      {tab === "claims" && (
        <VaultGate>
          <ClaimsPanel account={address} />
        </VaultGate>
      )}
      {tab === "prove" && (
        <VaultGate>
          <ProvePanel account={address} />
        </VaultGate>
      )}
    </>
  );
}

// --------------------------------------------------------------------- home

type HomeSheet = "mint" | "shield" | "unshield" | null;

function BalancePanel({ account, goTab }: { account: Address; goTab: (t: Tab) => void }) {
  const revealA = useAction();
  const mintA = useAction();
  const shieldA = useAction();
  const unshieldA = useAction();
  const [sheet, setSheet] = useState<HomeSheet>(null);
  const [mintAmount, setMintAmount] = useState("100");
  const [shieldAmount, setShieldAmount] = useState("100");
  const [unshieldAmount, setUnshieldAmount] = useState("50");
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();

  const { data: publicBalance, refetch: refetchPublic } = useReadContract({
    address: USDC_MOCK,
    abi: USDC_MOCK_ABI,
    functionName: "balanceOf",
    args: [account],
  });

  const permit = useHasPermit({ contractAddresses: [CUSDC_MOCK] });
  const grantPermit = useGrantPermit();
  const balance = useConfidentialBalance(
    { address: CUSDC_MOCK, account },
    { enabled: !!permit.data },
  );
  const shield = useShield({ address: CUSDC_MOCK });
  const unshield = useUnshield(CUSDC_MOCK);

  const mintAmt = parseUsdcAmount(mintAmount);
  const shieldAmt = parseUsdcAmount(shieldAmount);
  const unshieldAmt = parseUsdcAmount(unshieldAmount);
  const busy = (k: Exclude<HomeSheet, null>) =>
    ({ mint: mintA, shield: shieldA, unshield: unshieldA })[k].pending;

  const privateText =
    balance.data !== undefined ? fromBaseUnits(balance.data) : null;

  return (
    <>
      <section className="card bal" aria-label="Balances">
        <div>
          <div className="top">
            <span className="lbl">Private balance</span>
            <span className="chip">
              <I n="lock" />
              Only you
            </span>
          </div>
          <div className="num">
            {permit.data ? (
              privateText !== null ? (
                <>
                  {privateText}
                  <small>cUSDC</small>
                </>
              ) : (
                <span className="num-msg">{balance.isError ? "Couldn't decrypt. Try again later." : "Decrypting…"}</span>
              )
            ) : (
              <Dots />
            )}
          </div>
          {!permit.data && (
            <div>
              <button
                type="button"
                className="txt"
                disabled={grantPermit.isPending || !!revealA.pending}
                onClick={() =>
                  revealA.run("Sign once in your wallet to reveal it…", async () => {
                    await grantPermit.mutateAsync(
                      VAULT_ADDRESS ? [CUSDC_MOCK, VAULT_ADDRESS] : [CUSDC_MOCK],
                    );
                    await permit.refetch();
                    return "Revealed on this device only. The chain still shows it encrypted.";
                  })
                }
              >
                <I n="eye" />
                Reveal
              </button>
            </div>
          )}
          <ActionStatus a={revealA} />
          <p className="note">Stored on-chain encrypted. Revealing asks your wallet to sign once.</p>
        </div>
        <div>
          <div className="top">
            <span className="lbl">In your wallet</span>
            <span className="chip pub">Public</span>
          </div>
          <div className="num">
            {publicBalance !== undefined ? fromBaseUnits(publicBalance) : "-"}
            <small>USDC</small>
          </div>
          <p className="note">Anyone can see this on the explorer. Add it to your private balance to hide it.</p>
        </div>
      </section>

      <div className="acts">
        <button type="button" className="act" onClick={() => setSheet("mint")}>
          <span className="ic">
            <I n="mint" />
          </span>
          <b>Get test USDC</b>
          <span>{busy("mint") ?? "Free test money, straight to your wallet."}</span>
        </button>
        <button type="button" className="act" onClick={() => setSheet("shield")}>
          <span className="ic">
            <I n="add" />
          </span>
          <b>Add</b>
          <span>{busy("shield") ?? "Move USDC from your wallet into your private balance."}</span>
        </button>
        <button type="button" className="act" onClick={() => goTab("send")}>
          <span className="ic">
            <I n="send" />
          </span>
          <b>Send</b>
          <span>Pay any wallet. The amount stays hidden.</span>
        </button>
        <button type="button" className="act" onClick={() => setSheet("unshield")}>
          <span className="ic">
            <I n="out" />
          </span>
          <b>Cash out</b>
          <span>{busy("unshield") ?? "Move money back to your wallet as USDC."}</span>
        </button>
      </div>
      <p className="foot-note">New here? Get test USDC first, then Add it to your private balance.</p>

      {sheet === "mint" && (
        <Sheet title="Get test USDC" onClose={() => setSheet(null)}>
          <p className="hint">
            Free test USDC on BNB Chain testnet. It lands in your wallet, where anyone can see it.
          </p>
          <AmountField id="mint-amt" label="Amount" value={mintAmount} onChange={setMintAmount} token="USDC">
            <FieldError check={mintAmt} />
          </AmountField>
          <button
            className="btn primary"
            disabled={!!mintA.pending || !mintAmt.ok}
            onClick={() =>
              mintA.run("Confirm in your wallet…", async () => {
                const hash = await writeContractAsync({
                  address: USDC_MOCK,
                  abi: USDC_MOCK_ABI,
                  functionName: "mint",
                  args: [account, requireAmount(mintAmt)],
                });
                await confirmTx(publicClient, hash);
                await refetchPublic();
                return (
                  <>
                    Done. The test USDC is in your wallet. <TxLink hash={hash} />
                  </>
                );
              })
            }
          >
            Get test USDC
          </button>
          <ActionStatus a={mintA} />
        </Sheet>
      )}

      {sheet === "shield" && (
        <Sheet title="Add funds" onClose={() => setSheet(null)}>
          <p className="hint">
            Move USDC from your wallet into your private balance. This step is public, like any
            deposit. After that, amounts are hidden.
          </p>
          <AmountField id="shield-amt" label="Amount" value={shieldAmount} onChange={setShieldAmount} token="USDC">
            <p className="hint">
              In your wallet: {publicBalance !== undefined ? fromBaseUnits(publicBalance) : "-"} USDC
            </p>
            <FieldError check={shieldAmt} />
          </AmountField>
          <button
            className="btn primary"
            disabled={!!shieldA.pending || !shieldAmt.ok}
            onClick={() =>
              shieldA.run("Confirm in your wallet (approve, then add)…", async () => {
                const res = await shield.mutateAsync({ amount: requireAmount(shieldAmt), approvalStrategy: "exact" });
                await refetchPublic();
                return (
                  <>
                    Added. That amount is now private. {res.txHash && <TxLink hash={res.txHash} />}
                  </>
                );
              })
            }
          >
            Add privately
          </button>
          <ActionStatus a={shieldA} />
          <More>
            Your wallet asks you to sign twice: approve the exact amount, then wrap it into
            cUSDC, Zama's confidential USDC on BNB Chain testnet (1 cUSDC = 1 USDC).
          </More>
        </Sheet>
      )}

      {sheet === "unshield" && (
        <Sheet title="Cash out" onClose={() => setSheet(null)}>
          <p className="hint">
            Move money from your private balance back to your wallet as USDC. The amount you cash
            out is public.
          </p>
          <AmountField id="unshield-amt" label="Amount" value={unshieldAmount} onChange={setUnshieldAmount} token="cUSDC">
            <p className="hint">Private balance: {privateText ?? "hidden"}</p>
            <FieldError check={unshieldAmt} />
          </AmountField>
          <button
            className="btn primary"
            disabled={!!unshieldA.pending || !unshieldAmt.ok}
            onClick={() =>
              unshieldA.run("Cashing out. This can take a minute…", async () => {
                const res = await unshield.mutateAsync({ amount: requireAmount(unshieldAmt) });
                await refetchPublic();
                return (
                  <>
                    Cashed out. The USDC is back in your wallet.{" "}
                    {res.txHash && <TxLink hash={res.txHash} />}
                  </>
                );
              })
            }
          >
            Cash out
          </button>
          <ActionStatus a={unshieldA} />
          <More>
            Three steps run for you: unwrap the cUSDC, a public decryption of the amount by
            Zama's network, then a final transaction that pays out the USDC.
          </More>
        </Sheet>
      )}
    </>
  );
}

// --------------------------------------------------------------------- send

function SendPanel({ account }: { account: Address }) {
  const a = useAction();
  const permitA = useAction();
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("10");
  const permit = useHasPermit({ contractAddresses: [CUSDC_MOCK] });
  const grantPermit = useGrantPermit();
  const balance = useConfidentialBalance(
    { address: CUSDC_MOCK, account },
    { enabled: !!permit.data },
  );
  const transfer = useConfidentialTransfer({ address: CUSDC_MOCK });
  const amt = parseUsdcAmount(amount);
  const badTo = to !== "" && !isAddress(to);

  return (
    <div className="two">
      <section className="card fcard">
        <div className="f">
          <label className="lbl" htmlFor="send-to">
            To
          </label>
          <input
            id="send-to"
            placeholder="0x… wallet address"
            autoComplete="off"
            spellCheck={false}
            value={to}
            onChange={(e) => setTo(e.target.value.trim())}
          />
          {badTo && <p className="err">That isn't a wallet address. It starts with 0x and has 42 characters.</p>}
        </div>
        <AmountField id="send-amt" label="Amount" value={amount} onChange={setAmount} token="cUSDC">
          <p className="hint">
            Private balance:{" "}
            {permit.data ? (balance.data !== undefined ? `${fromBaseUnits(balance.data)} cUSDC` : "decrypting…") : "hidden"}
          </p>
          <FieldError check={amt} />
        </AmountField>
      </section>

      <aside className="card sum">
        <h3>Before you send</h3>
        <div className="pv">
          <div>
            <span>You send</span>
            <b>{amt.ok ? `${fromBaseUnits(amt.value)} cUSDC` : "-"}</b>
          </div>
          <div>
            <span>To</span>
            <span className="mono">{isAddress(to) ? short(to) : "-"}</span>
          </div>
          <div>
            <span>The explorer shows</span>
            <span>Who and when, not how much</span>
          </div>
        </div>
        {!permit.data && (
          <p className="st warn">
            Reveal your balance first. If you send more than you have, the send goes through but
            moves 0.{" "}
            <button
              type="button"
              className="lnk"
              disabled={grantPermit.isPending || !!permitA.pending}
              onClick={() =>
                permitA.run("Sign once in your wallet…", async () => {
                  await grantPermit.mutateAsync([CUSDC_MOCK]);
                  await permit.refetch();
                  return "Revealed on this device only.";
                })
              }
            >
              Reveal balance
            </button>
          </p>
        )}
        <ActionStatus a={permitA} />
        <button
          className="btn primary"
          disabled={!!a.pending || !isAddress(to) || !amt.ok}
          onClick={() =>
            a.run("Encrypting the amount. Confirm in your wallet…", async () => {
              const res = await transfer.mutateAsync({
                to: to as Address,
                amount: requireAmount(amt),
              });
              return (
                <>
                  Sent. The explorer shows who and when, never the amount.{" "}
                  {res.txHash && <TxLink hash={res.txHash} />}
                </>
              );
            })
          }
        >
          Send privately
        </button>
        <ActionStatus a={a} />
        <More>
          The amount is encrypted in your browser before it leaves, and only you and the
          recipient can decrypt it. The token never moves part of an amount: if your balance is too
          low, it moves 0 and the transaction still succeeds.
        </More>
      </aside>
    </div>
  );
}

// ------------------------------------------------------------- vault shared

/** Operator grant + encrypted deposit into the vault, shared by panels. */
function useVaultFunding(account: Address) {
  const vault = VAULT_ADDRESS as Address;
  const encrypt = useEncrypt();
  const setOperator = useConfidentialSetOperator(CUSDC_MOCK);
  const isOperator = useConfidentialIsOperator({
    address: CUSDC_MOCK,
    spender: vault,
    holder: account,
  });
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();

  async function ensureOperator() {
    if (isOperator.data) return;
    // ERC-7984 operators can move ANY amount until expiry, request the
    // shortest practical window (10 minutes) and say so in the UI copy.
    await setOperator.mutateAsync({
      operator: vault,
      until: Math.floor(Date.now() / 1000) + 600,
    });
    await isOperator.refetch();
  }

  async function encryptForVault(value: bigint) {
    const res = await encrypt.mutateAsync({
      values: [{ value, type: "euint64" }],
      contractAddress: vault,
      userAddress: account,
    });
    return { handle: res.encryptedValues[0] as Hex, inputProof: res.inputProof };
  }

  async function writeVault(functionName: string, args: readonly unknown[]) {
    const hash = await writeContractAsync({
      address: vault,
      abi: VAULT_ABI,
      functionName: functionName as never,
      args: args as never,
    });
    await confirmTx(publicClient, hash);
    return hash;
  }

  return { vault, ensureOperator, encryptForVault, writeVault, isOperator };
}

const OPERATOR_NOTE =
  "Moving money in asks your wallet to let the vault move your cUSDC for 10 minutes. The token has no per-amount allowance, so for those 10 minutes the vault could move any amount. Lattice only pulls the exact encrypted amount you enter, and the permission ends on its own.";

/** Step 1 of Payroll and Prove: vault balance, move money in or take it out. */
function FundVault({ account, defaultAmount, intro }: { account: Address; defaultAmount: string; intro: string }) {
  const a = useAction();
  const outA = useAction();
  const revealA = useAction();
  const [mode, setMode] = useState<"in" | "out">("in");
  const [fundAmount, setFundAmount] = useState(defaultAmount);
  const fundAmt = parseUsdcAmount(fundAmount);
  const [outAmount, setOutAmount] = useState("100");
  const outAmt = parseUsdcAmount(outAmount);
  const { vault, ensureOperator, encryptForVault, writeVault } = useVaultFunding(account);
  const permit = useHasPermit({ contractAddresses: [vault] });
  const grantPermit = useGrantPermit();
  const { data: handle, refetch } = useReadContract({
    address: vault,
    abi: VAULT_ABI,
    functionName: "vaultBalanceOf",
    args: [account],
    query: { refetchInterval: 10_000 },
  });
  const decrypted = useDecryptValues(
    handle && handle !== `0x${"0".repeat(64)}`
      ? [{ encryptedValue: handle as Hex, contractAddress: vault }]
      : [],
    { enabled: !!permit.data && !!handle },
  );
  const value = handle ? decrypted.data?.[handle as Hex] : undefined;
  // A proof of funds locks the vault: money can come in, but not go out or
  // pay anyone, until the proof expires (the vault enforces this).
  const { data: lockedUntil, refetch: refetchLock } = useReadContract({
    address: vault,
    abi: VAULT_ABI,
    functionName: "lockedUntil",
    args: [account],
    query: { refetchInterval: 10_000 },
  });
  const lockedTill =
    typeof lockedUntil === "bigint" && lockedUntil > BigInt(Math.floor(Date.now() / 1000))
      ? new Date(Number(lockedUntil) * 1000)
      : null;

  return (
    <section className="card fcard">
      <h3 className="ct">
        <span className="n">1</span>Your vault
      </h3>
      <p className="hint">{intro}</p>
      <div className="vrow">
        <span className="lbl">In the vault</span>
        <span className="vnum">
          {permit.data
            ? typeof value === "bigint"
              ? `${fromBaseUnits(value)} cUSDC`
              : !handle || handle === `0x${"0".repeat(64)}`
                ? "0.00 cUSDC"
                : "Decrypting…"
            : "••••••"}
        </span>
        {!permit.data && (
          <button
            type="button"
            className="txt"
            disabled={grantPermit.isPending || !!revealA.pending}
            onClick={() =>
              revealA.run("Sign once in your wallet…", async () => {
                await grantPermit.mutateAsync([vault, CUSDC_MOCK]);
                await permit.refetch();
                await refetch();
                return null;
              })
            }
          >
            <I n="eye" />
            Reveal
          </button>
        )}
      </div>
      <ActionStatus a={revealA} />
      {lockedTill && (
        <p className="st">
          Locked by your proof of funds until {lockedTill.toLocaleString()}. You can add money, but
          not take it out or pay from it until then.
        </p>
      )}
      <Choice
        label="Vault action"
        value={mode}
        onChange={setMode}
        options={[
          { v: "in", label: "Move in" },
          { v: "out", label: "Take out" },
        ]}
      />
      {mode === "in" ? (
        <>
          <AmountField id="fund-amt" label="Move in from your private balance" value={fundAmount} onChange={setFundAmount} token="cUSDC">
            <FieldError check={fundAmt} />
          </AmountField>
          <button
            className="btn"
            disabled={!!a.pending || !fundAmt.ok}
            onClick={() =>
              a.run("Confirm in your wallet (allow the vault, then move in)…", async () => {
                const value = requireAmount(fundAmt);
                await ensureOperator();
                const enc = await encryptForVault(value);
                const hash = await writeVault("deposit", [enc.handle, enc.inputProof]);
                await refetch();
                return (
                  <>
                    Done. Reveal the vault balance above to check the full amount arrived.{" "}
                    <TxLink hash={hash} />
                  </>
                );
              })
            }
          >
            Move into vault
          </button>
          <ActionStatus a={a} />
          <More>{OPERATOR_NOTE} If your private balance is below the amount, the token moves 0.</More>
        </>
      ) : (
        <>
          <AmountField id="out-amt" label="Take out to your private balance" value={outAmount} onChange={setOutAmount} token="cUSDC">
            <FieldError check={outAmt} />
          </AmountField>
          <button
            className="btn"
            disabled={!!outA.pending || !outAmt.ok || !!lockedTill}
            onClick={() =>
              outA.run("Encrypting the amount. Confirm in your wallet…", async () => {
                const value = requireAmount(outAmt);
                const enc = await encryptForVault(value);
                const hash = await writeVault("withdraw", [enc.handle, enc.inputProof]);
                await refetch();
                await refetchLock();
                return (
                  <>
                    Done. Reveal the vault balance above to check it went down. If the vault held
                    less than this, nothing moved. <TxLink hash={hash} />
                  </>
                );
              })
            }
          >
            Take out of vault
          </button>
          <ActionStatus a={outA} />
          <More>
            The amount is encrypted in your browser and goes back to your private balance, still
            hidden. If the vault holds less than you ask for, nothing moves, never part. No wallet
            permission is needed to take money out.
          </More>
        </>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ payroll

const SAMPLE_CSV = `address,amount,label
0x1111111111111111111111111111111111111111,1250.50,Ada
0x2222222222222222222222222222222222222222,900,Ben`;

function PayrollPanel({ account }: { account: Address }) {
  const a = useAction();
  const [csv, setCsv] = useState(SAMPLE_CSV);
  const [period, setPeriod] = useState(() =>
    new Date().toLocaleString("en-US", { month: "long", year: "numeric" }),
  );
  const { vault, encryptForVault, writeVault } = useVaultFunding(account);
  const parsed = useMemo(() => parsePayrollCsv(csv), [csv]);
  const total = parsed.lines.reduce((sum, l) => sum + toBaseUnits(l.amount), 0n);
  const n = parsed.lines.length;
  // Same list + same pay period = same run id, which the vault accepts once.
  const runId = useMemo(
    () =>
      parsed.errors.length === 0 && n > 0 && period.trim() !== ""
        ? payrollRunId(
            account,
            period,
            parsed.lines.map((l) => ({ address: l.address, amount: toBaseUnits(l.amount) })),
          )
        : null,
    [account, period, parsed, n],
  );
  const { data: alreadyPaid, refetch: refetchPaid } = useReadContract({
    address: vault,
    abi: VAULT_ABI,
    functionName: "payrollRunUsed",
    args: [account, runId ?? `0x${"0".repeat(64)}`],
    query: { enabled: !!runId },
  });

  return (
    <div className="two">
      <div className="stack">
        <FundVault
          account={account}
          defaultAmount="3000"
          intro="Payroll is paid from your vault. Fill it once, then pay the whole team from it."
        />
        <section className="card fcard">
          <h3 className="ct">
            <span className="n">2</span>Your team
          </h3>
          <div className="f">
            <label className="lbl" htmlFor="csv">
              Paste a list: wallet, amount, name
            </label>
            <textarea id="csv" rows={5} value={csv} onChange={(e) => setCsv(e.target.value)} spellCheck={false} />
            <p className="hint">One person per line, up to 20. The list stays in this browser.</p>
            {parsed.errors.map((e) => (
              <p key={e} className="err">
                {e}
              </p>
            ))}
          </div>
          {n > 0 && parsed.errors.length === 0 && (
            <div className="list team">
              {parsed.lines.map((l, i) => (
                <div className="it" key={`${l.address}-${i}`}>
                  <span className="av">{initials(l.label || "#")}</span>
                  <div>
                    <b>{l.label || `Person ${i + 1}`}</b>
                    <small className="mono">{short(l.address)}</small>
                  </div>
                  <span className="amt">{fromBaseUnits(toBaseUnits(l.amount))}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <aside className="card sum">
        <h3>This run</h3>
        <div className="num sm">
          {parsed.errors.length === 0 ? fromBaseUnits(total) : "-"}
          <small>cUSDC</small>
        </div>
        <div className="pv">
          <div>
            <span>Comes out of</span>
            <span>Your vault</span>
          </div>
          <div>
            <span>The public sees</span>
            <span>{n} payments, no amounts</span>
          </div>
          <div>
            <span>Each person sees</span>
            <span>Only their own pay</span>
          </div>
        </div>
        <div className="f">
          <label className="lbl" htmlFor="period">
            Pay period
          </label>
          <input id="period" value={period} onChange={(e) => setPeriod(e.target.value)} autoComplete="off" />
          <p className="hint">This list is paid once per period. To pay it again, change the period.</p>
        </div>
        {alreadyPaid ? (
          <p className="st">Already paid: this list for {period.trim()}. Nobody is paid twice.</p>
        ) : (
          <p className="st">If the vault can't cover someone, they get 0, never part.</p>
        )}
        <button
          className="btn primary"
          disabled={!!a.pending || parsed.errors.length > 0 || n === 0 || !runId || alreadyPaid !== false}
          onClick={() =>
            a.run("Encrypting each amount. Confirm in your wallet…", async () => {
              const encs = [];
              for (const line of parsed.lines) {
                encs.push(await encryptForVault(toBaseUnits(line.amount)));
              }
              if (!runId) throw new Error("the list or the pay period is missing");
              const { data: used } = await refetchPaid();
              if (used !== false) throw new Error("this list was already paid for this period");
              const hash = await writeVault("runPayroll", [
                runId,
                parsed.lines.map((l) => l.address as Address),
                encs.map((e) => e.handle),
                encs.map((e) => e.inputProof),
              ]);
              await refetchPaid();
              return (
                <>
                  Paid. Each person can open only their own amount. Anyone the vault couldn't
                  cover got 0. <TxLink hash={hash} />
                </>
              );
            })
          }
        >
          Pay {n} {n === 1 ? "person" : "people"}
        </button>
        <ActionStatus a={a} />
        <More>
          Every amount is encrypted in your browser, one per person, before anything is sent. The
          chain records who was paid and when, never how much.
        </More>
      </aside>
    </div>
  );
}

// ------------------------------------------------------------------- claims

interface ClaimLink {
  secret: Hex;
  ephemeralKey: Hex;
}

function parseClaimFragment(): ClaimLink | null {
  const hash = window.location.hash;
  const q = hash.indexOf("?");
  if (!hash.startsWith("#/claim") || q < 0) return null;
  const params = new URLSearchParams(hash.slice(q + 1));
  const secret = params.get("secret");
  const key = params.get("key");
  if (!secret || !key) return null;
  return { secret: secret as Hex, ephemeralKey: key as Hex };
}

const DAY_OPTIONS = [
  { v: "1", label: "1 day" },
  { v: "7", label: "7 days" },
  { v: "30", label: "30 days" },
];

function ClaimsPanel({ account }: { account: Address }) {
  const a = useAction();
  const redeemA = useAction();
  const [amount, setAmount] = useState("25");
  const [who, setWho] = useState<"anyone" | "one">("anyone");
  const [boundInput, setBoundInput] = useState("");
  const boundTo = who === "one" ? boundInput : "";
  const [days, setDays] = useState("7");
  const amt = parseUsdcAmount(amount);
  const ttl = parseWholeNumber(days, 1, 365, "days");
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [incoming, setIncoming] = useState<ClaimLink | null>(null);
  const { vault, ensureOperator, encryptForVault, writeVault } = useVaultFunding(account);

  useEffect(() => {
    setIncoming(parseClaimFragment());
  }, []);

  return (
    <div className="stack">
      {incoming && (
        <section className="card incoming">
          <span className="gic">
            <I n="link" />
          </span>
          <div>
            <h3>Someone sent you money</h3>
            <p className="hint">
              Claim it to your wallet. The amount stays hidden; reveal your balance on Home
              afterwards to see it.
            </p>
            <button
              className="btn primary"
              disabled={!!redeemA.pending}
              onClick={() =>
                redeemA.run("Confirm in your wallet…", async () => {
                  const ephemeral = privateKeyToAccount(incoming.ephemeralKey);
                  const claimId = keccak256(incoming.secret);
                  const digest = keccak256(
                    encodeAbiParameters(parseAbiParameters("bytes32, address, uint256, address"), [
                      claimId,
                      account,
                      BigInt(CHAIN.id),
                      vault,
                    ]),
                  );
                  const signature = await ephemeral.signMessage({ message: { raw: digest } });
                  const hash = await writeVault("claim", [incoming.secret, signature]);
                  return (
                    <>
                      Claimed to {short(account)}. Reveal your balance on Home to see the amount.{" "}
                      <TxLink hash={hash} />
                    </>
                  );
                })
              }
            >
              Claim to {short(account)}
            </button>
            <ActionStatus a={redeemA} />
          </div>
        </section>
      )}

      <div className="two">
        <section className="card fcard">
          <AmountField id="claim-amt" label="Amount" value={amount} onChange={setAmount} token="cUSDC">
            <p className="hint">Comes from your private balance.</p>
            <FieldError check={amt} />
          </AmountField>
          <div className="f">
            <span className="lbl">Who can claim it</span>
            <Choice
              label="Who can claim it"
              value={who}
              onChange={setWho}
              options={[
                { v: "anyone", label: "Anyone with the link" },
                { v: "one", label: "One wallet only" },
              ]}
            />
            {who === "one" && (
              <>
                <input
                  aria-label="Wallet that can claim"
                  placeholder="0x… wallet address"
                  autoComplete="off"
                  spellCheck={false}
                  value={boundInput}
                  onChange={(e) => setBoundInput(e.target.value.trim())}
                />
                {boundInput !== "" && !isAddress(boundInput) && (
                  <p className="err">That isn't a wallet address. It starts with 0x and has 42 characters.</p>
                )}
              </>
            )}
          </div>
          <div className="f">
            <span className="lbl">Expires after</span>
            <Choice label="Expires after" value={days} onChange={setDays} options={DAY_OPTIONS} />
            <FieldError check={ttl} />
          </div>
        </section>

        <aside className="card sum">
          <h3>Before you create</h3>
          <div className="pv">
            <div>
              <span>Amount</span>
              <b>{amt.ok ? `${fromBaseUnits(amt.value)} cUSDC` : "-"}</b>
            </div>
            <div>
              <span>Who can claim</span>
              <span>{who === "anyone" ? "Anyone with the link" : isAddress(boundInput) ? short(boundInput) : "-"}</span>
            </div>
            <div>
              <span>Expires in</span>
              <span>{days} {days === "1" ? "day" : "days"}</span>
            </div>
            <div>
              <span>The explorer shows</span>
              <span>A link exists, not the amount</span>
            </div>
          </div>
          <p className="st">
            If your private balance is below this amount, the link holds 0. Check your balance on
            Home dropped before you share it.
          </p>
          <button
            className="btn primary"
            disabled={!!a.pending || (boundTo !== "" && !isAddress(boundTo)) || (who === "one" && boundTo === "") || !amt.ok || !ttl.ok}
            onClick={() =>
              a.run("Confirm in your wallet (allow the vault, then create)…", async () => {
                const value = requireAmount(amt);
                const lifetime = requireAmount(ttl);
                await ensureOperator();
                const secret = keccak256(toHex(crypto.randomUUID()));
                const claimId = keccak256(secret);
                const ephemeralKey = generatePrivateKey();
                const ephemeral = privateKeyToAccount(ephemeralKey);
                const expiry = BigInt(Math.floor(Date.now() / 1000)) + lifetime * 86400n;
                const enc = await encryptForVault(value);
                const hash = await writeVault("createClaim", [
                  claimId,
                  boundTo ? (boundTo as Address) : zeroAddress,
                  ephemeral.address,
                  expiry,
                  enc.handle,
                  enc.inputProof,
                ]);
                const url = `${window.location.origin}${window.location.pathname}#/claim?secret=${secret}&key=${ephemeralKey}`;
                setLink(url);
                setCopied(false);
                return (
                  <>
                    Link created. Copy it below. <TxLink hash={hash} />
                  </>
                );
              })
            }
          >
            Create link
          </button>
          <ActionStatus a={a} />
          {link && (
            <div className="linkbox">
              <span className="lbl">Your link</span>
              <input readOnly value={link} aria-label="Claim link" onFocus={(e) => e.target.select()} />
              <button
                type="button"
                className="btn"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    setCopied(true);
                  } catch {
                    setCopied(false);
                  }
                }}
              >
                {copied ? "Copied" : "Copy link"}
              </button>
              <p className="hint">Anyone with this link can claim it. Treat it like cash.</p>
            </div>
          )}
          <More>
            {OPERATOR_NOTE} The link carries a secret and a one-time key after the #, which
            browsers never send to a server. Claiming is signed for the claimer's own wallet, so a
            copied transaction can't redirect the money.
          </More>
        </aside>
      </div>

      <RefundClaim account={account} />
    </div>
  );
}

/** Take back a link nobody claimed, once it has expired (vault: refundClaim). */
function RefundClaim({ account }: { account: Address }) {
  const a = useAction();
  const [pasted, setPasted] = useState("");
  const parsedLink = claimFromLink(pasted);
  const { vault, writeVault } = useVaultFunding(account);
  const { data: c, refetch } = useReadContract({
    address: vault,
    abi: VAULT_ABI,
    functionName: "getClaim",
    args: [parsedLink?.claimId ?? `0x${"0".repeat(64)}`],
    query: { enabled: !!parsedLink },
  });

  let status: string | null = null;
  let canRefund = false;
  if (parsedLink && c) {
    const [funder, , , expiry, , claimed, refunded] = c;
    const expires = new Date(Number(expiry) * 1000);
    if (funder === zeroAddress) status = "No link found. Check you pasted the whole link.";
    else if (funder.toLowerCase() !== account.toLowerCase()) status = "Another wallet created this link. Only it can take it back.";
    else if (claimed) status = "Claimed. There is nothing to take back.";
    else if (refunded) status = "Already taken back to your private balance.";
    else if (Date.now() <= expires.getTime()) status = `Not claimed yet. You can take it back after ${expires.toLocaleString()}.`;
    else {
      status = `Not claimed, and it expired on ${expires.toLocaleString()}. You can take it back.`;
      canRefund = true;
    }
  }

  return (
    <section className="card fcard">
      <h3 className="ct">Take back a link nobody claimed</h3>
      <div className="f">
        <label className="lbl" htmlFor="refund-link">
          Paste the link you created
        </label>
        <input
          id="refund-link"
          placeholder="https://…#/claim?secret=…"
          autoComplete="off"
          spellCheck={false}
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
        />
        {pasted.trim() !== "" && !parsedLink && (
          <p className="err">That isn't a Lattice claim link. Paste the whole link, including the part after #.</p>
        )}
        {status && <p className="hint">{status}</p>}
      </div>
      <button
        className="btn"
        disabled={!!a.pending || !canRefund}
        onClick={() =>
          a.run("Confirm in your wallet…", async () => {
            if (!parsedLink) throw new Error("paste the link first");
            const hash = await writeVault("refundClaim", [parsedLink.claimId]);
            await refetch();
            return (
              <>
                Taken back to your private balance. Reveal it on Home to check. <TxLink hash={hash} />
              </>
            );
          })
        }
      >
        Take it back
      </button>
      <ActionStatus a={a} />
      <More>
        Only the wallet that created a link can take it back, and only after it expires. The amount
        goes back to your private balance, still hidden.
      </More>
    </section>
  );
}

// -------------------------------------------------------------------- prove

const LOCK_OPTIONS = [
  { v: "24", label: "1 day" },
  { v: "72", label: "3 days" },
  { v: "168", label: "7 days" },
];

function ProvePanel({ account }: { account: Address }) {
  const a = useAction();
  const [threshold, setThreshold] = useState("1000");
  const [lockHours, setLockHours] = useState("24");
  const thresholdAmt = parseUsdcAmount(threshold);
  const lock = parseWholeNumber(lockHours, 1, 720, "hours");
  const [proofId, setProofId] = useState<string>("");
  const { vault, writeVault } = useVaultFunding(account);
  const publicClient = usePublicClient();
  const decryptPublic = useDecryptPublicValues();

  const { data: proof, refetch: refetchProof } = useReadContract({
    address: vault,
    abi: VAULT_ABI,
    functionName: "getProof",
    args: [proofId ? BigInt(proofId) : 0n],
    query: { enabled: proofId !== "" },
  });
  const found = !!proof && proof[0] !== zeroAddress;
  const canReveal = proofId !== "" && !!proof && !proof[5];
  const shownThreshold = found ? fromBaseUnits(proof[1]) : thresholdAmt.ok ? fromBaseUnits(thresholdAmt.value) : "-";

  return (
    <div className="two">
      <div className="stack">
        <FundVault
          account={account}
          defaultAmount="1500"
          intro="The proof checks your vault balance. Put in at least the amount you want to prove."
        />
        <section className="card fcard">
          <h3 className="ct">
            <span className="n">2</span>Make the proof
          </h3>
          <AmountField id="th-amt" label="At least this much" value={threshold} onChange={setThreshold} token="cUSDC">
            <p className="hint">This number is public. Your balance is not.</p>
            <FieldError check={thresholdAmt} />
          </AmountField>
          <div className="f">
            <span className="lbl">Lock my vault money for</span>
            <Choice label="Lock my vault money for" value={lockHours} onChange={setLockHours} options={LOCK_OPTIONS} />
            <p className="hint">Your vault money can't move until then, so the answer stays true.</p>
            <FieldError check={lock} />
          </div>
        </section>
      </div>

      <aside className="card sum">
        <h3>What they'll see</h3>
        <div className="res">
          <span className="lbl">Holds at least {shownThreshold} cUSDC?</span>
          <span className={`serif${found && proof[5] ? (proof[6] ? " yes" : " no") : ""}`}>
            {found ? (proof[5] ? (proof[6] ? "Yes" : "No") : "Not revealed") : "-"}
          </span>
          <span className="hint">
            {found
              ? `Proof #${proofId} · ${short(proof[0])} · until ${new Date(Number(proof[3]) * 1000).toLocaleString()}`
              : "Create the proof, then reveal the answer."}
          </span>
        </div>
        <p className="hint">
          {found && proof[5] && !proof[6]
            ? "No means the vault held less than this amount when the proof was made. Reveal your vault in step 1 to see by how much, move more in, and make a new proof."
            : "Your own vault balance is in step 1. Only you can reveal it. Anyone else sees the amount above and one yes/no."}
        </p>
        {canReveal && found ? (
          <button
            className="btn primary"
            disabled={!!a.pending}
            onClick={() =>
              a.run("Getting the yes/no from Zama's network. Then confirm in your wallet…", async () => {
                if (!proof) throw new Error("proof not loaded");
                const handle = proof[4] as Hex;
                const res = await decryptPublic.mutateAsync([handle]);
                const outcome = res.clearValues[handle];
                if (typeof outcome !== "boolean") throw new Error("unexpected decryption result");
                const hash = await writeVault("revealProof", [
                  BigInt(proofId),
                  outcome,
                  res.decryptionProof,
                ]);
                await refetchProof();
                return (
                  <>
                    The answer is <strong>{outcome ? "yes" : "no"}</strong>, now on-chain. Your
                    balance was never shown. Share proof #{proofId}. <TxLink hash={hash} />
                  </>
                );
              })
            }
          >
            Reveal the answer
          </button>
        ) : (
          <button
            className="btn primary"
            disabled={!!a.pending || !thresholdAmt.ok || !lock.ok}
            onClick={() =>
              a.run("Confirm in your wallet…", async () => {
                const hash = await writeVault("createProof", [
                  requireAmount(thresholdAmt),
                  requireAmount(lock) * 3600n,
                ]);
                const receipt = await confirmTx(publicClient, hash);
                const [created] = parseEventLogs({
                  abi: VAULT_ABI,
                  eventName: "ProofCreated",
                  logs: receipt.logs,
                });
                if (!created) throw new Error(`Proof transaction ${hash} succeeded but emitted no ProofCreated event.`);
                const id = created.args.proofId;
                setProofId(id.toString());
                return (
                  <>
                    Proof #{id.toString()} created and your vault money is locked. Now reveal the
                    answer. <TxLink hash={hash} />
                  </>
                );
              })
            }
          >
            Create proof
          </button>
        )}
        <ActionStatus a={a} />
        <More label="Check any proof">
          <label className="lbl" htmlFor="proof-id">
            Proof number
          </label>
          <input
            id="proof-id"
            className="in"
            inputMode="numeric"
            placeholder="e.g. 3"
            value={proofId}
            onChange={(e) => setProofId(e.target.value.replace(/\D/g, ""))}
          />
          <p className="hint">
            Anyone can look up a proof. The check runs on encrypted data and only one yes/no is
            ever made public.
          </p>
        </More>
      </aside>
    </div>
  );
}
