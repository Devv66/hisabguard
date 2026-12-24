# MRI - HisabGuard (GenHacks)

Four passes, each ending with fixes and a test re-run. Test command: `node tests/core.test.mjs`.

## Pass 1 - Rules

Checked against the GenHacks rules as given: deadline 27 Dec 2026 03:00 PKT, winners 6 Jan 2027, CAD 500 / 200 / 150 plus CAD 50 track prizes, tracks AI/ML, Web, Mobile, Game, judging Innovation 25, Technical 25, Impact 25, Presentation 15, Design 10. Submission needs a description, a public demo video, a public GitHub repository, a live link or screenshots, tech stack and challenges.

Findings and fixes:

- Fresh build, no reuse: HisabGuard is a new project in its own folder with its own engine. Nothing is carried over from ConceptForge or RecallLab; the problem (shop credit ledger), the interface and the code are all different. No prior-project eligibility risk from reuse.
- Track honesty: the language engine is deterministic rules, not a trained model. Claiming AI/ML would be a false claim a judge could puncture in one question. Decision: enter the Web track and present the no-LLM-for-money choice as the innovation. This is written into SUBMISSION.md so the form, the README and the video all say the same thing.
- Submission fields: description, judging map, tech, challenges, limitations and a 90-second demo script are paste-ready in SUBMISSION.md. Remaining fields are only the links (live, GitHub, video) and screenshots, which are marked PENDING for the parent to fill after deploy.

Verdict: rules-clean, one honest track decision made, links outstanding by design.

## Pass 2 - Winners standard

Checked against the standard: real problem first, complete workflow, AI verified by deterministic code, privacy, real-world testing, tests as evidence, actionable UI, honest limitations, 30-second demo moment, product alive after the hackathon, money potential.

Findings and fixes:

- Real problem: udhaar copies and counter disputes are daily reality for small shops; the entry language matches how shopkeepers actually speak. Strong.
- Deterministic verification: this is the product, not an add-on. Amount mismatch, short stock, overpayment and duplicates quarantine the entry; balances stay untouched until a human decides.
- Workflow gaps found and fixed in this pass: there was no way to correct a wrongly applied entry, and no way to move the book to another device. Added Undo last entry (aggregates rebuilt by replaying the ledger, so totals cannot drift) and JSON Backup / Restore with shape validation, alongside the existing CSV export.
- Privacy: fully offline, localStorage only, nothing uploaded. Stated in the app.
- Alive after: backup/restore, CSV, printable statements and a roadmap (editable prices, voice entry, WhatsApp statements, sync) make it a product a shop could keep using, with a clear paid path (sync and multi-staff) if it grows.
- Honest limitations are in the README and submission: one shop one browser, fixed reference prices, parser vocabulary limits, duplicate detection holding genuine repeats for one-click approval.
- Demo moment: the held mistake entry is visible in under 30 seconds of the script.

Remaining wounds: no multi-device sync, reference prices not yet editable per shop, no staff accounts. All three are roadmap items, none blocks the demo.

## Pass 3 - Code, actually run

The engine was run, not just read. First test run: 14 passed, 3 failed. The failures were real shop phrasing the parser got wrong:

- "170 per kilo" - the rate comes before "per" in shop speech; the parser only looked after it, so a stock purchase total became Rs 170 instead of Rs 8,500. Fixed to accept the price on either side of per / fi / each, with "rate 125" still working.
- "15 dozen anday ... 330 per dozen" - "dozen" was registered both as a number word (12) and a unit, so the parser read a rate of 12 and flagged a false mismatch. Removed dozen from number words; the unit handling covers "ek dozen".
- The amount-mismatch test itself exposed the same rate-position bug; after the fix, "2 kilo cheeni udhaar 500 per kilo 360" is correctly quarantined.

After fixes: 17 passed, 0 failed. Pass 2 additions (undo, backup round-trip, id resync after reload, default quantity rate) brought it to 21 passed, 0 failed, including:

- Roman Urdu, Urdu script, Urdu digits, number words (paanch, do sau pachaas), fractions (aadha, dedh), decimals, thousands separators, two-word customer names, word-order variation ("cheeni 2 kilo Ali ko udhaar 360").
- Quarantine behaviour: mismatch, short stock, overpayment, duplicate, missing amount and unparsable text all held with balances untouched; approve applies, reject discards.
- Demo seed end state verified by number: Ali owes Rs 160, Fatima Rs 0, Bilal Rs 700, outstanding Rs 860, cheeni 48 kg, doodh 17 litres.
- A separate 14-case adversarial sample flow (unusual word order, unknown item "gosht", comma amounts, expense, repayment phrasing) parsed every case correctly.
- The site was served locally and all four files returned HTTP 200 with correct sizes. JavaScript syntax checked with Node. No emoji anywhere in code or UI (checked programmatically; Urdu script examples are the only non-Latin text).

Remaining wounds: unknown items are recorded without stock tracking (by design, with a warning); a customer name longer than two words is truncated to the last two words before "ko"; reference-price warnings can be noisy for shops with unusual rates. None corrupts a balance.

## Pass 4 - UI and design

Static review of the interface against the design criteria: plain professional look, no emoji, correct English, readable at phone width, actionable states.

Findings and fixes:

- Layout: summary cards, entry panel with live parse preview, review queue, and tabbed books (Ledger / Customers / Inventory). The preview shows the understood entry and the exact reason an entry will be held, before saving - this is the screen the demo lives on.
- The held-entry state is impossible to miss: amber queue, plain-language reason, Approve and Reject side by side, and the Needs review counter in the summary.
- Responsive rules at 900px and 520px stack the columns and summary cards; tables tighten padding on small screens; the search box goes full width.
- Accessibility: labelled inputs, aria-live on the preview and result message, tab roles with aria-selected, visible focus outlines, print stylesheet that prints only the customer statement.
- Colour is restrained (deep green, paper, amber only for review) with tabular numbers for amounts; nothing looks like a generated template.

Remaining wound, stated plainly: this environment has no browser binary, so no screenshot was taken here and the visual check is a code-level review, not eyes on pixels. The parent must open the live page, confirm it at desktop and phone width (especially the header buttons wrapping and the ledger table at about 360px), and capture the submission screenshots from the real page.

## Summary

- Tests: 21 passed, 0 failed (`node tests/core.test.mjs`).
- Critical wounds found across passes: rate-position parsing, dozen double-registration, missing undo/backup, track-claim honesty. All fixed and re-tested.
- Open items for the parent: deploy live, push public GitHub, record and upload the demo video, take screenshots, fill the three links in SUBMISSION.md, submit before 27 Dec 2026 03:00 PKT.
