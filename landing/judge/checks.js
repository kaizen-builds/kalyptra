// The checks on /judge/. Plain browser code: it reads BNB Chain testnet's public
// RPC and Sourcify, and sends nothing. A read that fails is shown as "Not
// checked", never as a pass. app/test/judge.test.ts keeps the hashes equal to
// contracts/deployments/*.json.
(() => {
  const RPC = "https://bsc-testnet.bnbchain.org";
  const TX = "https://testnet.bscscan.com/tx/";
  const GATE = "0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a";
  const ACL = "0x9adac873ae2f737af011f0778305cff0b220ac36";
  const VU = "0x93969f17d4c1c7b22000ea26d5c2766e0f616d90";
  const VENUS_MINT = "0xb4c03061fb5b7fed76389d5af8f2e0ddb09f8c70d1333abbb62582835e10accb";
  const NOT_ELIGIBLE = "0x6fc842cf";
  const T = {
    venusSupply: "0xf2e4de3adb093399b973057537a4fca39028b44509e3b1c6a7c1905e61222bb4",
    batchA: "0x5b5d3b763942804f0f8b01392155d67940a1b6df723bb583e4c569d3d2afca21",
    batchB: "0xc97bac914572b4ebaaa94fe9fd81367ba3749a48e9ebc7d258fe2780d2bec6e4",
    batchSettle: "0xba97060030ade9337bc98c3727432be5f1582d8161b51f1a15d46aeaac3bc6de",
    deposit: "0x4b697e1def532aa5314e3b64394ac0365d088db3ff0e63ba462b6aac846fea2e",
    stranger: "0x595b882330a364d2c5764cbc275cdadb1f5974c5ffb253246e553215144dfeb6",
    appShield: "0x746c818ab48291d53fb1a5e68beef664bfd55a49012acbd25e47516e94a70dab",
    appDeposit: "0x2a803124d1e7403a69a14f08282332642b6e8559b57b9bc1b0ac73c467900e8d",
    earlyExit: "0x0c0bce858d80930f6640cdbcca4b8119bfd75e45a1176dd3197ff0c454d04825",
    exit: "0x469d37aee991f1ed911ce87bb59eb4f128e0ac55d6e8a1138a429a26f15d3f77",
    grant: "0x57105b65c5780523b1e3a4ab75888f4a2c32e0376a7b08ffa63eb7e378c79bdf",
    revoke: "0xc4d3b5957fa7a4507a13e2e6e203aa69c365cf2166fc6ab186598fa5ed2e3d04",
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

  const CHECKS = [
    {
      name: "The contract is live and its source is public",
      hint: "Code on chain 97, and an exact match on Sourcify.",
      link: ["Sourcify", "https://sourcify.dev/server/v2/contract/97/" + GATE],
      async run() {
        const [chain, code, src] = await Promise.all([
          rpc("eth_chainId", []),
          rpc("eth_getCode", [GATE, "latest"]),
          fetch("https://sourcify.dev/server/v2/contract/97/" + GATE, { signal: AbortSignal.timeout(15000) }).then((r) => {
            if (!r.ok) throw new Error("Sourcify answered " + r.status);
            return r.json();
          }),
        ]);
        return [chain === "0x61" && code.length > 1000 && src.match === "exact_match", "Sourcify says: " + src.match];
      },
    },
    {
      name: "On Venus, the amount is public",
      hint: "The control. The search below must be able to find an amount when there is one.",
      link: ["Open tx", TX + T.venusSupply],
      async run() {
        const x = await tx(T.venusSupply);
        return [worked(x) && shows(x, 100), shows(x, 100) ? "Found 100 USDT in plain view" : "100 USDT not found"];
      },
    },
    {
      name: "On Lattice, it is not",
      hint: "The same search on a 500 cUSDC deposit into Hestia.",
      link: ["Open tx", TX + T.deposit],
      async run() {
        const x = await tx(T.deposit);
        return [worked(x) && to(x, GATE) && !shows(x, 500), shows(x, 500) ? "500 found" : "Searched the calldata and " + x.r.logs.length + " logs. 500 is not there"];
      },
    },
    {
      name: "The same holds for a deposit made in the app",
      hint: "50 is public when the wallet shields it, then hidden when it is deposited.",
      link: ["Open tx", TX + T.appDeposit],
      async run() {
        const [s, d] = await Promise.all([tx(T.appShield), tx(T.appDeposit)]);
        return [worked(s) && worked(d) && to(d, GATE) && shows(s, 50) && !shows(d, 50), (shows(s, 50) ? "Found in the shield" : "Not found in the shield") + (shows(d, 50) ? ", found in the deposit" : ", not in the deposit")];
      },
    },
    {
      name: "Real money market, one public total",
      hint: "Two wallets put 250 and 100 test U into one batch. Venus should see 350 and nothing else.",
      link: ["Open tx", TX + T.batchSettle],
      async run() {
        const [a, b, s] = await Promise.all([tx(T.batchA), tx(T.batchB), tx(T.batchSettle)]);
        const minted = s.r.logs.some((l) => l.address.toLowerCase() === VU && l.topics[0] === VENUS_MINT);
        const leak = [a, b, s].some((x) => shows(x, 250) || shows(x, 100));
        return [worked(a) && worked(b) && worked(s) && minted && shows(s, 350) && !leak, (minted ? "Venus took the deposit" : "No Venus deposit") + (shows(s, 350) ? ". Found 350" : ". 350 not found") + (leak ? ", and a single amount leaked" : ", not 250 or 100")];
      },
    },
    {
      name: "A stranger is refused, then and now",
      hint: "A wallet not on Ploutos's list. The recorded try failed, and we replay it now.",
      link: ["Open tx", TX + T.stranger],
      async run() {
        const x = await tx(T.stranger);
        const j = await post("eth_call", [{ from: x.t.from, to: x.t.to, data: x.t.input }, "latest"]);
        if (!j.error) return [false, "The replay was not refused"];
        const named = JSON.stringify(j.error).toLowerCase().includes(NOT_ELIGIBLE);
        if (!named && !/revert/i.test(j.error.message || "")) throw new Error(j.error.message || "the RPC did not replay it");
        return [x.r.status === "0x0" && named, named ? "Refused again just now: NotEligible" : "Refused, but not as NotEligible"];
      },
    },
    {
      name: "The lock holds, and it ends",
      hint: "An exit one minute into a 1-day lock fails. An exit after a 2-minute lock pays out.",
      link: ["Open the exit", TX + T.exit],
      async run() {
        const [a, b] = await Promise.all([tx(T.earlyExit), tx(T.exit)]);
        return [a.r.status === "0x0" && worked(b) && to(a, GATE) && to(b, GATE), (worked(a) ? "Early exit went through" : "Early exit refused") + (worked(b) ? ", later exit paid" : ", later exit failed")];
      },
    },
    {
      name: "Read access was given, then taken back",
      hint: "Both went to Zama's access contract, in that order.",
      link: ["Open the revoke", TX + T.revoke],
      async run() {
        const [g, r] = await Promise.all([tx(T.grant), tx(T.revoke)]);
        const order = BigInt(g.r.blockNumber) < BigInt(r.r.blockNumber);
        return [worked(g) && worked(r) && to(g, ACL) && to(r, ACL) && order, "Granted in block " + BigInt(g.r.blockNumber) + ", revoked in block " + BigInt(r.r.blockNumber)];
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
    report = ["Lattice: checks run in the browser", when, "RPC: " + RPC, "Contract: " + GATE, "", ...out.map((o) => "[" + o.word + "] " + o.c.name + "\n  " + o.detail + "\n  " + o.c.link[1]), "", line, "", "Not covered here: every strategy but the Venus one is a mock with a simulated APY, and the contracts are unaudited."].join("\n");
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
