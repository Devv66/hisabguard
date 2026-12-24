# MRI6 - HisabGuard (GenHacks, 6 passes)

Date: 24 Dec 2026. Deadline 27 Dec 2026 03:00 PKT, winners 6 Jan 2027.
Prize CAD 500/200/150 + track CAD 50. Track selected: Open.
Live: https://devv66.github.io/hisabguard/ | Repo: https://github.com/Devv66/hisabguard
Devpost: https://devpost.com/software/hisabguard | Video: https://youtu.be/l8qGCnpAvlQ
Method: local code run + tests + adversarial parse flow + CSS code review +
browser.open text fetch of live/GitHub/Devpost. No live browser: pixels,
clicks, screenshots and video playback are UNTESTED where stated.

## Pass 1 - Rules compliance: 8/10

- Fresh build: GitHub repo created 2026-12-24, 2 commits, public (fetch-verified).
  Own folder/engine, no reused project. Solo entry is allowed.
- Required pieces present: Devpost description, demo video link, public GitHub,
  live demo. Screenshots on Devpost: UNTESTED (text fetch did not show them).
- ZAKHAM: Devpost "How we built it" says "(Web track)" but the selected track
  is Open (no Web track was offered). That is a false claim on the submission
  page. Fix needs a Devpost edit (browser, parent) - see push/edit list.
- ZAKHAM (fixed locally): SUBMISSION.md still said "Suggested track: Web" and
  links PENDING. Updated to Open track + real links.
- Student/worldwide eligibility of the entrant: UNTESTED here (not in folder).

## Pass 2 - Judging weights: 76/100

- Innovation 19/25: Roman Urdu/Urdu/English spoken entry + quarantine queue +
  deliberate no-LLM-for-money. Real idea, honestly framed. No AI component,
  which is fine on Open track but caps novelty against AI entries.
- Technical Complexity 20/25: deterministic parser (number words, Urdu script
  and digits, fractions, word-order variation), invariant checks, undo by
  ledger replay, backup/restore, CSV, 24 tests on the exact shipped engine,
  zero dependencies. No backend/sync/voice keeps it below top band.
- Impact 20/25: udhaar copy disputes are a daily real cost; no training,
  account or internet needed. No evidence of a real shopkeeper testing it yet.
- Presentation 9/15: local demo video exists (86s, 1.7MB) and Devpost embeds
  it, but the Devpost write-up is much thinner than SUBMISSION.md (no judging
  map, challenges, limitations, or feature list) and still says 21/21.
- Design/UX 8/10: plain professional, live parse preview, one review queue,
  responsive code. Visual pixels UNTESTED in this environment.

## Pass 3 - Winners standard: 8.5/10

- Problem first: chhoti dukaan udhaar copy, counter disputes. Strong.
- Complete workflow: stock in, udhaar, cash sale, repayment, expense, review
  queue, statement/print, CSV, backup/restore, undo. Complete for one shop.
- Deterministic hisaab: LLM amount decide nahi karta - there is no LLM at all.
  qty x rate, stock cover, overpayment, duplicate checks quarantine bad money.
- Privacy/offline: localStorage only, nothing uploaded, stated in app/README.
- Testing evidence: 24/24 automated tests, demo totals asserted by number.
- Actionable UI: preview before save, held reason in plain language, approve/reject.
- Honest limitations: README + SUBMISSION.md (one shop/browser, 16-item catalog,
  fixed reference prices, duplicate holds genuine repeats).
- Demo story: held-mistake moment inside 90s script; video file 86s.
- Money potential: sync/multi-staff/WhatsApp statement paid path in roadmap.
- Zakham: no real-user testing evidence; reference prices not editable yet.

## Pass 4 - Code run + tests + sample flow: 9/10 (after fixes)

Actually run, not read: `node tests/core.test.mjs` 21/21 before, 24/24 after.
Adversarial flow: 19 parse cases (all 7 README examples correct, decimals,
unknown item gosht, lowercase name, 3-word name truncated to last two, rent,
ek dozen, gram unit) + demo seed (outstanding Rs 860, Ali 160, Fatima 0,
Bilal 700) + 4 mistake entries all held pending with outstanding unchanged.

Zakham found and FIXED locally:
1. Negative amount silently flipped: "Ali ko 2 kilo cheeni udhaar -360"
   APPLIED as +360 (minus stripped in normalize). Now critical
   `negative_amount`, held, balance untouched.
2. Zero quantity applied: "0 kilo cheeni udhaar 360" applied +360.
   Now critical `bad_quantity`.
3. Unit mismatch corrupted stock logic: "100 gram mirch" against packet
   stock was held for the wrong reason (insufficient_stock) and approval
   would have subtracted 100 packets. Now warning `unit_mismatch`, money
   recorded, stock untouched, stock check skipped across units.
4. Summary counted cash-only Ahmed as an udhaar customer (4). Now counts
   udhaar customers only (3 in demo).
Each fix has a new test. Re-run: 24 passed, 0 failed. Syntax check OK.

Remaining: 3-word names truncate to last two words; unknown items have no
stock tracking (by design, warned); duplicate check holds genuine repeats.

## Pass 5 - UI / English / 360px: 8/10 (code-level)

- No emoji anywhere (checked programmatically, Urdu examples only).
- English professional and plain; no AI-looking colour blocks; deep green/paper.
- 360px from CSS code: columns stack at 900px, stats 1 column at 520px,
  search full width, header buttons wrap. FIXED locally: tables could
  overflow at 360px (4-column ledger/customers, badge nowrap) - added
  overflow-x auto on tab panels/statement, tighter padding at 520px.
- Accessibility in code: labels, aria-live preview/result, tab roles,
  focus outlines, print stylesheet for statement only.
- UNTESTED: actual pixels/screenshot at 360px and desktop (no live browser).

## Pass 6 - Submission links / false-claim check: 6.5/10

Fetch-verified (browser.open, 24 Dec 2026):
- Live https://devv66.github.io/hisabguard/ loads, correct title/sections.
- GitHub public, main branch, files present, README matches local claims
  (16 items, offline, limitations). README said MIT but no LICENSE file
  existed - FIXED locally (LICENSE added, not pushed).
- Devpost page exists, embeds the video, links live/GitHub/video correctly,
  says 21/21 (true when written; now stale after local fixes -> 24/24).
- Video direct fetch: HTTP 429, UNTESTED playback/public status from here.
  Evidence it exists: Devpost embed with same ID + local 86s mp4.
- ZAKHAM: Devpost "(Web track)" false claim (track is Open) and thin
  write-up vs SUBMISSION.md paste-ready text. Both need a Devpost edit.
- No other false claim found: demo outstanding Rs 860 reproduced exactly;
  "fully offline / localStorage" true in code; no LLM claim anywhere.

## Push / edit list (NOT pushed by this pass)

GitHub push (parent): core.js, styles.css, tests/core.test.mjs, README.md,
SUBMISSION.md, LICENSE (new), MRI6.md (new). After push, live site picks up
core.js/styles.css automatically via GitHub Pages.
Devpost edit (parent, browser): remove "(Web track)" -> Open track; paste
the fuller SUBMISSION.md description/challenges/limitations; update tests
to 24/24; confirm screenshots present; confirm video public and playing.
