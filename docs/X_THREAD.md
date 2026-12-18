# X thread draft

Draft for the BNB Privacy Hackathon submission thread (Zama track). Fill in the bracketed links,
attach the demo video to post 1, tag @zama and @BNBCHAIN, and use
#ZamaDeveloperProgram. Keep every claim exactly as strong as the testnet
reality — no mainnet or audit language.

---

**1/** Your salary is nobody's business. 🧵

Kalyptra (κάλυπτρα, "veil") is encrypted USDC on BNB Smart Chain testnet,
built with Zama FHE for the BNB Privacy Hackathon.

Balances and amounts encrypted. Addresses and timing public. Stated
plainly, because that's the honest boundary.

Demo: [video] · App: https://kalyptra-app.vercel.app · Code: https://github.com/kaizen-builds/kalyptra

**2/** The loop, end to end on BSC testnet:

Mint test USDC → shield into cUSDC → private send → recipient decrypts →
payroll from CSV → expiring claim link → yes/no proof-of-funds → unshield.

No API, no backend, no employee database. Plaintext never leaves the
browser.

**3/** Why FHE and not just "private mode"?

Payroll breaks if amounts are public. So does a claim link, and so does
proving you hold ≥ X without showing the number.

Kalyptra computes on ciphertext: salaries, claim escrows and the
proof-of-funds comparison all happen under encryption.

**4/** The hard parts we handled instead of hand-waving:

• ERC-7984 transfers never revert on a short balance, they silently move 0 —
payroll lines pay in full or exactly zero, never a partial salary.
• Claim secrets are visible in the mempool — redemption is signed for the
claimant, so a copied secret is useless.
• Proof-of-funds locks the funds, so the yes can't be gamed a block later.

**5/** Who can decrypt what:

• Your balance: only you
• A salary: employer + that employee
• A claim amount: funder, then claimant
• Proof-of-funds: everyone sees one bit — yes or no
• Shield/unshield amounts, addresses, timing: public

Amount-privacy, not anonymity. We say so in the app.

**6/** Built on Zama's official cUSDCMock wrapper (ERC-7984) + one small
vault contract for payroll/claims/proofs. 18 FHEVM tests, CSV validation
tests, CI, architecture + confidentiality docs in the repo.

Testnet only, unaudited — mainnet when Zama lands on BSC mainnet.

Try the sample account (no wallet): [demo URL]

@zama @BNBCHAIN #ZamaDeveloperProgram
