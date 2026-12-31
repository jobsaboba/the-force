# THE FORCE — All-Weather Handicap Box Ratings

Standalone Star Wars-themed PWA that scores every runner in every all-weather
handicap with a graphical box system. Each runner gets a glowing box for every
applicable factor; the box shows the **points awarded**, and the runner's
**Score = sum of boxes**. Runners are listed top score to bottom (ties broken
by shorter odds). Each category column header shows the factor's **historical
win%** (share of past AW handicap winners who had that factor).

Live app: https://jobsaboba.github.io/the-force/

## Data pipeline

1. `~/racing-scripts/aw_categories.py --build`
   - combines `/media/dave/WII/awdb/awdb.sqlite` (21,757 clean UK AW handicap
     races, 2015-04-01 → 2026-12-30, 21,822 winner rows) with
     `/media/dave/WII/racing-db/racing.sqlite` (2021-2026 detailed runs/results)
     and the 3,211 cached Sporting Life result pages in
     `/media/dave/WII/racing-db/raw/results/`.
   - Parses weights, jockey claims, card numbers, trainers, headgear and ride
     comments from the cached result pages.
   - Builds `~/racing-scripts/cache/aw_categories.sqlite` (winner flags,
     history runs, jockey monthly standings, category stats) and writes
     `~/racing-scripts/aw_category_rates.json` plus `data/categories.json`.
2. `~/racing-scripts/the_force_build.py --date YYYY-MM-DD --publish`
   - reads the day's AW Improvers card (`~/projects/aw-improvers/data/`),
     cached Sporting Life cards (`~/racing-scripts/cache/res-<date>-<race_id>.html`),
     the All Info card (where available) and the category DB.
   - writes `data/<date>.json`, `data/index.json`; commits and pushes.

Today's scoring covers every declared runner in every UK/Ireland all-weather
handicap (including nurseries) on the AW Improvers card.

## Historical database & rates

- Evaluation window: **31 Dec 2016 → 31 Dec 2026** (10 years), using 2015–16
  as warm-up history.
- **Simple / proven / seasonal** categories use the 10-year UK AW handicap
  winners archive (`n = 19,125` winners in window).
- **Runner-level** categories use the detailed 2021–2026 sample (up to 3,211
  races / 3,188 winners with cached result pages; history-based factors need
  a winner covered by the racing-db run history, typically 2,500+ winners).
- Each row in `data/categories.json` carries `hits`, `n`, `win_pct`,
  `stat_source` (10y / detailed), points and a plain-English definition.

### Categories (22 boxes)

| Group | Category | Box points | Winner rate |
| --- | --- | --- | ---: |
| Proven | Previous C&D winner | 5 | 22.3% |
| Proven | Distance winner | 3 | 34.7% |
| Proven | Course winner | 3 | 30.7% |
| Proven | Lifetime AW wins | 1–5 (1 per win, max 5) | 52.8% had ≥1 prior AW win |
| Conditions | Claiming jockey | 2 | 17.6% |
| Conditions | Top weight | 2 | 21.6% |
| Conditions | Dropped in grade | 3 | 17.5% |
| Conditions | Dropped in distance | 3 | 21.9% |
| Timing | Won fresh | 3 | 20.4% |
| Timing | Wins this time of year | 3 | 13.3% |
| Timing | Won within 14 days either side of today | 4 | 13.4% |
| Timing | Ran ≤7 / ≤14 / ≤21 / ≤31 days ago | 4 / 3 / 2 / 1 | 11.3 / 35.0 / 56.8 / 75.6% |
| Form | Won last time | 5 | 20.1% |
| Form | Won second last time | 3 | 15.1% |
| Form | Won third last time | 2 | 14.3% |
| Form | Hampered / not clear run / short of room last time | 4 | 6.7% |
| Form | Recent form last 5 runs (1st=5, 2nd=4, 3rd=3, 4th=2, 5th=1) | 0–25 | 50.2% won ≥1 of last 5 |
| Jockey | Top jockey this month (min 20 rides) | 4 | 3.8% |
| Card | Low card number (#1=5, #2=4, #3=3, #4=2, #5=1) | 0–5 | 63.3% card 1–5 |

Definitions:
- Dropped in grade = today's class is a lower grade (higher class number,
  e.g. Cl4 → Cl5) than the last flat run.
- Dropped in distance = today's trip at least 0.25f shorter than last flat run.
- Won fresh = has previously won first time out after a 60+ day break.
- Wins this time of year / within 14 days either side = prior AW handicap win
  in the same calendar month / on a calendar date within ±14 days of today.
- Ran ≤N days ago boxes are cumulative (a runner out 5 days ago gets all four).
- Hampered / not clear run / short of room = regex over the last-run comment:
  hampered, not clear run, no clear run, short of room, short of racing room,
  denied (a) (clear) run, squeezed, blocked, no room, not much room, ran out of
  room, tight for room, short of space, met trouble, checked, interrupted.
- Top jockey this month = #1 by win% among jockeys with ≥20 rides in the
  calendar month (falls back to the most recent completed month early in a
  new month).
- Lifetime AW wins on daily cards combines the 10-year AW archive, racing-db
  AW wins, cached-card recent wins and All Info ATR summaries where parsed.

## New app details

- `index.html`, `styles.css`, `app.js` — standalone Star Wars-themed PWA with
  a moving/pixel starfield canvas, shooting stars, lightsaber-green glow,
  Yoda-with-lightsaber icon (`icons/icon.svg` + PNG sizes).
- `data/` — daily scoring files, `index.json`, `categories.json`.
- `manifest.webmanifest`, `sw.js` — installable PWA with offline shell and
  network-first data caching.
- Each race card has a sticky runner column and sticky Score column; category
  cells scroll horizontally. Category headers show abbreviation, win% and
  box-point rule. Header buttons open the "How boxes work" guide and full
  "Category archive" table.

## Automation

- Morning build/publish (after AW Improvers): add to cron / morning wrapper.
  `python3 ~/racing-scripts/the_force_build.py --publish`
- Weekly historical DB refresh:
  `python3 ~/racing-scripts/aw_categories.py --build`
  (then rebuild today's data / publish).

## Caveats

- Play points only — not probabilities, not a guarantee. Check non-runners,
  going and market before betting. 18+.
- Lifetime AW wins and some history-based daily flags can be undercounted for
  horses outside racing-db history; ATR summaries/AW Improvers history fill
  gaps where available.
- `recent_form_5` (0–25) is a large box by design because it sums five
  performances; adjust the point ladder if you prefer a flatter weighting.
