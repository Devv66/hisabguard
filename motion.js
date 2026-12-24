/* HisabGuard motion layer - spring physics scene system.
   One requestAnimationFrame loop drives: ink-dust + ledger-glyph canvas
   with cursor repulsion and ink trail, a spring ink-nib cursor, the
   drag-to-spin parakh coin with inertia, 3D cloth-cover and paper-slip
   tilt, the two-page spread opening at its spine, scroll scene parallax
   with ghost folios and a giant KHATA word, magnetic buttons, PARAKH
   seal stamps, stamp bursts on record, and ledger-row cascades on real
   data changes. Decorative only: no ledger state is read or written.
   Reduced motion stands everything down; mobile keeps scenes and the
   coin, drops heavy 3D; the loop pauses offscreen/hidden; DPR capped. */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) return;
  var finePointer = window.matchMedia("(pointer: fine)").matches;
  var smallScreen = window.matchMedia("(max-width: 760px)").matches;
  var root = document.documentElement;
  root.classList.add("hg-motion");
  if (finePointer) root.classList.add("hg-fine");

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function spring(cur, vel, target, stiffness, damping, dt) {
    var force = (target - cur) * stiffness - vel * damping;
    vel += force * dt;
    cur += vel * dt;
    return [cur, vel];
  }
  function makeEl(cls, parent) {
    var n = document.createElement("div");
    n.className = cls; n.setAttribute("aria-hidden", "true");
    (parent || document.body).appendChild(n);
    return n;
  }

  /* ---------- Scene tagging, ghost folios, split brand ---------- */
  var sceneDefs = [
    [".cover", "01", 190, "right:-10px;top:-34px"],
    [".trust-strip", "02", 150, "right:6px;top:-52px"],
    [".totals", "03", 170, "right:2px;top:-58px"],
    [".graph-page", "04", 180, "right:4px;top:-60px"],
    [".spread", "05", 200, "right:-6px;top:-70px"]
  ];
  var scenes = [];
  sceneDefs.forEach(function (def, i) {
    var el = document.querySelector(def[0]);
    if (!el) return;
    el.classList.add("hg-scene");
    var ghost = document.createElement("span");
    ghost.className = "hg-ghost";
    ghost.setAttribute("aria-hidden", "true");
    ghost.textContent = def[1];
    ghost.style.cssText = def[3] + ";font-size:" + def[2] + "px";
    el.appendChild(ghost);
    scenes.push({ el: el, ghost: ghost, depth: 14 + i * 5, visible: false });
  });

  var h1 = document.querySelector(".brand h1");
  if (h1 && !h1.querySelector(".hg-letter")) {
    var text = h1.textContent;
    h1.setAttribute("aria-label", text);
    h1.textContent = "";
    text.split("").forEach(function (ch, i) {
      var s = document.createElement("span");
      s.className = "hg-letter";
      s.setAttribute("aria-hidden", "true");
      s.style.setProperty("--hg-i", String(i));
      s.textContent = ch;
      h1.appendChild(s);
    });
  }
  document.querySelectorAll(".top-actions .btn-cover").forEach(function (btn, i) {
    btn.style.setProperty("--hg-i", String(i));
  });
  var recordBtn = document.getElementById("recordBtn");
  var demoBtn = document.getElementById("demoBtn");
  if (recordBtn) recordBtn.dataset.hgCursor = "Darj karein";
  if (demoBtn) demoBtn.dataset.hgCursor = "Khata kholein";
  document.querySelectorAll(".tab").forEach(function (t) { t.dataset.hgCursor = "Safha"; });
  document.querySelectorAll(".chip").forEach(function (c) { c.dataset.hgCursor = "Misaal"; });

  /* ---------- Injected desk layers ---------- */
  var canvas = document.createElement("canvas");
  canvas.id = "hg-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  var ctx = canvas.getContext("2d");
  var word = makeEl("hg-word"); word.textContent = "KHATA";
  var deskLight = makeEl("hg-desk-light");
  var progress = makeEl("hg-progress");
  var folioDot = makeEl("hg-folio-dot");
  var cursor = makeEl("hg-cursor");
  var cursorLabel = document.createElement("span");
  cursor.appendChild(cursorLabel);
  var hint = makeEl("hg-hint");
  hint.textContent = "Coin ko drag karke ghumayein. Desk par click karein, mohar lagegi.";
  var hintDone = false;
  function dismissHint() {
    if (hintDone) return;
    hintDone = true;
    hint.classList.add("hg-hint-done");
    setTimeout(function () { hint.remove(); }, 800);
  }
  setTimeout(dismissHint, 14000);

  /* The parakh coin standing on the cloth cover */
  var cover = document.querySelector(".cover");
  var coin = null, coinInner = null;
  var coinState = { rot: 24, vel: 55, tilt: 0, dragging: false, dragX: 0, dragT: 0 };
  if (cover) {
    coin = makeEl("hg-coin", cover);
    coinInner = makeEl("hg-coin-inner", coin);
    var faceA = makeEl("hg-coin-face hg-coin-front", coinInner);
    faceA.innerHTML = "<span>H</span><small>HISABGUARD</small>";
    var faceB = makeEl("hg-coin-face hg-coin-back", coinInner);
    faceB.innerHTML = "<span>Rs</span><small>PARAKH SHUDA</small>";
    coin.addEventListener("pointerdown", function (e) {
      coinState.dragging = true;
      coinState.dragX = e.clientX;
      coinState.dragT = performance.now();
      dismissHint();
      e.preventDefault();
    });
  }

  /* ---------- Pointer + scroll state (spring smoothed) ---------- */
  var pointer = { x: innerWidth / 2, y: innerHeight * 0.3, nx: 0, ny: 0, seen: false };
  var cur = { x: pointer.x, y: pointer.y, vx: 0, vy: 0, scale: 1, vScale: 0, hot: false };
  var focusLock = null;
  var scrollState = { y: window.scrollY || 0, v: 0, target: window.scrollY || 0 };
  var coverTilt = { rx: 0, ry: 0, vrx: 0, vry: 0, trx: 0, try_: 0 };
  var spread = document.querySelector(".spread");
  var pageLeft = document.querySelector(".page-left");
  var pageRight = document.querySelector(".page-right");
  var spreadState = { open: 0, vOpen: 0, rx: 0, vRx: 0 };

  document.addEventListener("pointermove", function (e) {
    pointer.x = e.clientX; pointer.y = e.clientY;
    pointer.nx = (e.clientX / innerWidth - 0.5) * 2;
    pointer.ny = (e.clientY / innerHeight - 0.5) * 2;
    if (!pointer.seen) { pointer.seen = true; cur.x = e.clientX; cur.y = e.clientY; }
    focusLock = null;
    document.body.classList.add("hg-pointer");
    root.style.setProperty("--hg-mx", e.clientX + "px");
    root.style.setProperty("--hg-my", e.clientY + "px");
    if (finePointer && !smallScreen) {
      trail.push({ x: e.clientX, y: e.clientY, life: 1 });
      if (trail.length > 42) trail.shift();
    }
    if (coinState.dragging) {
      var now = performance.now();
      var dx = e.clientX - coinState.dragX;
      var dtMs = Math.max(8, now - coinState.dragT);
      coinState.rot += dx * 0.9;
      coinState.vel = clamp(dx / dtMs * 900, -1400, 1400);
      coinState.dragX = e.clientX;
      coinState.dragT = now;
    }
  }, { passive: true });
  document.addEventListener("pointerleave", function () {
    document.body.classList.remove("hg-pointer");
  });
  document.addEventListener("pointerover", function (e) {
    var hot = e.target.closest && e.target.closest(
      "button, a, textarea, input, .chip, .tab, .customer-link, .cash-col, .due-row, .hg-coin");
    cur.hot = !!hot;
    cursor.classList.toggle("hg-cursor-hot", !!hot);
    var labelled = e.target.closest && e.target.closest("[data-hg-cursor]");
    cursorLabel.textContent = labelled ? labelled.dataset.hgCursor : "";
  }, { passive: true });
  document.addEventListener("pointerdown", function (e) {
    cursor.classList.add("hg-cursor-down");
    dismissHint();
    var interactive = e.target.closest &&
      e.target.closest("a, button, input, textarea, select, label, .hg-coin");
    if (interactive) {
      burst(e.clientX, e.clientY, 10, "156,43,43");
    } else {
      var seal = makeEl("hg-stamp-seal");
      seal.textContent = "PARAKH";
      seal.style.left = e.clientX + "px";
      seal.style.top = e.clientY + "px";
      seal.style.setProperty("--stamp-rot", (Math.random() * 24 - 12).toFixed(1) + "deg");
      setTimeout(function () { seal.remove(); }, 1550);
      burst(e.clientX, e.clientY, 30, "201,164,92");
      burst(e.clientX, e.clientY, 14, "156,43,43");
      coinState.vel += 260;
    }
  }, { passive: true });
  document.addEventListener("pointerup", function () {
    cursor.classList.remove("hg-cursor-down");
    coinState.dragging = false;
  }, { passive: true });
  document.addEventListener("focusin", function (e) {
    if (!finePointer || smallScreen) return;
    var el = e.target.closest && e.target.closest("button, a, textarea, input");
    if (!el) return;
    var r = el.getBoundingClientRect();
    focusLock = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    document.body.classList.add("hg-pointer");
    cursor.classList.add("hg-cursor-hot");
    cursorLabel.textContent = el.dataset.hgCursor || "";
  });
  window.addEventListener("scroll", function () {
    scrollState.target = window.scrollY || 0;
    document.body.classList.toggle("hg-scrolled", scrollState.target > 40);
    if (scrollState.target > 600) dismissHint();
  }, { passive: true });

  /* ---------- Canvas: ruled desk, glyphs, ink dust, trail, bursts ---------- */
  var W = 0, H = 0, dust = [], glyphs = [], bursts = [], trail = [];
  var degraded = false;
  var GLYPH_TEXT = ["Rs", "Cr", "Dr", "baqaya", "jama", "kharch", "udhaar", "wasooli"];
  function sizeCanvas() {
    var dpr = Math.min(window.devicePixelRatio || 1, smallScreen ? 1.25 : 1.5);
    W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var count = smallScreen ? 38 : clamp(Math.round(W * H / 15000), 60, 120);
    if (degraded) count = Math.round(count / 2);
    dust = []; glyphs = [];
    var colours = ["92,31,31", "156,43,43", "201,164,92", "39,75,115", "30,92,58"];
    for (var i = 0; i < count; i++) {
      dust.push({
        x: Math.random() * W, y: Math.random() * H,
        vx: (Math.random() - 0.5) * 9, vy: -4 - Math.random() * 11,
        r: 0.8 + Math.random() * 2.3, c: colours[i % colours.length],
        a: 0.10 + Math.random() * 0.30, fibre: Math.random() < 0.22,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.7,
        phase: Math.random() * Math.PI * 2
      });
    }
    var gCount = smallScreen ? 7 : 14;
    for (var g = 0; g < gCount; g++) {
      glyphs.push({
        x: Math.random(), y: Math.random(),
        t: GLYPH_TEXT[g % GLYPH_TEXT.length],
        size: 15 + Math.random() * 30, rot: (Math.random() - 0.5) * 0.5,
        depth: 0.35 + Math.random() * 0.9, phase: Math.random() * Math.PI * 2,
        gold: g % 3 !== 0
      });
    }
  }
  function burst(x, y, n, colour) {
    for (var i = 0; i < n; i++) {
      var ang = Math.random() * Math.PI * 2;
      var speed = 60 + Math.random() * 260;
      bursts.push({
        x: x, y: y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed - 70,
        r: 1 + Math.random() * 2.8, life: 1,
        decay: 0.9 + Math.random() * 0.9, c: colour
      });
    }
    if (bursts.length > 420) bursts.splice(0, bursts.length - 420);
  }
  function stampRing(x, y, colour) {
    var ring = makeEl("hg-stamp-ring");
    ring.style.left = x + "px";
    ring.style.top = y + "px";
    ring.style.borderColor = "rgba(" + colour + ",0.8)";
    setTimeout(function () { ring.remove(); }, 900);
  }
  function drawCanvas(dt, t, scrollP) {
    ctx.clearRect(0, 0, W, H);
    /* Ruled register lines drifting at depth with scroll */
    ctx.strokeStyle = "rgba(39,75,115,0.09)"; ctx.lineWidth = 1;
    var gap = 46, off = (scrollP * 420) % gap;
    for (var y = -gap + off; y < H + gap; y += gap) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.strokeStyle = "rgba(192,86,74,0.15)";
    var marginX = W * 0.08 + pointer.nx * -12;
    ctx.beginPath(); ctx.moveTo(marginX, 0); ctx.lineTo(marginX, H); ctx.stroke();
    /* Ledger glyphs floating up the desk, parallax with the hand */
    glyphs.forEach(function (g) {
      var x = g.x * W + pointer.nx * 34 * g.depth;
      var gy = g.y * H - (t * 14 * g.depth) % (H + 140);
      gy = ((gy % (H + 140)) + H + 140) % (H + 140) - 70;
      ctx.save();
      ctx.translate(x, gy);
      ctx.rotate(g.rot + Math.sin(t * 0.4 + g.phase) * 0.08);
      ctx.font = "italic 700 " + g.size + "px Georgia, serif";
      ctx.fillStyle = g.gold ? "rgba(160,116,44,0.20)" : "rgba(39,75,115,0.16)";
      ctx.fillText(g.t, 0, 0);
      ctx.restore();
    });
    /* Ink trail ribbon */
    if (trail.length > 1 && !degraded) {
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (var i = 1; i < trail.length; i++) {
        var p = trail[i];
        p.life -= dt * 2.4;
        if (p.life <= 0) continue;
        ctx.strokeStyle = "rgba(156,43,43," + (0.16 * p.life).toFixed(3) + ")";
        ctx.lineWidth = 0.6 + 2.2 * p.life * (i / trail.length);
        ctx.beginPath();
        ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      trail = trail.filter(function (p) { return p.life > 0; });
    }
    /* Dust and paper fibres, repelled by the hand */
    for (var j = 0; j < dust.length; j++) {
      var d = dust[j];
      var dx = d.x - pointer.x, dy = d.y - pointer.y;
      var dist2 = dx * dx + dy * dy;
      if (pointer.seen && dist2 < 14400 && dist2 > 1) {
        var dist = Math.sqrt(dist2);
        var push = (120 - dist) / 120 * 130;
        d.vx += (dx / dist) * push * dt;
        d.vy += (dy / dist) * push * dt;
      }
      d.vx += Math.sin(t * 0.6 + d.phase) * 3.2 * dt;
      d.vx *= 0.985; d.vy = d.vy * 0.985 - 2.4 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt;
      d.rot += d.vr * dt;
      if (d.y < -14) { d.y = H + 14; d.x = Math.random() * W; }
      if (d.x < -14) d.x = W + 14;
      if (d.x > W + 14) d.x = -14;
      if (d.y > H + 20) d.y = -14;
      ctx.fillStyle = "rgba(" + d.c + "," + d.a.toFixed(3) + ")";
      if (d.fibre) {
        ctx.save();
        ctx.translate(d.x, d.y); ctx.rotate(d.rot);
        ctx.fillRect(-d.r * 3.2, -0.55, d.r * 6.4, 1.1);
        ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
      }
    }
    /* Stamp burst particles with gravity */
    for (var k = bursts.length - 1; k >= 0; k--) {
      var b = bursts[k];
      b.life -= b.decay * dt;
      if (b.life <= 0) { bursts.splice(k, 1); continue; }
      b.vy += 520 * dt; b.vx *= 0.97; b.vy *= 0.985;
      b.x += b.vx * dt; b.y += b.vy * dt;
      ctx.fillStyle = "rgba(" + b.c + "," + (0.75 * b.life).toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * b.life + 0.4, 0, Math.PI * 2); ctx.fill();
    }
  }

  /* ---------- Tilt + magnetic registries (spring integrated) ---------- */
  var tilts = [];
  function addTilt(el, maxDeg, lift, idleFloat) {
    if (!el || !finePointer || smallScreen) return;
    var item = { el: el, max: maxDeg, lift: lift, idle: idleFloat || 0,
      rx: 0, ry: 0, vrx: 0, vry: 0, trx: 0, try_: 0, hover: false,
      phase: Math.random() * Math.PI * 2 };
    el.addEventListener("pointermove", function (e) {
      var r = el.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width;
      var py = (e.clientY - r.top) / r.height;
      item.try_ = (px - 0.5) * 2 * maxDeg;
      item.trx = (0.5 - py) * 2 * maxDeg;
      item.hover = true;
      el.style.setProperty("--hg-cx", (e.clientX - r.left) + "px");
      el.style.setProperty("--hg-cy", (e.clientY - r.top) + "px");
      el.style.setProperty("--hg-sheen", String(125 - px * 150));
    }, { passive: true });
    el.addEventListener("pointerleave", function () {
      item.trx = 0; item.try_ = 0; item.hover = false;
    });
    tilts.push(item);
  }
  document.querySelectorAll(".graph-card").forEach(function (el) { addTilt(el, 5.5, -5, 3); });
  document.querySelectorAll(".total").forEach(function (el) { addTilt(el, 4.5, -4, 0); });
  document.querySelectorAll(".trust-item").forEach(function (el) {
    if (!finePointer) return;
    el.addEventListener("pointermove", function (e) {
      var r = el.getBoundingClientRect();
      el.style.setProperty("--hg-cx", (e.clientX - r.left) + "px");
      el.style.setProperty("--hg-cy", (e.clientY - r.top) + "px");
    }, { passive: true });
  });
  if (cover && finePointer && !smallScreen) {
    cover.addEventListener("pointermove", function (e) {
      var r = cover.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width;
      var py = (e.clientY - r.top) / r.height;
      coverTilt.try_ = (px - 0.5) * 2 * 4.6;
      coverTilt.trx = (0.5 - py) * 2 * 3.4;
      cover.style.setProperty("--hg-cx", (e.clientX - r.left) + "px");
      cover.style.setProperty("--hg-cy", (e.clientY - r.top) + "px");
      cover.style.setProperty("--hg-sheen", String(125 - px * 150));
    }, { passive: true });
    cover.addEventListener("pointerleave", function () {
      coverTilt.trx = 0; coverTilt.try_ = 0;
    });
  }
  var magnets = [];
  function addMagnetic(el, strength) {
    if (!el || !finePointer || smallScreen) return;
    var item = { el: el, strength: strength, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
    el.addEventListener("pointermove", function (e) {
      var r = el.getBoundingClientRect();
      item.tx = (e.clientX - (r.left + r.width / 2)) * strength;
      item.ty = (e.clientY - (r.top + r.height / 2)) * strength;
    }, { passive: true });
    el.addEventListener("pointerleave", function () { item.tx = 0; item.ty = 0; });
    magnets.push(item);
  }
  addMagnetic(recordBtn, 0.16);
  addMagnetic(demoBtn, 0.22);
  document.querySelectorAll(".btn-cover").forEach(function (el) {
    if (el !== demoBtn) addMagnetic(el, 0.14);
  });
  document.querySelectorAll(".chip").forEach(function (el) { addMagnetic(el, 0.3); });

  /* ---------- Scroll scene reveals + visibility tracking ---------- */
  if ("IntersectionObserver" in window) {
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("hg-in");
          revealIO.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    var trackIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var scene = scenes.find(function (s) { return s.el === entry.target; });
        if (scene) scene.visible = entry.isIntersecting;
      });
    }, { threshold: 0 });
    scenes.forEach(function (s) { revealIO.observe(s.el); trackIO.observe(s.el); });
    setTimeout(function () {
      scenes.forEach(function (s) { s.el.classList.add("hg-in"); });
    }, 3200);
  } else {
    scenes.forEach(function (s) { s.el.classList.add("hg-in"); s.visible = true; });
  }

  /* ---------- Real data reactions: stamps, flashes, cascades ---------- */
  function slam(el, scale, rotate) {
    if (!el || !el.animate) return;
    el.animate(
      [{ transform: "scale(" + scale + ") rotate(" + rotate + "deg)" },
       { transform: "scale(0.96) rotate(" + (rotate * 0.3) + "deg)", offset: 0.55 },
       { transform: "scale(1) rotate(0deg)" }],
      { duration: 560, easing: "cubic-bezier(0.34,1.56,0.64,1)" });
  }
  if ("MutationObserver" in window) {
    ["statOutstanding", "statCashIn", "statCashOut", "recoveryPct", "todayCount", "statPending"]
      .forEach(function (id) {
        var el = document.getElementById(id);
        if (!el) return;
        var last = el.textContent, timer = null;
        new MutationObserver(function () {
          if (el.textContent === last) return;
          last = el.textContent;
          clearTimeout(timer);
          timer = setTimeout(function () {
            slam(el, id === "statPending" ? 1.45 : 1.16, id === "statPending" ? -5 : -1.2);
            var slip = el.closest(".total, .graph-card");
            if (slip && slip.animate) slip.animate(
              [{ boxShadow: "0 0 0 2px rgba(192,86,74,0.55), 0 16px 34px rgba(58,38,20,0.22)" },
               { boxShadow: "0 3px 10px rgba(80,64,36,0.12)" }],
              { duration: 1000, easing: "ease-out" });
          }, 430);
        }).observe(el, { childList: true, characterData: true, subtree: true });
      });
    var resultMsg = document.getElementById("resultMsg");
    if (resultMsg) {
      var lastResult = "";
      new MutationObserver(function () {
        var text = resultMsg.textContent;
        if (!text || text === lastResult) return;
        lastResult = text;
        var held = resultMsg.classList.contains("held");
        var colour = held ? "138,86,8" : "30,92,58";
        coinState.vel += held ? -320 : 520;
        if (recordBtn) {
          var r = recordBtn.getBoundingClientRect();
          var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          burst(cx, cy, held ? 22 : 38, colour);
          stampRing(cx, cy, colour);
          slam(recordBtn, 1.05, held ? 1 : -1);
        }
      }).observe(resultMsg, { childList: true, characterData: true, subtree: true });
    }
    var preview = document.getElementById("parsePreview");
    if (preview) {
      var lastVerdict = "";
      new MutationObserver(function () {
        var v = preview.querySelector(".verdict");
        var text = v ? v.textContent : "";
        if (v && text !== lastVerdict) {
          lastVerdict = text;
          v.animate(
            [{ transform: "scale(1.9) rotate(5deg)", opacity: 0 },
             { transform: "scale(0.94) rotate(-2.4deg)", opacity: 1, offset: 0.6 },
             { transform: "scale(1) rotate(-1.6deg)", opacity: 1 }],
            { duration: 480, easing: "cubic-bezier(0.22,1.4,0.36,1)" });
        }
        if (!v) lastVerdict = "";
      }).observe(preview, { childList: true, subtree: true });
    }
    var pendingList = document.getElementById("pendingList");
    if (pendingList) {
      new MutationObserver(function () {
        pendingList.querySelectorAll(".pending-item").forEach(function (item, i) {
          if (item.dataset.hgSeen) return;
          item.dataset.hgSeen = "1";
          item.animate(
            [{ transform: "perspective(900px) rotateX(14deg) translateY(26px)", opacity: 0 },
             { transform: "perspective(900px) rotateX(0) translateY(0)", opacity: 1 }],
            { duration: 650, delay: i * 90, easing: "cubic-bezier(0.22,1,0.36,1)", fill: "backwards" });
        });
      }).observe(pendingList, { childList: true });
    }
    ["tabLedger", "tabCustomers", "tabInventory"].forEach(function (id) {
      var panel = document.getElementById(id);
      if (!panel) return;
      new MutationObserver(function () {
        panel.querySelectorAll("tbody tr").forEach(function (row, i) {
          if (i > 15) return;
          row.style.setProperty("--hg-i", String(i));
          row.classList.remove("hg-row-in");
          void row.offsetWidth;
          row.classList.add("hg-row-in");
        });
      }).observe(panel, { childList: true });
    });
  }

  /* ---------- Main spring loop ---------- */
  var running = true, lastT = performance.now(), frameCount = 0, slowFrames = 0;
  document.addEventListener("visibilitychange", function () {
    running = !document.hidden;
    if (running) { lastT = performance.now(); requestAnimationFrame(frame); }
  });
  var resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      smallScreen = window.matchMedia("(max-width: 760px)").matches;
      sizeCanvas();
    }, 160);
  }, { passive: true });
  sizeCanvas();

  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    var dt = clamp((now - lastT) / 1000, 0.001, 0.05);
    lastT = now;
    var t = now / 1000;
    frameCount++;
    if (dt > 0.026) slowFrames++;
    if (frameCount === 180 && slowFrames > 90 && !degraded) {
      degraded = true; trail = []; sizeCanvas();
    }

    var s = spring(scrollState.y, scrollState.v, scrollState.target, 90, 16, dt);
    scrollState.y = s[0]; scrollState.v = s[1];
    var maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    var progressP = clamp(scrollState.y / maxScroll, 0, 1);
    progress.style.transform = "scaleX(" + progressP + ")";
    var velStretch = clamp(Math.abs(scrollState.v) / 2600, 0, 0.9);
    folioDot.style.transform = "translate(" + (progressP * innerWidth) + "px,0) translate(-50%,0) scale(" +
      (1 + velStretch) + "," + (1 - velStretch * 0.45) + ")";
    word.style.transform = "translate3d(" + (-progressP * 16 + pointer.nx * -1.2) + "vw," +
      (progressP * -13 + pointer.ny * -1) + "vh,0) rotate(-3deg)";

    if (finePointer && !smallScreen) {
      var tx = focusLock ? focusLock.x : pointer.x;
      var ty = focusLock ? focusLock.y : pointer.y;
      var cx = spring(cur.x, cur.vx, tx, 320, 26, dt);
      var cy = spring(cur.y, cur.vy, ty, 320, 26, dt);
      cur.x = cx[0]; cur.vx = cx[1]; cur.y = cy[0]; cur.vy = cy[1];
      var cs = spring(cur.scale, cur.vScale, cur.hot ? 1.75 : 1, 260, 20, dt);
      cur.scale = cs[0]; cur.vScale = cs[1];
      var speed = Math.hypot(cur.vx, cur.vy);
      var stretch = clamp(speed / 4200, 0, 0.42);
      var angle = Math.atan2(cur.vy, cur.vx) * 180 / Math.PI;
      cursor.style.transform =
        "translate(" + (cur.x - 18) + "px," + (cur.y - 18) + "px) rotate(" + angle + "deg) scale(" +
        (cur.scale * (1 + stretch)).toFixed(3) + "," + (cur.scale * (1 - stretch * 0.55)).toFixed(3) + ")";
    }

    /* Coin: inertia spin, scroll and record kicks feed its velocity */
    if (coinInner) {
      if (!coinState.dragging) {
        var baseVel = 55 + clamp(Math.abs(scrollState.v) * 0.22, 0, 420);
        coinState.vel += (baseVel - coinState.vel) * Math.min(1, dt * 0.9);
        coinState.rot += coinState.vel * dt;
      }
      coinState.tilt += ((pointer.ny * -11) - coinState.tilt) * Math.min(1, dt * 7);
      coinInner.style.transform =
        "rotateX(" + coinState.tilt.toFixed(2) + "deg) rotateY(" + coinState.rot.toFixed(2) + "deg)";
      coin.style.translate = "0 " + (Math.sin(t * 1.5) * 6).toFixed(1) + "px";
    }

    if (cover && !smallScreen) {
      var idleRx = Math.sin(t * 0.55) * 0.55;
      var idleRy = Math.cos(t * 0.42) * 0.8;
      var crx = spring(coverTilt.rx, coverTilt.vrx, coverTilt.trx + idleRx, 70, 13, dt);
      var cry = spring(coverTilt.ry, coverTilt.vry, coverTilt.try_ + idleRy, 70, 13, dt);
      coverTilt.rx = crx[0]; coverTilt.vrx = crx[1];
      coverTilt.ry = cry[0]; coverTilt.vry = cry[1];
      var coverRect = cover.getBoundingClientRect();
      var coverPar = clamp((coverRect.top + coverRect.height / 2 - innerHeight / 2) / innerHeight, -1, 1);
      if (coverRect.bottom > -80 && coverRect.top < innerHeight + 80) {
        cover.style.transform =
          "perspective(1500px) rotateX(" + coverTilt.rx.toFixed(2) + "deg) rotateY(" +
          coverTilt.ry.toFixed(2) + "deg) translateY(" + (coverPar * -12).toFixed(1) + "px)";
      }
    }

    tilts.forEach(function (item) {
      var rx = spring(item.rx, item.vrx, item.trx, 130, 15, dt);
      var ry = spring(item.ry, item.vry, item.try_, 130, 15, dt);
      item.rx = rx[0]; item.vrx = rx[1]; item.ry = ry[0]; item.vry = ry[1];
      var floatY = item.hover ? item.lift : Math.sin(t * 0.9 + item.phase) * item.idle;
      item.el.style.transform =
        "perspective(1250px) rotateX(" + item.rx.toFixed(2) + "deg) rotateY(" +
        item.ry.toFixed(2) + "deg) translateY(" + floatY.toFixed(1) + "px)";
    });
    magnets.forEach(function (item) {
      var mx = spring(item.x, item.vx, item.tx, 210, 14, dt);
      var my = spring(item.y, item.vy, item.ty, 210, 14, dt);
      item.x = mx[0]; item.vx = mx[1]; item.y = my[0]; item.vy = my[1];
      item.el.style.transform =
        "translate(" + item.x.toFixed(1) + "px," + item.y.toFixed(1) + "px)";
    });

    scenes.forEach(function (scene) {
      if (!scene.visible) return;
      var r = scene.el.getBoundingClientRect();
      var centre = clamp((r.top + r.height / 2 - innerHeight / 2) / innerHeight, -1.2, 1.2);
      var gx = pointer.nx * -scene.depth;
      var gy = centre * scene.depth * 2.4 + pointer.ny * -scene.depth * 0.5;
      scene.ghost.style.transform =
        "translate(" + gx.toFixed(1) + "px," + gy.toFixed(1) + "px) rotate(" +
        (centre * -3).toFixed(2) + "deg)";
    });

    if (spread && pageLeft && pageRight && !smallScreen && innerWidth > 980) {
      var sr = spread.getBoundingClientRect();
      if (sr.bottom > 0 && sr.top < innerHeight) {
        var sCentre = clamp((sr.top + sr.height / 2 - innerHeight / 2) / innerHeight, -1, 1);
        var targetOpen = 2.6 + Math.abs(sCentre) * 3.4 + pointer.nx * 1.1;
        var so = spring(spreadState.open, spreadState.vOpen, targetOpen, 55, 12, dt);
        spreadState.open = so[0]; spreadState.vOpen = so[1];
        var srx = spring(spreadState.rx, spreadState.vRx, sCentre * 2.2, 55, 12, dt);
        spreadState.rx = srx[0]; spreadState.vRx = srx[1];
        pageLeft.style.transform =
          "perspective(1900px) rotateY(" + spreadState.open.toFixed(2) + "deg)";
        pageRight.style.transform =
          "perspective(1900px) rotateY(" + (-spreadState.open).toFixed(2) + "deg)";
        spread.style.transform =
          "perspective(1900px) rotateX(" + spreadState.rx.toFixed(2) + "deg)";
        spread.style.setProperty("--hg-spine", (pointer.nx * 26).toFixed(1) + "px");
        spread.style.setProperty("--hg-spine-a", clamp(Math.abs(sCentre) * 0.14, 0, 0.14).toFixed(3));
      }
    }

    drawCanvas(dt, t, progressP);
  }
  requestAnimationFrame(frame);
})();
