# HisabGuard

A shop ledger you talk to the way you talk at the counter.

Small shops across Pakistan still keep udhaar (customer credit) in a paper copy. The entries are spoken in Roman Urdu, Urdu and English mixed together, and the mistakes are always the same: a wrong total, the same entry written twice, a repayment bigger than what was owed, or stock sold that was never there. HisabGuard accepts the entry in the shopkeeper's own words, understands it, and then refuses to let a bad amount touch a balance.

## Try it

Open `index.html` in any browser. No build step, no account, no internet needed. Click **Load demo data** to see a week of stock, udhaar, repayments and a bill, then type your own entry.

Run the tests with Node:

```bash
npm test
# 24 passed, 0 failed
```

## What you can write

| Entry | Understood as |
| --- | --- |
| `Ali ko 2 kilo cheeni udhaar 360` | Ali owes Rs 360 for 2 kg sugar, stock drops by 2 |
| `Fatima ne 540 wapas diye` | Fatima repaid Rs 540, her balance drops |
| `stock mein 20 litre doodh aaya 170 per litre` | 20 litres of milk added, Rs 3,400 cash out |
| `Ahmed ko 1 packet chai cash 450` | Cash sale, Rs 450 cash in |
| `Bilal ko paanch kilo aata udhaar 700` | Number words work: paanch = 5 |
| `علی کو 2 کلو چینی ادھار 360` | Urdu script and Urdu digits work too |
| `bijli bill 2500` | Expense, Rs 2,500 cash out |

Roman Urdu, Urdu script and English can be mixed in one line. Quantities accept words (ek, do, paanch, aadha, dedh), decimals (2.5 kilo) and thousands separators (2,800).

## The idea: language by rules, money by arithmetic

There is deliberately no language model deciding amounts. A model that guesses a total can invent money. Instead:

1. **Understand** - a deterministic parser reads the customer, item, quantity, rate and total, and shows its reading live before anything is saved.
2. **Verify** - accounting invariants check the entry: quantity x rate must equal the stated total, stock must cover the sale, a repayment must not exceed the balance owed, duplicates are caught, and an unusual rate raises a warning.
3. **Hold or apply** - an entry that fails a critical check is quarantined in **Needs review**. It changes no balance and no stock until the shopkeeper approves or rejects it. Nothing is silently corrected.

## Features

- Live parse preview: see exactly what was understood before recording
- Quarantine queue with plain-language reasons and approve / reject
- Ledger, customers and inventory views with search
- Printable customer statement (udhaar given, repaid, balance owed)
- Low-stock flags, outstanding udhaar, cash in / out summary
- Undo last entry, rebuilt from the ledger so totals cannot drift
- CSV export, JSON backup and restore
- Fully offline; data stays in the browser (localStorage), nothing is uploaded

## Motion design

The register behaves like a real book on a living desk. The cloth cover
opens in 3D with letter-by-letter gold foil, a parakh coin stands on it
that you can drag to spin with inertia, ink dust and ledger glyphs drift
behind ruled pages and scatter from the cursor, a spring ink-nib cursor
leaves a drying ink trail, desk clicks stamp a PARAKH seal, scroll turns
sections in like register pages while a giant KHATA folio and ghost page
numbers slide at depth, the two-page spread opens at its spine, paper
slips and graph cards float and tilt toward the hand, buttons are
magnetic, and real money movement stamps totals, bursts ink and cascades
ledger rows. It is a separate decorative layer (`motion.css` /
`motion.js`) driven by one spring-physics loop that never touches ledger
state, uses transform/opacity only, caps device pixel ratio, pauses when
the tab is hidden, auto-degrades on slow devices, and stands down for
`prefers-reduced-motion`, coarse pointers and small screens.

## Tech

Plain HTML, CSS and JavaScript with zero dependencies. The engine (`core.js`) is framework-free and runs identically in the browser and in Node, which is how the 24 tests exercise the exact code the page uses. The catalog of 16 common shop items carries reference prices used only as a sanity warning, never to rewrite an amount.

## Honest limitations

- One shop, one browser: there is no multi-device sync or staff accounts yet.
- The parser covers common shop vocabulary (16 catalog items plus unknown items recorded without stock tracking). A word it has never seen may need the review queue, by design.
- Reference prices are starting points for a typical shop; a shop with very different rates will see rate warnings until prices become editable per shop, which is the first item on the roadmap.
- No real shopkeeper has tested it yet; the 24 tests are author-run on synthetic entries, not field evidence.
- Data is stored unencrypted in this browser's localStorage, so anyone with access to the same browser profile can read the khata. Use the backup export and a private device profile.
- Duplicate detection compares type, customer, item, quantity and total, so a genuine repeat purchase is held once for a one-click approval rather than double-counted.

## Roadmap

Editable per-shop price list, voice entry in Roman Urdu, WhatsApp statement sharing, multi-device sync with the same deterministic checks running on the server, and a monthly profit view built from the same ledger.

## License

MIT

## Links

- Live: https://devv66.github.io/hisabguard/
- Repository: https://github.com/Devv66/hisabguard
- Demo video: https://youtu.be/LFwqru9aaA0
- Devpost: https://devpost.com/software/hisabguard
