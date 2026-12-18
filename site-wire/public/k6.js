// Kalyptra: route each app call. The sample account stays on the built-in demo;
// a connected wallet goes to the real contracts on BSC testnet (loaded on first use).
(function () {
  var SAMPLE_ONLY = { agents: 1, saveAgent: 1, testAgent: 1 };
  var BY_ADDR = {
    publicBalance: 1, sealedHandle: 1, reveal: 1, wrap: 1, unwrap: 1, send: 1,
    createLink: 1, links: 1, revokeLink: 1, runPayroll: 1,
    createProof: 1, proofs: 1, revokeProof: 1, activity: 1
  };
  var realP = null;
  function real() {
    if (!realP) {
      realP = import(location.origin + "/k6/wire.js").then(function (m) { return m.real; });
      realP.catch(function () { realP = null; });
    }
    return realP;
  }
  function isLiveCode(c) { return typeof c === "string" && /^[A-Za-z0-9_-]{43}$/.test(c); }
  function isLiveProof(id) { return /^k\d+$/.test(String(id)); }
  window.__kalyptraWire = function (mock, sample) {
    var s = String(sample).toLowerCase();
    function isSample(a) { return !a || String(a).toLowerCase() === s; }
    function viaReal(name, args) { return real().then(function (r) { return r[name].apply(r, args); }); }
    return new Proxy(mock, {
      get: function (t, name) {
        var v = t[name];
        if (typeof v !== "function" || SAMPLE_ONLY[name]) return v;
        if (name === "peekLink") return function (code) { return isLiveCode(code) ? viaReal(name, arguments) : v.apply(t, arguments); };
        if (name === "checkProof") return function (id) { return isLiveProof(id) ? viaReal(name, arguments) : v.apply(t, arguments); };
        if (name === "claimLink") return function (a, code) { return isLiveCode(code) && !isSample(a) ? viaReal(name, arguments) : v.apply(t, arguments); };
        if (BY_ADDR[name]) return function (a) { return isSample(a) ? v.apply(t, arguments) : viaReal(name, arguments); };
        return v;
      }
    });
  };
})();
