// Real BSC testnet proof for the vault contract, generated from
// contracts/deployments/yield-gate.json (app/scripts/gate-live-run.mjs,
// fresh wallets, 21 Dec 2026). Every hash is a chain-97 transaction.
export const GATE_EVIDENCE = {
  date: "21 Dec 2026",
  curator: "0xcF5B17894160Dd4302ade1159dE75A3a3705EF9A",
  deployTx: "0x2b75d0634b9bad89708d64a499563bce2f9ab1eac3d57554020500a3b72c2467",
  vaults: [
    { name: "Hestia", createTx: "0x419cd7c403b531bc921c645024c8c75b5b85df7566da669383821c894c7fc98e", reserveTx: "0x33577f85cdfa1d38e6576e66e518e7d740294a87d185dbee5c3849c9adf8dcf9", reserveFunded: 500000000n },
    { name: "Ploutos", createTx: "0xf202c8efa52430e639df3f2cfe809cc7ea11894e9787c4b45875a08c2a984f56", reserveTx: "0x1863e9f2f8faa204270bd46a9589a1a93dfd2c3c14d7c7b4ad6de1bbfc1761f2", reserveFunded: 1000000000n },
    { name: "Hermes", createTx: "0xfbbb0fb16b22fb3256c2a4402c45b247440067f88fdc28b549a05944716f3563", reserveTx: "0x4ee804a92b258fa5f10f2cc00e26c04a5be5cc595e049fd6c411ec2cbbf2ddf0", reserveFunded: 1000000000n },
    { name: "Dokime", createTx: "0x69c49766a437a47ca7f5b8c1026cddc3c1310bf2f7db55995a8a3d6101513083", reserveTx: "0x2ca486b9986bce9596af33d690a4cdeb1c0005656de99cb44d43818d3ef9bcbe", reserveFunded: 100000000n },
  ],
  proof: [
    { step: "refusal-not-eligible", detail: "Stranger deposits into gated Ploutos: reverts NotEligible.", tx: "0x595b882330a364d2c5764cbc275cdadb1f5974c5ffb253246e553215144dfeb6" },
    { step: "deposit-under-minimum", detail: "5 cUSDC into Hestia (min 10): refunded in full, lastTicketOk decrypts false, position 0.", tx: "0x309371d0745b50307a569b67a1b0c753d3e5b157b2abd41b816c3e3173945e33" },
    { step: "deposit-hestia", detail: "500 cUSDC into Hestia: position decrypts 500, lastTicketOk true.", tx: "0x4b697e1def532aa5314e3b64394ac0365d088db3ff0e63ba462b6aac846fea2e" },
    { step: "deposit-ploutos", detail: "1,000 cUSDC into Ploutos: position decrypts 997.5 after the 0.25% entry fee.", tx: "0x77e49cb0a987da497367c13302ae3a13f91f54f11a569be99d4596d0a5bf11ee" },
    { step: "auditor-reads-hestia", detail: "Named auditor decrypts the fresh wallet's Hestia position: 500 cUSDC.", tx: "" },
    { step: "curator-reads-reserve", detail: "Curator decrypts the Hestia reserve: 500 cUSDC.", tx: "" },
    { step: "refusal-locked-exit", detail: "Exit Hestia before the 1-day lock: reverts Locked.", tx: "0x0c0bce858d80930f6640cdbcca4b8119bfd75e45a1176dd3197ff0c454d04825" },
    { step: "refusal-no-position", detail: "Exit Hermes with no position: reverts NoPosition.", tx: "0x37e34474dfd25593547749711e25886bfb7135efff96e036f249476ee9217932" },
    { step: "deposit-dokime", detail: "100 cUSDC into Dokime, the 2-minute-lock proof vault.", tx: "0xe56c1cb55762c786dd4d2f40b3959627494bce3021c3de167fab2a5cdde360d1" },
    { step: "exit-dokime", detail: "Exit Dokime after the lock: principal back, minus the 0.10% fee; two minutes of yield rounds to 0; position decrypts 0.", tx: "0x469d37aee991f1ed911ce87bb59eb4f128e0ac55d6e8a1138a429a26f15d3f77" },
  ],
} as const;

// The planned route, checked on testnet: plain USDT into Venus vUSDT and back,
// from a test wallet. Not connected to the gate. contracts/deployments/venus-testnet.json
export const VENUS_TESTNET = {
  date: "21 Dec 2026",
  vUSDT: "0xb7526572FFE56AB9D7489838Bf2E18e3323b441A",
  supplyTx: "0xf2e4de3adb093399b973057537a4fca39028b44509e3b1c6a7c1905e61222bb4",
  redeemTx: "0xe90045ebb7f78fca64b2c831d41622541e97a8330e89e33933201135a30abea5",
} as const;

// Shared access through Zama's ACL, script run 21 Dec 2026: grant, auditor
// reads 500 cUSDC, revoke, next read refused. contracts/deployments/delegation-testnet.json
export const DELEGATION = {
  grantTx: "0x57105b65c5780523b1e3a4ab75888f4a2c32e0376a7b08ffa63eb7e378c79bdf",
  revokeTx: "0xc4d3b5957fa7a4507a13e2e6e203aa69c365cf2166fc6ab186598fa5ed2e3d04",
} as const;
