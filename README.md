# Mortgage Decision Planner

A one-page planner for a question millions of homeowners face: keep the mortgage you have, recast it, prepay it, or refinance?  And if you locked in a low rate, what does giving it up actually cost?

A 3% mortgage looks like a fixed bill, but it's also an asset.  Replacing $100,000 of 3% debt with a new 7% loan adds about $4,000 of interest in the first year and about $244 to the monthly payment.  On a $355,000 balance at today's rates, the below-market payments are worth over $100,000.  This planner puts numbers on that, then compares every realistic move on the same footing.

![Planner screenshot](docs/screenshot.png)

> **All loan and household data in this repo is fictional.**  The two sample loans (a 3% loan and a 7.75% loan) are made up.  Market rates are real national averages from public data.

## What it shows

- **Headline numbers:** your rate vs. today's, your payment, the payment on the same balance at today's rate, what your rate is worth (or costs you), and the best move over the years you'll keep the loan.
- **Decision matrix:** keep, recast, prepay, refinance into a new 30-year, or refinance into a new 15-year.  Each row shows cash used, the new payment, interest paid, the balance left, net worth compared with keeping the loan, and a Do / Don't / Close call verdict with a plain-English reason.
- **Net worth over time:** how far ahead or behind each move is, year by year.
- **What it costs to give up your rate:** a schedule per $100,000 borrowed for new rates from 3.5% to 8.5% (plus your quote).  It shows the extra monthly and yearly payment, plus the extra interest in year one, the first 10 years and over the full 30 years.
- **What would have to be true:** the refinance rate needed to break even, the savings return below which recasting or prepaying wins, and the market value of your current rate.
- **Rate history:** weekly 30-year rates since 2019, with your rate and your quote drawn on top.

## How the comparison works

Every option gets the same starting cash and the same monthly budget (today's payment):

1. **Keep:** pay as usual and keep the cash in savings.
2. **Recast:** put the cash toward principal (less the servicer's fee).  The servicer re-amortizes the loan at the same rate and payoff date, so the payment drops.  The monthly savings go to savings.
3. **Prepay:** same lump sum, same payment, earlier payoff.  Once the loan is gone the full payment goes to savings.
4. **Refinance (30 or 15 years):** closing costs come out of the cash.  If the new payment is lower, the difference is saved; if higher, it comes out of money you would otherwise save.

Net worth is savings minus the loan balance, compared at the horizon you choose.  Savings grow at your return after tax.  If you itemize, mortgage interest is treated as deductible at your marginal rate.  The verdict is "Close call" when the gap is under $1,500 or 0.5% of the balance, whichever is larger.

The core trade is simple: paying down a loan earns its interest rate, risk-free.  A 3% loan loses to 4.5% savings; a 7.75% loan beats them easily.

## Market rates

`data/rates.js` holds a snapshot of public data from FRED (Federal Reserve Bank of St. Louis):

- **Daily:** Optimal Blue Mortgage Market Indices, 30-year and 15-year fixed conforming.
- **Weekly:** Freddie Mac Primary Mortgage Market Survey, 30-year and 15-year fixed.

The daily average fills in the refinance rate fields, but your own lender quote is what counts.  Credit score, points, loan size and occupancy all move it, so type your quote over the average.  To refresh the snapshot:

```bash
python3 scripts/update_rates.py
```

It uses only the Python standard library and needs no API key.

## Run it

No install and no build step.  It's plain HTML, CSS and JavaScript with no libraries, and it makes no network requests.

- **Quickest:** open `index.html` in a browser.
- **Or serve it locally:**

  ```bash
  python3 -m http.server 8000
  ```

  Then open http://localhost:8000.

Your edits are saved in your browser's local storage.  The sample buttons reset them.

## Project structure

```
index.html               page layout
styles.css               light and dark themes
app.js                   loan math, option simulation, break-even solver, charts (hand-drawn SVG)
data/rates.js            market-rate snapshot (generated)
scripts/update_rates.py  refreshes the snapshot from FRED
```

## How it was built

Built with Claude Code as an AI pair programmer.  The finance framing (equal cash and budget across options, net worth as the yardstick, the value of a below-market loan) comes from a finance professional's view of how to compare debt decisions fairly.

## License

MIT
