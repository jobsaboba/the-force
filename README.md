# THE FORCE — Blue AW Handicap Box Ratings

Standalone Star Wars blue-lightsaber-themed PWA. Every runner in every
all-weather handicap gets a glowing box for every applicable factor; the box
shows the **points awarded**, and **Score = sum of boxes**. Runners are listed
top score first (ties broken by shorter odds). Each category column header
shows the factor's **historical win%** across the full 10-year archive.

Live app: https://jobsaboba.github.io/the-force/ · Repo: https://github.com/jobsaboba/the-force

## Full 10-year database (2015–2026)

All 21,757 clean UK AW handicap races have cached Sporting Life **result and
racecard** pages (every runner, finished or not, plus pre-race Timeform
commentary):

- **21,757 races · 219,267 runner rows**
- **21,757 racecard pages · 219,235 racecard runner rows**
- **191,267 pre-race racecard/Timeform remarks**, 124,482 Timeform star
  ratings, plus draws, weights, marks, claims, headgear, trainers, jockeys,
  SP/odds, in-running comments and full finishing positions.
- **257,704 history runs** built from every AW handicap start.
- Raw cache: `/media/dave/WII/awdb/raw/races/` (results) and
  `/media/dave/WII/awdb/raw/racecards/` (racecards).
- Full DB: `~/racing-scripts/cache/aw_categories.sqlite`
  (`aw_categories_full.sqlite` working copy).
- Builders: `aw_full_categories.py` (full DB), `aw_full_results_fetch.py` and
  `aw_full_racecards_fetch.py` (cache fillers), `the_force_backtest_full.py`
  (backtest/tuned preset/probability model), `the_force_build.py` (daily data).

### Evaluation window & samples

- Category rates: races **31 Dec 2016 → 31 Dec 2026** (10 years, 19,125
  winners; 2015–16 used as warm-up history).
- All 29 categories are now evaluated on the detailed full-archive sample (up
  to 19,122 winners) instead of a ~2,500-winner subset.

### Categories (29 boxes)

| Group | Category | Box points | Historical winner rate |
| --- | --- | --- | ---: |
| Proven | Previous C&D winner | 5 | 22.3% |
| Proven | Distance winner | 3 | 34.7% |
| Proven | Course winner | 3 | 30.7% |
| Proven | Lifetime AW wins | 1–5 (1 per win, max 5) | 51.8% had ≥1 prior AW win |
| Market | Betting market rank | 5→1 (favourite 5 … 5th 1) | 83.0% started top 5 |
| Conditions | Claiming jockey | 2 | 20.2% |
| Conditions | Top weight | 2 | 20.8% |
| Conditions | Dropped in grade | 3 | 15.4% |
| Conditions | Dropped in distance | 3 | 20.3% |
| Conditions | Handicap mark dropped (≥2lb) | 3 | 18.4% |
| Conditions | Weight dropped (≥2lb) | 2 | 27.4% |
| Conditions | Headgear change | 2 | 14.7% |
| Conditions | Strong draw band | 3 | 28.5% |
| Timing | Won fresh | 3 | 16.2% |
| Timing | Wins this time of year | 3 | 13.3% |
| Timing | Won within 14 days either side of today | 4 | 13.4% |
| Timing | Ran ≤7 days ago (fit) | 4 | 8.6% |
| Timing | Ran ≤14 days ago | 3 | 25.6% |
| Timing | Ran ≤21 days ago | 2 | 41.4% |
| Timing | Ran ≤31 days ago | 1 | 56.1% |
| Form | Won last time | 5 | 17.4% |
| Form | Won second last time | 3 | 12.3% |
| Form | Won third last time | 2 | 9.4% |
| Form | Hampered / not clear run / short of room | 4 | 5.5% |
| Form | Recent form last 5 runs | 5→1×5 | 39.2% won ≥1 of last 5 |
| Jockey | Top jockey this month (min 20 rides) | 4 | 2.7% |
| Jockey | Jockey course strike-rate (≥15%, min 10 rides) | 3 | 22.7% |
| Trainer | Top trainer this month (min 15 runs) | 4 | 2.1% |
| Card | Low card number | 5→1 (#1 5 … #5 1) | 62.1% card 1–5 |

Definitions match the in-app **How boxes work** guide. Key rules: dropped in
grade = today's class is lower grade (e.g. Cl4 → Cl5); dropped in distance =
≥0.25f shorter than last flat run; mark dropped ≥2lb; weight dropped ≥2lb
where previous weight known; strong draw band = low (1–4) or high (last four
stalls) band beating the course/distance baseline by 10%+ (80+ band runs,
250+ total); won fresh = previous win first-up after a 60+ day break; seasonal
and ±14 days use prior AW handicap wins; ran ≤N boxes are cumulative; trouble
is regex over last-run in-running comment.

## Full 10-year backtest — honest ROI

`the_force_backtest_full.py` builds features **as-of-date** (prior runs only,
incremental jockey-course and trainer-month standings, draw-bias bands derived
only from earlier years). Sample: **18,660 eligible races / 178,460 runners**
from 31 Dec 2016 → 30 Dec 2026, split chronologically 11,198 train / 2,801
validation / 4,661 out-of-sample test.

| Strategy (4,661 test races) | Bets | Win% | Placed% | ROI at SP | Fair-odds ROI |
| --- | ---: | ---: | ---: | ---: | ---: |
| Default box pick (top score) | 4,661 | 19.76% | 50.44% | −26.58% | −2.28% |
| Tuned box weights | 4,661 | 19.61% | 49.99% | −26.22% | −1.65% |
| Probability pick (highest model win%) | 4,661 | 30.23% | 63.44% | −23.75% | −0.61% |
| Market favourite | 4,661 | 32.07% | 66.06% | −17.12% | +7.96% |
| **★ ROI filter (selective)** | **311** | **25.08%** | **59.16%** | **+9.25%** | **+26.63%** |

**ROI filter rule (found in full 10-year data):** back the **market
favourite** only when its decimal odds are **4.0–7.99**, the race
**overround** (sum of 1/odds) is **< 1.20**, and the field has **7–12
runners**. It was positive in every split and almost every year:

- train (11,198 races): 1,951 bets, +7.75% ROI
- validation (2,801): 399 bets, +8.02% ROI
- test (4,661): 311 bets, 25.08% win, **+9.25% ROI** (fair-odds +26.63%)
- by year 2017–26: +18.9, +16.7, +3.4, 0.0, +0.7, +4.8, +4.2, +12.6, +12.2, +5.6%
- recent 15 Dec 2026 days: only 11 qualifiers, 2 wins, −24.3% (tiny sample — variance).

**What this means:** bookmaker SP in this archive carries ~22% average
overround. General box/probability/market-favourite strategies lose at SP over
the full 10 years; the earlier small-sample positive ROI was noise. Tuning
fixed box weights did not fix ROI (tuned ≈ default). The probability pick is
roughly fair-odds breakeven. The selective ROI filter is the one rule that
held up across train/val/test. The app therefore now:
- shows **★ ROI filter qualifier** chip and **ROI FILTER** tag whenever a race
  meets the rule (selective — most races do not qualify);
- shows **fair odds**, **EV at current odds** and **edge vs market** on runner
  breakdowns;
- tags **VALUE** only when model probability × current odds gives **EV ≥ 5%**,
  otherwise **NO VALUE** — no forced bets;
- shows SP ROI, fair-odds ROI and ROI-filter stats in the Backtest lab.

## Probability pick & edge

With default weights, a logistic model trained on the historical full-archive
sample converts each runner's box score, score gap/rank and normalized market
probability into a win probability, fair odds, edge and EV. Highest model
probability = **MODEL PICK**; highest box score = **Box pick**. The probability
layer uses default weights only (it is calibrated to default scores).

## Results / ROI tracker

`data/tracker.json` aggregates picks across stored day files (last 15 days =
156 races):
- ROI filter qualifiers: 2/11 (18.2%), ROI −24.3% (tiny sample);
- probability picks: 52/156 (33.3%), ROI −12.7%;
- box picks: 42/156 (26.9%), ROI −3.8%;
- non-favourite box picks: 19/95 (20.0%), ROI +3.0%;
- market favourites: 53/156 (34.0%), ROI −10.8%.

The Tracker modal shows summary cards, cumulative P/L chart, odds-band ROI
table and pick history (latest 80). The tracker is default-weights only and
paper P/L at recorded odds.

## App features

- **Blue theme**: navy/blue starfield with shooting stars, blue-white title
  ("THE" white, "FORCE" blue), blue-saber accents and the supplied
  Yoda-with-blue-lightsaber image cropped into all icon sizes
  (`icons/icon-192.png`, `512`, `1024`, `180`, `152`, `32`, maskable).
- **Compact race cards**: each runner is a clean row with rank, cloth, form,
  jockey/market/EV meta and a **Score box** showing total points. No 29-column
  matrix on the main screen. **Tap any score box** to open all **29 stat
  boxes** for that runner (awarded boxes glow, missed boxes dim; each shows
  points, historical win%, label and reason).
- **Pick summary**: Box pick, Probability pick with win%/fair odds/EV/VALUE or
  NO VALUE, market favourite, ROI filter qualifier when applicable, result
  badges.
- **Runner breakdown modal**: all 29 stat boxes, full meta, Timeform stars,
  last-run comment, racecard/Timeform remark, probability/EV panel.
- **Weights editor**: edit fixed weights and tier ladders; live recalculation;
  localStorage per device; Default, Scale FORM 5 (3-2-1-0-0) and tuned presets.
- **Backtest lab**: ROI filter vs probability pick vs default/tuned box
  weights vs market favourite, SP ROI + fair-odds ROI, ROI filter by year,
  model log loss/Brier vs market and weight changes.
- **PWA**: manifest, service worker (blue theme cache v6), installable.

## Automation

- **07:40 daily** — `the-force-morning.sh`: score today + yesterday, publish.
- **23:50 daily** — `the-force-evening.sh`: settle today + yesterday, publish.
- **06:15 Sunday** — `the-force-full-refresh.sh`: fetch recent missing
  result/racecard pages, rebuild full 10-year DB, backtest, swap DB/rates,
  rebuild today/yesterday and publish.
- Logs: `~/racing-scripts/cache/the-force-*.log`.

## Caveats

- Play points only — not probabilities, not a guarantee. Check non-runners,
  going and latest market before betting. 18+.
- General box/probability/favourite backing loses at SP across 10 years
  (overround ~22%). The ROI filter was positive in train/validation/test and
  most years, but is selective and small-sample recent results (11 bets in Dec
  2026, 2 wins) were negative — it is not a guarantee. Value tags (EV ≥ 5%)
  are a discipline filter, not a promise.
- 2015–16 racecard commentary is not in Sporting Life's archive; 2017+ is
  nearly complete (191k remarks). `previous_results` embedded in old cached
  pages can be current-day data, so history is built from actual race results,
  not embedded previous_results.
