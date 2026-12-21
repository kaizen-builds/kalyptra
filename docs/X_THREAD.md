# X thread draft

For the BNB Privacy Hackathon submission (Zama track). Attach the demo video to post 1. Every claim is as strong as
the testnet reality and no stronger: testnet, mock strategies, simulated APY, unaudited.

Posting is for the team to do. Swap the app link if the domain changes.

---

**1/** On a public chain, every deposit is a number anyone can look up, tied to your address.

Lattice adds confidential vaults on top of BNB Chain markets. The liquidity stays where it is. Your position is
encrypted with @zama FHE.

Live on BSC testnet: https://kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app

**2/** Two real deposits on BSC testnet:

Supply 100 USDT to Venus: "100" is in the transfer and in the Mint event.
Deposit 500 cUSDC into a Lattice vault: a vault id, an address and encrypted handles. No 500 anywhere.

Both transactions are linked on the site.

**3/** How it works:

1. Shield USDC into cUSDC, Zama's confidential USDC. This step is public.
2. Deposit. The amount is encrypted in your browser.
3. Exit after the lock. Nothing can block that exit, not even a paused vault.

**4/** The hard part: entry rules on an encrypted amount.

A revert would tell everyone your deposit was too small. So under the vault's minimum, the whole amount comes
straight back and the vault keeps 0. Whether it counted is stored for you alone to decrypt.

**5/** Who can read your position:

You. The vault's named auditor, shown before you deposit, permanent.
Anyone you share access with, until it expires or you revoke it.
Not the curator, not other depositors, not the public.

**6/** Honest labels: on testnet the strategies are mocks and nothing is invested. The APY is simulated from a reserve
the curator funds. The code is unaudited.

The contract is an exact Sourcify match, and one script re-reads every on-chain claim with no keys.

**7/** Built for the BNB Privacy Hackathon, Zama track. Mainnet route: Venus and Lista, once Zama's BNB Chain mainnet
is live.

Try it with no wallet: https://kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app/app/?sample=1
Code: https://github.com/kaizen-builds/lattice

@BNBCHAIN #ZamaDeveloperProgram
