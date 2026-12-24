/* HisabGuard reel100: the register reacts to the visitor.
   Scroll shifts the scene (paper tone + marquee speed/direction + folio
   rail), cursor carries an ink wash and lifts brand letters, typing
   pulses the parakh box, recording stamps a burst ring, sections clip
   open like pages, graph bars grow. Decorative only: reads no ledger
   state, writes none. Reduced motion stands down; loop pauses hidden. */
(function () {
  "use strict";
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var fine = window.matchMedia("(pointer: fine)").matches;
  var root = document.documentElement;
  root.classList.add("hg-reel");
  function el(cls, parent, tag) {
    var n = document.createElement(tag || "div");
    n.className = cls; n.setAttribute("aria-hidden", "true");
    (parent || document.body).appendChild(n); return n;
  }

  /* Outline marquee under the cover, velocity-reactive */
  var cover = document.querySelector(".cover");
  var track = null, mx = 0;
  if (cover) {
    var mq = el("hg-marquee", null);
    cover.parentNode.insertBefore(mq, cover.nextSibling);
    track = el("hg-marquee-track", mq, "span");
    var word = "KHATA · UDHAAR · PARAKH · WASOOLI · ";
    track.textContent = word.repeat(6);
  }

  /* Ink wash + folio rail */
  var wash = fine ? el("hg-inkwash") : null;
  var rail = el("hg-rail");
  var sceneEls = [".cover", ".trust-strip", ".totals", ".graph-page", ".spread"]
    .map(function (s) { return document.querySelector(s); }).filter(Boolean);
  var dots = sceneEls.map(function () { return el("", rail, "i"); });

  /* Clip-open reveals + graph growth */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add("hg-shown");
      if (e.target.id === "cashChart") e.target.classList.add("hg-grown");
      io.unobserve(e.target);
    });
  }, { threshold: 0.02, rootMargin: "0px 0px 8% 0px" });
  document.querySelectorAll(".trust-strip,.totals,.graph-page,.spread")
    .forEach(function (s) { s.classList.add("hg-clip"); io.observe(s); });
  var chart = document.getElementById("cashChart");
  if (chart) io.observe(chart);

  /* Typing pulses parakh; record stamps a burst; buttons ripple ink */
  var input = document.getElementById("entryInput");
  var parakh = document.querySelector(".parakh");
  if (input && parakh) input.addEventListener("input", function () {
    parakh.classList.remove("hg-pulse"); void parakh.offsetWidth;
    parakh.classList.add("hg-pulse");
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".btn,.chip");
    if (b) {
      var r = b.getBoundingClientRect(), rip = el("hg-ripple", b, "span");
      rip.style.left = (e.clientX - r.left) + "px";
      rip.style.top = (e.clientY - r.top) + "px";
      setTimeout(function () { rip.remove(); }, 700);
    }
    if (e.target.closest("#recordBtn,#demoBtn")) {
      var burst = el("hg-burst");
      burst.style.left = e.clientX + "px"; burst.style.top = e.clientY + "px";
      setTimeout(function () { burst.remove(); }, 850);
    }
  });

  /* Cursor: ink wash + brand letters lift near the pointer */
  var px = innerWidth / 2, py = innerHeight / 3, tx = px, ty = py;
  var letters = Array.prototype.slice.call(
    document.querySelectorAll(".brand h1 .hg-letter"));
  if (fine) addEventListener("pointermove", function (e) {
    tx = e.clientX; ty = e.clientY;
  }, { passive: true });

  var lastY = scrollY, vel = 0, running = true;
  document.addEventListener("visibilitychange", function () {
    running = !document.hidden;
    if (running) requestAnimationFrame(frame);
  });
  function frame() {
    if (!running) return;
    var max = Math.max(1, document.body.scrollHeight - innerHeight);
    var prog = Math.min(1, Math.max(0, scrollY / max));
    root.style.setProperty("--hg-scene", prog.toFixed(3));
    vel = vel * 0.88 + (scrollY - lastY) * 0.12; lastY = scrollY;
    if (track) {
      mx -= 0.55 + Math.min(26, Math.abs(vel) * 0.9) * (vel < -0.4 ? -1 : 1);
      var half = track.scrollWidth / 2;
      if (half > 0) { if (mx <= -half) mx += half; if (mx > 0) mx -= half; }
      var skew = Math.max(-7, Math.min(7, vel * 0.22));
      track.style.transform = "translateX(" + mx.toFixed(1) +
        "px) skewX(" + skew.toFixed(2) + "deg)";
    }
    var mid = innerHeight / 2, active = 0;
    sceneEls.forEach(function (s, i) {
      var r = s.getBoundingClientRect();
      if (r.top <= mid && r.bottom >= mid) active = i;
    });
    dots.forEach(function (d, i) { d.classList.toggle("on", i === active); });
    px += (tx - px) * 0.09; py += (ty - py) * 0.09;
    if (wash) {
      wash.style.setProperty("--hg-mx", px.toFixed(0) + "px");
      wash.style.setProperty("--hg-my", py.toFixed(0) + "px");
    }
    letters.forEach(function (L) {
      var r = L.getBoundingClientRect();
      var d = Math.hypot(px - (r.left + r.width / 2), py - (r.top + r.height / 2));
      var lift = Math.max(0, 1 - d / 240);
      L.style.transform = "translateY(" + (-lift * 13).toFixed(1) +
        "px) rotate(" + (lift * 5).toFixed(1) + "deg) scale(" +
        (1 + lift * 0.16).toFixed(3) + ")";
    });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
