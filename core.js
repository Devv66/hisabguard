"use strict";
/*
 * HisabGuard core engine.
 * Deterministic Roman Urdu / Urdu / English ledger parsing.
 * No language model is used for money. Every amount is checked by
 * accounting rules before it is allowed to change a balance.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.HisabGuard = api;
})(typeof self !== "undefined" ? self : this, function () {

  const URDU_MAP = {
    "ادھار": "udhaar", "واپس": "wapas", "نقد": "cash", "کیش": "cash",
    "چینی": "cheeni", "آٹا": "aata", "دودھ": "doodh", "چائے": "chai",
    "چاول": "chawal", "تیل": "tail", "صابن": "sabun", "انڈے": "anday",
    "انڈا": "anday", "دال": "daal", "نمک": "namak", "کو": "ko", "نے": "ne",
    "دیا": "diye", "دیے": "diye", "دی": "diye", "آیا": "aaye", "آئے": "aaye",
    "آئی": "aaye", "اسٹاک": "stock", "کلو": "kilo", "پیکٹ": "packet",
    "درجن": "dozen", "لیٹر": "litre", "روپے": "rupees", "فی": "per",
    "میں": "mein", "جمع": "jama", "خریدا": "kharida", "منگوایا": "mangwaya",
    "بسکٹ": "biscuit", "گھی": "ghee", "مرچ": "mirch", "ہلدی": "haldi",
    "ایک": "ek", "دو": "do", "تین": "teen", "چار": "char", "پانچ": "paanch",
    "چھ": "chhe", "سات": "saat", "آٹھ": "aath", "نو": "nau", "دس": "dus",
    "سو": "sau", "ہزار": "hazaar", "بل": "bill", "بجلی": "bijli"
  };

  const NUMBER_WORDS = {
    ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5,
    chhe: 6, chay: 6, che: 6, saat: 7, aath: 8, nau: 9, dus: 10, das: 10,
    gyarah: 11, barah: 12, terah: 13, chaudah: 14, pandrah: 15,
    solah: 16, satrah: 17, atharah: 18, unnees: 19, bees: 20,
    pachees: 25, tees: 30, chalees: 40, pachaas: 50, pachas: 50,
    saath: 60, sattar: 70, assi: 80, nabbe: 90, sau: 100, hazaar: 1000,
    aadha: 0.5, adha: 0.5, dedh: 1.5, dhai: 2.5,
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
    eight: 8, nine: 9, ten: 10
  };

  const UNITS = {
    kilo: "kg", kg: "kg", kilogram: "kg",
    gram: "g", gm: "g",
    litre: "litre", liter: "litre", ltr: "litre",
    packet: "packet", pack: "packet", pkt: "packet",
    dozen: "dozen", darjan: "dozen",
    piece: "piece", pc: "piece", adad: "piece",
    bottle: "bottle", dabba: "dabba", box: "dabba",
    bori: "bori", sack: "bori"
  };

  // Reference prices are only a sanity check. A shop can override them;
  // a large deviation raises a warning, it never rewrites the amount.
  const CATALOG = [
    { id: "cheeni", name: "Cheeni (sugar)", aliases: ["cheeni", "sugar", "chini"], unit: "kg", price: 180 },
    { id: "aata", name: "Aata (flour)", aliases: ["aata", "atta", "flour"], unit: "kg", price: 140 },
    { id: "chawal", name: "Chawal (rice)", aliases: ["chawal", "rice"], unit: "kg", price: 320 },
    { id: "doodh", name: "Doodh (milk)", aliases: ["doodh", "milk"], unit: "litre", price: 180 },
    { id: "chai", name: "Chai (tea)", aliases: ["chai", "tea", "patti"], unit: "packet", price: 450 },
    { id: "tail", name: "Tail (cooking oil)", aliases: ["tail", "oil", "tel"], unit: "litre", price: 560 },
    { id: "ghee", name: "Ghee", aliases: ["ghee", "ghi"], unit: "kg", price: 650 },
    { id: "sabun", name: "Sabun (soap)", aliases: ["sabun", "soap"], unit: "piece", price: 120 },
    { id: "anday", name: "Anday (eggs)", aliases: ["anday", "anda", "eggs", "egg"], unit: "dozen", price: 360 },
    { id: "daal", name: "Daal (lentils)", aliases: ["daal", "dal", "lentils"], unit: "kg", price: 280 },
    { id: "namak", name: "Namak (salt)", aliases: ["namak", "salt"], unit: "packet", price: 80 },
    { id: "biscuit", name: "Biscuit", aliases: ["biscuit", "biscuits"], unit: "packet", price: 60 },
    { id: "mirch", name: "Mirch (chilli)", aliases: ["mirch", "chilli", "chili"], unit: "packet", price: 150 },
    { id: "haldi", name: "Haldi (turmeric)", aliases: ["haldi", "turmeric"], unit: "packet", price: 120 },
    { id: "shampoo", name: "Shampoo", aliases: ["shampoo", "shampu"], unit: "bottle", price: 350 },
    { id: "dahi", name: "Dahi (yoghurt)", aliases: ["dahi", "yoghurt", "yogurt"], unit: "kg", price: 240 }
  ];

  const STOP_WORDS = new Set([
    "ko", "ne", "mein", "main", "udhaar", "udhar", "cash", "naqad", "wapas",
    "diye", "diya", "di", "aaye", "aayi", "aaya", "stock", "per", "fi",
    "each", "rate", "rupees", "rupay", "rs", "pkr", "jama", "karwaye",
    "karwaya", "kharida", "mangwaya", "liya", "liye", "becha", "bheja",
    "ka", "ki", "ke", "aur", "total", "bill", "expense", "kharcha",
    "aaj", "kal", "subah", "shaam", "wala", "wali"
  ]);

  function normalize(text) {
    let t = String(text || "").trim().toLowerCase();
    // Urdu / Arabic-Indic digits to ASCII digits.
    t = t.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
    t = t.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
    for (const [urdu, roman] of Object.entries(URDU_MAP)) {
      t = t.split(urdu).join(" " + roman + " ");
    }
    t = t.replace(/(\d),(?=\d)/g, "$1"); // 1,500 -> 1500
    t = t.replace(/[^\p{L}\p{N}.]+/gu, " ");
    return t.replace(/\s+/g, " ").trim();
  }

  function titleCase(s) {
    return String(s || "").replace(/\b\w/g, (c) => c.toUpperCase());
  }

  // Scan tokens for numbers, merging compounds such as
  // "do sau" (200), "paanch sau pachaas" (550), "ek hazaar" (1000).
  function scanNumbers(tokens) {
    const found = [];
    let i = 0;
    while (i < tokens.length) {
      const tok = tokens[i];
      const isDigit = /^\d+(\.\d+)?$/.test(tok);
      if (!isDigit && !(tok in NUMBER_WORDS)) { i++; continue; }
      let value = isDigit ? parseFloat(tok) : NUMBER_WORDS[tok];
      let end = i;
      // Compound word numbers only (digits stand alone).
      if (!isDigit) {
        let total = 0;
        let current = value;
        let j = i + 1;
        let consumed = false;
        while (j < tokens.length && tokens[j] in NUMBER_WORDS) {
          const next = NUMBER_WORDS[tokens[j]];
          if (next === 100 || next === 1000) {
            current = (current || 1) * next;
            consumed = true;
            j++;
          } else if (next < 100 && current >= 100) {
            total += current;
            current = next;
            consumed = true;
            j++;
          } else break;
        }
        if (consumed) { value = total + current; end = j - 1; }
      }
      found.push({ value, start: i, end });
      i = end + 1;
    }
    return found;
  }

  function findProduct(tokens) {
    for (let i = 0; i < tokens.length; i++) {
      for (const item of CATALOG) {
        if (item.aliases.includes(tokens[i])) return { item, index: i };
      }
    }
    return null;
  }

  function catalogItem(id) {
    return CATALOG.find((c) => c.id === id) || null;
  }

  function parseEntry(rawText) {
    const original = String(rawText || "").trim();
    const normalized = normalize(original);
    const tokens = normalized ? normalized.split(" ") : [];
    const numbers = scanNumbers(tokens);
    const has = (...words) => words.some((w) => tokens.includes(w));

    // ---- entry type -------------------------------------------------
    let type = "unknown";
    const isRepayment = has("wapas", "jama") && !has("stock");
    const isStockIn = has("stock", "mangwaya", "kharida") ||
      (has("aaye", "aayi", "aaya") && !has("ko"));
    const isExpense = has("bill", "kharcha", "expense", "kiraya", "rent");
    if (isRepayment) type = "repayment";
    else if (isStockIn) type = "stock_in";
    else if (isExpense) type = "expense";
    else if (has("udhaar", "udhar")) type = "credit_sale";
    else if (has("cash", "naqad")) type = "cash_sale";
    else if (has("ko")) type = "credit_sale"; // shop default: name ko ... = udhaar
    else if (findProduct(tokens)) type = "cash_sale";

    // ---- customer ----------------------------------------------------
    let customer = null;
    const koIdx = tokens.indexOf("ko");
    const neIdx = tokens.indexOf("ne");
    const nameIdx = koIdx > 0 ? koIdx : (neIdx > 0 ? neIdx : -1);
    if (nameIdx > 0) {
      const nameTokens = [];
      for (let i = nameIdx - 1; i >= 0 && nameTokens.length < 2; i--) {
        const t = tokens[i];
        if (STOP_WORDS.has(t) || /^\d/.test(t) || (t in NUMBER_WORDS) || (t in UNITS)) break;
        if (CATALOG.some((c) => c.aliases.includes(t))) break;
        nameTokens.unshift(t);
      }
      if (nameTokens.length) customer = titleCase(nameTokens.join(" "));
    }

    // ---- product / quantity / unit ----------------------------------
    const productHit = findProduct(tokens);
    const product = productHit ? productHit.item : null;
    let unit = product ? product.unit : null;
    let unitIndex = -1;
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i] in UNITS) { unit = UNITS[tokens[i]]; unitIndex = i; break; }
    }

    // ---- amounts ------------------------------------------------------
    let qty = null, unitPrice = null, total = null;
    const used = new Set();

    // quantity: number immediately before a unit word
    if (unitIndex > 0) {
      const q = numbers.find((n) => n.end === unitIndex - 1);
      if (q) { qty = q.value; used.add(q); }
    }
    // unit price: "170 per kilo" (price before per, the common shop
    // phrasing) or "per kilo 170" / "rate 170" (price after).
    for (let i = 0; i < tokens.length; i++) {
      if (["per", "fi", "each", "rate"].includes(tokens[i])) {
        const before = numbers.find((n) => n.end === i - 1 && !used.has(n));
        const after = numbers.find((n) => n.start > i && n.start <= i + 2 && !used.has(n));
        const p = tokens[i] === "rate" ? (after || before) : (before || after);
        if (p) { unitPrice = p.value; used.add(p); }
        break;
      }
    }
    // remaining numbers: the total is the last unused one, except a
    // lone number before a product name which reads as quantity.
    const rest = numbers.filter((n) => !used.has(n));
    if (rest.length) {
      const last = rest[rest.length - 1];
      if (qty === null && productHit && last.end === productHit.index - 1 && rest.length === 1 && type !== "repayment") {
        qty = last.value;
      } else {
        total = last.value;
        const extra = rest.slice(0, -1);
        if (qty === null && extra.length) qty = extra[0].value;
      }
    }
    if (qty === null && product && (type === "credit_sale" || type === "cash_sale" || type === "stock_in")) qty = 1;
    if (total === null && qty !== null && unitPrice !== null) total = round2(qty * unitPrice);
    if (unitPrice === null && qty && total !== null && qty !== 0) unitPrice = round2(total / qty);

    // expense label, e.g. "bijli bill 2500"
    let label = null;
    if (type === "expense") {
      const words = tokens.filter((t) => !/^\d/.test(t) && !(t in NUMBER_WORDS));
      label = titleCase(words.join(" ")) || "Expense";
    }

    // ---- confidence ---------------------------------------------------
    let confidence = 0;
    if (type !== "unknown") confidence += 30;
    if (total !== null) confidence += 30;
    if (product || type === "repayment" || type === "expense") confidence += 20;
    if (customer || type === "stock_in" || type === "expense" || type === "cash_sale") confidence += 20;

    return {
      original, normalized, type, customer,
      productId: product ? product.id : null,
      productName: product ? product.name : null,
      qty, unit, unitPrice, total, label, confidence
    };
  }

  function round2(n) { return Math.round(n * 100) / 100; }

  function emptyState() {
    return {
      entries: [],        // applied entries
      pending: [],        // quarantined entries awaiting a human decision
      customers: {},      // name -> { balance, creditTotal, repaidTotal, entries }
      inventory: {},      // productId -> { qty, unit }
      cashIn: 0, cashOut: 0, creditGiven: 0, repaid: 0, expenses: 0
    };
  }

  function signature(e) {
    return [e.type, (e.customer || "").toLowerCase(), e.productId || "",
      e.qty ?? "", e.total ?? ""].join("|");
  }

  // Deterministic checks. Severity "critical" quarantines the entry:
  // it cannot touch a balance until the shopkeeper approves it.
  function checkEntry(state, entry) {
    const issues = [];
    const add = (code, severity, message) => issues.push({ code, severity, message });

    if (entry.type === "unknown") {
      add("unparsed", "critical", "Could not understand this entry. Rewrite it with a name, item and amount.");
    }
    if (entry.total === null || entry.total === undefined) {
      add("missing_amount", "critical", "No amount found. Add the total, for example 360.");
    } else if (entry.total <= 0) {
      add("bad_amount", "critical", "Amount must be greater than zero.");
    }
    // A minus sign is stripped by normalization; never silently turn
    // "-360" into a positive amount that touches a balance.
    if (/-\s*\d/.test(entry.original || "")) {
      add("negative_amount", "critical", "Negative amounts are not recorded. Write the amount without a minus sign.");
    }
    if (entry.qty !== null && entry.qty !== undefined && entry.qty <= 0 &&
        entry.type !== "repayment" && entry.type !== "expense") {
      add("bad_quantity", "critical", "Quantity must be greater than zero.");
    }
    // Selling in a different unit than the catalog tracks (for example
    // grams of an item stocked by the packet) must not move packet stock.
    const unitMismatch = entry.productId && entry.unit &&
      catalogItem(entry.productId) && entry.unit !== catalogItem(entry.productId).unit;
    if (unitMismatch) {
      add("unit_mismatch", "warning",
        `Unit differs from stock unit (${catalogItem(entry.productId).unit}). Recorded without changing stock.`);
    }
    if ((entry.type === "credit_sale" || entry.type === "repayment") && !entry.customer) {
      add("missing_customer", "critical", "No customer name found for an udhaar or repayment entry.");
    }
    if ((entry.type === "credit_sale" || entry.type === "cash_sale" || entry.type === "stock_in") && !entry.productId) {
      add("unknown_product", "warning", "Item not in the known list. It will be recorded without stock tracking.");
    }
    if (entry.qty !== null && entry.unitPrice !== null && entry.total !== null) {
      const expected = round2(entry.qty * entry.unitPrice);
      // Only flag when qty and a stated per-unit price both exist in text;
      // derived unit prices always match by construction.
      if (/\b(per|fi|each|rate)\b/.test(entry.normalized) && Math.abs(expected - entry.total) > 1) {
        add("amount_mismatch", "critical",
          `Hisaab mismatch: ${entry.qty} x ${entry.unitPrice} = ${expected}, but the entry says ${entry.total}.`);
      }
    }
    if (entry.productId && entry.unitPrice) {
      const ref = catalogItem(entry.productId);
      if (ref && entry.unit === ref.unit) {
        const ratio = entry.unitPrice / ref.price;
        const deviation = Math.abs(entry.unitPrice - ref.price) / ref.price;
        if (ratio >= 10 || ratio <= 0.1) {
          // An extra or missing zero is the classic counter typo. A rate
          // ten times the usual (or a tenth of it) is held for approval
          // instead of touching a balance on a warning alone.
          add("price_deviation_extreme", "critical",
            `Rate is far from usual: ${entry.unitPrice} per ${ref.unit} against a usual ${ref.price}. This looks like an extra or missing zero. Approve only if the rate is really this.`);
        } else if (deviation > 0.35) {
          add("price_deviation", "warning",
            `Rate looks unusual: ${entry.unitPrice} per ${ref.unit} against a usual ${ref.price}. Check for a typing mistake.`);
        }
      }
    }
    if (entry.total !== null && entry.total !== undefined && entry.total > 1000000) {
      // No single small-shop entry should move over ten lakh rupees
      // without the shopkeeper explicitly approving it first.
      add("absurd_amount", "critical",
        `Amount ${entry.total} is over Rs 1,000,000 for one entry. Approve only if this is really correct.`);
    }
    if ((entry.type === "credit_sale" || entry.type === "cash_sale") && entry.productId && entry.qty && !unitMismatch) {
      const stock = state.inventory[entry.productId];
      const available = stock ? stock.qty : 0;
      if (entry.qty > available) {
        add("insufficient_stock", "critical",
          `Stock is short: selling ${entry.qty} ${entry.unit || ""} but only ${available} in stock. Add stock first or approve if the shelf count differs.`);
      }
    }
    if (entry.type === "repayment" && entry.customer && entry.total !== null) {
      const cust = state.customers[entry.customer];
      const balance = cust ? cust.balance : 0;
      if (entry.total > balance) {
        add("overpayment", "critical",
          `${entry.customer} owes ${balance}, but repayment is ${entry.total}. Extra ${round2(entry.total - balance)} would make the balance negative.`);
      }
    }
    const sig = signature(entry);
    const duplicate = state.entries.some((e) => signature(e) === sig) ||
      state.pending.some((e) => signature(e.entry) === sig);
    if (duplicate && entry.type !== "unknown") {
      add("duplicate", "critical", "This looks like the same entry recorded twice. Approve only if it really happened twice.");
    }
    if (entry.confidence < 70 && entry.type !== "unknown") {
      add("low_confidence", "warning", "Some details were guessed. Please verify name, item and amount.");
    }
    return issues;
  }

  let nextId = 1;
  function applyToState(state, entry, at) {
    const record = Object.assign({}, entry, {
      id: nextId++, at: at || new Date().toISOString(), status: "applied"
    });
    state.entries.push(record);
    const total = entry.total || 0;
    const ensureCustomer = (name) => {
      if (!state.customers[name]) {
        state.customers[name] = { balance: 0, creditTotal: 0, repaidTotal: 0, entries: 0 };
      }
      return state.customers[name];
    };
    // Stock only moves when the entry unit matches the catalog unit.
    const refItem = entry.productId ? catalogItem(entry.productId) : null;
    const stockOk = Boolean(entry.productId && entry.qty && (!refItem || entry.unit === refItem.unit));
    const ensureStock = (id, unit) => {
      if (!state.inventory[id]) state.inventory[id] = { qty: 0, unit: unit || "" };
      return state.inventory[id];
    };

    if (entry.type === "credit_sale") {
      const c = ensureCustomer(entry.customer);
      c.balance = round2(c.balance + total);
      c.creditTotal = round2(c.creditTotal + total);
      c.entries++;
      state.creditGiven = round2(state.creditGiven + total);
      if (stockOk) ensureStock(entry.productId, entry.unit).qty = round2(ensureStock(entry.productId, entry.unit).qty - entry.qty);
    } else if (entry.type === "cash_sale") {
      state.cashIn = round2(state.cashIn + total);
      if (entry.customer) ensureCustomer(entry.customer).entries++;
      if (stockOk) {
        const s = ensureStock(entry.productId, entry.unit);
        s.qty = round2(s.qty - entry.qty);
      }
    } else if (entry.type === "repayment") {
      const c = ensureCustomer(entry.customer);
      c.balance = round2(c.balance - total);
      c.repaidTotal = round2(c.repaidTotal + total);
      c.entries++;
      state.repaid = round2(state.repaid + total);
      state.cashIn = round2(state.cashIn + total);
    } else if (entry.type === "stock_in") {
      state.cashOut = round2(state.cashOut + total);
      if (stockOk) {
        const s = ensureStock(entry.productId, entry.unit);
        s.qty = round2(s.qty + entry.qty);
      }
    } else if (entry.type === "expense") {
      state.expenses = round2(state.expenses + total);
      state.cashOut = round2(state.cashOut + total);
    }
    return record;
  }

  // Main entry point: parse, check, then apply or quarantine.
  function submit(state, rawText, at) {
    const entry = parseEntry(rawText);
    const issues = checkEntry(state, entry);
    const critical = issues.filter((i) => i.severity === "critical");
    if (critical.length) {
      const held = { id: nextId++, entry, issues, at: at || new Date().toISOString(), status: "pending" };
      state.pending.push(held);
      return { status: "pending", entry, issues, held };
    }
    const record = applyToState(state, entry, at);
    return { status: "applied", entry, issues, record };
  }

  function approvePending(state, pendingId, at) {
    const idx = state.pending.findIndex((p) => p.id === pendingId);
    if (idx === -1) return null;
    const [held] = state.pending.splice(idx, 1);
    const record = applyToState(state, held.entry, at);
    record.approvedWithWarnings = held.issues.map((i) => i.code);
    return record;
  }

  function rejectPending(state, pendingId) {
    const idx = state.pending.findIndex((p) => p.id === pendingId);
    if (idx === -1) return false;
    state.pending.splice(idx, 1);
    return true;
  }

  // Remove the last applied entry and rebuild every aggregate by
  // replaying the remaining entries, so balances can never drift
  // from the ledger after an undo.
  function undoLast(state) {
    if (!state.entries.length) return null;
    const removed = state.entries[state.entries.length - 1];
    const remaining = state.entries.slice(0, -1);
    const pending = state.pending;
    const fresh = emptyState();
    fresh.pending = pending;
    for (const e of remaining) {
      const record = applyToState(fresh, e, e.at);
      record.id = e.id;
      if (e.approvedWithWarnings) record.approvedWithWarnings = e.approvedWithWarnings;
    }
    Object.assign(state, fresh);
    syncNextId(state);
    return removed;
  }

  function summary(state) {
    const outstanding = Object.values(state.customers)
      .reduce((sum, c) => sum + Math.max(0, c.balance), 0);
    const lowStock = Object.entries(state.inventory)
      .filter(([, s]) => s.qty <= 2)
      .map(([id, s]) => ({ productId: id, name: (catalogItem(id) || {}).name || id, qty: s.qty, unit: s.unit }));
    return {
      outstanding: round2(outstanding),
      cashIn: state.cashIn, cashOut: state.cashOut,
      netCash: round2(state.cashIn - state.cashOut),
      creditGiven: state.creditGiven, repaid: state.repaid,
      expenses: state.expenses,
      customerCount: Object.values(state.customers).filter((c) => c.creditTotal > 0 || c.repaidTotal > 0).length,
      entryCount: state.entries.length,
      pendingCount: state.pending.length,
      lowStock
    };
  }

  function customerStatement(state, name) {
    const rows = state.entries.filter((e) => e.customer === name);
    const cust = state.customers[name] || { balance: 0, creditTotal: 0, repaidTotal: 0 };
    return { name, balance: cust.balance, creditTotal: cust.creditTotal, repaidTotal: cust.repaidTotal, rows };
  }

  function toCSV(state) {
    const esc = (v) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const head = "id,date,type,customer,product,qty,unit,unit_price,total,original";
    const lines = state.entries.map((e) => [
      e.id, e.at, e.type, e.customer || "", e.productName || e.label || "",
      e.qty ?? "", e.unit || "", e.unitPrice ?? "", e.total ?? "", e.original
    ].map(esc).join(","));
    return [head, ...lines].join("\n");
  }

  const DEMO_ENTRIES = [
    "stock mein 50 kilo cheeni aayi 170 per kilo",
    "stock mein 30 kilo aata aaya 130 per kilo",
    "stock mein 20 litre doodh aaya 170 per litre",
    "stock mein 10 packet chai aayi 420 per packet",
    "stock mein 15 dozen anday aaye 330 per dozen",
    "Ali ko 2 kilo cheeni udhaar 360",
    "Fatima ko 3 litre doodh udhaar 540",
    "Ahmed ko 1 packet chai cash 450",
    "Ali ne 200 wapas diye",
    "Bilal ko paanch kilo aata udhaar 700",
    "Fatima ne 540 wapas diye",
    "bijli bill 2500"
  ];

  function seedDemo(state) {
    const results = DEMO_ENTRIES.map((text) => submit(state, text));
    return results;
  }

  // After loading a saved state, move the id counter past every saved id
  // so new entries never reuse an old id.
  function syncNextId(state) {
    let max = 0;
    for (const e of state.entries || []) max = Math.max(max, e.id || 0);
    for (const p of state.pending || []) max = Math.max(max, p.id || 0);
    nextId = max + 1;
    return nextId;
  }

  return {
    CATALOG, DEMO_ENTRIES, normalize, parseEntry, emptyState, checkEntry, syncNextId,
    submit, approvePending, rejectPending, undoLast, summary, customerStatement,
    toCSV, seedDemo, catalogItem, round2
  };
});
