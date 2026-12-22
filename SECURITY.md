# Security

Lattice is **unaudited, testnet-only** hackathon software. It custodies
free test tokens on BNB Smart Chain testnet. Do not use it with real funds, and
do not deploy it to any mainnet without an independent audit and a fresh
review of the then-current Zama FHEVM / ERC-7984 versions.

## Trust model in one paragraph

Amounts stay private as long as Zama's network does: no single party holds the decryption key, but enough of them
together could decrypt. Reading an amount also needs Zama's relayer to be up. Addresses, timing, each group's total and
the first step into private money are public. The money sits in Venus's market. The contracts have no owner, no pause and
no upgrade. Details: [docs/CONFIDENTIALITY.md](docs/CONFIDENTIALITY.md).

## Secrets

No private keys, seed phrases or API keys belong in this repo, in `.env`
files that get committed, or in issues/PRs. Deployer keys go in the
Hardhat keystore (`npx hardhat keystore set BSC_TESTNET_PRIVATE_KEY`).
The shared Zama testnet relayer needs no API key. `.gitignore` excludes
`.env*` except the documented examples.

## Reporting

Found a vulnerability in the contracts or the app? Please report it
privately to the maintainers (GitHub security advisory on this repo once
published) rather than opening a public issue with exploit details.
Include the contract address, transaction hash and a minimal reproduction
on BSC testnet if possible. Testnet funds are worthless, so please
don't "test" against other people's wallets.
