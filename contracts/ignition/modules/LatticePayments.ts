import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

// Official Zama cUSDCMock (ERC-7984 wrapper) on BSC testnet (97).
// Source: Zama launch post + protocol registry, verified on-chain
// 17 Dec 2026 (contract exists, 6 decimals). Re-verify in
// zama-ai/protocol-registry before deploying, this stack moves fast.
const CUSDC_MOCK_BSC_TESTNET = "0xbD875FBC6048461f703691793049Da082CeF9e78";

export default buildModule("LatticePaymentsModule", (m) => {
  const token = m.getParameter("token", CUSDC_MOCK_BSC_TESTNET);
  const latticePayments = m.contract("LatticePayments", [token]);

  return { latticePayments };
});
