# GenHacks submission pack - HisabGuard

Deadline: 27 Dec 2026, 03:00 PKT. Winners: 6 Jan 2027. Solo entry, Dev Notex.
Track selected: Open (no Web track was offered). The language engine is deterministic by design; see the note under Innovation.

## Project name

HisabGuard - a Roman Urdu shop ledger that catches its own mistakes

## One-line pitch

Write shop entries the way you speak them. HisabGuard understands Roman Urdu, Urdu and English, then checks every amount with deterministic accounting rules before it is allowed to change a balance.

## Description (paste-ready)

Small shops still keep udhaar (customer credit) in a paper copy, and the entries are spoken in Roman Urdu, Urdu and English mixed together. The costly mistakes are always the same: a wrong total, the same entry written twice, a repayment larger than what was owed, stock sold that was never on the shelf.

HisabGuard lets the shopkeeper type the entry exactly as it is spoken - "Ali ko 2 kilo cheeni udhaar 360", "Fatima ne 540 wapas diye", "stock mein 20 litre doodh aaya 170 per litre", or the same in Urdu script. A deterministic parser reads the customer, item, quantity, rate and total, and shows its reading live before anything is saved. Then accounting invariants verify the entry: quantity x rate must equal the stated total, stock must cover the sale, a repayment must not exceed the balance owed, and duplicates are caught. An entry that fails a critical check is quarantined in a review queue with a plain-language reason; it touches no balance and no stock until the shopkeeper approves or rejects it.

There is deliberately no language model deciding amounts, because a model that guesses a total can invent money. Language is handled by rules, money is handled by arithmetic. The result is a complete little book: ledger, customers, inventory with low-stock flags, printable customer statements, CSV export, backup and restore, undo that rebuilds totals from the ledger, and full offline use with data staying in the browser. The engine is covered by 24 automated tests that run the exact code the page ships.

## How it maps to judging

- Creativity (25): a ledger that speaks the shopkeeper's mixed language and treats verification, not data entry, as the product. The quarantine queue - failed entries held with reasons instead of silently saved or silently fixed - is the core idea. Choosing deterministic parsing over an LLM for money is a deliberate, defensible design decision, explained in the app itself.
- Technical (25): zero-dependency engine shared between browser and Node; Roman Urdu / Urdu script / English parsing including number words, Urdu digits, fractions and word-order variation; invariant checks; state rebuilt by replay on undo; 24 passing tests; localStorage persistence with backup, restore and CSV export.
- Impact (25): udhaar copies are how millions of small shops actually run. The target user needs no training, no account and no internet, and the failure it prevents - a wrong balance argued over at the counter - is a daily, real cost.
- Presentation (25): demo video shows the mistake-catching moment live, not described; the page itself is a plain professional shop-counter interface with live parse preview and one clear review queue, and works on a phone-width screen.

## Tech stack

HTML, CSS, vanilla JavaScript. No frameworks, no build step, no backend. `core.js` is the engine (parser, checks, ledger), `app.js` is the interface, `tests/core.test.mjs` runs the engine in Node.

## Challenges

- Shop phrasing puts the rate before "per" ("170 per kilo"), number words hide inside quantities ("paanch kilo", "aadha kilo"), and "dozen" is both a word and a unit. Each of these broke the first version and is now covered by a test.
- Deciding what to do with a failed entry. Auto-correcting invents money; rejecting loses the sale. The quarantine queue with approve / reject was the answer.
- Keeping totals honest after undo and after restoring a backup: aggregates are rebuilt by replaying the ledger, and id counters are resynchronised on load so entries never collide.

## Demo video script (about 90 seconds)

1. (0:00) "This is the udhaar copy every small shop keeps. The problem is not writing entries. The problem is the mistakes." Show the empty app, click Load demo data. Outstanding Rs 860.
2. (0:15) Type: `Usman ko 2 kilo cheeni udhaar 360`. Point at the live preview understanding name, item, quantity and total before saving. Record it. Usman's balance (360) and sugar stock (48 to 46 kg) move; outstanding Rs 1220. (Usman, not Ali: the Ali cheeni entry is already in the demo seed, so re-recording it is held as a duplicate.)
3. (0:35) Type the mistake: `Usman ko 2 kilo cheeni udhaar 500 per kilo 360`. "Two times five hundred is not three sixty." The entry is held in Needs review with the reason; Usman's balance does not move. Reject it.
4. (0:55) Type: `Usman ne 500 wapas diye`. Held again: he owes only 360. Reject. Type `Usman ne 200 wapas diye` and watch his balance settle to 160, outstanding Rs 1020.
5. (1:10) Open Customers, open Usman's statement, show print. Show inventory and CSV export. Do not claim a low-stock flag: demo inventory has nothing at or below the low threshold, so none will show.
6. (1:25) Close: "Language by rules, money by arithmetic. No amount is ever invented. HisabGuard."

Record the screen at a readable zoom, speak over it, keep it under the limit the form asks for. Upload public and paste the link in the form.

## Links (filled)

- Live app: https://devv66.github.io/hisabguard/
- GitHub repository (public): https://github.com/Devv66/hisabguard
- Demo video: https://youtu.be/LFwqru9aaA0
- Devpost: https://devpost.com/software/hisabguard
- Screenshots: take from the live app - dashboard with demo data, live parse preview, Needs review queue with a held entry, customer statement.

## Honest limitations (also in the README)

One shop in one browser, no sync or staff accounts yet. No real shopkeeper has tested it yet; tests are author-run on synthetic entries. Data sits unencrypted in localStorage on that browser. Parser vocabulary covers common shop items; unknown items are recorded without stock tracking. Reference prices are typical-shop starting points used only for warnings. These are stated in the app and README rather than hidden.
