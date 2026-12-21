import { createConfig as createWagmiConfig, fallback, http } from "wagmi";
import { injected } from "wagmi/connectors/injected";
import { bscTestnet } from "wagmi/chains";
import { createConfig as createZamaConfig } from "@zama-fhe/react-sdk/wagmi";
import { bscTestnet as fheBscTestnet } from "@zama-fhe/sdk/chains";
import { web } from "@zama-fhe/sdk/web";
import { isAddress, type Address } from "viem";

// BNB Smart Chain testnet (97), the only network Lattice targets.
// Zama Protocol went live here 15 Dec 2026; BSC mainnet is planned Q1 2027.
export const CHAIN = bscTestnet;
export const EXPLORER = "https://testnet.bscscan.com";

// Official Zama test tokens on chain 97 (verified on-chain 17 Dec 2026,
// both 6 decimals). cUSDCMock is the ERC-7984 confidential wrapper;
// USDCMock is its public ERC-20 underlying. Re-verify in
// zama-ai/protocol-registry before relying on these.
export const USDC_MOCK: Address = "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC";
export const CUSDC_MOCK: Address = "0xbD875FBC6048461f703691793049Da082CeF9e78";

// The payments contract deployment. Unset until contracts/ is deployed to BSC
// testnet, payroll/claim/prove panels say so honestly instead of faking it.
// Set VITE_LATTICE_VAULT_ADDRESS in app/.env (see app/.env.example).
const vaultEnv = import.meta.env.VITE_LATTICE_VAULT_ADDRESS as string | undefined;
export const VAULT_ADDRESS: Address | null =
  vaultEnv && isAddress(vaultEnv) ? vaultEnv : null;

// the vault contract, deployed on BSC testnet 20 Dec 2026
// (contracts/deployments/yield-gate.json). Public address, safe to ship;
// VITE_LATTICE_YIELD_GATE_ADDRESS overrides it for preview builds.
const gateEnv = import.meta.env.VITE_LATTICE_YIELD_GATE_ADDRESS as string | undefined;
export const GATE_ADDRESS: Address =
  gateEnv && isAddress(gateEnv) ? gateEnv : "0x4da3608311408e4662ad9843364a87bca9411b7e";
export const GATE_DEPLOY_BLOCK = 149651284n;

export const wagmiConfig = createWagmiConfig({
  chains: [CHAIN],
  connectors: [injected()],
  // Reads go to the same BNB Chain RPC Zama's SDK uses for chain 97, then
  // viem's default (data-seed-prebsc-1-s1:8545), which stopped answering
  // on 18 Dec 2026 and left balances and vault reads empty.
  transports: { [CHAIN.id]: fallback([http(fheBscTestnet.network), http()]) },
});

// The bscTestnet preset carries the Zama protocol addresses and the shared
// testnet relayer (https://relayer.testnet.zama.org, no API key needed).
export const zamaConfig = createZamaConfig({
  chains: [fheBscTestnet],
  wagmiConfig,
  relayers: { [fheBscTestnet.id]: web() },
});
