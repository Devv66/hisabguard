/* HisabGuard motion layer.
   The cloth cover tilts in 3D with travelling gold-foil light, paper
   slips and graph cards lift toward the cursor, sections turn in like
   register pages, trust seals stamp, and the open spread shifts gently
   with scroll. Decorative only: no ledger state is read or written, and
   the app's own rupee tweens are left exactly as they are. */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(pointer: fine)").matches;
  var smallScreen = window.matchMedia("(max-width: 760px)").matches;

  /* ---------- Ink progress + desk light ---------- */
  var progress = document.createElement("div");
  progress.className = "hg-progress";
  progress.setAttribute("aria-hidden", "true");
  document.body.appendChild(progress);
  var deskLight = document.createElement("div");
  deskLight.className = "hg-desk-light";
  deskLight.setAttribute("aria-hidden", "true");
  document.body.appendChild(deskLight);

  var spread = document.querySelector(".spread");
  var scrollY = window.scrollY || 0;
  var scrollTicking = false;
  function applyScroll() {
    scrollTicking = false;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.transform = "scaleX(" + (max > 0 ? Math.min(1, scrollY / max) : 0) + ")";
    if (spread && !reduced && !smallScreen) {
      var rect = spread.getBoundingClientRect();
      var centre = (rect.top + rect.height / 2 - window.innerHeight / 2) / window.innerHeight;
      var tilt = Math.max(-1, Math.min(1, centre)) * 1.6;
      spread.style.transform = "perspective(1600px) rotateX(" + tilt + "deg)";
    }
  }
  window.addEventListener("scroll", function () {
    scrollY = window.scrollY || 0;
    if (!scrollTicking) { scrollTicking = true; requestAnimationFrame(applyScroll); }
  }, { passive: true });
  applyScroll();

  if (finePointer && !reduced) {
    document.addEventListener("pointermove", function (e) {
      document.body.classList.add("hg-pointer");
      document.documentElement.style.setProperty("--hg-mx", e.clientX + "px");
      document.documentElement.style.setProperty("--hg-my", e.clientY + "px");
    }, { passive: true });
    document.addEventListener("pointerleave", function () {
      document.body.classList.remove("hg-pointer");
    });
  }

  /* ---------- 3D tilt with foil/paper sheen ---------- */
  function addTilt(el, maxDeg, lift) {
    if (!el || !finePointer || reduced || smallScreen) return;
    var raf = null;
    el.addEventListener("pointermove", function (e) {
      var rect = el.getBoundingClientRect();
      var rx = ((e.clientY - rect.top) / rect.height - 0.5) * -2;
      var ry = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      el.style.setProperty("--hg-cx", (e.clientX - rect.left) + "px");
      el.style.setProperty("--hg-cy", (e.clientY - rect.top) + "px");
      el.style.setProperty("--hg-sheen", String(120 - ((e.clientX - rect.left) / rect.width) * 140));
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () {
        el.style.transition = "transform 0.14s ease-out, box-shadow 0.4s ease";
        el.style.transform = "perspective(1300px) rotateX(" + (rx * maxDeg) +
          "deg) rotateY(" + (ry * maxDeg) + "deg) translateY(" + lift + "px)";
      });
    });
    el.addEventListener("pointerleave", function () {
      if (raf) cancelAnimationFrame(raf);
      el.style.transition = "transform 0.8s cubic-bezier(0.22,1,0.36,1), box-shadow 0.4s ease";
      el.style.transform = "";
    });
  }
  addTilt(document.querySelector(".cover"), 3.2, -2);
  document.querySelectorAll(".graph-card").forEach(function (el) { addTilt(el, 4, -3); });
  document.querySelectorAll(".total").forEach(function (el) { addTilt(el, 3, -2); });
  document.querySelectorAll(".trust-item").forEach(function (el) {
    if (!finePointer || reduced) return;
    el.addEventListener("pointermove", function (e) {
      var rect = el.getBoundingClientRect();
      el.style.setProperty("--hg-cx", (e.clientX - rect.left) + "px");
      el.style.setProperty("--hg-cy", (e.clientY - rect.top) + "px");
    }, { passive: true });
  });

  /* ---------- Magnetic record button + example chips ---------- */
  function addMagnetic(el, strength) {
    if (!el || !finePointer || reduced) return;
    el.addEventListener("pointermove", function (e) {
      var rect = el.getBoundingClientRect();
      var dx = e.clientX - (rect.left + rect.width / 2);
      var dy = e.clientY - (rect.top + rect.height / 2);
      el.style.transition = "transform 0.15s ease-out";
      el.style.transform = "translate(" + (dx * strength) + "px," + (dy * strength) + "px)";
    });
    el.addEventListener("pointerleave", function () {
      el.style.transition = "transform 0.55s cubic-bezier(0.34,1.56,0.64,1)";
      el.style.transform = "";
    });
  }
  addMagnetic(document.getElementById("recordBtn"), 0.14);
  addMagnetic(document.getElementById("demoBtn"), 0.18);

  /* ---------- Page-turn reveals + stamp/underline triggers ---------- */
  if ("IntersectionObserver" in window && !reduced) {
    var turnObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("hg-in");
          turnObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14 });
    document.querySelectorAll(".trust-strip, .totals, .graph-page").forEach(function (section) {
      section.classList.add("hg-page-turn");
      turnObserver.observe(section);
    });
  } else {
    document.querySelectorAll(".trust-strip, .totals").forEach(function (section) {
      section.classList.add("hg-in");
    });
  }

  /* ---------- Held-entry count stamps when it changes ---------- */
  var pending = document.getElementById("statPending");
  if (pending && !reduced && "MutationObserver" in window) {
    var lastPending = pending.textContent;
    new MutationObserver(function () {
      if (pending.textContent !== lastPending) {
        lastPending = pending.textContent;
        pending.animate(
          [{ transform: "scale(1.35) rotate(-4deg)" }, { transform: "scale(1) rotate(0deg)" }],
          { duration: 520, easing: "cubic-bezier(0.34,1.56,0.64,1)" }
        );
      }
    }).observe(pending, { childList: true, characterData: true, subtree: true });
  }

  /* ---------- Real-time data reaction: totals flash ink on change ---------- */
  if (!reduced && "MutationObserver" in window) {
    ["statOutstanding", "statCashIn", "statCashOut", "recoveryPct", "todayCount"].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      var last = el.textContent, timer = null;
      new MutationObserver(function () {
        if (el.textContent === last) return;
        last = el.textContent;
        clearTimeout(timer);
        timer = setTimeout(function () {
          el.animate(
            [{ transform: "scale(1.13) rotate(-1deg)" }, { transform: "scale(1) rotate(0deg)" }],
            { duration: 580, easing: "cubic-bezier(0.34,1.56,0.64,1)" }
          );
          var slip = el.closest(".total, .graph-card");
          if (slip) slip.animate(
            [{ boxShadow: "0 0 0 2px rgba(192,86,74,0.55), 0 14px 30px rgba(58,38,20,0.20)" },
             { boxShadow: "0 3px 10px rgba(80,64,36,0.12)" }],
            { duration: 950, easing: "ease-out" }
          );
        }, 420);
      }).observe(el, { childList: true, characterData: true, subtree: true });
    });
  }

})();
