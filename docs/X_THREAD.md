# X thread draft

For the BNB Privacy Hackathon submission (Zama track). Attach the demo video to post 1. Every claim is as strong as
the testnet reality and no stronger: testnet, mock strategies, simulated APY, unaudited.

Posting is for the team to do. Swap the app link if the domain changes.

---

**1/** On a public chain, every deposit is a number anyone can look up, tied to your address.

Lattice is confidential yield vaults, built to sit on top of BNB Chain markets. Your position is encrypted with
@zama FHE.

Live on BSC testnet: https://lattice-vaults.vercel.app

**2/** Two real deposits on BSC testnet:

Supply 100 USDT to Venus: "100" is in the transfer and in the Mint event.
Deposit 500 cUSDC into a Lattice vault: a vault id, an address and encrypted handles. No 500 anywhere.

Both transactions are linked on the site.

Then we put Lattice on top of Venus. Two wallets joined one batch with 250 and 100 U. The chain shows one number: 350.
Each got their money back with interest.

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

**6/** Honest labels: one vault earns from Venus's testnet market, on test tokens. The other three are mocks with a
simulated APY from a reserve the curator funds. The code is unaudited.

The contracts are exact Sourcify matches, and one script re-reads every on-chain claim with no keys.

**7/** Built for the BNB Privacy Hackathon, Zama track. Mainnet route: Venus and Lista, once Zama's BNB Chain mainnet
is live.

Try it with no wallet: https://lattice-vaults.vercel.app/app/?sample=1
Code: https://github.com/kaizen-builds/lattice

@BNBCHAIN #ZamaDeveloperProgram
