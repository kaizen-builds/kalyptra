
      // Each new page opens at the top, and the last transaction hash is kept for the Cash out receipt.
      (function () {
        var ps = history.pushState;
        history.pushState = function () {
          var before = location.pathname, r = ps.apply(this, arguments);
          if (location.pathname !== before) window.scrollTo(0, 0);
          return r;
        };
        function wrap(p) {
          if (!p || p._kw || typeof p.request !== "function") return;
          try {
            var req = p.request.bind(p);
            p.request = function (a) {
              var m = a && a.method, pr = req(a);
              if (m === "eth_sendTransaction" || m === "wallet_sendTransaction") {
                Promise.resolve(pr).then(function (h) {
                  if (typeof h === "string" && /^0x[0-9a-fA-F]{64}$/.test(h)) { window.__kTx = h; window.__kTxAt = Date.now(); }
                }, function () {});
              }
              return pr;
            };
            p._kw = 1;
          } catch (e) {}
        }
        wrap(window.ethereum);
        window.addEventListener("ethereum#initialized", function () { wrap(window.ethereum); });
        window.addEventListener("eip6963:announceProvider", function (e) { wrap(e.detail && e.detail.provider); });
      })();
    ;

      (function () {
        var ID = "14240546b8d36169d863533a85c43ff3";
        var base = location.origin + "/assets/";
        var main = base + "index-Ciie1IgV.js";
        function plain() {
          var s = document.createElement("script");
          s.type = "module"; s.crossOrigin = ""; s.src = main;
          document.head.appendChild(s);
        }
        var ok = window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports("importmap");
        if (!ok || !window.fetch || !window.Blob || !window.URL) { plain(); return; }
        fetch(main).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) {
          var p = 'Sk="".trim()';
          if (t.indexOf(p) < 0) throw 0;
          t = t.replace(p, 'Sk="' + ID + '".trim()');
          // Live wiring: a connected wallet uses the real contracts, the sample account stays a demo.
          var w1 = "xe=Xz,Nk=", w2 = "multiInjectedProviderDiscovery:!0}),tn=", w3 = '"Test build. Contract calls are simulated."';
          if (t.indexOf(w1) >= 0 && t.indexOf(w2) >= 0) {
            t = t.replace(w1, 'xe=window.__kalyptraWire?window.__kalyptraWire(Xz,"0x5A17c0dE5Ad0A7a2C4f1e8B9d3E6F0a1B2c3D4e5"):Xz,Nk=');
            t = t.replace(w2, "multiInjectedProviderDiscovery:!0}),__kz=(window.__kalyptraWagmi=Kz),tn=");
            t = t.replace(w3, '"Wallet mode: real encrypted transactions on BSC testnet."');
          }
          t = t.replace(/import\("\.\/([\w.-]+\.js)"\)/g, function (m, f) { return 'import("' + base + f + '")'; });
          var u = URL.createObjectURL(new Blob([t], { type: "text/javascript" }));
          var map = { imports: {} }; map.imports[main] = u;
          var im = document.createElement("script");
          im.type = "importmap"; im.textContent = JSON.stringify(map);
          document.head.appendChild(im);
          var s = document.createElement("script");
          s.type = "module"; s.textContent = 'import "' + main + '";';
          document.head.appendChild(s);
        }).catch(plain);
      })();
    
