// Proof: what ran on the real testnet, and what we have not tested.
import { RUN, SHARE } from "../lib/proof";
import { VENUS } from "../lib/venus";
import { AddrLink, TxLink } from "./Chain";
import { Head } from "./Position";
import { StaysPrivate } from "./Vault";

/** One claim: its code, and the command that re-checks it. */
function Check({ claim, code }: { claim: string; code: string }) {
  return (
    <p className="chk">
      <code>node evidence/verify.mjs {claim}</code>
      <a href={`${REPO}/${code}`} target="_blank" rel="noreferrer">Code</a>
    </p>
  );
}

const REPO = "https://github.com/kaizen-builds/lattice/blob/main";

export function ProofPage() {
  return (
    <>
      <Head title="Proof" sub="Real transactions on BNB Chain testnet. Open one and look for the amount." />
      <div className="wrap two">
        <div className="stack">
          <section className="card priv" aria-label="The run">
            <h2>Two wallets, one public number</h2>
            <p className="hint">{RUN.date}. Both amounts are ours to tell. The chain only shows the total.</p>
            <dl className="drows">
              <div><dt>{RUN.a.in} U straight into Venus</dt><dd><TxLink hash={RUN.plain} label={`${RUN.a.in} U, public`} /></dd></div>
              <div><dt>Wallet A put in {RUN.a.in} U</dt><dd><TxLink hash={RUN.a.join} label="amount hidden" /></dd></div>
              <div><dt>Wallet B put in {RUN.b.in} U</dt><dd><TxLink hash={RUN.b.join} label="amount hidden" /></dd></div>
              <div><dt>Venus received</dt><dd><TxLink hash={RUN.settle} label={`${RUN.total} U, public`} /></dd></div>
              <div><dt>A got back</dt><dd><TxLink hash={RUN.a.claim} label={`${RUN.a.out} U`} /></dd></div>
              <div><dt>B got back</dt><dd><TxLink hash={RUN.b.claim} label={`${RUN.b.out} U`} /></dd></div>
              <div><dt>B asked to read A's balance</dt><dd>Refused by Zama</dd></div>
            </dl>
            <Check claim="loop" code="contracts/contracts/venus/VenusBatcher.sol" />
          </section>
          <section className="card priv" aria-label="The sharing run">
            <h2>Shared, then taken back</h2>
            <p className="hint">{SHARE.date}. Three test wallets, on this vault.</p>
            <dl className="drows">
              <div><dt>Before sharing, the reader asks</dt><dd>Refused</dd></div>
              <div><dt>The owner shares</dt><dd><TxLink hash={SHARE.grant} label="open tx" /></dd></div>
              <div><dt>The reader asks again</dt><dd>Reads the same number the owner sees</dd></div>
              <div><dt>The owner takes it back</dt><dd><TxLink hash={SHARE.revoke} label="open tx" /></dd></div>
              <div><dt>The reader asks once more</dt><dd>Refused</dd></div>
            </dl>
            <Check claim="sharing" code="app/src/components/Position.tsx" />
          </section>
        </div>
        <div className="stack">
          <StaysPrivate />
          <section className="card vhow" aria-label="Not tested">
            <h2>What we have not tested</h2>
            <ul className="bul">
              <li>MetaMask or a phone wallet. Our runs used a test wallet in a real browser.</li>
              <li>More than two wallets in one group on the real chain.</li>
              <li>Venus refusing a deposit on the real chain. That path is only tested in our contract tests.</li>
              <li>Real money. There is no outside audit.</li>
            </ul>
          </section>
          <section className="card vhow" aria-label="Contracts">
            <h2>Contracts</h2>
            <dl className="drows">
              <div><dt>U, United Stables</dt><dd><AddrLink address={VENUS.asset} /></dd></div>
              <div><dt>Private U (cU)</dt><dd><AddrLink address={VENUS.cU} /></dd></div>
              <div><dt>Private vault share (cvU)</dt><dd><AddrLink address={VENUS.cvU} /></dd></div>
              <div><dt>Deposits</dt><dd><AddrLink address={VENUS.deposit} /></dd></div>
              <div><dt>Withdrawals</dt><dd><AddrLink address={VENUS.redeem} /></dd></div>
              <div><dt>Venus's U market (vU)</dt><dd><AddrLink address={VENUS.vToken} /></dd></div>
            </dl>
            <Check claim="contracts" code="contracts/contracts/venus" />
            <div className="btnrow">
              <a className="btn sm" href="/judge/">Check it live</a>
              <a className="btn sm" href={`${REPO}/docs/PROOF.md`} target="_blank" rel="noreferrer">Every transaction</a>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
