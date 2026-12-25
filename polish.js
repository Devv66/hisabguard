"use strict";
/* HisabGuard motion polish. Transform/opacity only, rAF-driven, no
   layout reads inside animation loops. Stands down fully for reduced
   motion; tilt only on fine pointers. */
(function () {
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) return;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---- Scroll progress (one passive listener, rAF-throttled) ---- */
  var bar = document.createElement("div");
  bar.className = "polish-progress";
  bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);
  var scrollQueued = false;
  function onScroll() {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(function () {
      scrollQueued = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      bar.style.transform = "scaleX(" + p + ")";
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---- Scroll reveal: hide only what starts below the fold, stagger,
         then settle (drop classes) so hover transforms stay snappy ---- */
  var targets = [];
  document.querySelectorAll(".totals, .graph-page, .spread .page, .colophon")
    .forEach(function (el) {
      if (el.getBoundingClientRect().top > window.innerHeight * 0.92) targets.push(el);
    });
  if ("IntersectionObserver" in window && targets.length) {
    targets.forEach(function (el, i) {
      el.style.setProperty("--d", Math.min(i, 4) * 90 + "ms");
      el.classList.add("will-reveal");
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        io.unobserve(entry.target);
        entry.target.classList.add("is-in");
        setTimeout(function () {
          entry.target.classList.remove("will-reveal", "is-in");
          entry.target.style.removeProperty("--d");
        }, 1250);
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -6% 0px" });
    targets.forEach(function (el) { io.observe(el); });
  }

  if (!finePointer) return;

  /* ---- Graph-card tilt: pointer-tracked target, rAF lerp toward it ---- */
  document.querySelectorAll(".graph-card").forEach(function (card) {
    var tx = 0, ty = 0, cx = 0, cy = 0, raf = null, hovering = false;
    function loop() {
      cx += (tx - cx) * 0.14;
      cy += (ty - cy) * 0.14;
      card.style.transform =
        "perspective(900px) translateY(-3px) rotateX(" + cy.toFixed(3) +
        "deg) rotateY(" + cx.toFixed(3) + "deg)";
      if (hovering || Math.abs(tx - cx) > 0.01 || Math.abs(ty - cy) > 0.01) {
        raf = requestAnimationFrame(loop);
      } else {
        raf = null;
        card.style.transform = "";
        card.classList.remove("is-tilting");
      }
    }
    card.addEventListener("pointerenter", function () {
      hovering = true;
      card.classList.add("is-tilting");
      if (!raf) raf = requestAnimationFrame(loop);
    });
    card.addEventListener("pointermove", function (e) {
      var r = card.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 4;
      ty = -((e.clientY - r.top) / r.height - 0.5) * 4;
    });
    card.addEventListener("pointerleave", function () {
      hovering = false;
      tx = 0; ty = 0;
      if (!raf) raf = requestAnimationFrame(loop);
    });
  });
})();
