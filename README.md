# THE FORCE — All-Weather Handicap Box Ratings

Standalone Star Wars-themed PWA that scores every runner in every all-weather
handicap with a graphical box system. Each runner gets a glowing box for every
applicable factor; the box shows the **points awarded**, and the runner's
**Score = sum of boxes**. Runners are listed top score to bottom (ties broken
by shorter odds). Each category column header shows the factor's **historical
win%** (share of past AW handicap winners who had that factor).

Live app: https://jobsaboba.github.io/the-force/ · Repo: https://github.com/jobsaboba/the-force

## Data pipeline

1. `~/racing-scripts/aw_categories.py --build`
   - combines `/media/dave/WII/awdb/awdb.sqlite` (21,757 clean UK AW handicap
     races, 2015-04-01 → 2026-12-30, 21,822 winner rows) with
     `/media/dave/WII/racing-db/racing.sqlite` (2021–2026 runs/results),
     the 3,211 cached Sporting Life result pages in
     `/media/dave/WII/racing-db/raw/results/`, and the All Info archive DB
     (`/media/dave/WII/all-info-videos/database/racing.sqlite`) for recent
     jockey/trainer results.
   - Parses weights, marks, jockey claims, card numbers, draws, SP/odds,
     trainers, headgear and ride comments from the cached result pages.
   - Builds `~/racing-scripts/cache/aw_categories.sqlite` (winner flags,
     history runs, monthly jockey/trainer standings, jockey course records,
     draw-bias bands, category stats) and writes
     `~/racing-scripts/aw_category_rates.json` + `data/categories.json`.
2. `~/racing-scripts/the_force_backtest.py`
   - chronological 70/30 train/test backtest over detailed races with at least
     five runners covered by run history; tunes fixed-category weights on the
     train split; writes `data/backtest.json` and the optional tuned preset.
3. `~/racing-scripts/the_force_build.py --date YYYY-MM-DD --publish`
   - reads the day's AW Improvers card (`~/projects/aw-improvers/data/`),
     cached Sporting Life cards (`~/racing-scripts/cache/res-<date>-<race_id>.html`),
     All Info daily card (where available), and the category DB.
   - writes `data/<date>.json`, `data/index.json`, `data/tracker.json`;
     commits and pushes.

Cron: `~/.local/bin/the-force-morning.sh` at **07:40** daily (after AW
Improvers 07:20 and The One 07:25): rebuild DB → backtest → score today →
publish. All steps are logged to `~/racing-scripts/cache/the-force-morning.log`.

## Historical database

- Evaluation window: **31 Dec 2016 → 31 Dec 2026** (10 years), using 2015–16
  as warm-up history.
- **Simple / proven / seasonal** categories use the 10-year UK AW handicap
  winners archive (`n = 19,125` winners in window).
- **Runner-level** categories use the detailed 2021–2026 sample (3,211 races /
  3,188 winners with cached result pages; history-based factors require the
  racing-db run history, typically 2,500+ winners). Weight drop / headgear
  change need the previous run in the detailed archive, so their sample is
  smaller (1,215 winners).
- Every row in `data/categories.json` carries `hits`, `n`, `win_pct`,
  `stat_source` (10y / detailed), points/tier values and a plain-English
  definition.

### Categories (29 boxes)

| Group | Category | Box points | Historical winner rate |
| --- | --- | --- | ---: |
| Proven | Previous C&D winner | 5 | 22.3% (4,261/19,125) |
| Proven | Distance winner | 3 | 34.7% (6,633/19,125) |
| Proven | Course winner | 3 | 30.7% (5,868/19,125) |
| Proven | Lifetime AW wins | 1–5 (1 per win, cap 5) | 52.8% had ≥1 prior AW win |
| Market | Betting market rank | 5→1 (favourite 5, 2nd 4 … 5th 1) | 84.1% started top 5 in market |
| Conditions | Claiming jockey | 2 | 17.6% (562/3,188) |
| Conditions | Top weight | 2 | 21.6% (690/3,188) |
| Conditions | Dropped in grade | 3 | 17.5% (439/2,503) |
| Conditions | Dropped in distance | 3 | 21.9% (550/2,512) |
| Conditions | Handicap mark dropped (≥2lb) | 3 | 17.8% (442/2,482) |
| Conditions | Weight dropped (≥2lb) | 2 | 29.2% (355/1,215) |
| Conditions | Headgear change | 2 | 12.0% (146/1,215) |
| Conditions | Strong draw band | 3 | 21.6% (689/3,188) |
| Timing | Won fresh | 3 | 20.4% (516/2,527) |
| Timing | Wins this time of year | 3 | 13.3% (2,553/19,125) |
| Timing | Won within 14 days either side of today | 4 | 13.4% (2,567/19,125) |
| Timing | Ran ≤7 days ago (fit) | 4 | 11.3% (286/2,527) |
| Timing | Ran ≤14 days ago | 3 | 35.0% (884/2,527) |
| Timing | Ran ≤21 days ago | 2 | 56.8% (1,435/2,527) |
| Timing | Ran ≤31 days ago | 1 | 75.6% (1,911/2,527) |
| Form | Won last time | 5 | 20.1% (507/2,527) |
| Form | Won second last time | 3 | 15.1% (382/2,527) |
| Form | Won third last time | 2 | 14.3% (362/2,527) |
| Form | Hampered / not clear run / short of room | 4 | 6.7% (169/2,527) |
| Form | Recent form last 5 runs | 5→1×5 (1st 5 … 5th 1, summed) | 50.2% won ≥1 of last 5 |
| Jockey | Top jockey this month (min 20 rides) | 4 | 3.8% (51/1,336) |
| Jockey | Jockey course strike-rate (≥15%, min 10 rides) | 3 | 34.6% (1,029/2,973) |
| Trainer | Top trainer this month (min 15 runs) | 4 | 3.7% (93/2,491) |
| Card | Low card number | 5→1 (#1 5, #2 4, #3 3, #4 2, #5 1) | 63.3% card 1–5 |

Definitions:
- Dropped in grade = today's class is lower grade than the last flat run
  (e.g. Cl4 → Cl5). Dropped in distance = today's trip at least 0.25f shorter.
- Mark dropped = official rating at least 2lb below the last run.
  Weight dropped = declared weight at least 2lb below the last run where the
  previous weight is known from the detailed archive.
- Headgear change = today's headgear symbols differ from the last run.
- Strong draw band = runner is in a low (1–4) or high (last four stalls) draw
  band that historically beats the course/distance baseline by 12%+ (60+ runs
  in band, 150+ runs overall).
- Jockey course strike-rate = jockey wins at 15%+ at today's course with at
  least 10 rides there.
- Top jockey this month = #1 by win% this calendar month (min 20 rides); top
  trainer this month = #1 by win% this month (min 15 runs). Both fall back to
  the most recent completed month early in a new month.
- Won fresh = has previously won first time out after a 60+ day break.
- Wins this time of year / within 14 days either side = prior AW handicap win
  in the same calendar month / on a calendar date within ±14 days of today.
- Ran ≤N days ago boxes are cumulative (a runner out 5 days ago gets all four).
- Hampered / not clear run / short of room = regex over the last-run comment:
  hampered, not clear run, no clear run, short of room, short of racing room,
  denied (a) (clear) run, squeezed, blocked, no room, not much room, ran out of
  room, tight for room, short of space, met trouble, checked, interrupted.
- Lifetime AW wins on daily cards combines the 10-year AW archive, racing-db
  AW wins, cached-card recent wins and All Info ATR summaries (number/word
  parsing for "won four times … on the all-weather", "including 5 wins on
  polytrack", etc.).

## Backtest lab

`data/backtest.json` is generated by `the_force_backtest.py`:

- **Sample**: 1,062 detailed UK AW handicap races, 7,891 covered runners,
  15 Nov 2022 → 4 Dec 2026 (only runners with racing-db run history; at least
  5 covered runners per race).
- **Split**: chronological 70/30 — 743 train races (to 10 Apr 2026) and 319
  out-of-sample test races (11 Apr → 4 Dec 2026).
- **Default weights (out-of-sample)**: 23.2% top-pick win, 50.8% placed,
  ROI −12.1% at SP.
- **Tuned weights (out-of-sample)**: 24.4% win, 50.2% placed, ROI −5.8% at SP
  (train: 26.0% win, +16.7% ROI). Tuned fixed weights include jockey course
  strike-rate 9.5, draw bias 4.5, headgear change 3.5, weight drop 3.5,
  top trainer 5, top weight 0 — available as a one-click preset in the app.
- **Market favourite baseline**: 37.6% win, 64.0% placed, ROI +6.2% at SP.
- Tier weights (AW wins, market, card, form 5) stay at defaults in the tuned
  preset unless changed manually. The backtest is descriptive, in-sample
  tuning on the train split only; it is not a guarantee.

## Probability pick & edge

With **default weights**, a logistic model trained on the historical detailed
sample converts each runner's box score, score gap/rank and market probability
into a **win probability**, **fair odds** and **edge vs the market**.

- Each race header shows the **Box pick** (top box score), the **Probability
  pick** (highest model win probability, tagged `MODEL PICK` in the table) and
  the **Market fav**.
- Runner breakdowns show model win%, fair odds, market probability and edge.
- Custom weights disable the probability layer (the model is calibrated to
  default box scores).
- Current backtest (before the full 10-year rebuild): simple probability model
  out-of-sample test 37.3% win / +7.1% ROI vs market favourite 37.6% win /
  +6.2% ROI. On the 15 most recent live days: probability pick 60/156 (38.5%)
  **ROI +9.6%**, vs box pick 35/156 (22.4%) ROI −10.7% and market fav 53/156
  ROI −10.8%.

## Results / ROI tracker

`data/tracker.json` aggregates picks for every race across the stored day
files:
- **probability picks** (highest model probability) — wins, places, P/L, ROI;
- **box picks** (top box score) — wins, places, P/L, ROI;
- **value box picks** (top box pick not favourite) and **market favourites**
  for comparison;
- history lists for the tracker tables, odds-band performance and cumulative
  P/L chart.

Shown in the tracker strip and the **Tracker** modal. Day files keep settled
results from AW Improvers cards; the evening cron rebuilds today + yesterday so
results settle. The tracker is always default weights only and covers only
loaded days.

## App features

- **Star Wars theme**: moving/twinkling starfield + shooting stars, nebula,
  lightsaber rule, custom Yoda-with-lightsaber vector icon (`icons/icon.svg`
  plus 1024/512/192/180/152/32/maskable PNGs).
- **Race cards**: 29-column swipeable box matrix with sticky runner and Score
  columns; top 3 ranks styled; row tooltips show last run.
- **Pick summary**: Box pick, probability pick with model win%/edge, market
  favourite, VALUE tag when the box pick is not the favourite, and settled
  result badges (`1st`, `2nd` etc.) when results are in.
- **Runner breakdown modal**: tap/click any runner row for full score reasons
  with bars, runner details, last-run comment, racecard/Timeform remark and
  probability/edge panel.
- **Column group filter**: All / Proven / Market / Conditions / Timing / Form /
  Jockey / Trainer / Card — filters visible columns without changing total
  Score.
- **Weights editor**: edit any fixed category weight or the five tier inputs
  for Lifetime AW wins / Market rank / Card # / Form 5; scores and order
  recalculate live; saved in browser localStorage. Presets: Default, Scale
  FORM 5 to 3-2-1-0-0, and Apply backtest-tuned weights.
- **Backtest lab**: cards for probability pick vs default box weights vs
  tuned box weights vs market favourite, win-probability model calibration
  (log loss / Brier vs market) and the tuned weight changes table.
- **Tracker modal**: summary cards, cumulative P/L chart, odds-band ROI table
  and pick history (latest 80).
- **How boxes work** and **Category archive** tabs explain every definition,
  sample size and rate.
- PWA: manifest, service worker (cache v3), installable; 15 recent December
  2026 scoring days loaded for date navigation.

## Caveats

- Play points only — not probabilities, not a guarantee. Check non-runners,
  going and latest market before betting. 18+.
- Historical stale-data limits: detailed factors rely on the 2021–26 cached
  result pages and racing-db run history; some daily history boxes can be
  undercounted for horses outside those caches (ATR summaries and AW Improvers
  history fill gaps where possible).
- The recent-form box can reach 25 points by design; use the weights editor or
  the scaled preset if you prefer it flatter.
