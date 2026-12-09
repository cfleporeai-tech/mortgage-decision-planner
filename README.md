# Mortgage Decision Planner

A one-page planner for the mortgage questions people are asking in a high-rate market:

1. **Can I buy, and should I?**  A lender answers the first half: debt-to-income ratios, the most it will lend and the cash needed.  A financial planner answers the second: after taxes, utilities, upkeep, savings goals and an emergency fund, does the house still fit, or would it leave you house-poor?  The two answers sit side by side, because approval is a ceiling, not a target.  Covers first homes, vacation homes and rental properties.
2. **What should I do with the loan I have?**  Keep, recast, prepay or refinance, and what does it cost to give up a low rate?

A 3% mortgage looks like a fixed bill, but it's also an asset.  Replacing $100,000 of 3% debt with a new 7% loan adds about $4,000 of interest in the first year and about $244 to the monthly payment.  On a $355,000 balance at today's rates, the below-market payments are worth over $100,000.  This planner puts numbers on that, and on what a new purchase would look like to a lender.

![Can I buy? Should I? tab](docs/screenshot.png)

> **All household and loan data in this repo is fictional.**  The sample buyers and loans are made up.  Market rates are real national averages from public data.

## Can I buy? Should I?

The tab opens with two verdicts next to each other.  **Can you?** is the lender's answer (Comfortable, Approvable, Stretch or Over the limit).  **Should you?** is a planner's answer (Yes comfortably, Yes with trade-offs, or Not at this price).  A line underneath shows the gap between what a lender approves and what the budget comfortably supports.

### Can you?  What a lender will see

- **Headline numbers:** monthly housing payment, housing and total debt ratios, cash to close, and the most house you can buy at standard limits.
- **Monthly payment:** principal and interest, property tax, insurance, HOA dues and mortgage insurance (PMI, FHA premiums or the VA funding fee).
- **What lenders will see:** the same home checked against conventional, FHA and VA rules, each with its own down payment minimum, mortgage insurance and debt-to-income limits.  Loans above the conforming limit are treated as jumbo.
- **How much house can you buy:** the maximum price at comfortable (28% / 36%), standard and maximum debt ratios, solved backward from income, debts, cash and rate.  The table says whether debt-to-income, cash or loan rules set the limit, and a chart shows the debt ratio rising with the price.
- **Cash to close:** down payment, closing costs and points, the reserves lenders require, and what's left over.
- **Down payment options:** the same home at 3% to 25% down, showing how mortgage insurance, the payment, the debt ratio and the cash left change.
- **Property type rules:**
  - **Vacation home:** the new payment stacks on top of the one you already have, rental income can't be used to qualify, and you need 10% down and 2 months of reserves.
  - **Rental:** 75% of the expected rent offsets the new payment, and you need 15% down and 6 months of reserves.
  - **Both:** FHA and VA are for primary homes only.

#### 2026 lending guidelines used

| Rule | Value | Source |
| --- | --- | --- |
| Conforming loan limit | $832,750; up to $1,249,125 in high-cost areas | FHFA |
| FHA loan limit | $541,287 to $1,249,125 by county | HUD |
| FHA mortgage insurance | 1.75% upfront; 0.50%–0.75% a year | HUD |
| VA funding fee | 2.15% / 1.5% / 1.25% first use by down payment; 3.3% for later use with under 5% down | VA |
| Total debt-to-income | Conventional 45% standard, 50% maximum (Fannie Mae DU); FHA 43% / 56.9%; VA 41% guideline | Fannie Mae, HUD, VA |
| Minimum down payment | Conventional 3% primary (first-time-buyer programs), 10% second home, 15% one-unit rental; FHA 3.5%; VA 0% | Fannie Mae, HUD, VA |
| Reserves | 2 months for a second home, 6 months for a rental | Fannie Mae |

PMI is estimated from public rate cards by credit score and loan-to-value; you can type an actual quote.  Jumbo limits are typical lender rules and vary.  Limits change every year, and automated underwriting makes the final call, so treat the verdict as a guide, not an approval.

### Should you?  What a financial planner would ask

![Should you? section](docs/screenshot-should.png)

Lenders approve on gross income and the mortgage payment alone.  This section takes the same home and loan and adds a budget panel (take-home pay, living costs, utilities, maintenance, saving goals, emergency fund), then judges the purchase the way a financial planner would.  In the first-home sample, a $165,000 household is approved for up to about $840,000.  At the $525,000 price, all-in housing would take 54% of take-home pay and leave the budget $94 short each month.  A comfortable price is closer to $314,000.

- **Monthly budget, today vs. after buying:** take-home pay less the mortgage payment, utilities, maintenance, other debts, living costs and saving goals, with the change in what's left each month.
- **Planner checklist** (each item rated Good, Tight or Red flag, with editable targets):
  - all-in housing at 35% of take-home or less
  - at least 5% of take-home left over each month
  - retirement saving of 15% of gross including the match
  - 6 months of essential costs left in the emergency fund after closing
  - runway if one income stops
  - room for a major repair (2% of the price)
  - total debt at 36% of gross or less
  - staying long enough to beat renting
- **Approved vs. comfortable:** the lender maximum and standard prices next to the planner's stretch and comfortable prices, with the monthly margin and emergency fund at each.
- **Rent or buy over time:** net worth from buying (equity after selling costs, plus savings) vs. renting and investing the down payment and any monthly difference.  It shows the break-even year and where you stand on the year you expect to move.
- **Second homes and rentals:** the new costs stack on top of your current housing.  For a rental, rent counts after a 10% vacancy allowance and the tenant pays utilities.

These are common planning rules of thumb, not personalized advice.

## My current loan

![My current loan tab](docs/screenshot-loan.png)

- **Headline numbers:** your rate vs. today's, your payment, the payment on the same balance at today's rate, what your rate is worth (or costs you), and the best move over the years you'll keep the loan.
- **Decision matrix:** keep, recast, prepay, refinance into a new 30-year, or refinance into a new 15-year.  Each row shows cash used, the new payment, interest paid, the balance left, net worth compared with keeping the loan, and a Do / Don't / Close call verdict with a plain-English reason.
- **Net worth over time:** how far ahead or behind each move is, year by year.
- **What it costs to give up your rate:** a schedule per $100,000 borrowed for new rates from 3.5% to 8.5% (plus your quote).  It shows the extra monthly and yearly payment, plus the extra interest in year one, the first 10 years and over the full 30 years.
- **What would have to be true:** the refinance rate needed to break even, the savings return below which recasting or prepaying wins, and the market value of your current rate.
- **Rate history:** weekly 30-year rates since 2019, with your rate and your quote drawn on top.

### How the comparison works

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

The daily average fills in the rate fields on both tabs, but your own lender quote is what counts.  Credit score, points, loan size and occupancy all move it, so type your quote over the average.  To refresh the snapshot:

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

Your edits are saved in your browser's local storage.  The sample buttons reset them.  Links can open a tab directly: `index.html#buy`, `index.html#should` or `index.html#loan`.

## Project structure

```
index.html               page layout and tabs
styles.css               light and dark themes
common.js                shared formatting, loan math and charts (hand-drawn SVG)
tabs.js                  tab switching (#buy, #loan; #should jumps to the planner section)
buy.js                   Can you?: payment, DTI rules, max-price solver, cash to close
should.js                Should you?: budget, planner checklist, comfortable price, rent vs. buy, verdict strip
loan.js                  My current loan: option simulation, break-even solver
data/rates.js            market-rate snapshot (generated)
scripts/update_rates.py  refreshes the snapshot from FRED
```

## How it was built

Built with Claude Code as an AI pair programmer.  The finance framing (equal cash and budget across options, net worth as the yardstick, the value of a below-market loan) comes from a finance professional's view of how to compare debt decisions fairly.  Lending limits were checked against FHFA, HUD, VA and Fannie Mae publications for 2026.

## License

MIT
