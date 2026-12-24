"use strict";
(function () {
  const H = window.HisabGuard;
  const STORAGE_KEY = "hisabguard-state-v1";
  const TYPE_LABELS = {
    credit_sale: ["Udhaar", "badge-credit"],
    cash_sale: ["Cash sale", "badge-cash"],
    repayment: ["Repayment", "badge-repay"],
    stock_in: ["Stock in", "badge-stock"],
    expense: ["Expense", "badge-expense"],
    unknown: ["Unknown", "badge-expense"]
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
  function badge(type) {
    const [label, cls] = TYPE_LABELS[type] || TYPE_LABELS.unknown;
    return '<span class="badge ' + cls + '">' + label + "</span>";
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
      box.innerHTML = '<span class="preview-empty">Start typing and the understood entry will appear here before you save it.</span>';
      return;
    }
    const entry = H.parseEntry(text);
    const issues = H.checkEntry(state, entry);
    const critical = issues.filter((i) => i.severity === "critical");
    let html = "<dl>" + describeEntry(entry)
      .map(([k, v]) => "<dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd>").join("") + "</dl>";
    if (critical.length) {
      html += '<p class="warn">This will be held for review: ' + esc(critical[0].message) + "</p>";
    } else if (issues.length) {
      html += '<p class="warn">Warning: ' + esc(issues[0].message) + "</p>";
    } else {
      html += '<p class="ok">All hisaab checks pass.</p>';
    }
    box.innerHTML = html;
  }

  function renderStats() {
    const s = H.summary(state);
    $("statOutstanding").textContent = rs(s.outstanding);
    $("statCustomers").textContent = s.customerCount + (s.customerCount === 1 ? " customer" : " customers");
    $("statCashIn").textContent = rs(s.cashIn);
    $("statCashOut").textContent = rs(s.cashOut);
    $("statNet").textContent = "net " + rs(s.netCash) + " - expenses " + rs(s.expenses);
    $("statPending").textContent = String(s.pendingCount);
  }

  function renderPending() {
    const box = $("pendingList");
    if (!state.pending.length) {
      box.innerHTML = '<p class="empty">Nothing waiting. Every recorded entry passed its checks.</p>';
      return;
    }
    box.innerHTML = state.pending.map((p) =>
      '<div class="pending-item">' +
        '<p class="original">' + esc(p.entry.original) + "</p>" +
        "<ul>" + p.issues.map((i) => "<li>" + esc(i.message) + "</li>").join("") + "</ul>" +
        '<div class="pending-actions">' +
          '<button type="button" class="btn btn-approve" data-approve="' + p.id + '">Approve and apply</button>' +
          '<button type="button" class="btn btn-reject" data-reject="' + p.id + '">Reject</button>' +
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
      $("tabLedger").innerHTML = '<p class="empty">No entries yet. Record one on the left, or load the demo data.</p>';
      return;
    }
    $("tabLedger").innerHTML =
      "<table><thead><tr><th>Type</th><th>Who / what</th><th class=\"num\">Qty</th><th class=\"num\">Total</th></tr></thead><tbody>" +
      rows.map((e) =>
        "<tr><td>" + badge(e.type) + "</td>" +
        "<td><strong>" + esc(e.customer || e.productName || e.label || "-") + "</strong>" +
          (e.customer && e.productName ? " - " + esc(e.productName) : "") +
          '<div class="row-original">' + esc(e.original) + "</div></td>" +
        '<td class="num">' + (e.qty !== null && e.qty !== undefined && e.type !== "repayment" ? esc(e.qty + " " + (e.unit || "")) : "-") + "</td>" +
        '<td class="num">' + rs(e.total) + "</td></tr>"
      ).join("") + "</tbody></table>";
  }

  function renderCustomers() {
    const names = Object.keys(state.customers)
      .filter((n) => matchesSearch(n))
      .sort((a, b) => state.customers[b].balance - state.customers[a].balance);
    if (!names.length) {
      $("tabCustomers").innerHTML = '<p class="empty">No customers yet. Udhaar entries create customers automatically.</p>';
      return;
    }
    $("tabCustomers").innerHTML =
      "<table><thead><tr><th>Customer</th><th class=\"num\">Udhaar given</th><th class=\"num\">Repaid</th><th class=\"num\">Balance</th></tr></thead><tbody>" +
      names.map((n) => {
        const c = state.customers[n];
        return '<tr><td><button type="button" class="customer-link" data-customer="' + esc(n) + '">' + esc(n) + "</button></td>" +
          '<td class="num">' + rs(c.creditTotal) + '</td><td class="num">' + rs(c.repaidTotal) + "</td>" +
          '<td class="num"><strong>' + rs(c.balance) + "</strong></td></tr>";
      }).join("") + "</tbody></table>" +
      '<p class="hint" style="margin-top:10px">Select a customer to see and print their statement.</p>';
    $("tabCustomers").querySelectorAll("[data-customer]").forEach((btn) =>
      btn.addEventListener("click", () => { statementCustomer = btn.dataset.customer; renderStatement(); }));
  }

  function renderInventory() {
    const ids = Object.keys(state.inventory)
      .filter((id) => matchesSearch((H.catalogItem(id) || {}).name || id))
      .sort();
    if (!ids.length) {
      $("tabInventory").innerHTML = '<p class="empty">No stock recorded yet. Try: stock mein 50 kilo cheeni aayi 170 per kilo</p>';
      return;
    }
    $("tabInventory").innerHTML =
      "<table><thead><tr><th>Item</th><th class=\"num\">In stock</th><th>Status</th></tr></thead><tbody>" +
      ids.map((id) => {
        const s = state.inventory[id];
        const item = H.catalogItem(id);
        const low = s.qty <= 2;
        return "<tr><td>" + esc(item ? item.name : id) + '</td><td class="num">' + esc(s.qty + " " + s.unit) + "</td>" +
          "<td>" + (low ? '<span class="low">Low - reorder</span>' : "OK") + "</td></tr>";
      }).join("") + "</tbody></table>";
  }

  function renderStatement() {
    const card = $("statementCard");
    if (!statementCustomer || !state.customers[statementCustomer]) { card.hidden = true; return; }
    const st = H.customerStatement(state, statementCustomer);
    card.hidden = false;
    $("statementHeading").textContent = "Statement - " + st.name;
    $("statementBody").innerHTML =
      '<div class="statement-totals">' +
        "<span>Udhaar given <strong>" + rs(st.creditTotal) + "</strong></span>" +
        "<span>Repaid <strong>" + rs(st.repaidTotal) + "</strong></span>" +
        "<span>Balance owed <strong>" + rs(st.balance) + "</strong></span>" +
      "</div>" +
      "<table><thead><tr><th>Type</th><th>Entry</th><th class=\"num\">Amount</th></tr></thead><tbody>" +
      st.rows.map((e) =>
        "<tr><td>" + badge(e.type) + '</td><td>' + esc(e.original) + '</td><td class="num">' + rs(e.total) + "</td></tr>"
      ).join("") + "</tbody></table>";
    card.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function renderAll() {
    renderStats(); renderPending(); renderLedger(); renderCustomers(); renderInventory();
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
})();
