// The checks on /judge/. Plain browser code: it reads BNB Chain testnet's public
// RPC and Sourcify, and sends nothing. A read that fails is shown as "Not
// checked", never as a pass. app/test/judge.test.ts keeps the hashes equal to
// contracts/deployments/*.json.
(() => {
  const RPC = "https://bsc-testnet.bnbchain.org";
  const TX = "https://testnet.bscscan.com/tx/";
  const ACL = "0x9adac873ae2f737af011f0778305cff0b220ac36";
  const VU = "0x93969f17d4c1c7b22000ea26d5c2766e0f616d90";
  const CU = "0x898da3ff667e6916ef181e5e670b47965ad01044";
  const CONTRACTS = [CU, "0x70332e53e0e1d8a88a2736bdcb3cdee1b291bc93", "0x3894136fe93c2a236a49efce66889c143b70b30c", "0x4c2a6ea4d2f6c5fcd0d0775856ef5d0b588584ec"];
  const DEPOSITS = CONTRACTS[2];
  const VENUS_MINT = "0xb4c03061fb5b7fed76389d5af8f2e0ddb09f8c70d1333abbb62582835e10accb";
  const VENUS_REDEEM = "0xbd5034ffbd47e4e72a94baa2cdb74c6fad73cb3bcdc13036b72ec8306f5a7646";
  const T = {
    venusSupply: "0xdc5443206863c5831c45e0e466cb1473d524da3e4bae0a776f97aa62e6ba83bf",
    wrap: "0x125b9dc2622aa6519c3a1a5bec4c3a741c57eb3e00ed3b181b02e01e16e9e914",
    batchA: "0x5b5d3b763942804f0f8b01392155d67940a1b6df723bb583e4c569d3d2afca21",
    batchB: "0xc97bac914572b4ebaaa94fe9fd81367ba3749a48e9ebc7d258fe2780d2bec6e4",
    batchSettle: "0xba97060030ade9337bc98c3727432be5f1582d8161b51f1a15d46aeaac3bc6de",
    exitSettle: "0x00ccfcdcaeed9111bee4ab72646120769417551b9a5ee9b67d26c858daafe2d3",
    paidA: "0xb5cfaafceb2526ede240d18dbe159c19a925b04ae82343a58808e2c9a37ff630",
    paidB: "0x299b307b79ed3daf6ae33825c148f81053a9e0a6c28938c01b42edb4a13e0cb2",
    grant: "0x30a79dbbd33942b357e4e3e2b5f705128daa9fda9415f7691dcf63b62b2dec20",
    revoke: "0x9cb9968849ed5c54cffd7bbae63d8a9a87530494f86b31ed9f4c27e57232ea5d",
  };

  let id = 0;
  async function post(method, params) {
    const r = await fetch(RPC, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }),
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) throw new Error("RPC answered " + r.status);
    return r.json();
  }
  async function rpc(method, params) {
    const j = await post(method, params);
    if (j.error || j.result == null) throw new Error(j.error ? j.error.message : "the RPC no longer has this record");
    return j.result;
  }
  const cache = new Map();
  function tx(hash) {
    if (!cache.has(hash)) {
      cache.set(hash, Promise.all([rpc("eth_getTransactionByHash", [hash]), rpc("eth_getTransactionReceipt", [hash])]).then(([t, r]) => ({ t, r })));
    }
    return cache.get(hash);
  }
  const worked = (x) => x.r.status === "0x1";
  const to = (x, a) => (x.t.to || "").toLowerCase() === a;
  // An amount with 6 decimals as the 8-byte value it would have in public data.
  const word = (units) => (BigInt(units) * 1000000n).toString(16).padStart(16, "0");
  const shows = (x, units) =>
    [x.t.input, ...x.r.logs.flatMap((l) => [l.data, ...l.topics])].some((h) => h.toLowerCase().includes(word(units)));

  const event = (x, topic) => x.r.logs.some((l) => l.address.toLowerCase() === VU && l.topics[0] === topic);

  // U itself has 18 decimals, so it appears as a 16-byte value.
  const shows18 = (x, units) => {
    const w = (BigInt(units) * 10n ** 18n).toString(16).padStart(32, "0");
    return [x.t.input, ...x.r.logs.flatMap((l) => [l.data, ...l.topics])].some((h) => h.toLowerCase().includes(w));
  };

  const CHECKS = [
    {
      name: "The four contracts are live and their source is public",
      hint: "Code on chain 97, and an exact match on Sourcify for each.",
      link: ["Sourcify", "https://sourcify.dev/server/v2/contract/97/" + DEPOSITS],
      async run() {
        const [chain, ...all] = await Promise.all([
          rpc("eth_chainId", []),
          ...CONTRACTS.map(async (a) => {
            const [code, src] = await Promise.all([
              rpc("eth_getCode", [a, "latest"]),
              fetch("https://sourcify.dev/server/v2/contract/97/" + a, { signal: AbortSignal.timeout(15000) }).then((r) => {
                if (!r.ok) throw new Error("Sourcify answered " + r.status);
                return r.json();
              }),
            ]);
            return code.length > 1000 && src.match === "exact_match";
          }),
        ]);
        const n = all.filter(Boolean).length;
        return [chain === "0x61" && n === CONTRACTS.length, n + " of " + CONTRACTS.length + " are an exact match"];
      },
    },
    {
      name: "Venus pays interest on this market now",
      hint: "Read from Venus's own contract.",
      link: ["Open Venus's market", "https://testnet.bscscan.com/address/" + VU],
      async run() {
        const perBlock = Number(BigInt(await rpc("eth_call", [{ to: VU, data: "0xae9d70b0" }, "latest"])));
        return [perBlock > 0, "About " + ((perBlock / 1e18) * (31536000 / 0.45) * 100).toFixed(2) + "% a year"];
      },
    },
    {
      name: "Straight into Venus, the amount is public",
      hint: "The control. The search below must be able to find an amount when there is one.",
      link: ["Open tx", TX + T.venusSupply],
      async run() {
        const x = await tx(T.venusSupply);
        const open = to(x, VU) && shows18(x, 250);
        return [worked(x) && open, open ? "Found 250 U in plain view" : "250 U not found"];
      },
    },
    {
      name: "Through Lattice, it is not",
      hint: "The same search on a real deposit of 250 U.",
      link: ["Open tx", TX + T.batchA],
      async run() {
        const x = await tx(T.batchA);
        const found = shows(x, 250) || shows18(x, 250);
        return [worked(x) && to(x, CU) && !found, found ? "250 found" : "Searched the call and " + x.r.logs.length + " logs. 250 is not there"];
      },
    },
    {
      name: "Two deposits, one public total",
      hint: "Two wallets put in 250 and 100. Venus should see 350 and nothing else.",
      link: ["Open tx", TX + T.batchSettle],
      async run() {
        const [a, b, s] = await Promise.all([tx(T.batchA), tx(T.batchB), tx(T.batchSettle)]);
        const minted = event(s, VENUS_MINT);
        const leak = [a, b, s].some((x) => [250, 100].some((n) => shows(x, n) || shows18(x, n)));
        return [worked(a) && worked(b) && worked(s) && minted && shows(s, 350) && !leak, (minted ? "Venus took the deposit" : "No Venus deposit") + (shows(s, 350) ? ". Found 350" : ". 350 not found") + (leak ? ", and a single amount leaked" : ", not 250 or 100")];
      },
    },
    {
      name: "Making money private is public",
      hint: "We say so in the app. The first step showed 300 U.",
      link: ["Open tx", TX + T.wrap],
      async run() {
        const x = await tx(T.wrap);
        return [worked(x) && to(x, CU) && shows18(x, 300), shows18(x, 300) ? "Found 300 U, as we warn" : "300 U not found"];
      },
    },
    {
      name: "Withdrawals came out of Venus and were paid",
      hint: "Venus paid out one total. Both wallets then collected their money.",
      link: ["Open tx", TX + T.exitSettle],
      async run() {
        const [s, a, b] = await Promise.all([tx(T.exitSettle), tx(T.paidA), tx(T.paidB)]);
        const paid = worked(a) && worked(b);
        return [worked(s) && event(s, VENUS_REDEEM) && paid, (event(s, VENUS_REDEEM) ? "Venus paid out" : "No Venus payout") + (paid ? ", and both wallets were paid" : ", and a payment failed")];
      },
    },
    {
      name: "A position was shared, then taken back",
      hint: "Both went to Zama's access contract, in that order.",
      link: ["Open tx", TX + T.revoke],
      async run() {
        const [g, r] = await Promise.all([tx(T.grant), tx(T.revoke)]);
        const order = BigInt(g.r.blockNumber) < BigInt(r.r.blockNumber);
        return [worked(g) && worked(r) && to(g, ACL) && to(r, ACL) && order, "Shared in block " + BigInt(g.r.blockNumber) + ", taken back in block " + BigInt(r.r.blockNumber)];
      },
    },
  ];

  const $ = (i) => document.getElementById(i);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };
  const rows = CHECKS.map((c) => {
    const li = el("li");
    const st = el("span", "st", "Not run");
    const mid = el("div");
    const note = el("small", "", c.hint);
    mid.append(el("b", "", c.name), note);
    const a = el("a", "", c.link[0]);
    a.href = c.link[1];
    a.target = "_blank";
    a.rel = "noreferrer";
    li.append(st, mid, a);
    $("list").append(li);
    return { st, note };
  });

  let report = "";
  $("run").addEventListener("click", async () => {
    const btn = $("run");
    btn.disabled = true;
    btn.textContent = "Checking";
    $("save").hidden = true;
    $("sum").textContent = "Reading BNB Chain testnet…";
    cache.clear();
    const out = await Promise.all(
      CHECKS.map(async (c, i) => {
        const { st, note } = rows[i];
        st.className = "st";
        st.textContent = "Reading";
        let word, cls, detail;
        try {
          const [ok, d] = await c.run();
          [word, cls, detail] = ok ? ["Passed", "ok", d] : ["Failed", "bad", d];
        } catch (e) {
          [word, cls, detail] = ["Not checked", "na", "Could not read it: " + ((e && e.message) || "no answer")];
        }
        st.className = "st " + cls;
        st.textContent = word;
        note.textContent = detail + ".";
        return { word, detail, c };
      }),
    );
    const n = (w) => out.filter((o) => o.word === w).length;
    const line = n("Passed") + " passed, " + n("Failed") + " failed, " + n("Not checked") + " not checked";
    const when = new Date().toISOString();
    $("sum").textContent = line + ".";
    report = ["Lattice: checks run in the browser", when, "RPC: " + RPC, "Contracts: " + CONTRACTS.join(", "), "", ...out.map((o) => "[" + o.word + "] " + o.c.name + "\n  " + o.detail + "\n  " + o.c.link[1]), "", line, "", "Not covered here: the decrypted values, which only the owner can read. The contracts are unaudited."].join("\n");
    $("save").hidden = false;
    btn.disabled = false;
    btn.textContent = "Run again";
  });
  $("save").addEventListener("click", () => {
    const a = el("a");
    a.href = URL.createObjectURL(new Blob([report], { type: "text/plain" }));
    a.download = "lattice-checks.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
})();
