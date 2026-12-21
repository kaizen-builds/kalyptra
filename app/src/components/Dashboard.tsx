// First page of the app: what Lattice is doing now, what stays hidden, and
// how to start. Every number here is read from the vault contract.
import { EXPLORER, GATE_ADDRESS } from "../lib/config";
import { VAULTS, lockLabel, pct } from "../lib/vaults";
import { VENUS } from "../lib/venus";
import { useGateVaults } from "./LiveGate";
import { useVenusMarket } from "./Venus";

function Lock() {
  return (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5" y="11" width="14" height="9" rx="2.5" />
      <path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3" />
    </svg>
  );
}

export function Dashboard({ sample, goSample }: { sample: boolean; goSample: () => void }) {
  const vaults = useGateVaults();
  const venus = useVenusMarket();
  const loaded = vaults.every((x) => x !== null);
  // The contract counts a wallet once per vault and never counts down on exit.
  const joined = vaults.reduce((n, x) => n + (x?.depositors ?? 0), 0);
  return (
    <div className="wrap dash">
      <section className="phead">
        <h1>Dashboard</h1>
        <p>Confidential vaults on BNB Chain. Your amounts stay encrypted, even while you earn.</p>
        <span className="pillnote">
          <Lock /> Amounts encrypted with Zama FHE
        </span>
      </section>

      <section className="stats" aria-label="Lattice now">
        <div className="card stat">
          <span className="k">Total deposited</span>
          <b className="hid" aria-label="Hidden">••••••</b>
          <small>Encrypted. Only {VENUS.name}'s batch totals are public.</small>
        </div>
        <div className="card stat">
          <span className="k">Vaults</span>
          <b>{VAULTS.length + 1}</b>
          <small>
            {VAULTS.filter((v) => !v.gated).length + 1} open to all, {VAULTS.filter((v) => v.gated).length} for approved wallets
          </small>
        </div>
        <div className="card stat">
          <span className="k">Wallets joined, all time</span>
          <b data-testid="joined">{loaded ? joined : "…"}</b>
          <small>{loaded ? `Read live from the contract, once per vault, without ${VENUS.name}.` : "Reading the contract"}</small>
        </div>
        <div className="card stat">
          <span className="k">Contract</span>
          <b className="live"><i aria-hidden="true" />Testnet</b>
          <small>
            <a href={`${EXPLORER}/address/${GATE_ADDRESS}`} target="_blank" rel="noreferrer">
              View on BscScan
            </a>
          </small>
        </div>
      </section>

      <div className="dash-2">
        <section className="dark">
          <span className="pillnote on-dark">
            <Lock /> Encrypted on-chain
          </span>
          <h2>Your balance is your business.</h2>
          <p>
            Anyone can see that you deposited, and when. <b>Nobody can look up how much.</b> Only you, a vault's named auditor
            and people you share access with can read the amount.
          </p>
          <div className="dark-a">
            <a className="btn go" href="#/vaults">Explore vaults</a>
            <a className="btn ghost" href="#/evidence">Who can read what</a>
          </div>
          <svg className="dark-m" viewBox="0 0 64 64" aria-hidden="true">
            <path d="M35.3 12.4A7.9 7.9 0 0 1 41.8 0h16.5a6.2 6.2 0 0 1 4.9 10.1L48.4 28.9a1 1 0 0 1-1.6 0zM12.4 28.8A7.9 7.9 0 0 1 0 22.3V5.9A6.2 6.2 0 0 1 10.1 1l18.8 14.8a1 1 0 0 1 0 1.6zM28.8 51.8a7.9 7.9 0 0 1-6.5 12.3H5.9A6.2 6.2 0 0 1 1 54l14.8-18.8a1 1 0 0 1 1.6 0zM51.8 35.3a7.9 7.9 0 0 1 12.3 6.5v16.5A6.2 6.2 0 0 1 54 63.2L35.2 48.4a1 1 0 0 1 0-1.6z" />
          </svg>
        </section>

        <section className="card steps">
          <h2>Get started in 3 steps</h2>
          <ol>
            <li>
              <a href="#/vault/hestia">
                <b>Get test cUSDC</b>
                <small>Mint it free and make it private, inside any vault</small>
              </a>
            </li>
            <li>
              <a href="#/vaults">
                <b>Pick a vault</b>
                <small>Check the APY, lock and who can read</small>
              </a>
            </li>
            <li>
              <a href="#/portfolio">
                <b>Track and exit</b>
                <small>Reveal your position, share it or withdraw</small>
              </a>
            </li>
          </ol>
          {!sample && (
            <button type="button" className="btn" onClick={goSample}>
              Try it without a wallet
            </button>
          )}
        </section>
      </div>

      <section className="card dlist" aria-label="Vaults at a glance">
        <div className="dlist-h">
          <h2>Vaults</h2>
          <a href="#/vaults">See all</a>
        </div>
        <a className="drow" href={`#/vault/${VENUS.name.toLowerCase()}`}>
          <span className="n">
            <b>{VENUS.name}</b>
            <small>Real interest from Venus's testnet</small>
          </span>
          <span className="l">No lock</span>
          <span className="a">
            <b>{venus.apy}</b>
            <small>Venus supply APY</small>
          </span>
        </a>
        {VAULTS.map((v) => (
          <a key={v.id} className="drow" href={`#/vault/${v.name.toLowerCase()}`}>
            <span className="n">
              <b>{v.name}</b>
              <small>{v.gated ? "Approved wallets only" : "Open to all"}</small>
            </span>
            <span className="l">{lockLabel(v.lockSeconds)} lock</span>
            <span className="a">
              <b>{pct(v.apyBps)}</b>
              <small>Simulated APY</small>
            </span>
          </a>
        ))}
        <p className="hint">{VENUS.name} supplies Venus's testnet market. The other strategies are mocks: nothing is invested, and their APY is paid from a reserve the curator funds.</p>
      </section>
    </div>
  );
}
