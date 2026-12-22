// Live vault flows on BSC testnet: real deposits, refusals,
// exits, portfolio and the named-auditor read. Sample mode lives in
// Vaults.tsx and runs the same checks in the browser.
import { useEffect, useState, type ReactNode } from "react";
import {
  useConnection,
  usePublicClient,
  useReadContract,
  useSwitchChain,
  useWriteContract,
} from "wagmi";
import {
  useConfidentialBalance,
  useConfidentialIsOperator,
  useConfidentialSetOperator,
  useDecryptValues,
  useDelegateDecryption,
  useDelegatedDecryptValues,
  useDelegationStatus,
  useEncrypt,
  useGrantPermit,
  useHasPermit,
  useRevokeDelegation,
  useShield,
} from "@zama-fhe/react-sdk";
import { isAddress, parseAbiItem, type Address, type Hex } from "viem";

import { CHAIN, CUSDC_MOCK, EXPLORER, GATE_ADDRESS, GATE_DEPLOY_BLOCK, USDC_MOCK, hasInjected } from "../lib/config";
import { GATE_ABI, USDC_MOCK_ABI } from "../lib/abi";
import { fromBaseUnits, parseUsdcAmount, requireAmount } from "../lib/csv";
import { confirmTx, describeError, isNoDelegation, retryWhile } from "../lib/tx";
import { addReceipt, mergeActivity, readReceipts, type Receipt } from "../lib/receipts";
import { VENUS } from "../lib/venus";
import { DEMO_AUDITOR, VAULTS, depositGuard, fmt, exitBreakdown, exitQuote, pct, quote, reserveWarning, type VaultTerms } from "../lib/vaults";
import { unlockLabel, whenTz } from "../lib/time";
import { AuditorName, MaterialTerms, TermsLine, readersText } from "./Terms";
import { WalletHelp } from "./WalletHelp";
import { useConnectWallet } from "./Connect";
import { AmountField, I, More } from "./ui";

const ZERO_HANDLE = `0x${"0".repeat(64)}`;
const HIDDEN = "••••••";
const amt = (v: bigint) => `${fromBaseUnits(v)} cUSDC`;
const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const when = (s: number) => whenTz(s);

export function TxLink({ hash, label = "View on BscScan" }: { hash: string; label?: string }) {
  return (
    <a href={`${EXPLORER}/tx/${hash}`} target="_blank" rel="noreferrer">
      {label}
    </a>
  );
}
export function AddrLink({ address, label }: { address: string; label?: string }) {
  return (
    <a href={`${EXPLORER}/address/${address}`} target="_blank" rel="noreferrer">
      {label ?? shortAddr(address)}
    </a>
  );
}

export function useAction() {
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
export function ActionStatus({ a }: { a: ReturnType<typeof useAction> }) {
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

/** On-chain vault state for the catalogue: depositor counts and pause flags. */
export function useGateVaults() {
  const reads = VAULTS.map((v) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks -- fixed catalogue
    useReadContract({
      address: GATE_ADDRESS,
      abi: GATE_ABI,
      functionName: "getVault",
      args: [BigInt(v.id)],
      query: { refetchInterval: 15_000 },
    }),
  );
  return reads.map((r) => {
    const d = r.data as { depositors: number; paused: boolean; curator: Address } | undefined;
    return d ? { depositors: Number(d.depositors), paused: d.paused, curator: d.curator } : null;
  });
}

const GATE_STEPS: [string, string][] = [
  ["Connect.", "Your wallet joins BNB testnet. Nothing is signed yet."],
  ["Get test USDC and shield it.", "Two public transactions. After this the amount is encrypted."],
  ["Deposit.", "The vault checks your encrypted amount. Under the minimum, it comes straight back."],
];

export function ConnectBox({ goSample, steps = GATE_STEPS }: { goSample?: () => void; steps?: [string, string][] }) {
  const w = useConnectWallet();
  return (
    <div className="connect" data-testid="connect">
      <p className="hint">
        Live mode makes real transactions on BNB Chain testnet. Test money only. You need a wallet and a little test BNB
        for fees from the{" "}
        <a href="https://www.bnbchain.org/en/testnet-faucet" target="_blank" rel="noreferrer">
          BNB testnet faucet
        </a>
        .
      </p>
      <ol className="steps-next">
        {steps.map(([t, d]) => (
          <li key={t}><b>{t}</b> {d}</li>
        ))}
      </ol>
      <button type="button" className="btn primary" disabled={w.isPending} onClick={() => w.start()}>
        {w.isPending ? "Connecting…" : "Connect wallet"}
      </button>
      {w.canPhone && (
        <button type="button" className="btn" disabled={w.isPending} onClick={() => w.start(true)}>
          Use a wallet on my phone
        </button>
      )}
      {w.problem && <p className="status err" role="alert">{w.problem}</p>}
      {!hasInjected() && <WalletHelp compact={!w.problem} />}
      {goSample && (
        <button type="button" className="btn" onClick={goSample}>
          Use the sample account instead
        </button>
      )}
    </div>
  );
}

function useGateWrite(account: Address) {
  const encrypt = useEncrypt();
  const setOperator = useConfidentialSetOperator(CUSDC_MOCK);
  const isOperator = useConfidentialIsOperator({ address: CUSDC_MOCK, spender: GATE_ADDRESS, holder: account });
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();

  function remember(rc: Receipt) {
    addReceipt(typeof localStorage === "undefined" ? undefined : localStorage, account, rc);
    window.dispatchEvent(new Event("kal-receipt"));
  }
  async function ensureOperator() {
    // Operator rights expire after 10 minutes: re-read, never trust the cache.
    if ((await isOperator.refetch()).data) return;
    // ERC-7984 operators can move any amount until expiry: shortest window.
    await setOperator.mutateAsync({ operator: GATE_ADDRESS, until: Math.floor(Date.now() / 1000) + 600 });
    await isOperator.refetch();
  }
  /**
   * The gate's public checks (vault exists, not paused, wallet approved) run
   * before it touches the encrypted amount. Simulate the call with an empty
   * input: if one of those refuses, say so now, before any wallet prompt or
   * gas. Any other revert is the empty input itself, so the real call goes on.
   */
  async function publicChecks(vaultId: number) {
    if (!publicClient) return;
    try {
      await publicClient.simulateContract({
        address: GATE_ADDRESS,
        abi: GATE_ABI,
        functionName: "deposit",
        args: [BigInt(vaultId), `0x${"00".repeat(32)}`, "0x"],
        account,
      });
    } catch (e) {
      if (/NotEligible|VaultPaused|UnknownVault/.test(describeError(e))) throw e;
    }
  }
  async function deposit(vaultId: number, value: bigint) {
    await publicChecks(vaultId);
    await ensureOperator();
    const enc = await encrypt.mutateAsync({
      values: [{ value, type: "euint64" }],
      contractAddress: GATE_ADDRESS,
      userAddress: account,
    });
    const hash = await writeContractAsync({
      address: GATE_ADDRESS,
      abi: GATE_ABI,
      functionName: "deposit",
      args: [BigInt(vaultId), enc.encryptedValues[0] as Hex, enc.inputProof],
    });
    await confirmTx(publicClient, hash);
    remember({ tx: hash, vaultId, what: "Deposit", at: Math.floor(Date.now() / 1000) });
    return hash;
  }
  async function exit(vaultId: number) {
    const hash = await writeContractAsync({
      address: GATE_ADDRESS,
      abi: GATE_ABI,
      functionName: "exit",
      args: [BigInt(vaultId)],
    });
    await confirmTx(publicClient, hash);
    remember({ tx: hash, vaultId, what: "Exit", at: Math.floor(Date.now() / 1000) });
    return hash;
  }
  return { deposit, exit, check: publicChecks };
}

/** Decrypt one gate handle for the connected wallet, after a permit grant. */
function useGateDecrypt(handle: Hex | undefined, enabled: boolean) {
  const permit = useHasPermit({ contractAddresses: [GATE_ADDRESS] });
  const grantPermit = useGrantPermit();
  const decrypted = useDecryptValues(
    handle && handle !== ZERO_HANDLE ? [{ encryptedValue: handle, contractAddress: GATE_ADDRESS }] : [],
    { enabled: enabled && !!permit.data && !!handle && handle !== ZERO_HANDLE },
  );
  return {
    permit: !!permit.data,
    grant: async () => {
      await grantPermit.mutateAsync([GATE_ADDRESS, CUSDC_MOCK]);
      await permit.refetch();
    },
    granting: grantPermit.isPending,
    value: handle ? decrypted.data?.[handle] : undefined,
    refetch: decrypted.refetch,
  };
}

// ------------------------------------------------------------------ sheets

export function WrongNetwork() {
  const { switchChain, error } = useSwitchChain();
  return (
    <>
      <p className="st warn">Your wallet is on another network. Lattice runs on BNB Chain testnet.</p>
      <button type="button" className="btn primary" onClick={() => switchChain({ chainId: CHAIN.id })}>
        Switch to BNB Chain testnet
      </button>
      {error && <p className="status err" role="alert">{describeError(error)}</p>}
    </>
  );
}

export function LiveDepositSheet({
  v,
  goSample,
  paused,
  reserveFunded,
  onDone,
}: {
  v: VaultTerms;
  goSample?: () => void;
  paused?: boolean;
  reserveFunded?: bigint;
  onDone?: () => void;
}) {
  const { address, chainId, isConnected } = useConnection();
  const [amount, setAmount] = useState(v.id === 1 ? "1000" : "500");
  const [step, setStep] = useState<"form" | "review" | "sent">("form");
  const [sentTx, setSentTx] = useState<string | null>(null);
  const parsed = parseUsdcAmount(amount);
  const mintA = useAction();
  const shieldA = useAction();
  const depA = useAction();
  const askA = useAction();
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();
  const shield = useShield({ address: CUSDC_MOCK });

  const eligible = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "isEligible",
    args: address ? [BigInt(v.id), address] : undefined,
    query: { enabled: !!address && v.gated },
  });
  const publicBalance = useReadContract({
    address: USDC_MOCK,
    abi: USDC_MOCK_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });
  const permit = useHasPermit({ contractAddresses: [CUSDC_MOCK] });
  const grantBalancePermit = useGrantPermit();
  const balance = useConfidentialBalance(
    { address: CUSDC_MOCK, account: address as Address },
    { enabled: !!address && !!permit.data },
  );
  const gate = useGateWrite((address ?? DEMO_AUDITOR) as Address);
  const position = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "positionOf",
    args: address ? [BigInt(v.id), address] : undefined,
    query: { enabled: !!address },
  });
  const ticket = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "lastTicketOk",
    args: address ? [BigInt(v.id), address] : undefined,
    query: { enabled: !!address && step === "sent" },
  });
  const unlockRead = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "unlockAt",
    args: address ? [BigInt(v.id), address] : undefined,
    query: { enabled: !!address && step === "sent" },
  });
  const posDec = useGateDecrypt(position.data as Hex | undefined, !!address);
  const ticketDec = useGateDecrypt(ticket.data as Hex | undefined, !!address && step === "sent");

  if (!isConnected || !address) return <ConnectBox goSample={goSample} />;
  if (chainId !== CHAIN.id) return <WrongNetwork />;

  const notEligible = v.gated && eligible.data === false;
  const privBal = permit.data && typeof balance.data === "bigint" ? balance.data : null;
  const hasPos = !!position.data && position.data !== ZERO_HANDLE;
  const posNow = typeof posDec.value === "bigint" ? posDec.value : hasPos ? null : 0n;
  const guard = parsed.ok ? depositGuard(v, parsed.value, { balance: privBal, position: posNow ?? 0n }) : null;
  const resWarn = parsed.ok && reserveFunded !== undefined ? reserveWarning(v, parsed.value, reserveFunded) : null;
  const q = parsed.ok ? quote(v, parsed.value, 0) : null;
  const unlockAt = Math.floor(Date.now() / 1000) + v.lockSeconds;

  // Public refusals are known before anything is signed: say so and offer nothing to send.
  if (paused || notEligible)
    return (
      <>
        <div className="egate" data-testid="preblock">
          {paused ? (
            <p>
              <b>Deposits are paused.</b> The curator has paused new deposits into {v.name}. Exits stay open.
            </p>
          ) : (
            <p>
              <b>Approved wallets only.</b> Yours ({shortAddr(address)}) is not on {v.name}'s list, so the contract would refuse
              a deposit with NotEligible. Nothing is offered to send.
            </p>
          )}
          <p className="hint">You can ask the contract itself. It is a read, so your wallet signs nothing and no gas is spent.</p>
          <button
            type="button"
            className="btn sm"
            disabled={!!askA.pending}
            onClick={() =>
              askA.run("Asking the contract…", async () => {
                await gate.check(v.id);
                return "The contract would accept a deposit now. Close and reopen this drawer.";
              })
            }
          >
            Ask the contract (no gas)
          </button>
          <ActionStatus a={askA} />
        </div>
        <TermsLine v={v} />
      </>
    );

  if (step === "sent")
    return (
      <div className="result" role="status" data-testid="result">
        <b>Deposit sent</b>
        <p>
          The transaction is confirmed. <TxLink hash={sentTx!} />
        </p>
        {!ticketDec.permit ? (
          <>
            <p className="hint">Whether it counted is encrypted. Only your wallet can read it, with a permit you sign.</p>
            <button type="button" className="btn sm" disabled={ticketDec.granting} onClick={() => void ticketDec.grant()}>
              Reveal the result
            </button>
          </>
        ) : ticketDec.value === undefined ? (
          <p className="hint">Decrypting the result…</p>
        ) : ticketDec.value === true || ticketDec.value === 1n ? (
          <p className="yes" data-testid="ticket-ok">
            It counted. {typeof posDec.value === "bigint" && <>Your position (net of entry fee) is now {amt(posDec.value)}. </>}
            {typeof unlockRead.data === "bigint" && <>Unlocks {unlockLabel(Number(unlockRead.data))}.</>}
          </p>
        ) : (
          <p className="no" data-testid="ticket-refund">
            It did not count. The whole amount came back to your private balance. The reason is one of: under the{" "}
            {fmt(v.minTicket)} cUSDC minimum, more than your private balance, or over the position cap. Your lock
            restarted.
          </p>
        )}
        <div className="btnrow">
          <button
            type="button"
            className="btn sm"
            onClick={() => {
              setAmount(v.id === 1 ? "1000" : "500");
              setSentTx(null);
              setStep("form");
            }}
          >
            Deposit again
          </button>
          {onDone && (
            <button type="button" className="btn sm" onClick={onDone}>
              Done
            </button>
          )}
        </div>
      </div>
    );

  return (
    <>
      <p className="hint">
        Gate contract <AddrLink address={GATE_ADDRESS} /> on BNB testnet. Strategy is a mock. APY is simulated.
      </p>
      {step === "form" ? (
        <>
          <ol className="steps-next path" aria-label="Getting cUSDC">
            <li>
              <b>Get test USDC.</b> Public test money. You have{" "}
              {publicBalance.data !== undefined ? `${fromBaseUnits(publicBalance.data as bigint)} USDC` : "…"}.
            </li>
            <li>
              <b>Shield it into cUSDC.</b>{" "}
              <span>
              cUSDC is Zama's confidential USDC on BNB testnet. The shield amount is public; what
              you do with it after is not. Private balance:{" "}
              {permit.data ? (privBal !== null ? amt(privBal) : "decrypting…") : "hidden"}.{" "}
              {!permit.data && (
                <button
                  type="button"
                  className="linkish"
                  disabled={grantBalancePermit.isPending}
                  onClick={() =>
                    void grantBalancePermit.mutateAsync([CUSDC_MOCK, GATE_ADDRESS]).then(() => permit.refetch())
                  }
                >
                  {grantBalancePermit.isPending ? "Revealing…" : "Reveal balance"}
                </button>
              )}{" "}
              Reveal it, with a permit your wallet signs and no transaction, so the app can check your amount is covered.
              </span>
            </li>
            <li>
              <b>Deposit.</b> Already have cUSDC? Start here.
            </li>
          </ol>
          <AmountField id="live-amt" label="Amount" value={amount} onChange={setAmount} token="cUSDC">
            {!parsed.ok && <p className="err">{parsed.error}</p>}
            {guard?.block && (
              <p className="err" data-testid="amount-block">
                {guard.block}
              </p>
            )}
            {guard?.warn && <p className="st warn">{guard.warn}</p>}
            {parsed.ok && privBal === null && !guard?.block && (
              <p className="hint">Your private balance is hidden, so the app can't check it covers this amount. Reveal balance above to check. Over it, 0 is moved.</p>
            )}
          </AmountField>
          {resWarn && (
            <p className="st warn" data-testid="reserve-warn">
              {resWarn}
            </p>
          )}
          <div className="btnrow">
            <button
              type="button"
              className="btn sm"
              disabled={!!mintA.pending}
              onClick={() =>
                mintA.run("Minting test USDC…", async () => {
                  const hash = await writeContractAsync({
                    address: USDC_MOCK,
                    abi: USDC_MOCK_ABI,
                    functionName: "mint",
                    args: [address, 2_000_000_000n],
                  });
                  await confirmTx(publicClient, hash);
                  await publicBalance.refetch();
                  return <>2,000 test USDC minted. <TxLink hash={hash} /></>;
                })
              }
            >
              1. Get test USDC
            </button>
            <button
              type="button"
              className="btn sm"
              disabled={!!shieldA.pending || !parsed.ok}
              onClick={() =>
                shieldA.run("Shielding into private cUSDC (approve, then shield)…", async () => {
                  const res = await shield.mutateAsync({ amount: requireAmount(parsed), approvalStrategy: "exact" });
                  await publicBalance.refetch();
                  await balance.refetch();
                  return <>Shielded. This amount is public; what you do with it next is not. <TxLink hash={res.txHash} /></>;
                })
              }
            >
              2. Shield amount
            </button>
          </div>
          <ActionStatus a={mintA} />
          <ActionStatus a={shieldA} />
          <TermsLine v={v} />
          <button type="button" className="btn primary" disabled={!parsed.ok || !!guard?.block} onClick={() => setStep("review")}>
            3. Review deposit
          </button>
        </>
      ) : (
        <>
          <p className="rv-h">Check before you send</p>
          <div className="pv" data-testid="review">
            <div>
              <span>Amount</span>
              <span>{parsed.ok ? amt(parsed.value) : "-"}</span>
            </div>
            <div>
              <span>Entry fee</span>
              <span>{q ? amt(q.entryFee) : "-"}</span>
            </div>
            <div>
              <span>Exit fee, taken when you leave</span>
              <span>{pct(v.exitFeeBps)}</span>
            </div>
            <div>
              <span>Added to your position (net of entry fee)</span>
              <span>{q ? amt(q.position) : "-"}</span>
            </div>
            <div>
              <span>Unlocks, if sent now</span>
              <span>{unlockLabel(unlockAt)}</span>
            </div>
            {hasPos && (
              <div>
                <span>Your lock</span>
                <span>Restarts from this deposit</span>
              </div>
            )}
            <div>
              <span>Simulated APY</span>
              <span>{pct(v.apyBps)}. Nothing is invested</span>
            </div>
            <div>
              <span>Can read it</span>
              <span>{readersText(v)}</span>
            </div>
            <div>
              <span>Vault auditor</span>
              <span>{v.auditor ? <AuditorName v={v} full /> : "None. Nobody is named."}</span>
            </div>
          </div>
          {guard?.warn && <p className="st warn">{guard.warn}</p>}
          {resWarn && <p className="st warn">{resWarn}</p>}
          <More label="All terms of this vault">
            <MaterialTerms v={v} />
          </More>
          <div className="btnrow">
            <button
              type="button"
              className="btn primary"
              disabled={!!depA.pending || !parsed.ok}
              onClick={() =>
                depA.run("Encrypting the amount. Confirm in your wallet…", async () => {
                  const hash = await gate.deposit(v.id, requireAmount(parsed));
                  await position.refetch();
                  await balance.refetch();
                  setSentTx(hash);
                  setStep("sent");
                  return null;
                })
              }
            >
              Confirm deposit into {v.name}
            </button>
            <button type="button" className="btn" disabled={!!depA.pending} onClick={() => setStep("form")}>
              Back
            </button>
          </div>
          <ActionStatus a={depA} />
          <More label="What your wallet is being asked to allow">
            Moving money in asks your wallet to let the gate contract move your cUSDC for 10 minutes. The token has no
            per-amount allowance, so for those 10 minutes the gate could move any amount. Lattice only pulls the exact
            encrypted amount you enter, and the permission ends on its own. The curator can never move or decrypt your
            position, and can never block your exit after the lock.
          </More>
        </>
      )}
    </>
  );
}

export function LiveExitSheet({ v, goSample }: { v: VaultTerms; goSample?: () => void }) {
  const { address, chainId, isConnected } = useConnection();
  const [step, setStep] = useState<"form" | "review">("form");
  const exitA = useAction();
  const gate = useGateWrite((address ?? DEMO_AUDITOR) as Address);
  const position = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "positionOf",
    args: address ? [BigInt(v.id), address] : undefined,
    query: { enabled: !!address },
  });
  const unlock = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "unlockAt",
    args: address ? [BigInt(v.id), address] : undefined,
    query: { enabled: !!address },
  });
  const lastDep = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "lastDepositAt",
    args: address ? [BigInt(v.id), address] : undefined,
    query: { enabled: !!address },
  });
  const posDec = useGateDecrypt(position.data as Hex | undefined, !!address);
  const unlockAt = typeof unlock.data === "bigint" ? Number(unlock.data) : 0;
  const since = typeof lastDep.data === "bigint" ? Number(lastDep.data) : 0;
  const hasPosition = !!position.data && position.data !== ZERO_HANDLE;
  const now = Math.floor(Date.now() / 1000);
  const locked = hasPosition && unlockAt > now;
  const pos = typeof posDec.value === "bigint" ? posDec.value : null;
  const xq = pos !== null && since ? exitBreakdown(v, pos, now - since, true) : null;
  const xqShort = pos !== null && since ? exitBreakdown(v, pos, now - since, false) : null;

  if (!isConnected || !address) return <ConnectBox goSample={goSample} />;
  if (chainId !== CHAIN.id) return <WrongNetwork />;
  if (exitA.note)
    return (
      <div className="result" role="status" data-testid="result">
        <b>Exited</b>
        <p>{exitA.note}</p>
      </div>
    );
  return (
    <>
      <div className="pv" data-testid={step === "review" ? "review" : undefined}>
        <div>
          <span>Position</span>
          <span>{!hasPosition ? "None" : pos !== null ? amt(pos) : "encrypted"}</span>
        </div>
        <div>
          <span>Unlocks</span>
          <span>{hasPosition ? (locked ? unlockLabel(unlockAt) : `Unlocked since ${whenTz(unlockAt)}`) : "-"}</span>
        </div>
        <div>
          <span>Principal (net of entry fee)</span>
          <span>{pos !== null ? amt(pos) : "encrypted"}</span>
        </div>
        <div>
          <span>Simulated yield due</span>
          <span>{xq ? amt(xq.yieldDue) : "encrypted"}</span>
        </div>
        <div>
          <span>If reserve covers: yield paid / forfeited</span>
          <span>{xq ? `${amt(xq.yieldPaid)} / ${amt(xq.yieldForfeited)}` : "encrypted"}</span>
        </div>
        <div>
          <span>If reserve is short: yield paid / forfeited</span>
          <span>{xqShort ? `${amt(xqShort.yieldPaid)} / ${amt(xqShort.yieldForfeited)}` : "encrypted"}</span>
        </div>
        <div>
          <span>Exit fee, reserve covers / short</span>
          <span>{xq && xqShort ? `${amt(xq.exitFee)} / ${amt(xqShort.exitFee)}` : pct(v.exitFeeBps)}</span>
        </div>
        <div>
          <span>Payout, reserve covers / short</span>
          <span>{xq && xqShort ? `${amt(xq.payout)} / ${amt(xqShort.payout)}` : "encrypted"}</span>
        </div>
        <div>
          <span>Reserve balance</span>
          <span>Encrypted. Only the curator can read it, so both payouts are shown.</span>
        </div>
      </div>
      {hasPosition && !posDec.permit && (
        <button type="button" className="txt" disabled={posDec.granting} onClick={() => void posDec.grant()}>
          <I n="eye" /> Reveal position
        </button>
      )}
      {!hasPosition ? (
        <div className="egate" data-testid="preblock">
          <p>
            <b>No position.</b> This wallet is not in {v.name}, so there is nothing to exit.
          </p>
        </div>
      ) : locked ? (
        <div className="egate" data-testid="preblock">
          <p>
            <b>Still locked.</b> Exit opens {unlockLabel(unlockAt)}. The contract would refuse it before then with Locked, so
            nothing is offered to send.
          </p>
        </div>
      ) : step === "form" ? (
        <>
          <p className="hint">
            Exit takes your whole position plus simulated yield, minus the exit fee, back to your private balance. If the
            reserve can't cover the yield, you get your position back with 0 yield. Exit after the lock is never blocked, even
            if deposits are paused.
          </p>
          <button type="button" className="btn primary" onClick={() => setStep("review")}>
            Review exit
          </button>
        </>
      ) : (
        <>
          <p className="hint">Your whole position leaves {v.name} and goes back to your private balance.</p>
          <div className="btnrow">
            <button
              type="button"
              className="btn primary"
              disabled={!!exitA.pending}
              onClick={() =>
                exitA.run("Confirm in your wallet…", async () => {
                  const hash = await gate.exit(v.id);
                  await position.refetch();
                  return <>Your position left {v.name} for your private balance. Check it in Portfolio. <TxLink hash={hash} /></>;
                })
              }
            >
              Confirm exit
            </button>
            <button type="button" className="btn" disabled={!!exitA.pending} onClick={() => setStep("form")}>
              Back
            </button>
          </div>
        </>
      )}
      <ActionStatus a={exitA} />
    </>
  );
}

// --------------------------------------------------------------- portfolio

type Activity = { vaultId: number; what: "Deposit" | "Exit"; tx: string; block: bigint };

function LivePositionRow({
  v,
  account,
  open,
  openExit,
  shown,
  reveal,
}: {
  v: VaultTerms;
  account: Address;
  open: (id: number) => void;
  openExit: (id: number) => void;
  shown: boolean;
  reveal: () => void;
}) {
  const position = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "positionOf",
    args: [BigInt(v.id), account],
    query: { refetchInterval: 15_000 },
  });
  const unlock = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "unlockAt",
    args: [BigInt(v.id), account],
  });
  const lastDep = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "lastDepositAt",
    args: [BigInt(v.id), account],
  });
  const posDec = useGateDecrypt(position.data as Hex | undefined, true);
  const has = !!position.data && position.data !== ZERO_HANDLE;
  if (!has) return null;
  const unlockAt = typeof unlock.data === "bigint" ? Number(unlock.data) : 0;
  const since = typeof lastDep.data === "bigint" ? Number(lastDep.data) : 0;
  const locked = unlockAt > Math.floor(Date.now() / 1000);
  const pos = typeof posDec.value === "bigint" ? posDec.value : null;
  const xq = pos !== null && since ? exitQuote(v, pos, Math.floor(Date.now() / 1000) - since, true) : null;
  const worth = xq ? xq.payout : null;
  const show = (x: bigint | null) => (x === null ? "encrypted" : shown ? amt(x) : HIDDEN);
  return (
    <div className="vc static">
      <span className="vc-top">
        <span className="vc-name">
          <button type="button" className="lnk" onClick={() => open(v.id)}>
            <b>{v.name}</b>
          </button>
          <span className="chip">On chain</span>
        </span>
        <span className="vc-apy">
          <small>Worth if you exit now</small>
          <b>{show(worth)}</b>
        </span>
      </span>
      <span className="vc-strip">
        <span>
          <span className="kvp">Position · <b>{show(pos)}</b></span>
          <i />
          <span className="kvp">Simulated yield so far · <b>{show(xq ? xq.yieldDue : null)}</b></span>
          <i />
          <span className="kvp">Exit fee · <b>{xq ? show(xq.exitFee) : pct(v.exitFeeBps)}</b></span>
          <i />
          <span className="kvp">Unlocks · <b>{locked ? unlockLabel(unlockAt) : "Now"}</b></span>
          <i />
          <span className="kvp">Vault auditor · <b>{v.auditor ? `${v.auditor.label}, permanent` : "None"}</b></span>
        </span>
        <span>
          {(!posDec.permit || !shown) && (
            <button
              type="button"
              className="btn sm"
              disabled={posDec.granting}
              onClick={() => {
                reveal();
                if (!posDec.permit) void posDec.grant();
              }}
            >
              Reveal
            </button>
          )}{" "}
          <button type="button" className="btn sm" onClick={() => openExit(v.id)}>
            Exit
          </button>
        </span>
      </span>
    </div>
  );
}

function AuditorRead({ account }: { account: Address }) {
  const [who, setWho] = useState("");
  const [vaultId, setVaultId] = useState(0);
  const target = isAddress(who.trim()) ? (who.trim() as Address) : null;
  const position = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "positionOf",
    args: target ? [BigInt(vaultId), target] : undefined,
    query: { enabled: !!target },
  });
  const dec = useGateDecrypt(position.data as Hex | undefined, !!target);
  if (account.toLowerCase() !== DEMO_AUDITOR.toLowerCase()) return null;
  return (
    <section className="card fcard" aria-label="Auditor read">
      <h3 className="ct">Auditor read</h3>
      <p className="hint">
        This wallet is the vault auditor for Hestia and Ploutos. It can decrypt those positions. It cannot move them.
      </p>
      <div className="f">
        <label className="lbl" htmlFor="aud-who">
          Depositor address
        </label>
        <input id="aud-who" value={who} onChange={(e) => setWho(e.target.value)} placeholder="0x…" autoComplete="off" />
      </div>
      <div className="btnrow">
        {[0, 1].map((id) => (
          <button key={id} type="button" className="btn sm" aria-pressed={vaultId === id} onClick={() => setVaultId(id)}>
            {VAULTS[id].name}
          </button>
        ))}
        {!dec.permit && (
          <button type="button" className="btn sm" disabled={dec.granting} onClick={() => void dec.grant()}>
            Sign permit
          </button>
        )}
      </div>
      {target && (
        <p className="hint">
          {VAULTS[vaultId].name} position of {shortAddr(target)}:{" "}
          <b>{typeof dec.value === "bigint" ? amt(dec.value) : "decrypting…"}</b>
        </p>
      )}
    </section>
  );
}

const SHARE_DAYS = [1, 7, 30] as const;

/**
 * Holder side: give an auditor you choose read access to your gate positions
 * through Zama's ACL. It expires, it can be revoked, and it never lets them
 * move funds. The gate contract is not involved.
 */
function ShareAccess({ account }: { account: Address }) {
  const [who, setWho] = useState("");
  const [days, setDays] = useState<(typeof SHARE_DAYS)[number]>(7);
  const target = isAddress(who.trim()) ? (who.trim() as Address) : undefined;
  const self = !!target && target.toLowerCase() === account.toLowerCase();
  const status = useDelegationStatus({ contractAddress: target && !self ? GATE_ADDRESS : undefined, delegatorAddress: account, delegateAddress: target });
  const grant = useDelegateDecryption(GATE_ADDRESS);
  const revoke = useRevokeDelegation(GATE_ADDRESS);
  const a = useAction();
  const active = !!status.data?.isActive;
  const until = status.data && status.data.expiryTimestamp > 0n ? when(Number(status.data.expiryTimestamp)) : null;
  return (
    <section className="card fcard" aria-label="Share read access">
      <h3 className="ct">Share read access</h3>
      <p className="hint">
        Let an auditor or compliance provider read your positions in Lattice. Access ends on the date you pick, and you
        can revoke it sooner. It never lets them move funds. This uses Zama's ACL, so it covers your
        positions in Hestia and Ploutos. It does not cover {VENUS.name}.
      </p>
      <div className="f">
        <label className="lbl" htmlFor="share-who">
          Auditor address
        </label>
        <input id="share-who" value={who} onChange={(e) => setWho(e.target.value)} placeholder="0x…" autoComplete="off" />
      </div>
      {self && <p className="status err">That is your own wallet. You can already read your positions.</p>}
      {target && !self && (
        <p className="hint" data-testid="share-status">
          {status.isLoading ? "Checking access…" : active ? <>Access active until <b>{until}</b>.</> : "No active access for this address."}
        </p>
      )}
      <div className="btnrow">
        {SHARE_DAYS.map((d) => (
          <button key={d} type="button" className="btn sm" aria-pressed={days === d} onClick={() => setDays(d)}>
            {d === 1 ? "1 day" : `${d} days`}
          </button>
        ))}
      </div>
      <div className="btnrow">
        <button
          type="button"
          className="btn primary sm"
          disabled={!target || self || !!a.pending}
          onClick={() =>
            void a.run("Granting access in your wallet…", async () => {
              const r = await grant.mutateAsync({ delegateAddress: target!, expirationDate: new Date(Date.now() + days * 86_400_000) });
              await status.refetch();
              return <>Access granted for {days === 1 ? "1 day" : `${days} days`}. <TxLink hash={r.txHash} /></>;
            })
          }
        >
          {active ? "Change expiry" : "Grant access"}
        </button>
        {active && (
          <button
            type="button"
            className="btn sm"
            disabled={!!a.pending}
            onClick={() =>
              void a.run("Revoking access in your wallet…", async () => {
                const r = await retryWhile(() => revoke.mutateAsync({ delegateAddress: target! }), isNoDelegation);
                await status.refetch();
                return <>Access revoked. Their next read is refused. <TxLink hash={r.txHash} /></>;
              })
            }
          >
            Revoke
          </button>
        )}
      </div>
      <ActionStatus a={a} />
    </section>
  );
}

/** Auditor side: read a position someone shared with this wallet. */
function SharedRead() {
  const [who, setWho] = useState("");
  const [vaultId, setVaultId] = useState(0);
  const holder = isAddress(who.trim()) ? (who.trim() as Address) : undefined;
  const position = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "positionOf",
    args: holder ? [BigInt(vaultId), holder] : undefined,
    query: { enabled: !!holder },
  });
  const read = useDelegatedDecryptValues();
  const a = useAction();
  const handle = position.data as Hex | undefined;
  return (
    <section className="card fcard" aria-label="Read a shared position">
      <h3 className="ct">Read a position shared with you</h3>
      <p className="hint">For auditors. Works only while the holder's access for this wallet is active.</p>
      <div className="f">
        <label className="lbl" htmlFor="shared-who">
          Holder address
        </label>
        <input id="shared-who" value={who} onChange={(e) => setWho(e.target.value)} placeholder="0x…" autoComplete="off" />
      </div>
      <div className="btnrow">
        {VAULTS.map((v) => (
          <button key={v.id} type="button" className="btn sm" aria-pressed={vaultId === v.id} onClick={() => setVaultId(v.id)}>
            {v.name}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="btn sm"
        disabled={!holder || !handle || !!a.pending}
        onClick={() =>
          void a.run("Decrypting with shared access…", async () => {
            if (handle === ZERO_HANDLE) return `${shortAddr(holder!)} has no ${VAULTS[vaultId].name} position.`;
            const out = await retryWhile(
              () => read.mutateAsync({ encryptedInputs: [{ encryptedValue: handle!, contractAddress: GATE_ADDRESS }], delegatorAddress: holder! }),
              isNoDelegation,
              { tries: 3 },
            ).catch((e: unknown) => {
                const m = String((e as Error)?.message ?? e);
                if (isNoDelegation(e)) throw new Error(`Refused: ${shortAddr(holder!)} has not shared access with this wallet, or revoked it. If they shared it in the last minute, try again shortly.`);
                if (/expired|DelegationExpired/i.test(m)) throw new Error(`Refused: the access ${shortAddr(holder!)} shared with this wallet has expired.`);
                throw e;
              });
            return <>{VAULTS[vaultId].name} position of {shortAddr(holder!)}: <b>{amt(BigInt(out[handle!] as bigint))}</b></>;
          })
        }
      >
        Read position
      </button>
      <ActionStatus a={a} />
    </section>
  );
}

/** Dokime (vault 3) is the 2-minute proof vault from the recorded run, not in the catalogue. */
function vaultLabel(id: number): string {
  return VAULTS[id]?.name ?? (id === 2 ? "Hermes (retired)" : id === 3 ? "Dokime (proof vault)" : `Vault ${id}`);
}

export function LivePortfolio({
  go,
  open,
  openExit,
  goSample,
}: {
  go: (v: "vaults") => void;
  open: (id: number) => void;
  openExit: (id: number) => void;
  goSample?: () => void;
}) {
  // Reveal is scoped: one vault row, or all rows only via Show amounts.
  // Either way it reseals itself after 30 seconds.
  const [shownIds, setShownIds] = useState<ReadonlySet<number>>(new Set());
  const shown = shownIds.size > 0;
  useEffect(() => {
    if (!shown) return;
    const t = window.setTimeout(() => setShownIds(new Set()), 30_000);
    return () => window.clearTimeout(t);
  }, [shownIds, shown]);
  const { address, chainId, isConnected } = useConnection();
  const { switchChain } = useSwitchChain();
  const publicClient = usePublicClient();
  const [activity, setActivity] = useState<Activity[] | null>(null);
  const [ptab, setPtab] = useState<"active" | "past">("active");
  const [actErr, setActErr] = useState(false);
  const [local, setLocal] = useState<Receipt[]>([]);
  useEffect(() => {
    if (!address) return;
    const load = () => setLocal(readReceipts(localStorage, address));
    load();
    window.addEventListener("kal-receipt", load);
    return () => window.removeEventListener("kal-receipt", load);
  }, [address]);

  useEffect(() => {
    if (!address || !publicClient) return;
    let live = true;
    setActErr(false);
    (async () => {
      try {
        // Public BSC testnet RPCs often refuse or stall on event reads: give up after 20 s.
        const stall = new Promise<never>((_, no) => setTimeout(() => no(new Error("event read timed out")), 20_000));
        const [deps, exits] = await Promise.race([stall, Promise.all([
          publicClient.getLogs({
            address: GATE_ADDRESS,
            event: parseAbiItem("event Deposited(uint256 indexed vaultId, address indexed account)"),
            args: { account: address },
            fromBlock: GATE_DEPLOY_BLOCK,
            toBlock: "latest",
          }),
          publicClient.getLogs({
            address: GATE_ADDRESS,
            event: parseAbiItem("event Exited(uint256 indexed vaultId, address indexed account)"),
            args: { account: address },
            fromBlock: GATE_DEPLOY_BLOCK,
            toBlock: "latest",
          }),
        ])]);
        const rows: Activity[] = [
          ...deps.map((l) => ({ vaultId: Number(l.args.vaultId), what: "Deposit" as const, tx: l.transactionHash, block: l.blockNumber })),
          ...exits.map((l) => ({ vaultId: Number(l.args.vaultId), what: "Exit" as const, tx: l.transactionHash, block: l.blockNumber })),
        ].sort((a, b) => Number(b.block - a.block));
        if (live) setActivity(rows);
      } catch {
        // Public BSC testnet RPCs often refuse event reads. Say so, never "nothing yet".
        if (live) {
          setActErr(true);
          setActivity([]);
        }
      }
    })();
    return () => {
      live = false;
    };
  }, [address, publicClient]);

  if (!isConnected || !address)
    return (
      <div className="wrap stack">
        <section className="card fcard">
          <h3 className="ct">Your on-chain positions</h3>
          <ConnectBox goSample={goSample} />
        </section>
      </div>
    );
  if (chainId !== CHAIN.id)
    return (
      <div className="wrap stack">
        <section className="card fcard">
          <p className="st warn">Your wallet is on another network. Lattice runs on BNB Chain testnet.</p>
          <button type="button" className="btn primary" onClick={() => switchChain({ chainId: CHAIN.id })}>
            Switch to BNB Chain testnet
          </button>
        </section>
      </div>
    );

  const rows = mergeActivity(activity ?? [], local);
  const past = rows.filter((a) => a.what === "Exit");
  return (
    <div className="wrap stack">
      <div className="prow">
        <div className="seg small" role="group" aria-label="Positions">
          <button type="button" aria-pressed={ptab === "active"} onClick={() => setPtab("active")}>
            Active
          </button>
          <button type="button" aria-pressed={ptab === "past"} onClick={() => setPtab("past")}>
            Past
          </button>
        </div>
        <span className="hint">
          Gate <AddrLink address={GATE_ADDRESS} /> · {shortAddr(address)} ·{" "}
          <button
            type="button"
            className="linkish"
            onClick={() => setShownIds(shown ? new Set() : new Set(VAULTS.map((v) => v.id)))}
          >
            {shown ? "Hide amounts" : "Show amounts"}
          </button>
        </span>
      </div>
      {ptab === "active" ? (
        <>
          <section className="vlist" aria-label="Your vaults">
            {VAULTS.map((v) => (
              <LivePositionRow
                key={v.id}
                v={v}
                account={address}
                open={open}
                openExit={openExit}
                shown={shownIds.has(v.id)}
                reveal={() => setShownIds(new Set([v.id]))}
              />
            ))}
          </section>
          <section className="card empty">
            <h3>No position yet?</h3>
            <p>Open a vault, get test USDC, shield it, deposit. Amounts stay encrypted.</p>
            <button type="button" className="btn primary sm" onClick={() => go("vaults")}>
              Browse vaults
            </button>
          </section>
          <AuditorRead account={address} />
          <ShareAccess account={address} />
          <SharedRead />
        </>
      ) : actErr && past.length === 0 ? (
        <section className="card empty">
          <h3>Couldn't read past positions</h3>
          <p>
            The public RPC refused the event read. Your history is on BscScan: <AddrLink address={address} />
          </p>
        </section>
      ) : past.length === 0 ? (
        <section className="card empty">
          <h3>No past positions</h3>
          <p>Vaults you exit show here, from on-chain events.</p>
        </section>
      ) : (
        <section className="vlist">
          {past.map((a) => (
            <div key={a.tx} className="card pastrow">
              <b>{vaultLabel(a.vaultId)}</b> <span>{"block" in a ? `block ${String(a.block)}` : when(a.at)}</span>
              <p className="yes">
                Exited. <TxLink hash={a.tx} />
              </p>
            </div>
          ))}
        </section>
      )}
      <section className="card fcard" aria-label="Activity">
        <h3 className="ct">On-chain activity</h3>
        {activity === null && local.length === 0 ? (
          <p className="hint">Reading events…</p>
        ) : actErr && local.length === 0 ? (
          <p className="hint">
            Couldn't read events: the public RPC refused. See this wallet on BscScan: <AddrLink address={address} />
          </p>
        ) : rows.length === 0 ? (
          <p className="hint">Nothing yet for this wallet. Deposits and exits show here with BscScan links.</p>
        ) : (
          <div className="scroll">
            <table className="ptable stackm">
              <thead>
                <tr>
                  <th>Vault</th>
                  <th>What</th>
                  <th>Transaction</th>
                  <th>Seen by</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.tx}>
                    <td data-l="Vault">{vaultLabel(a.vaultId)}</td>
                    <td data-l="What">{a.what}</td>
                    <td data-l="Transaction">
                      <TxLink hash={a.tx} label={`${a.tx.slice(0, 10)}…`} />
                    </td>
                    <td data-l="Seen by">{"block" in a ? "Chain event" : "This browser"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="hint">
          {actErr && local.length > 0 && "The public RPC refused the event read, so this list is what this browser sent. Each row links to BscScan. "}
          Public refusals stop before your wallet sends anything. Encrypted refusals move 0 or refund, and only you can decrypt
          why. Amounts are never stored or shown here.
        </p>
      </section>
    </div>
  );
}
