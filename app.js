"use strict";
(function () {
  const H = window.HisabGuard;
  const STORAGE_KEY = "hisabguard-state-v1";
  const TYPE_LABELS = {
    credit_sale: ["Udhaar", "stamp-credit"],
    cash_sale: ["Naqad", "stamp-cash"],
    repayment: ["Wasooli", "stamp-repay"],
    stock_in: ["Stock aaya", "stamp-stock"],
    expense: ["Kharcha", "stamp-expense"],
    unknown: ["Na-maloom", "stamp-expense"]
  };

  let state = load();
  let activeTab = "ledger";
  let statementCustomer = null;

  const $ = (id) => document.getElementById(id);
  const entryInput = $("entryInput");

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.entries) && Array.isArray(parsed.pending)) {
          H.syncNextId(parsed);
          return parsed;
        }
      }
    } catch (err) { /* corrupted storage falls back to a clean book */ }
    return H.emptyState();
  }
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (err) { /* storage full or blocked */ }
  }
  function esc(v) {
    return String(v ?? "").replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function rs(n) {
    return "Rs " + Number(n || 0).toLocaleString("en-PK", { maximumFractionDigits: 2 });
  }
  function tareekh(iso) {
    const d = new Date(iso || "");
    if (isNaN(d)) return "-";
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
  }
  function badge(type) {
    const [label, cls] = TYPE_LABELS[type] || TYPE_LABELS.unknown;
    return '<span class="stamp ' + cls + '">' + label + "</span>";
  }

  function describeEntry(e) {
    const rows = [["Type", (TYPE_LABELS[e.type] || TYPE_LABELS.unknown)[0]]];
    if (e.customer) rows.push(["Customer", e.customer]);
    if (e.productName) rows.push(["Item", e.productName]);
    if (e.label && e.type === "expense") rows.push(["Expense", e.label]);
    if (e.qty !== null && e.qty !== undefined && e.type !== "repayment") {
      rows.push(["Quantity", e.qty + (e.unit ? " " + e.unit : "")]);
    }
    if (e.unitPrice) rows.push(["Rate", rs(e.unitPrice) + (e.unit ? " per " + e.unit : "")]);
    rows.push(["Total", e.total === null || e.total === undefined ? "not found" : rs(e.total)]);
    return rows;
  }

  function renderPreview() {
    const text = entryInput.value.trim();
    const box = $("parsePreview");
    if (!text) {
      box.innerHTML = '<span class="preview-empty">Likhna shuru karein - jo samjha gaya, woh yahan darj hone se pehle nazar aayega.</span>';
      return;
    }
    const entry = H.parseEntry(text);
    const issues = H.checkEntry(state, entry);
    const critical = issues.filter((i) => i.severity === "critical");
    let html = "<dl>" + describeEntry(entry)
      .map(([k, v]) => "<dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd>").join("") + "</dl>";
    if (critical.length) {
      html += '<span class="verdict warn">Rukegi - parakh fail</span>' +
        '<span class="verdict-note">' + esc(critical[0].message) + " Baqaya nahi badlega.</span>";
    } else if (issues.length) {
      html += '<span class="verdict warn">Tanbeeh ke saath darj</span>' +
        '<span class="verdict-note">' + esc(issues[0].message) + "</span>";
    } else {
      html += '<span class="verdict ok">Parakh pass</span>' +
        '<span class="verdict-note">Miqdar, rate, stock aur baqaya - sab usool par poora.</span>';
    }
    box.innerHTML = html;
  }

  function renderStats() {
    const s = H.summary(state);
    tweenRs($("statOutstanding"), s.outstanding);
    $("statCustomers").textContent = s.customerCount + (s.customerCount === 1 ? " customer" : " customers");
    tweenRs($("statCashIn"), s.cashIn);
    tweenRs($("statCashOut"), s.cashOut);
    $("statNet").textContent = "net " + rs(s.netCash) + " - expenses " + rs(s.expenses);
    tweenNum($("statPending"), s.pendingCount);
  }


  /* ---------- Khata graph: animated, from the same entries ---------- */
  const REDUCED = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function tweenRs(el, to) {
    if (!el) return;
    const from = Number(el.dataset.value || 0);
    el.dataset.value = to;
    if (REDUCED || from === to) { el.textContent = rs(to); return; }
    const start = performance.now(), span = 700;
    function step(now) {
      const t = Math.min(1, (now - start) / span);
      const eased = 1 - Math.pow(1 - t, 4);
      el.textContent = rs(Math.round(from + (to - from) * eased));
      if (t < 1 && Number(el.dataset.value) === to) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function tweenNum(el, to) {
    if (!el) return;
    const from = Number(el.dataset.value || 0);
    el.dataset.value = to;
    if (REDUCED || from === to) { el.textContent = String(to); return; }
    const start = performance.now(), span = 600;
    function step(now) {
      const t = Math.min(1, (now - start) / span);
      const eased = 1 - Math.pow(1 - t, 4);
      el.textContent = String(Math.round(from + (to - from) * eased));
      if (t < 1 && Number(el.dataset.value) === to) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function tweenPct(el, to) {
    if (!el) return;
    const from = Number(el.dataset.value || 0);
    el.dataset.value = to;
    if (REDUCED || from === to) { el.textContent = to + "%"; return; }
    const start = performance.now(), span = 950;
    function step(now) {
      const t = Math.min(1, (now - start) / span);
      const eased = 1 - Math.pow(1 - t, 4);
      el.textContent = Math.round(from + (to - from) * eased) + "%";
      if (t < 1 && Number(el.dataset.value) === to) requestAnimationFrame(step);
      else if (t >= 1) el.textContent = to + "%";
    }
    requestAnimationFrame(step);
  }
  function dayKey(date) {
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") +
      "-" + String(date.getDate()).padStart(2, "0");
  }
  let cashSignature = "";
  function renderGraph() {
    const chart = $("cashChart");
    if (!chart) return;
    const now = new Date();
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      days.push({ key: dayKey(d), label: i === 0 ? "Aaj"
        : d.toLocaleDateString("en-GB", { weekday: "short" }), inAmt: 0, outAmt: 0 });
    }
    const byKey = {};
    days.forEach((d) => { byKey[d.key] = d; });
    let todayEntries = 0;
    state.entries.forEach((e) => {
      const key = dayKey(new Date(e.at));
      if (key === days[6].key) todayEntries++;
      const day = byKey[key];
      if (!day) return;
      if (e.type === "cash_sale" || e.type === "repayment") day.inAmt += e.total || 0;
      if (e.type === "stock_in" || e.type === "expense") day.outAmt += e.total || 0;
    });
    $("todayCount").textContent = String(todayEntries);

    const signature = days.map((d) => d.inAmt + "/" + d.outAmt).join(",");
    if (signature !== cashSignature) {
      cashSignature = signature;
      const max = Math.max.apply(null,
        days.flatMap((d) => [d.inAmt, d.outAmt]).concat([1]));
      chart.innerHTML = days.map((d) =>
        '<div class="cash-col">' +
        '<div class="cash-bars">' +
        '<span class="cash-bar bar-in" title="Cash andar ' + rs(d.inAmt) +
        '" style="height:' + Math.max(2, Math.round(d.inAmt / max * 100)) + '%"></span>' +
        '<span class="cash-bar bar-out" title="Cash bahar ' + rs(d.outAmt) +
        '" style="height:' + Math.max(2, Math.round(d.outAmt / max * 100)) + '%"></span>' +
        '</div><span class="cash-day">' + esc(d.label) + "</span></div>"
      ).join("");
    }

    const sum = H.summary(state);
    const pct = sum.creditGiven > 0
      ? Math.min(100, Math.round(sum.repaid / sum.creditGiven * 100)) : 0;
    const ring = $("recoveryRing");
    const circumference = 2 * Math.PI * 52;
    ring.style.strokeDasharray = circumference.toFixed(1);
    ring.style.strokeDashoffset = (circumference * (1 - pct / 100)).toFixed(1);
    tweenPct($("recoveryPct"), pct);
    $("recoveryNote").textContent = sum.creditGiven > 0
      ? rs(sum.repaid) + " wapas aaya, kul " + rs(sum.creditGiven) +
        " udhaar mein se. Baqaya " + rs(sum.outstanding) + "."
      : "Abhi udhaar darj nahi hua.";

    const due = Object.keys(state.customers)
      .filter((n) => state.customers[n].balance > 0)
      .sort((a, b) => state.customers[b].balance - state.customers[a].balance)
      .slice(0, 5);
    const top = $("topDue");
    if (!due.length) {
      top.innerHTML = '<p class="empty">Kisi ka baqaya nahi. Khata saaf hai.</p>';
    } else {
      const maxDue = state.customers[due[0]].balance;
      top.innerHTML = due.map((n) =>
        '<div class="due-row"><span class="due-name">' + esc(n) + "</span>" +
        '<span class="due-track"><span class="due-fill" data-w="' +
        Math.round(state.customers[n].balance / maxDue * 100) +
        '"></span></span><strong>' + rs(state.customers[n].balance) +
        "</strong></div>").join("");
      requestAnimationFrame(() => requestAnimationFrame(() => {
        top.querySelectorAll(".due-fill").forEach((f, i) => {
          f.style.transitionDelay = (i * 80) + "ms";
          f.style.transform = "scaleX(" + (Number(f.dataset.w) / 100) + ")";
        });
      }));
    }
  }
  function tickGraphClock() {
    const el = $("graphClock");
    if (el) el.textContent = new Date().toLocaleTimeString("en-GB");
  }
  setInterval(tickGraphClock, 1000);

  function renderPending() {
    const box = $("pendingList");
    if (!state.pending.length) {
      box.innerHTML = '<p class="empty">Kuch ruka hua nahi. Har darj entry parakh se guzar chuki hai.</p>';
      return;
    }
    box.innerHTML = state.pending.map((p) =>
      '<div class="pending-item">' +
        '<span class="pending-stamp">Ruki hui</span>' +
        '<p class="original">' + esc(p.entry.original) + "</p>" +
        "<ul>" + p.issues.map((i) => "<li>" + esc(i.message) + "</li>").join("") + "</ul>" +
        '<div class="pending-actions">' +
          '<button type="button" class="btn btn-approve" data-approve="' + p.id + '">Manzoor - darj karein</button>' +
          '<button type="button" class="btn btn-reject" data-reject="' + p.id + '">Radd karein</button>' +
        "</div>" +
      "</div>"
    ).join("");
    box.querySelectorAll("[data-approve]").forEach((btn) =>
      btn.addEventListener("click", () => {
        H.approvePending(state, Number(btn.dataset.approve));
        setResult("Held entry approved and applied to the books.", "ok");
        save(); renderAll();
      }));
    box.querySelectorAll("[data-reject]").forEach((btn) =>
      btn.addEventListener("click", () => {
        H.rejectPending(state, Number(btn.dataset.reject));
        setResult("Held entry rejected. No balance was changed.", "ok");
        save(); renderAll();
      }));
  }

  function matchesSearch(text) {
    const q = $("searchInput").value.trim().toLowerCase();
    return !q || String(text || "").toLowerCase().includes(q);
  }

  function renderLedger() {
    const rows = [...state.entries].reverse()
      .filter((e) => matchesSearch([e.customer, e.productName, e.original, e.label].join(" ")));
    if (!rows.length) {
      $("tabLedger").innerHTML = '<p class="empty">Roznamcha khaali hai. Bayein safhay par pehli entry likhein, ya demo khata kholein.</p>';
      return;
    }
    // Dr = maal ya cash bahar (udhaar, stock, kharcha); Cr = cash andar (naqad, wasooli)
    const isDr = (e) => e.type === "credit_sale" || e.type === "stock_in" || e.type === "expense";
    let drTotal = 0, crTotal = 0;
    rows.forEach((e) => { if (isDr(e)) drTotal += e.total || 0; else crTotal += e.total || 0; });
    $("tabLedger").innerHTML =
      "<table><thead><tr><th class=\"folio-no\">No.</th><th class=\"date-cell\">Tareekh</th><th>Tafseel</th>" +
      "<th class=\"num\">Miqdar</th><th class=\"num\">Bahar (Dr)</th><th class=\"num\">Andar (Cr)</th></tr></thead><tbody>" +
      rows.map((e) =>
        '<tr><td class="folio-no">' + esc(e.id) + '</td><td class="date-cell">' + tareekh(e.at) + "</td>" +
        "<td>" + badge(e.type) + " <strong>" + esc(e.customer || e.productName || e.label || "-") + "</strong>" +
          (e.customer && e.productName ? " - " + esc(e.productName) : "") +
          '<div class="row-original">' + esc(e.original) + "</div></td>" +
        '<td class="num">' + (e.qty !== null && e.qty !== undefined && e.type !== "repayment" ? esc(e.qty + " " + (e.unit || "")) : "-") + "</td>" +
        '<td class="num dr">' + (isDr(e) ? rs(e.total) : "-") + "</td>" +
        '<td class="num cr">' + (isDr(e) ? "-" : rs(e.total)) + "</td></tr>"
      ).join("") +
      '</tbody><tfoot><tr><td colspan="4">Kul (jo nazar aa raha hai)</td>' +
      '<td class="num dr">' + rs(drTotal) + '</td><td class="num cr">' + rs(crTotal) + "</td></tr></tfoot></table>";
  }

  function renderCustomers() {
    const names = Object.keys(state.customers)
      .filter((n) => matchesSearch(n))
      .sort((a, b) => state.customers[b].balance - state.customers[a].balance);
    if (!names.length) {
      $("tabCustomers").innerHTML = '<p class="empty">Abhi koi gahak nahi. Udhaar entry se gahak khud ban jata hai.</p>';
      return;
    }
    let due = 0;
    names.forEach((n) => { due += state.customers[n].balance; });
    $("tabCustomers").innerHTML =
      "<table><thead><tr><th>Gahak</th><th class=\"num\">Udhaar diya (Dr)</th><th class=\"num\">Wasool (Cr)</th><th class=\"num\">Baqaya</th></tr></thead><tbody>" +
      names.map((n) => {
        const c = state.customers[n];
        return '<tr><td><button type="button" class="customer-link" data-customer="' + esc(n) + '">' + esc(n) + "</button></td>" +
          '<td class="num dr">' + rs(c.creditTotal) + '</td><td class="num cr">' + rs(c.repaidTotal) + "</td>" +
          '<td class="num baqaya">' + rs(c.balance) + (c.balance > 0 ? " Dr" : "") + "</td></tr>";
      }).join("") +
      '</tbody><tfoot><tr><td colspan="3">Kul baqaya udhaar</td><td class="num">' + rs(due) + "</td></tr></tfoot></table>" +
      '<p class="hint" style="margin-top:10px">Gahak ke naam par click karein - us ka hisaab (statement) neeche khul jayega, print ke liye tayyar.</p>';
    $("tabCustomers").querySelectorAll("[data-customer]").forEach((btn) =>
      btn.addEventListener("click", () => { statementCustomer = btn.dataset.customer; renderStatement(); }));
  }

  function renderInventory() {
    const ids = Object.keys(state.inventory)
      .filter((id) => matchesSearch((H.catalogItem(id) || {}).name || id))
      .sort();
    if (!ids.length) {
      $("tabInventory").innerHTML = '<p class="empty">Stock darj nahi. Misaal: stock mein 50 kilo cheeni aayi 170 per kilo</p>';
      return;
    }
    $("tabInventory").innerHTML =
      "<table><thead><tr><th>Cheez</th><th class=\"num\">Baqaya stock</th><th>Halat</th></tr></thead><tbody>" +
      ids.map((id) => {
        const s = state.inventory[id];
        const item = H.catalogItem(id);
        const low = s.qty <= 2;
        return "<tr><td><strong>" + esc(item ? item.name : id) + '</strong></td><td class="num baqaya">' + esc(s.qty + " " + s.unit) + "</td>" +
          "<td>" + (low ? '<span class="low">Kam hai - mangwayein</span>' : '<span class="stock-ok">Theek hai</span>') + "</td></tr>";
      }).join("") + "</tbody></table>";
  }

  function renderStatement() {
    const card = $("statementCard");
    if (!statementCustomer || !state.customers[statementCustomer]) { card.hidden = true; return; }
    const st = H.customerStatement(state, statementCustomer);
    card.hidden = false;
    $("statementHeading").textContent = st.name + " - hisaab";
    let running = 0;
    const bodyRows = st.rows.map((e) => {
      const dr = e.type === "credit_sale";
      running += dr ? (e.total || 0) : -(e.total || 0);
      return '<tr><td class="date-cell">' + tareekh(e.at) + "</td><td>" + badge(e.type) + " " + esc(e.original) + "</td>" +
        '<td class="num dr">' + (dr ? rs(e.total) : "-") + "</td>" +
        '<td class="num cr">' + (dr ? "-" : rs(e.total)) + "</td>" +
        '<td class="num baqaya">' + rs(running) + "</td></tr>";
    }).join("");
    $("statementBody").innerHTML =
      '<div class="statement-totals">' +
        "<span>Udhaar diya <strong>" + rs(st.creditTotal) + "</strong></span>" +
        "<span>Wasool <strong>" + rs(st.repaidTotal) + "</strong></span>" +
        '<span class="due">Baqaya dena hai <strong>' + rs(st.balance) + "</strong></span>" +
      "</div>" +
      "<table><thead><tr><th class=\"date-cell\">Tareekh</th><th>Tafseel</th><th class=\"num\">Udhaar (Dr)</th>" +
      "<th class=\"num\">Wasooli (Cr)</th><th class=\"num\">Baqaya</th></tr></thead><tbody>" +
      bodyRows +
      '</tbody><tfoot><tr><td colspan="2">Kul</td><td class="num dr">' + rs(st.creditTotal) +
      '</td><td class="num cr">' + rs(st.repaidTotal) + '</td><td class="num">' + rs(st.balance) +
      "</td></tr></tfoot></table>";
    card.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function renderAll() {
    renderStats(); renderGraph(); renderPending(); renderLedger(); renderCustomers(); renderInventory();
    renderStatement(); renderPreview();
  }

  function setResult(msg, cls) {
    const el = $("resultMsg");
    el.textContent = msg;
    el.className = "result " + cls;
  }

  function record() {
    const text = entryInput.value.trim();
    if (!text) { setResult("Write an entry first.", "held"); entryInput.focus(); return; }
    const result = H.submit(state, text);
    if (result.status === "applied") {
      const warn = result.issues.length ? " Warning: " + result.issues[0].message : "";
      setResult("Recorded and applied to the books." + warn, "ok");
      entryInput.value = "";
    } else {
      setResult("Held for review - no balance changed. " + result.issues[0].message, "held");
    }
    save(); renderAll(); entryInput.focus();
  }

  $("recordBtn").addEventListener("click", record);
  entryInput.addEventListener("input", renderPreview);
  entryInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); record(); }
  });
  document.querySelectorAll(".chip").forEach((chip) =>
    chip.addEventListener("click", () => {
      entryInput.value = chip.textContent.trim();
      renderPreview(); entryInput.focus();
    }));
  document.querySelectorAll(".tab").forEach((tab) =>
    tab.addEventListener("click", () => {
      activeTab = tab.dataset.tab;
      document.querySelectorAll(".tab").forEach((t) => {
        t.classList.toggle("active", t === tab);
        t.setAttribute("aria-selected", t === tab ? "true" : "false");
      });
      $("tabLedger").hidden = activeTab !== "ledger";
      $("tabCustomers").hidden = activeTab !== "customers";
      $("tabInventory").hidden = activeTab !== "inventory";
    }));
  $("searchInput").addEventListener("input", () => { renderLedger(); renderCustomers(); renderInventory(); });
  $("demoBtn").addEventListener("click", () => {
    if (state.entries.length && !window.confirm("Demo data will be added to the current book. Continue?")) return;
    H.seedDemo(state);
    setResult("Demo data loaded: a week of stock, udhaar, repayments and one bill.", "ok");
    save(); renderAll();
  });
  $("exportBtn").addEventListener("click", () => {
    const blob = new Blob([H.toCSV(state)], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "hisabguard-ledger.csv"; a.click();
    URL.revokeObjectURL(url);
  });
  $("undoBtn").addEventListener("click", () => {
    const removed = H.undoLast(state);
    setResult(removed ? "Undone: " + removed.original : "Nothing to undo.", "ok");
    save(); renderAll();
  });
  $("backupBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "hisabguard-backup.json"; a.click();
    URL.revokeObjectURL(url);
  });
  $("restoreBtn").addEventListener("click", () => $("restoreFile").click());
  $("restoreFile").addEventListener("change", (ev) => {
    const file = ev.target.files[0];
    if (!file) return;
    file.text().then((text) => {
      try {
        const parsed = JSON.parse(text);
        if (!parsed || !Array.isArray(parsed.entries) || !Array.isArray(parsed.pending) ||
            typeof parsed.customers !== "object" || typeof parsed.inventory !== "object") {
          throw new Error("shape");
        }
        state = parsed;
        H.syncNextId(state);
        statementCustomer = null;
        setResult("Backup restored.", "ok");
        save(); renderAll();
      } catch (err) {
        setResult("That file is not a HisabGuard backup. Nothing was changed.", "held");
      }
      ev.target.value = "";
    });
  });
  $("clearBtn").addEventListener("click", () => {
    if (!window.confirm("Clear the whole book? This cannot be undone.")) return;
    state = H.emptyState();
    statementCustomer = null;
    setResult("Book cleared.", "ok");
    save(); renderAll();
  });
  $("printBtn").addEventListener("click", () => window.print());

  renderAll();
  tickGraphClock();
})();
