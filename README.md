<p align="center"><img src="public/icon.svg" width="88" alt=""></p>
<h1 align="center">Twinsum</h1>
<p align="center">See exactly where two files disagree.<br>
Drop in a bank statement and a ledger. Twinsum pairs the rows, explains every difference and proves the totals.</p>

<p align="center">
  <b><a href="#run-it">Run it</a></b> ·
  <a href="#features">Features</a> ·
  <a href="#how-it-matches">How it matches</a> ·
  <a href="#accuracy">Accuracy</a> ·
  <a href="#your-files-stay-with-you">Privacy</a>
</p>

<p align="center">
  <img alt="Reads Excel, CSV, CAMT.053, MT940 and OFX" src="https://img.shields.io/badge/reads-Excel%20%7C%20CSV%20%7C%20CAMT.053%20%7C%20MT940%20%7C%20OFX-0078BF">
  <img alt="Runs in your browser" src="https://img.shields.io/badge/runs%20in-your%20browser-C94F1B">
  <img alt="License GPL-3.0" src="https://img.shields.io/badge/license-GPL--3.0-003323">
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/result-dark.webp">
  <img alt="The result: the bank statement total, less what only the bank has, plus what only the cash book has, plus differences to review, equals the cash book total. Below it, two proposed matches with the reasons for each." src="docs/result.webp">
</picture>

Closing the books, checking a payment provider or moving to a new system all come down to the same chore: two lists that should agree, and do not. Twinsum does the pairing, shows what is left and leaves the judgement to you. Nothing is installed or uploaded.

## Features

| | |
|---|---|
| **Reads real exports** | Excel, CSV and pasted rows, plus the bank formats CAMT.053, MT940 and OFX. It finds the header below a letterhead, leaves out subtotals, carried balances and failed payments, and recognises column names in about 40 languages. Where a file has a running balance, that balance proves which columns hold the money, and which amounts went out if they carry no sign. |
| **Any country's numbers and dates** | 1,234.50, 1.234,50, 1 234,50, 1'234.50, 12,34,567.00, (99.00) and 99.00- all mean what they should. Dates too: 30 Kasım 2026, 令和8年11月30日 and Thailand's 30/11/2569 are all read as the same day. When a file alone cannot tell whether 03/04 is March or April, it asks. |
| **Checks each file first** | Running balances that break, closing balances that do not follow, rows entered twice, one reference used twice, numbers missing from a series, long numbers that a spreadsheet has rounded, dates and amounts that stand out. |
| **One to one, one to many** | A payment that covers three invoices, a card payout that holds a weekend of sales, an entry and its reversal. |
| **Explains the misses** | Swapped digits, a wrong sign, a misplaced decimal mark, a deducted fee, a late booking. Each proposal says why, and you accept or refuse it with one key. |
| **Proves the result** | Every row ends up in exactly one place, so the first total, less and plus what is left over, always equals the second total to the cent. |
| **Excel report** | Summary, matches with reasons, open rows, checks and settings, with formulas that recalculate the proof. |
| **Works again next month** | Save the setup as a small file and drop it in with the next two exports. It holds column names and rules, no amounts. |

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/files-dark.webp">
  <img alt="Two files as overlapping sheets in blue and orange, with the checks of each file below" src="docs/files.webp">
</picture>

## How it matches

The steps run from the strongest evidence to the weakest, and each one only sees the rows that are still open.

1. **Document numbers.** Rows that name the same invoice, cheque or order and carry the same amount. A payment that names several invoices is matched with all of them.
2. **Amount and date.** Every possible pair is weighed: how rare the amount is in these files, how far apart the dates are compared with the usual delay, and how well the texts agree. Among all pairings it picks the best one as a whole, so an early guess cannot take a row that belongs elsewhere.
3. **Whole days.** A payout that equals all sales of a day, a weekend or a week.
4. **Sums.** A payment that equals a few open rows. Such sums can be a coincidence, so they are only ever proposed, and only while the numbers make chance unlikely.
5. **Slips.** Rows that would match but for a typing error, a sign, a fee or a late date. These are proposed too.

A pair is matched without asking only when nothing else fits about as well. Everything else waits under *To review*.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/matched-dark.webp">
  <img alt="One bank payment matched with three invoices, and the reason below" src="docs/matched.webp">
</picture>

## Accuracy

Measured on generated files whose true answer is known, about 6,000 payments of each kind. `npm run accuracy` repeats the measurement.

| Files | Automatic matches that are right | Matched by itself | Proposed for review | Left to the person |
|---|---:|---:|---:|---:|
| Invoices with numbers | 100.00% | 96.51% | 2.76% | 0.73% |
| Names only | 100.00% | 91.25% | 6.39% | 2.36% |
| Poor texts and round amounts | 99.93% | 74.90% | 21.58% | 3.53% |
| Half of the rows have no partner | 99.93% | 90.58% | 7.73% | 1.69% |
| Many weekly payments | 100.00% | 89.70% | 9.22% | 1.08% |
| Careless bookkeeping | 100.00% | 79.32% | 18.64% | 2.04% |
| A small month | 100.00% | 95.36% | 3.46% | 1.18% |
| A busy quarter | 100.00% | 93.66% | 5.82% | 0.52% |

The files imitate bank texts, delays, batches, fees and typing errors, but they are not real books. Yours will differ, so read what it proposes before you accept it. The generator is in [`tests/world.ts`](tests/world.ts).

Reading is tested too, on 159 layouts of banks, payment providers and accounting programs from 73 countries and regions, each as text and as a spreadsheet would save it ([`tests/layouts.ts`](tests/layouts.ts)). Of the 41 added last, 38 were read correctly at the first try. They imitate such files with invented data, so a real one can still be read wrongly. The page always shows which column it took for what, and you can change each of them.

Comparing 100,000 rows with 89,000 takes 5 to 6 seconds on a 2.1 GHz processor, in Chromium, Firefox and WebKit alike.

## Your files stay with you

There is no server, no account and no tracking. The page has your browser refuse every request it could make, to other sites and to its own (`connect-src 'none'`), so nothing can be sent behind your back. Once the page is open you can switch off the internet and keep working. Browser tests check both on every change.

Files are treated as hostile: their text is only ever shown as text, reports never carry a formula from a file, and damaged or oversized files end with a message instead of a frozen page. Security problems can be reported as described in [SECURITY.md](SECURITY.md).

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```
git clone https://github.com/Mainsteinn/Twinsum.git
cd Twinsum
npm ci
npm run build
npm run preview
```

Then open http://localhost:4173. The finished page is the folder `dist/`, plain files that any web server can deliver.

<details>
<summary>Technical details</summary>

- Works in Chrome, Edge, Firefox and Safari from the middle of 2024 on. Every change is tested in the engines of all of them.
- TypeScript and [Preact](https://preactjs.com). Reading, checking and matching run in a web worker, so the page stays responsive.
- Money is counted in whole cents, or in whatever the smallest unit of the file is, so sums never pick up rounding errors.
- The Excel, CAMT.053, MT940 and OFX readers and the Excel writer are part of this project. The only other libraries in the page are Preact and [fflate](https://github.com/101arrowz/fflate) for ZIP.
- Days without a year, as in DATEV files, take it from the first line of the file. Dates of the Buddhist, Persian, Islamic (Umm al-Qura) and Taiwanese calendars and of Japanese eras are converted.
- Pairs are weighed as in record linkage, and the best assignment within each group of rivals is found with the Hungarian algorithm.
- Your decisions are kept as a list and replayed on the original match, so every step can be undone and rows that you linked stay linked when the rules change.

```
npm test                # unit tests, generated files and damaged files
npx playwright install  # the browsers for the next line
npm run test:browser    # the built page in Chromium, Firefox and WebKit
npm run accuracy        # the table above
```

</details>

<details>
<summary>What it does not do yet</summary>

- The old binary `.xls` format, `.xlsb` and PDF. Save them as `.xlsx` or CSV first. Files that programs merely name `.xls`, but that hold a web page or XML, do open.
- Matching across currencies. Each currency is compared on its own.
- More than two files at once, and rows carried over from last month.

</details>

## License

GPL-3.0-or-later. © 2026 Mainstein

The typeface is [Atkinson Hyperlegible Next](https://www.brailleinstitute.org/freefont/) under the SIL Open Font License, made so that similar digits are easy to tell apart.
