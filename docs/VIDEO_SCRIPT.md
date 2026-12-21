# Demo video script, 3 minutes

A silent, captioned Sample-mode walkthrough (61 s) is already in [video/lattice-walkthrough.mp4](video/lattice-walkthrough.mp4). This script is for the narrated version with a real wallet.

For the BNB Privacy Hackathon, Zama track. One story: a depositor puts money in a vault built to sit on top of existing markets,
and nobody except readers they can see learns how much. Real BSC testnet, with BscScan open beside the app so the
missing amount is visible, not just claimed.

Record at 1080p. Use one wallet that already holds test BNB and shielded cUSDC, so faucet waits stay out of the cut.
Every claim below matches the app and the README: testnet, one real Venus vault, mock strategies and simulated APY in the rest, unaudited, the named
auditor is permanent, the shield amount is public.

| Time | Screen | Say |
|---|---|---|
| 0:00 to 0:15 | Landing hero: the two real deposits box, then "Confidential Yield Vaults." | "Lending and yield on a public chain has a problem: every deposit is a public number tied to your address. Lattice is a vault layer built to sit on top of the markets that already exist, with your position encrypted. One vault already earns from Venus on testnet." |
| 0:15 to 0:35 | The two `tx` links in that box, opened on BscScan | "Two real deposits on BSC testnet. On the left, 100 USDT into Venus: the amount is in the transfer and in the Mint event. On the right, 500 cUSDC into a Lattice vault: a vault id, an address and encrypted handles. No 500 anywhere." |
| 0:35 to 0:55 | App, Vaults page. Point at Simulated APY, Mock strategy, Vault auditor | "Four vaults. Aphrodite earns Venus's real testnet rate: deposits go in as one batch, so the chain shows only the total. The other three are labelled mocks with a simulated APY. Each vault names its auditor up front. That auditor can always read positions in that vault, and you see who before you deposit." |
| 0:55 to 1:10 | Shield step in the app, then BscScan for the shield | "First I shield test USDC into cUSDC, Zama's confidential USDC. This step is public, like any token transfer, so the app tells you to shield a round number, not your exact deposit." |
| 1:10 to 1:40 | Hestia: Deposit, review sheet, wallet confirm, done. BscScan for the deposit | "Now the deposit. The amount is encrypted in my browser. The review shows the fee, the unlock time and exactly who can read it. On BscScan: my address, the vault, the time. The amount is a ciphertext." |
| 1:40 to 2:00 | Type 5 into the Hestia deposit box: the app stops you. Then BscScan for the under-minimum deposit `0x3093…5e33` | "Entry rules on an encrypted amount can't revert, because a revert would tell everyone the amount was small. So the app stops you before you send, and if a small deposit reaches the contract anyway, like this one, the vault sends all of it straight back. Only the depositor can decrypt why." |
| 2:00 to 2:20 | Portfolio: Reveal position | "My position stays sealed on screen until I reveal it. Decryption is a signed request to Zama's network, and only allowed readers get the number. The curator can't." |
| 2:20 to 2:40 | Portfolio: share read access with an auditor, then revoke; Evidence page grant and revoke transactions | "I can also give an auditor I pick read access that expires, and revoke it sooner. We ran this on testnet: the auditor read 500 cUSDC, the holder revoked, and the auditor's next read was refused." |
| 2:40 to 2:55 | Evidence page, Status tab | "Everything here is re-checkable. The contract is an exact Sourcify match, and one script re-reads every transaction with no keys. It is unaudited, and testnet only." |
| 2:55 to 3:00 | Landing, closing card | "Lattice. Confidential yield vaults for BNB Chain, built with Zama FHE." |

## Before recording

- [ ] Wallet on BSC testnet holds test BNB and some cUSDC. Hestia is open to all, so no approval is needed
- [ ] BscScan tabs open: the Venus supply tx `0xf2e4…2bb4`, the Lattice deposit tx `0x4b69…ea2e`, the vault contract
- [ ] BscScan tab open on the under-minimum deposit `0x309371d0745b50307a569b67a1b0c753d3e5b157b2abd41b816c3e3173945e33`
- [ ] No seed phrases, keys, emails or personal tabs on screen
- [ ] Final cut 3:00 or less, with captions
