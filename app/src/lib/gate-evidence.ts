// Real BSC testnet proof for the vault contract, generated from
// contracts/deployments/yield-gate.json (app/scripts/gate-live-run.mjs,
// fresh wallets, 20 Dec 2026). Every hash is a chain-97 transaction.
export const GATE_EVIDENCE = {
  date: "20 Dec 2026",
  curator: "0xcF5B17894160Dd4302ade1159dE75A3a3705EF9A",
  deployTx: "0x56e64d5b56812f966557af1a3060ba8268ff2296ecfa87867bc885e29a42956a",
  vaults: [
    { name: "Hestia", createTx: "0xd5adc8b47046085796683a436b3f2e6236b294234fc31a9d46bc19a1688cdd82", reserveTx: "0x56e58008f6d879cf8b8aed15563df91cde7e9f1be72d1292903718db4c7ab292", reserveFunded: 500000000n },
    { name: "Ploutos", createTx: "0x0de488697f0167ee020bbaa3273a6d4b8802b4fa5d83db111a4403aa06978b46", reserveTx: "0xf0344caef5caa5d7e645e4172c0a49bae0b98b4429eecdd91aeb19cbbcb07ff7", reserveFunded: 1000000000n },
    { name: "Hermes", createTx: "0xa7e3149b8ebb8e7093378c96503cba8effe50b481473cc499d363ade82aa1f75", reserveTx: "0xf03fef9b758ba3393c2e3bfc87562ca7b3f46997a5055ab29d960ee7965ba970", reserveFunded: 1000000000n },
    { name: "Dokime", createTx: "0x2e86f92c188733bebd5a9b2c57fac10c3cbef01c0fc055b2f71756630b65d534", reserveTx: "0x3ee6a5928959450dc6960d4068bba58c8c450c78add1513366c77cf410425f3b", reserveFunded: 100000000n },
  ],
  proof: [
    { step: "refusal-not-eligible", detail: "Stranger deposits into gated Ploutos: reverts NotEligible.", tx: "0xbe51adac03ac03ef4a524d3e6e3aedcb25bec681116bbd16f94a42f325c5dc00" },
    { step: "deposit-under-minimum", detail: "5 cUSDC into Hestia (min 10): refunded in full, lastTicketOk decrypts false, position 0.", tx: "0x0b8f2092b7453c1e3d03120814362c0a0d6f3dcb6eb646f9669d69ab4d3e5a6c" },
    { step: "deposit-hestia", detail: "500 cUSDC into Hestia: position decrypts 500, lastTicketOk true.", tx: "0xee85880484fdeec13278dcba2177794e512869bb589d77001f57925925328450" },
    { step: "deposit-ploutos", detail: "1,000 cUSDC into Ploutos: position decrypts 997.5 after the 0.25% entry fee.", tx: "0xd8387ca9646cca89482c13d303a4cb10ed268824f95881171840f45fa71714d7" },
    { step: "auditor-reads-hestia", detail: "Named auditor decrypts the fresh wallet's Hestia position: 500 cUSDC.", tx: "" },
    { step: "curator-reads-reserve", detail: "Curator decrypts the Hestia reserve: 500 cUSDC.", tx: "" },
    { step: "refusal-locked-exit", detail: "Exit Hestia before the 1-day lock: reverts Locked.", tx: "0x36743de789288d473ba8bb2bddc1f385840df1c0b2166277aacd9b4c698b9584" },
    { step: "refusal-no-position", detail: "Exit Hermes with no position: reverts NoPosition.", tx: "0xaa80dbce708810f43cc612077fd8c15667f5565360e11a50e290ee49d56ad9ad" },
    { step: "deposit-dokime", detail: "100 cUSDC into Dokime, the 2-minute-lock proof vault.", tx: "0x64be6b8e6ffdc3c5388645d12e8e17bcaafe4cf29efd060459bc1b7a4e68f8f6" },
    { step: "exit-dokime", detail: "Exit Dokime after the lock: principal back minus the 0.10% fee (2 minutes of simulated yield rounds to 0), position decrypts 0.", tx: "0xc2270c65bbe171a2b2a8d2271a3136602fdd5ecc5960bed1d8d21fa0973a72de" },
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
// reads 170 cUSDC, revoke, next read refused. contracts/deployments/delegation-testnet.json
export const DELEGATION = {
  grantTx: "0x47a04c5f1a451107616b000b0734002223762fa10472266680c65d1c725a51b0",
  revokeTx: "0xf214e93b73356d842b2ca7e5d41c9ef28be909491efa60440d421e781e443c7d",
} as const;
