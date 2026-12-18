document.documentElement.classList.add("js");
(function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var HEX = "0123456789abcdef";

  function handle(seed) {
    var s = "0x", n = seed * 9301 + 49297;
    for (var i = 0; i < 6; i++) { n = (n * 9301 + 49297) % 233280; s += HEX[n % 16]; }
    s += "…";
    for (var j = 0; j < 4; j++) { n = (n * 9301 + 49297) % 233280; s += HEX[n % 16]; }
    return s;
  }

  // What each viewer can read. o = open, s = shut (ciphertext), p = partial.
  var C = function (seed) { return ["s", handle(seed), "encrypted"]; };
  var W = ["o", "0x7a3f… → 4 wallets", "public"];
  var N = ["s", "—", "not shared"];
  var M = {
    anyone: {
      balance: C(11), payment: C(23), payroll: C(37), proof: N, who: W,
      note: "The explorer shows addresses, timing and which contract ran. Every amount is an encrypted value, a long 0x code that looks like an address but isn't one. Nobody can turn it back into a number without a key you granted."
    },
    you: {
      balance: ["o", "4,250.00", "readable"], payment: ["o", "1,200.00", "readable"],
      payroll: ["o", "3,900.00", "readable"], proof: ["o", "Yes", "readable"], who: W,
      note: "You can open every number you own or sent. They are decrypted in your browser after you sign, never on a server."
    },
    paid: {
      balance: C(11), payment: ["o", "1,200.00", "readable"], payroll: C(37), proof: N, who: W,
      note: "The person you paid opens what you sent them and nothing else. Your balance and the rest of payroll stay sealed to them."
    },
    lender: {
      balance: C(11), payment: C(23), payroll: C(37), proof: ["o", "Yes", "readable"], who: W,
      note: "A lender you sent a proof to learns one thing: that you hold at least 1,000 USDC. Not the balance itself, and only until the date you set."
    }
  };

  var tabs = [].slice.call(document.querySelectorAll(".seg [role=tab]"));
  var rows = [].slice.call(document.querySelectorAll(".lens-row"));
  var note = document.getElementById("lens-note");

  function show(who) {
    var m = M[who];
    if (!m) return;
    rows.forEach(function (r) {
      var d = m[r.getAttribute("data-row")], v = r.querySelector(".lens-v");
      if (!d || !v) return;
      v.className = "lens-v " + (d[0] === "o" ? "open" : d[0] === "p" ? "part" : "shut");
      v.innerHTML = "";
      var val = document.createElement("span");
      val.textContent = d[1];
      var tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = d[2];
      v.appendChild(val);
      v.appendChild(tag);
      if (d[0] === "s" && d[1].indexOf("0x") === 0) scramble(val, d[1], 380);
    });
    if (note) note.textContent = m.note;
    tabs.forEach(function (t) {
      var on = t.getAttribute("data-who") === who;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
    });
  }

  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { show(t.getAttribute("data-who")); });
    t.addEventListener("keydown", function (e) {
      var k = e.key, n = null;
      if (k === "ArrowRight" || k === "ArrowDown") n = (i + 1) % tabs.length;
      else if (k === "ArrowLeft" || k === "ArrowUp") n = (i - 1 + tabs.length) % tabs.length;
      else if (k === "Home") n = 0;
      else if (k === "End") n = tabs.length - 1;
      if (n === null) return;
      e.preventDefault();
      tabs[n].focus();
      show(tabs[n].getAttribute("data-who"));
    });
  });

  function scramble(el, finalText, ms) {
    var tok = (el._tok = (el._tok || 0) + 1);
    clearTimeout(el._kt);
    if (reduce) { el.textContent = finalText; return; }
    var start = performance.now();
    function frame(now) {
      if (el._tok !== tok) return;
      var p = Math.min(1, (now - start) / ms), out = "";
      for (var i = 0; i < finalText.length; i++) {
        var ch = finalText[i];
        if (i < 2 || ch === "…" || i / finalText.length < p) out += ch;
        else out += HEX[(Math.random() * 16) | 0];
      }
      el.textContent = out;
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    el._kt = setTimeout(function () { if (el._tok === tok) { el._tok++; el.textContent = finalText; } }, ms + 80);
  }

  if (tabs.length) show("anyone");

  // The explorer amount re-rolls now and then, like a fresh ciphertext.
  var amt = document.querySelector("[data-scramble]"), amt2 = document.querySelector("[data-scramble2]");
  if (amt && !reduce) {
    var seed = 71;
    setInterval(function () {
      if (document.hidden) return;
      seed += 7;
      scramble(amt, handle(seed), 600);
      if (amt2) setTimeout(function () { scramble(amt2, handle(seed + 3), 600); }, 900);
    }, 4200);
  }

  // Halftone prints. Each <canvas data-halftone> is drawn as a dot screen from a small
  // source map, so the art stays crisp at any size and weighs a few kilobytes.
  // mode "light": dot size follows brightness (pale figure on a coloured field).
  // mode "dark":  dot size follows darkness; a second channel can pick a second ink.
  function hex(h) { h = h.replace("#", ""); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function risoPaint(ctx, w, h, px, iw, ih, o) {
    // Two-ink riso print: a pale ink screen at one angle, the dark ink offset over it.
    var sc = Math.max(w / iw, h / ih), ox = (w - iw * sc) * (o.fx == null ? .5 : o.fx), oy = (h - ih * sc) * (o.fy == null ? .5 : o.fy);
    ctx.fillStyle = o.bg; ctx.fillRect(0, 0, w, h);
    var cell = o.cell;
    function layer(col, angDeg, scale, off, gamma, lo) {
      var a = angDeg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), p = new Path2D();
      var R = Math.sqrt(w * w + h * h) / 2 + cell, cx = w / 2, cy = h / 2;
      for (var v = -R; v <= R; v += cell) for (var u = -R; u <= R; u += cell) {
        var x = cx + u * ca - v * sa, y = cy + u * sa + v * ca;
        if (x < -cell || y < -cell || x > w + cell || y > h + cell) continue;
        var sx = Math.round((x - ox) / sc), sy = Math.round((y - oy) / sc);
        if (sx < 0) sx = 0; if (sy < 0) sy = 0; if (sx >= iw) sx = iw - 1; if (sy >= ih) sy = ih - 1;
        var t = px[(sy * iw + sx) * 4] / 255;
        t = t > lo ? (t - lo) / (1 - lo) : 0;
        if (t <= .02) continue;
        var r = cell * scale * Math.sqrt(Math.pow(t, gamma));
        p.moveTo(x + off + r, y + off); p.arc(x + off, y + off, r, 0, 6.2832);
      }
      ctx.fillStyle = col; ctx.fill(p);
    }
    var ang = o.angle || 45;
    layer(o.ink2, ang + 30, .62, cell * .36, 1, 0);
    layer(o.ink, ang, .66, 0, 1.25, .18);
  }
  
  function drawHalftone(cv, img) {
    var w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var iw = img.naturalWidth, ih = img.naturalHeight;
    if (!cv._px) {
      var t = document.createElement("canvas"); t.width = iw; t.height = ih;
      var tc = t.getContext("2d"); tc.drawImage(img, 0, 0);
      cv._px = tc.getImageData(0, 0, iw, ih).data;
    }
    var px = cv._px, d = cv.dataset;
    if (d.mode === "riso") {
      risoPaint(ctx, w, h, cv._px, iw, ih, { bg: d.bg, ink: d.ink, ink2: d.ink2, cell: parseFloat(d.cell) || (w < 640 ? 5 : 6), angle: parseFloat(d.angle) || 45 });
      cv.classList.add("is-drawn"); return;
    }
    var pos = (getComputedStyle(cv).objectPosition || "50% 50%").split(" ");
    var fx = parseFloat(pos[0]) / 100, fy = parseFloat(pos[1] || pos[0]) / 100;
    if (isNaN(fx)) fx = .5; if (isNaN(fy)) fy = .5;
    var sc = Math.max(w / iw, h / ih), ox = (w - iw * sc) * fx, oy = (h - ih * sc) * fy;
    ctx.fillStyle = d.bg; ctx.fillRect(0, 0, w, h);
    var cell = parseFloat(d.cell) || (w < 640 ? 4 : 5);
    var ang = (parseFloat(d.angle) || 45) * Math.PI / 180, ca = Math.cos(ang), sa = Math.sin(ang);
    var mode = d.mode, two = !!d.ink2;
    var p1 = new Path2D(), p2 = two ? new Path2D() : null;
    var R = Math.sqrt(w * w + h * h) / 2 + cell, cx = w / 2, cy = h / 2;
    for (var v = -R; v <= R; v += cell) {
      for (var u = -R; u <= R; u += cell) {
        var x = cx + u * ca - v * sa, y = cy + u * sa + v * ca;
        if (x < -cell || y < -cell || x > w + cell || y > h + cell) continue;
        var sx = Math.round((x - ox) / sc), sy = Math.round((y - oy) / sc);
        if (sx < 0 || sy < 0 || sx >= iw || sy >= ih) continue;
        var k = (sy * iw + sx) * 4, val = px[k] / 255;
        if (mode !== "dark") val = (px[k] * .3 + px[k + 1] * .59 + px[k + 2] * .11) / 255;
        if (mode === "dark-lum") val = Math.min(1, Math.max(0, (1 - val - .12) / .7));
        if (val < .035) continue;
        var r = cell * .74 * Math.sqrt(val);
        var path = (two && px[k + 1] > 128) ? p2 : p1;
        path.moveTo(x + r, y); path.arc(x, y, r, 0, 6.2832);
      }
    }
    ctx.fillStyle = d.ink; ctx.fill(p1);
    if (two) { ctx.fillStyle = d.ink2; ctx.fill(p2); }
    cv.classList.add("is-drawn");
  }
  var prints = [].slice.call(document.querySelectorAll("canvas[data-halftone]"));
  prints.forEach(function (cv) {
    var img = new Image();
    img.decoding = "async";
    img.onload = function () {
      cv._img = img;
      if ("IntersectionObserver" in window && cv.dataset.lazy) {
        var io = new IntersectionObserver(function (es) {
          if (es[0].isIntersecting) { io.disconnect(); drawHalftone(cv, img); }
        }, { rootMargin: "400px" });
        io.observe(cv);
      } else drawHalftone(cv, img);
    };
    img.src = cv.dataset.halftone;
  });
  var rz, lastW = window.innerWidth;
  window.addEventListener("resize", function () {
    clearTimeout(rz);
    rz = setTimeout(function () {
      if (window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      prints.forEach(function (cv) { if (cv._img && cv.classList.contains("is-drawn")) drawHalftone(cv, cv._img); });
    }, 150);
  });


  // Payroll: switch between what you see and what the explorer sees.
  var tg = [].slice.call(document.querySelectorAll(".toggle [role=tab]"));
  var pay = document.querySelector(".pay");
  tg.forEach(function (b) {
    b.addEventListener("click", function () {
      var v = b.getAttribute("data-view");
      pay.setAttribute("data-view", v);
      tg.forEach(function (o) { o.setAttribute("aria-selected", o === b ? "true" : "false"); });
    });
  });
  if (pay && !reduce && "IntersectionObserver" in window) {
    var flip = null, user = false;
    tg.forEach(function (b) { b.addEventListener("click", function () { user = true; clearInterval(flip); }); });
    new IntersectionObserver(function (es) {
      if (user) return;
      if (es[0].isIntersecting) {
        flip = setInterval(function () {
          var v = pay.getAttribute("data-view") === "you" ? "pub" : "you";
          pay.setAttribute("data-view", v);
          tg.forEach(function (o) { o.setAttribute("aria-selected", o.getAttribute("data-view") === v ? "true" : "false"); });
        }, 3200);
      } else clearInterval(flip);
    }, { threshold: .4 }).observe(pay);
  }

  // Motion: reveals on scroll, a gentle parallax on the hero, a nav that tucks away.
  if (!reduce && "IntersectionObserver" in window) {
    document.documentElement.classList.add("mo");
    var groups = [".head > *", ".facts > div", ".lens", ".steps > .step", ".zband-in > *", ".pay-text > *", ".sheet", ".cards > .card", ".split > *", ".faq > details", ".closing-in > *", ".foot-grid > div"];
    var seen = [];
    groups.forEach(function (sel) {
      var byParent = new Map();
      document.querySelectorAll(sel).forEach(function (el) {
        if (seen.indexOf(el) >= 0 || el.closest(".hero")) return;
        seen.push(el);
        var p = el.parentNode, n = byParent.get(p) || 0; byParent.set(p, n + 1);
        el.setAttribute("data-r", "");
        el.style.setProperty("--d", Math.min(n, 6) * 0.08 + "s");
      });
    });
    var fw = document.querySelector(".foot-word");
    if (fw) {
      fw.innerHTML = fw.textContent.split("").map(function (c, i) { return '<span style="--d:' + (i * 0.04) + 's">' + c + "</span>"; }).join("");
      seen.push(fw);
    }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    seen.forEach(function (el) { io.observe(el); });
    // never leave anything hidden: anything still waiting is shown after a while
    setTimeout(function () { seen.forEach(function (el) { var r = el.getBoundingClientRect(); if (r.top < innerHeight) el.classList.add("in"); }); }, 1500);

    var stage = document.querySelector(".stage"), art = document.querySelector(".stage-art");
    var floats = [].slice.call(document.querySelectorAll(".stage .float"));
    var nav = document.querySelector(".nav"), lastY = scrollY, ticking = false;
    function frame() {
      ticking = false;
      var y = scrollY;
      if (stage) {
        var r = stage.getBoundingClientRect();
        if (r.bottom > 0 && r.top < innerHeight) {
          var p = (innerHeight - r.top) / (innerHeight + r.height);
          floats.forEach(function (f, i) { f.style.setProperty("--py", ((0.5 - p) * (40 + i * 26)).toFixed(1) + "px"); });
          if (art) art.style.setProperty("--ps", (1 + p * 0.08).toFixed(3));
        }
      }
      if (nav) {
        nav.classList.toggle("scrolled", y > 24);
        if (y > 200 && y > lastY + 4) nav.classList.add("tuck");
        else if (y < lastY - 4 || y < 200) nav.classList.remove("tuck");
      }
      if (fw) {
        var q = fw.getBoundingClientRect();
        if (q.top < innerHeight) fw.style.setProperty("--fw", (Math.max(0, q.top - innerHeight * 0.6) * -0.15).toFixed(1) + "px");
      }
      lastY = y;
    }
    addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
    frame();
  }
})();
