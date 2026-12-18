# Security

Kalyptra is **unaudited, testnet-only** hackathon software. It custodies
mock tokens on BNB Smart Chain testnet. Do not use it with real funds, and
do not deploy it to any mainnet without an independent audit and a fresh
review of the then-current Zama FHEVM / ERC-7984 versions.

## Trust model in one paragraph

Amount confidentiality rests on Zama's threshold KMS and coprocessors (no
single party holds the FHE secret key; a threshold collusion breaks it)
and on relayer availability for decryption. Addresses, timing, payroll
roster, claim existence and shield/unshield amounts are public. ERC-7984
operator grants are unlimited-amount until expiry — Kalyptra requests
10-minute windows, but during a window a compromised vault could move a
wallet's full cUSDC balance. Claim links are bearer instruments unless
bound. ACL grants and publicly-decryptable proof bits are permanent.
The official cUSDC wrapper is owned and upgradeable by its issuer, who can
pause it, block addresses and add observers able to decrypt wrapper-held
balances and amounts (see docs/CONFIDENTIALITY.md, "Token owner powers").
Details: [docs/CONFIDENTIALITY.md](docs/CONFIDENTIALITY.md) and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#threat-model-and-key-trust).

## Secrets

No private keys, seed phrases or API keys belong in this repo, in `.env`
files that get committed, or in issues/PRs. Deployer keys go in the
Hardhat keystore (`npx hardhat keystore set BSC_TESTNET_PRIVATE_KEY`).
The shared Zama testnet relayer needs no API key. `.gitignore` excludes
`.env*` except the documented examples.

## Reporting

Found a vulnerability in the vault contract or app? Please report it
privately to the maintainers (GitHub security advisory on this repo once
published) rather than opening a public issue with exploit details.
Include the contract address, transaction hash and a minimal reproduction
on BSC testnet if possible. Testnet mock funds are worthless, so please
don't "test" against other people's wallets or operator grants.
