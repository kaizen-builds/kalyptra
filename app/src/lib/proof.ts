// Transactions shown on the Proof page, all on BNB Chain testnet.
// app/test/proof.test.ts checks each one against contracts/deployments/*.json.
export const RUN = {
  date: "21 Dec 2026",
  a: { in: "250", out: "250.000033", join: "0x5b5d3b763942804f0f8b01392155d67940a1b6df723bb583e4c569d3d2afca21", claim: "0xb5cfaafceb2526ede240d18dbe159c19a925b04ae82343a58808e2c9a37ff630" },
  b: { in: "100", out: "100.000012", join: "0xc97bac914572b4ebaaa94fe9fd81367ba3749a48e9ebc7d258fe2780d2bec6e4", claim: "0x299b307b79ed3daf6ae33825c148f81053a9e0a6c28938c01b42edb4a13e0cb2" },
  plain: "0xdc5443206863c5831c45e0e466cb1473d524da3e4bae0a776f97aa62e6ba83bf",
  total: "350",
  settle: "0xba97060030ade9337bc98c3727432be5f1582d8161b51f1a15d46aeaac3bc6de",
} as const;

export const SHARE = {
  date: "22 Dec 2026",
  grant: "0x30a79dbbd33942b357e4e3e2b5f705128daa9fda9415f7691dcf63b62b2dec20",
  revoke: "0x9cb9968849ed5c54cffd7bbae63d8a9a87530494f86b31ed9f4c27e57232ea5d",
} as const;
