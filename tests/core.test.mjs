import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const H = require("../core.js");

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("PASS", name); }
  catch (err) { failed++; console.log("FAIL", name, "-", err.message); }
}
function freshWithStock() {
  const s = H.emptyState();
  H.submit(s, "stock mein 50 kilo cheeni aayi 170 per kilo");
  H.submit(s, "stock mein 20 litre doodh aaya 170 per litre");
  H.submit(s, "stock mein 10 packet chai aayi 420 per packet");
  return s;
}

test("roman urdu credit sale parses name qty product total", () => {
  const e = H.parseEntry("Ali ko 2 kilo cheeni udhaar 360");
  assert.equal(e.type, "credit_sale");
  assert.equal(e.customer, "Ali");
  assert.equal(e.productId, "cheeni");
  assert.equal(e.qty, 2);
  assert.equal(e.unit, "kg");
  assert.equal(e.total, 360);
  assert.equal(e.unitPrice, 180);
});

test("urdu script entry parses the same as roman urdu", () => {
  const e = H.parseEntry("علی کو 2 کلو چینی ادھار 360");
  // Name stays in Urdu script; the rest must be understood.
  assert.equal(e.type, "credit_sale");
  assert.equal(e.productId, "cheeni");
  assert.equal(e.qty, 2);
  assert.equal(e.total, 360);
});

test("urdu digits and number words are understood", () => {
  const e = H.parseEntry("Bilal ko paanch kilo aata udhaar 700");
  assert.equal(e.qty, 5);
  assert.equal(e.total, 700);
  const e2 = H.parseEntry("Ali ne do sau pachaas wapas diye");
  assert.equal(e2.type, "repayment");
  assert.equal(e2.total, 250);
  const e3 = H.parseEntry("Ali ko ۲ کلو چینی ادھار ۳۶۰");
  assert.equal(e3.qty, 2);
  assert.equal(e3.total, 360);
});

test("english cash sale parses", () => {
  const e = H.parseEntry("Ahmed ko 1 packet chai cash 450");
  assert.equal(e.type, "cash_sale");
  assert.equal(e.total, 450);
});

test("stock in computes total from qty and rate", () => {
  const e = H.parseEntry("stock mein 50 kilo cheeni aayi 170 per kilo");
  assert.equal(e.type, "stock_in");
  assert.equal(e.qty, 50);
  assert.equal(e.unitPrice, 170);
  assert.equal(e.total, 8500);
});

test("credit sale updates balance and stock deterministically", () => {
  const s = freshWithStock();
  const r = H.submit(s, "Ali ko 2 kilo cheeni udhaar 360");
  assert.equal(r.status, "applied");
  assert.equal(s.customers["Ali"].balance, 360);
  assert.equal(s.inventory["cheeni"].qty, 48);
  H.submit(s, "Ali ne 200 wapas diye");
  assert.equal(s.customers["Ali"].balance, 160);
  assert.equal(H.summary(s).outstanding, 160);
});

test("amount mismatch is quarantined and does not touch balance", () => {
  const s = freshWithStock();
  const r = H.submit(s, "Ali ko 2 kilo cheeni udhaar 500 per kilo 360");
  // qty 2, rate stated, total stated: 2 x 500 != 360
  assert.equal(r.status, "pending");
  assert.ok(r.issues.some((i) => i.code === "amount_mismatch"));
  assert.equal(s.customers["Ali"], undefined);
  const rec = H.approvePending(s, r.held.id);
  assert.ok(rec);
  assert.equal(s.customers["Ali"].balance, 360);
});

test("insufficient stock is quarantined", () => {
  const s = freshWithStock();
  const r = H.submit(s, "Ali ko 999 kilo cheeni udhaar 179820");
  assert.equal(r.status, "pending");
  assert.ok(r.issues.some((i) => i.code === "insufficient_stock"));
  assert.equal(s.inventory["cheeni"].qty, 50);
  assert.equal(H.rejectPending(s, r.held.id), true);
  assert.equal(s.pending.length, 0);
});

test("overpayment is quarantined", () => {
  const s = freshWithStock();
  H.submit(s, "Ali ko 2 kilo cheeni udhaar 360");
  const r = H.submit(s, "Ali ne 500 wapas diye");
  assert.equal(r.status, "pending");
  assert.ok(r.issues.some((i) => i.code === "overpayment"));
  assert.equal(s.customers["Ali"].balance, 360);
});

test("duplicate entry is quarantined", () => {
  const s = freshWithStock();
  H.submit(s, "Ali ko 2 kilo cheeni udhaar 360");
  const r = H.submit(s, "Ali ko 2 kilo cheeni udhaar 360");
  assert.equal(r.status, "pending");
  assert.ok(r.issues.some((i) => i.code === "duplicate"));
  assert.equal(s.customers["Ali"].balance, 360);
});

test("unusual rate warns but still applies", () => {
  const s = freshWithStock();
  const r = H.submit(s, "Ali ko 1 kilo cheeni udhaar 900");
  assert.equal(r.status, "applied");
  assert.ok(r.issues.some((i) => i.code === "price_deviation" && i.severity === "warning"));
});

test("missing amount and unknown text are quarantined", () => {
  const s = freshWithStock();
  assert.equal(H.submit(s, "Ali ko cheeni udhaar").status, "pending");
  assert.equal(H.submit(s, "kuch samajh nahi aaya").status, "pending");
});

test("expense entry records cash out", () => {
  const s = H.emptyState();
  const r = H.submit(s, "bijli bill 2500");
  assert.equal(r.status, "applied");
  assert.equal(s.expenses, 2500);
  assert.equal(H.summary(s).netCash, -2500);
});

test("demo seed applies cleanly with expected totals", () => {
  const s = H.emptyState();
  const results = H.seedDemo(s);
  assert.ok(results.every((r) => r.status === "applied"),
    "demo entries should all apply: " + JSON.stringify(results.filter(r => r.status !== "applied").map(r => r.issues)));
  const sum = H.summary(s);
  assert.equal(s.customers["Ali"].balance, 160);
  assert.equal(s.customers["Fatima"].balance, 0);
  assert.equal(s.customers["Bilal"].balance, 700);
  assert.equal(sum.outstanding, 860);
  assert.equal(s.inventory["cheeni"].qty, 48);
  assert.equal(s.inventory["doodh"].qty, 17);
});

test("customer statement and CSV export are correct", () => {
  const s = H.emptyState();
  H.seedDemo(s);
  const st = H.customerStatement(s, "Ali");
  assert.equal(st.balance, 160);
  assert.equal(st.rows.length, 2);
  const csv = H.toCSV(s);
  const lines = csv.trim().split("\n");
  assert.equal(lines.length, s.entries.length + 1);
  assert.ok(lines[0].startsWith("id,date,type"));
  assert.ok(csv.includes("Ali ko 2 kilo cheeni udhaar 360"));
});

test("half and one-and-half quantities parse", () => {
  const e = H.parseEntry("Ali ko aadha kilo cheeni udhaar 90");
  assert.equal(e.qty, 0.5);
  const e2 = H.parseEntry("Ali ko dedh litre doodh udhaar 270");
  assert.equal(e2.qty, 1.5);
});

test("two word customer name is kept together", () => {
  const e = H.parseEntry("Muhammad Ahmed ko 2 kilo cheeni udhaar 360");
  assert.equal(e.customer, "Muhammad Ahmed");
});

test("entry without quantity defaults to one and derives rate", () => {
  const e = H.parseEntry("Ahmed ko chai cash 450");
  assert.equal(e.qty, 1);
  assert.equal(e.unitPrice, 450);
});

test("undo rebuilds balances and stock from the ledger", () => {
  const s = freshWithStock();
  H.submit(s, "Ali ko 2 kilo cheeni udhaar 360");
  H.submit(s, "Ali ne 200 wapas diye");
  const removed = H.undoLast(s);
  assert.equal(removed.type, "repayment");
  assert.equal(s.customers["Ali"].balance, 360);
  H.undoLast(s);
  assert.equal(s.customers["Ali"], undefined);
  assert.equal(s.inventory["cheeni"].qty, 50);
});

test("saved state round-trips and ids never collide after reload", () => {
  const s = H.emptyState();
  H.seedDemo(s);
  const restored = JSON.parse(JSON.stringify(s));
  H.syncNextId(restored);
  const before = new Set(restored.entries.map((e) => e.id));
  const r = H.submit(restored, "Ali ko 1 kilo cheeni udhaar 180");
  assert.equal(r.status, "applied");
  assert.ok(!before.has(r.record.id));
  assert.equal(restored.customers["Ali"].balance, 340);
});

test("word order variations still parse", () => {
  const e = H.parseEntry("cheeni 2 kilo Ali ko udhaar 360");
  assert.equal(e.customer, "Ali");
  assert.equal(e.qty, 2);
  assert.equal(e.total, 360);
  const e2 = H.parseEntry("Hassan ko 5 litre tail udhaar 2,800");
  assert.equal(e2.total, 2800);
});

test("negative and zero-quantity entries are quarantined, never flipped positive", () => {
  const s = freshWithStock();
  const r = H.submit(s, "Ali ko 2 kilo cheeni udhaar -360");
  assert.equal(r.status, "pending");
  assert.ok(r.issues.some((i) => i.code === "negative_amount"));
  assert.equal(s.customers["Ali"], undefined);
  const r2 = H.submit(s, "Ali ko 0 kilo cheeni udhaar 360");
  assert.equal(r2.status, "pending");
  assert.ok(r2.issues.some((i) => i.code === "bad_quantity"));
});

test("unit mismatch records money without corrupting packet stock", () => {
  const s = H.emptyState();
  H.submit(s, "stock mein 10 packet mirch aayi 150 per packet");
  const r = H.submit(s, "Ali ko 100 gram mirch udhaar 15");
  assert.equal(r.status, "applied");
  assert.ok(r.issues.some((i) => i.code === "unit_mismatch" && i.severity === "warning"));
  assert.equal(s.inventory["mirch"].qty, 10);
  assert.equal(s.customers["Ali"].balance, 15);
});

test("summary counts udhaar customers, not cash-only names", () => {
  const s = H.emptyState();
  H.seedDemo(s);
  // Ali, Fatima and Bilal have udhaar; Ahmed is a cash sale only.
  assert.equal(H.summary(s).customerCount, 3);
  assert.equal(H.summary(s).outstanding, 860);
});

test("extra-zero rate is quarantined, balance and stock untouched", () => {
  const s = freshWithStock();
  const r = H.submit(s, "Ali ko 2 kilo cheeni udhaar 3600");
  assert.equal(r.status, "pending");
  assert.ok(r.issues.some((i) => i.code === "price_deviation_extreme" && i.severity === "critical"));
  assert.equal(s.customers["Ali"], undefined);
  assert.equal(s.inventory["cheeni"].qty, 50);
  const r2 = H.submit(s, "Ali ko 2 kilo cheeni udhaar 36");
  assert.equal(r2.status, "pending");
  assert.ok(r2.issues.some((i) => i.code === "price_deviation_extreme"));
});

test("absurd single amount over ten lakh is quarantined even for unknown items", () => {
  const s = freshWithStock();
  const r = H.submit(s, "Ali ko 5 kilo unknownitem udhaar 999999999");
  assert.equal(r.status, "pending");
  assert.ok(r.issues.some((i) => i.code === "absurd_amount" && i.severity === "critical"));
  assert.equal(s.customers["Ali"], undefined);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
