# 3-minute demo video script

Target: Zama track judges, BNB Privacy Hackathon. One continuous story, real BSC testnet, explorer
shown next to the app so ciphertext is visible, not just claimed. Record
at 1080p, wallet pre-funded with tBNB, two browser profiles (employer /
employee) ready. Keep cuts tight; FHE round trips take seconds — narrate
over them, don't speed-ramp amounts into illegibility.

| Time | Screen | Say |
|---|---|---|
| 0:00–0:20 | Landing page, Discobolus art | "Kalyptra — κάλυπτρα, veil. Encrypted USDC on BNB Chain with Zama FHE. If payment amounts were public, payroll would publish everyone's salary. So they aren't." |
| 0:20–0:40 | Sample account, 30-second click-through | "No wallet needed to see the loop: balance, send, payroll, claim, prove. Sample mode is labelled — now the real thing on BSC testnet." |
| 0:40–1:05 | Live: connect, mint USDCMock, shield, reveal balance | "Mint test USDC — public. Shield it — now the balance is a ciphertext. Only my wallet can decrypt it, with a signed permit." Show BscScan: wrap amount public, balance handle opaque. |
| 1:05–1:30 | Private send to second wallet; recipient reveals | "Send 120. The explorer shows both addresses and no amount. The recipient decrypts their new balance — they're the only ones who can." |
| 1:30–2:05 | Payroll: fund vault, paste CSV, run; employee profile reveals | "Payroll from a CSV. Salaries are encrypted in the browser, the file never uploads. The chain sees the roster and timing — never a salary. Underfunded lines pay exactly zero, never a silent partial." |
| 2:05–2:30 | Claim link: create, open in fresh profile, redeem | "An expiring claim link. Secret lives in the link fragment; redemption is signed for the claimant, so copying it from the mempool gets an attacker nothing." |
| 2:30–2:50 | Proof-of-funds: create proof, reveal YES on-chain | "Prove I hold at least 1,000 — revealing only yes. The comparison runs under FHE, funds lock until expiry, and the bit is verified on-chain with KMS signatures." |
| 2:50–3:00 | Who-can-decrypt table | "Amounts encrypted, graph public, entry and exit public — stated plainly. Kalyptra: private USDC that works end to end on BSC testnet." |

Checklist before recording:

- [ ] Vault deployed, address in app env + README + deployments JSON
- [ ] Both wallets funded with tBNB; employer wallet holds shielded cUSDC
- [ ] BscScan tabs pre-opened (cUSDCMock, vault)
- [ ] Claim link recipient profile logged out of employer wallet
- [ ] No real keys, seed phrases or personal tabs visible
- [ ] Final export ≤ 3:00, captions burned or uploaded
