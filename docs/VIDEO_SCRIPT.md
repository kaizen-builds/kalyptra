# Demo video script, 3 minutes

A silent, captioned Sample-mode walkthrough (61 s) is already in [video/lattice-walkthrough.mp4](video/lattice-walkthrough.mp4). This script is for the narrated version with a real wallet.

For the BNB Privacy Hackathon, Zama track. One story: a depositor earns in a vault on top of an existing market,
and nobody except readers they can see learns how much. Real BSC testnet, with BscScan open beside the app so the
missing amount is visible, not just claimed.

Record at 1080p. Use one wallet that already holds test BNB and shielded cUSDC, so faucet waits stay out of the cut.
Every claim below matches the app and the README: testnet, mock strategies, simulated APY, unaudited, the named
auditor is permanent, the shield amount is public.

| Time | Screen | Say |
|---|---|---|
| 0:00 to 0:15 | Landing hero: the two real deposits box, then "Confidential Yield Vaults." | "Lending and yield on a public chain has a problem: every deposit is a public number tied to your address. Lattice adds confidential vaults on top of the markets that already exist. The liquidity stays where it is. Your position is encrypted." |
| 0:15 to 0:35 | The two `tx` links in that box, opened on BscScan | "Two real deposits on BSC testnet. On the left, 100 USDT into Venus: the amount is in the transfer and in the Mint event. On the right, 500 cUSDC into a Lattice vault: a vault id, an address and encrypted handles. No 500 anywhere." |
| 0:35 to 0:55 | App, Vaults page. Point at Simulated APY, Mock strategy, Vault auditor | "Three vaults, with their terms on chain. Honest labels: on testnet the strategies are mocks, nothing is invested, and the APY is simulated from a reserve the curator funds. Each vault names its auditor up front. That auditor can always read positions in that vault, and you see who before you deposit." |
| 0:55 to 1:10 | Shield step in the app, then BscScan for the shield | "First I shield test USDC into cUSDC, Zama's confidential USDC. This step is public, like any token transfer, so the app tells you to shield a round number, not your exact deposit." |
| 1:10 to 1:40 | Hestia: Deposit, review sheet, wallet confirm, done. BscScan for the deposit | "Now the deposit. The amount is encrypted in my browser. The review shows the fee, the unlock time and exactly who can read it. On BscScan: my address, the vault, the time. The amount is a ciphertext." |
| 1:40 to 2:00 | Entry checks tab, then a deposit of 5 into Hestia in the sample account | "Entry rules on an encrypted amount can't revert, because a revert would tell everyone the amount was small. So under the minimum, the vault sends the whole amount straight back and keeps zero. Only I can decrypt why." |
| 2:00 to 2:20 | Portfolio: Reveal position | "My position stays sealed on screen until I reveal it. Decryption is a signed request to Zama's network, and only allowed readers get the number. The curator can't." |
| 2:20 to 2:40 | Portfolio: share read access with an auditor, then revoke; Evidence page grant and revoke transactions | "I can also give an auditor I pick read access that expires, and revoke it sooner. We ran this on testnet: the auditor read 500 cUSDC, the holder revoked, and the auditor's next read was refused." |
| 2:40 to 2:55 | Evidence page, Status tab | "Everything here is re-checkable. The contract is an exact Sourcify match, and one script re-reads every transaction with no keys. It is unaudited, and testnet only." |
| 2:55 to 3:00 | Landing, closing card | "Lattice. Confidential vaults on top of BNB Chain markets, built with Zama FHE." |

## Before recording

- [ ] Wallet on BSC testnet holds test BNB and some cUSDC. Hestia is open to all, so no approval is needed
- [ ] BscScan tabs open: the Venus supply tx `0xf2e4…2bb4`, the Lattice deposit tx `0x4b69…ea2e`, the vault contract
- [ ] Sample account open in a second tab for the under-minimum refusal
- [ ] No seed phrases, keys, emails or personal tabs on screen
- [ ] Final cut 3:00 or less, with captions
