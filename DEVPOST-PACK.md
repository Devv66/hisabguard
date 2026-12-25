# HisabGuard - Devpost browser pack (parent ke liye)

Deadline: 2026-12-27 03:00 PKT, GenHacks. Devpost: https://devpost.com/software/hisabguard
Live: https://devv66.github.io/hisabguard/ | Repo: https://github.com/Devv66/hisabguard
Video (embed field mein yehi link): https://youtu.be/LFwqru9aaA0

## Track confirm note
Track: **Open** select/confirm karna hai (Web track offer nahi hua tha). Agar Devpost edit page par track alag dikhe to Open par set karke save karna, phir entered/submitted status dobara confirm karna.

## Project name
HisabGuard - a Roman Urdu shop ledger that catches its own mistakes

## Tagline / one-line pitch
Write shop entries the way you speak them. HisabGuard understands Roman Urdu, Urdu and English, then checks every amount with deterministic accounting rules before it is allowed to change a balance.

## Full description (exact, paste-ready)

Small shops still keep udhaar (customer credit) in a paper copy, and the entries are spoken in Roman Urdu, Urdu and English mixed together. The costly mistakes are always the same: a wrong total, the same entry written twice, a repayment larger than what was owed, stock sold that was never on the shelf, or an extra zero typed at the counter.

HisabGuard lets the shopkeeper type the entry exactly as it is spoken - "Ali ko 2 kilo cheeni udhaar 360", "Fatima ne 540 wapas diye", "stock mein 20 litre doodh aaya 170 per litre", or the same in Urdu script. A deterministic parser reads the customer, item, quantity, rate and total, and shows its reading live before anything is saved. Then accounting invariants verify the entry: quantity x rate must equal the stated total, stock must cover the sale, a repayment must not exceed the balance owed, duplicates are caught, and a rate ten times the usual (the classic extra-zero typo) or a single amount over Rs 1,000,000 is held instead of applied. An entry that fails a critical check is quarantined in a review queue with a plain-language reason; it touches no balance and no stock until the shopkeeper approves or rejects it.

There is deliberately no language model deciding amounts, because a model that guesses a total can invent money. Language is handled by rules, money is handled by arithmetic. The result is a complete little book: ledger, customers, inventory with low-stock flags, printable customer statements, CSV export, backup and restore, undo that rebuilds totals from the ledger, and full offline use with data staying in the browser. The engine is covered by 26 automated tests that run the exact code the page ships.

## How it maps to judging (description ke baad, agar jagah ho)
- Creativity: a ledger that speaks the shopkeeper's mixed language and treats verification, not data entry, as the product. Failed entries are held with reasons instead of silently saved or silently fixed. Deterministic parsing over an LLM for money is a deliberate, defensible design decision, explained in the app itself.
- Technical: zero-dependency engine shared between browser and Node; Roman Urdu / Urdu script / English parsing including number words, Urdu digits, fractions and word-order variation; invariant checks including extra-zero and absurd-amount quarantine; state rebuilt by replay on undo; 26 passing tests; localStorage persistence with backup, restore and CSV export.
- Impact: udhaar copies are how millions of small shops actually run. The target user needs no training, no account and no internet, and the failure it prevents - a wrong balance argued over at the counter - is a daily, real cost.
- Presentation: the demo video shows the mistake-catching moment live, not described; the page is a shop-counter register interface with live parse preview and one clear review queue, and works on a phone-width screen.

## Built with (tags, exact)
html, css, javascript, localstorage, deterministic-parser, offline-first

## Honest limitations (description ke end mein ye paragraph lazmi)
Honest limitations: One shop in one browser - no multi-device sync or staff accounts yet. No real shopkeeper has tested it yet; the 26 tests are author-run on synthetic entries, not field evidence. Data is stored unencrypted in this browser's localStorage, so anyone with access to the same browser profile can read the khata; use the backup export and a private device profile. The parser covers common shop vocabulary (16 catalog items plus unknown items recorded without stock tracking); an unseen word may need the review queue, by design. Reference prices are typical-shop starting points used only for warnings and the extra-zero check, never to rewrite an amount; per-shop editable prices are the first roadmap item. Duplicate detection compares type, customer, item, quantity and total, so a genuine repeat purchase is held once for a one-click approval rather than double-counted.

## Screenshots (is order mein upload, demo-loaded state)
1. ~/workspace/genhacks/screenshots/hisabguard-demo-dashboard.png - demo khata loaded, totals and graph
2. ~/workspace/genhacks/screenshots/hisabguard-demo-review.png - wrong-total entry held in review queue
3. ~/workspace/genhacks/screenshots/hisabguard-demo-customers.png - customers tab with balances
Caption sach rakho: demo data hai, real shop ka data nahi.

## Browser checklist (parent)
- [ ] Video embed field: https://youtu.be/LFwqru9aaA0, title/description/thumbnail/duration confirm
- [ ] Full description upar wala exact paste, limitations paragraph samet
- [ ] Built-with tags upar wale
- [ ] 3 demo screenshots upload (purane empty-state wale hata kar)
- [ ] Open track confirm, live + repo links confirm, entered status confirm
- [ ] Save ke baad public page dobara khol kar verify
