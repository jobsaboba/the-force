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
- All original 29 categories are evaluated on the detailed full-archive sample
  (up to 19,122 winners). Eight extra boxes were added on 2 Jan 2027 (37 boxes
  total; older stored day files keep the 29-box scoring they were bet on).

### Categories (37 boxes — 29 original + 8 added 2 Jan 2027)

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
| Extra (Form) | Timeform 4★+ | 2 | 31.6% |
| Extra (Form) | Top Timeform in race | 3 | 15.6% |
| Extra (Form) | Placed last time out (2nd/3rd) | 2 | 25.8% |
| Extra (Conditions) | Below last winning mark | 2 | 11.0% |
| Extra (Conditions) | Top official rating | 2 | 21.3% |
| Extra (Jockey) | Hot jockey last 14 days (4+ wins, 10+ rides) | 3 | 10.3% |
| Extra (Trainer) | Trainer course strike-rate (20%+, 15+ runs) | 3 | 9.1% |
| Extra (Trainer) | In-form trainer last 14 days (2+ wins) | 2 | 11.5% |

**How the extra 8 were selected (full 10-year as-of-date archive, 178,460
runners / 18,660 races):** runner-level lift = actual wins ÷ market-expected
wins. Trainer course SR 20%+ (15+ runs) was the best: **lift 1.028** (train
1.020, val 1.058, test 1.030). Top official rating **1.017** (train 1.020,
val 1.022, test 1.010). Timeform 4★+ **1.011**, top Timeform **1.007**, hot
jockey 14d **1.004**, placed LTO **0.990**, below last winning mark **0.951**,
in-form trainer 14d **~0.99** (2+ wins tile: 12.77% vs 12.91% expected). They
are included by request even where the lift is flat/negative; treat them as
score signals, not proven edges.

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
| Chance % highest-prob pick (legacy) | 4,661 | 30.32% | 63.81% | −23.26% | −0.21% |
| **Value pick (highest Chance% − market implied)** | **4,661** | **25.77%** | **59.11%** | **−21.51%** | **+1.79%** |
| Value pick on Position Payout proxy | 4,661 | 25.77% | 59.11% | — | **PP ROI −6.74%** |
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
overround. General box/chance/market-favourite strategies lose at SP over
the full 10 years; the earlier small-sample positive ROI was noise. Tuning
fixed box weights did not fix ROI (tuned ≈ default). The Chance % highest-prob
pick is roughly fair-odds breakeven. The Value pick (highest Chance% − market
implied) backtest: 25.77% win, −21.51% SP ROI and +1.79% fair-odds ROI in the
test split; train −5.57% SP / +10.39% fair, validation −6.70% SP / +12.13%
fair, all 18,660 races −9.72% SP / +8.50% fair. By year (SP): 2017 −8.2%,
2018 +1.3%, 2019 −1.2%, 2020 −9.7%, 2021 −7.8%, 2022 −4.8%, 2023 −11.4%,
2024 −5.5%, 2025 −13.8%, 2026 −33.8%.

**Position Payout ROI proxy (the bet actually placed in The Force):** 80% of
win for 1st plus the standard Bet365 PP place shares by field size.
Value pick PP ROI: **train +6.62%** (11,198), **validation +4.89%** (2,801),
**test −6.74%** (4,661), **all 18,660 races +3.03%**. Test split comparison:
Value pick PP **−6.74%**, old Chance% pick PP **−11.28%**, market favourite PP
**−5.50%**. By year PP: 2017 +7.3%, 2018 +13.1%, 2019 +7.5%, 2020 +2.7%,
2021 +4.8%, 2022 +6.6%, 2023 +3.9%, 2024 +5.1%, 2025 −1.4%, 2026 −17.0%.
This is much better than SP win-only ROI because 2nd/3rd/4th places pay, but
it is still only a proxy for captured Bet365 PP prices and 2025–26 were
negative. The selective ROI filter is still the only rule positive across
train/val/test on SP. The app therefore now:
- shows **★ ROI filter qualifier** chip and **ROI FILTER** tag whenever a race
  meets the rule (selective — most races do not qualify);
- shows **fair odds**, **EV at current odds** and **edge vs market** on runner
  breakdowns;
- tags **VALUE** only when model probability × current odds gives **EV ≥ 5%**,
  otherwise **NO VALUE** — no forced bets;
- shows SP ROI, fair-odds ROI and ROI-filter stats in the Backtest lab.

## FORCE % Chance model — each stat analysed separately

`the_force_pct_model.py` analyses every stat level across the full archive:

- **Win%** = winners ÷ runners with that stat level (actual strike rate, not
  share of winners).
- **Expected win%** = average race-normalised market implied probability.
- **Lift** = actual wins ÷ market-expected wins.
- **Chance%** starts from normalized market implied probability (so 20/1+
  horses stay low), adjusts by `exp(alpha × sum(log lifts))` across all
  applicable stat levels, and is normalised to 100% per race. `alpha = 0.55`
  was selected on validation.

Examples from the full 10-year archive (valid priced runners):

| Factor level | Runners | Win% | Expected% | Lift |
| --- | ---: | ---: | ---: | ---: |
| 1st favourite | 18,660 | 29.74% | 28.46% | 1.045 |
| 2nd favourite | 18,660 | 19.39% | 18.99% | 1.021 |
| 3rd favourite | 18,660 | 14.07% | 14.20% | 0.991 |
| 4th favourite | 18,660 | 11.20% | 10.93% | 1.025 |
| 5th favourite | 18,660 | 8.50% | 8.44% | 1.007 |
| 6th+ in market | 85,160 | 3.81% | 4.16% | 0.916 |
| Won last time | 17,090 | 18.77% | 18.10% | 1.037 |
| Trainer 2+ wins last 14d (aggregate) | 28,045 | 12.77% | 12.91% | 0.989 |
| Trainer exact 2 wins last 14d | 15,880 | 12.68% | 12.52% | 1.013 |
| Trainer 3+ wins last 14d | 12,165 | 12.88% | 13.43% | 0.959 |

Out-of-sample check on 4,661 test races:

- validation log loss: **0.29662** vs market **0.29712**;
- test log loss: **0.29651** vs market **0.29643** (essentially no edge over
  closing SP; factors are already reflected in the market);
- chance-pick test: 30.32% win, ROI −23.26% at SP (−0.21% at fair odds) vs
  market favourite −17.12% at SP.

The table is intentionally honest: **In-form trainer 2+ wins in 14 days wins
12.77% vs 12.91% expected — no edge over market**. Each stat's actual win% and
lift is shown in the stat tiles. The main screen defaults to
**% Chance** ranking (toggle **Box pts**), and the big button on each runner
shows their Chance% with box pts below; tap it to open the stat tiles.

### Chance pick → Value pick (from 2 Jan 2027)

Because Chance% starts from the market-implied probability (1/odds normalised)
and the stat lifts are small, the highest-Chance% runner was the market
favourite in **164 of 168 stored races (97.6%)** — only 4 were 2nd favourites.
So the old **Chance pick** was essentially “the favourite with a small form
nudge”.

From **2 Jan 2027** the pick is the **Value pick**: the runner with the highest
**Chance% − market-implied probability** (biggest edge the stats give over the
market), tie-broken by higher Chance% then shorter odds. It is tagged
**VALUE PICK** on the runner and `◆ Value pick: ...` in the race pick summary.
Earlier days (including the 10p bets already placed on 1 Jan 2027) keep the
old **Chance pick** rule and tag so the bank/PP history stays accurate. The
Value pick is backtested in `pct_model.json` / Backtest lab: test 25.77% win,
−21.51% SP ROI, +1.79% fair-odds ROI (train/validation fair +10.39% / +12.13%,
2026 SP −33.8%). The Backtest lab’s “Chance % highest-prob pick (legacy)” card
remains the old rule for comparison.

The old logistic score+market model remains in the Backtest lab for
comparison.

## Results / ROI tracker

`data/tracker.json` aggregates picks across stored day files (last 15 days =
156 races):
- ROI filter qualifiers: 2/11 (18.2%), ROI −24.3% (tiny sample);
- chance picks (highest Chance%, to 1 Jan 2027): 53/156 (34.0%), ROI −9.8%;
  value picks (from 2 Jan 2027) start a separate record;
- box picks: 42/156 (26.9%), ROI −3.8%;
- non-favourite box picks: 19/95 (20.0%), ROI +3.0%;
- market favourites: 53/156 (34.0%), ROI −10.8%.

The Tracker modal shows summary cards, cumulative P/L chart, odds-band ROI
table and pick history (latest 80). The tracker is default-weights only and
paper P/L at recorded odds.

## Daily bank (Box + Chance picks, Position Payout)

Every day page has a **bank card** with an editable **Bank for this day £**
box:

- The **app bank** starts at **£10.00 on 14 Dec 2026** and rolls forward each
  day (`data/tracker.json` → `bank`). Latest: **£10.00 → £12.62 (+£2.62)**
  over 16 days: 312 settled legs, 24 pending on 1 Jan 2027, £33.60 staked
  (£31.20 settled) and £33.82 returned.
- Each race backs **both** the **Box pick** and the second pick with a
  **flat 10p stake per leg** — the actual stakes placed on Bet365. Up to
  1 Jan 2027 the second pick is the **Chance pick** (highest Chance%, usually
  the favourite); from **2 Jan 2027** it is the **Value pick** (highest
  Chance% − market implied). When both picks are the same horse that race has
  **two 10p legs = 20p on the horse** (and both tags show on the runner).
- Returns are **Bet365 Position Payout** returns: captured grids from
  `~/racing-scripts/pp_actual/<date>.json` (`the-force` scope first, then the
  default/main grid), otherwise the house 80% proxy
  (`publish_hardluck.pp_multipliers`, standard PP places by field size).
  Captured actual PP currently covers 45 legs: 16/16 on 30 Dec 2026, 5/12 on
  31 Dec 2026 and all 24/24 pending legs on 1 Jan 2027 (all 19 picked horses
  from the 10p My Bets screenshots). The other 291 settled legs use proxy.
- The **Box pick** and **Chance pick / Value pick** chips on every race show
  **just the horse name and its PP returns for a 10p stake** — e.g. `1st £0.52
  · 2nd £0.19 · 3rd £0.10` (4th when offered). Other details (score, %, fair
  odds, EV, result) remain on the runner rows and in the stat-box breakdown.
- Entering a custom bank sets it **for that date only**, saved on this device
  (`theforce.bankOverrides.v1` in localStorage); stakes stay flat 10p per leg
  and returns/P/L are recalculated from the stored pick legs, with a Box pick
  / Chance pick P/L split. **App bank** removes the override. Each day has its
  own box.
- Chips show 10p per pick, staked/returned, W·P·L (paid PP places count as P),
  PP actual/proxy count, pending legs, **races · horses · picks** for the day
  (12 races · 19 horses · 24 picks on 1 Jan), and the Box/Chance P/L split.
  `tracker.json` stores the per-day legs and their PP grids so custom banks
  recalculate in the browser.

## App features

- **Blue theme**: navy/blue starfield with shooting stars, blue-white title
  ("THE" white, "FORCE" blue), blue-saber accents and the supplied
  Yoda-with-blue-lightsaber image cropped into all icon sizes
  (`icons/icon-192.png`, `512`, `1024`, `180`, `152`, `32`, maskable).
- **Compact race cards**: each runner is a clean row with rank, cloth, form,
  jockey/market/EV meta and a big **Chance %** button (box pts below). Default
  ranking is **% Chance**; toggle **Box pts** beside the race jump chips. No
  29-column matrix on screen. **Tap any Chance%/score box** to open the **29
  stat boxes + trainer-14d tile** for that runner (awarded boxes glow, missed
  boxes dim; each shows the runner-level win% for that stat, lift, points, label and reason).
- **Pick summary**: Box pick and Chance/Value pick showing just horse name +
  10p PP returns, market favourite, ROI filter qualifier when applicable.
  Value pick (from 2 Jan 2027) = highest Chance% − market implied probability;
  earlier days keep the Chance pick (highest Chance%).
- **Runner breakdown modal**: all stat boxes (37 from 2 Jan 2027) + trainer-14d tile with
  runner-level strike rates/lifts, FORCE chance / fair odds / EV panel, full
  meta, Timeform stars, last-run comment and racecard/Timeform remark. When
  the last run has a replay in the 1TB archive, the **Last run** section shows
  a **▶ Replay last run** button linking to
  `https://replay-room.tail4e283e.ts.net/replay/<race_pk>?horse=<horse>`
  (Replay Room server over Tailscale Funnel; PIN asked once if not already
  signed in). `last_run.replay_id` is written into the day JSON by the builder
  by matching horse + date (+ course) against `racing.sqlite` (1,088 of 1,535
  stored last runs had a replay at the time of writing).
- **Weights editor**: edit fixed weights and tier ladders; live recalculation;
  localStorage per device; Default, Scale FORM 5 (3-2-1-0-0) and tuned presets.
- **Backtest lab**: ROI filter vs Value pick vs legacy Chance % model pick vs
  default/tuned box weights vs market favourite, SP ROI + fair-odds ROI +
  Position Payout proxy ROI, Value pick splits and by year (PP and SP), ROI
  filter by year, chance-model log loss/Brier vs market and weight changes.
- **Daily bank card**: set a bank for each day (per-device, per-date), backing
  both Box and Chance/Value picks at a flat 10p per leg on Bet365 Position
  Payout returns, with rolling app bank, P/L split, pending legs and day
  race/horse/pick counts. Pick chips show the horse and its 10p PP returns
  (1st/2nd/3rd/4th).
- **PWA**: manifest, service worker (blue theme cache v10), installable.

## Automation

- **07:40 daily** — `the-force-morning.sh`: score today + yesterday, publish.
- **23:50 daily** — `the-force-evening.sh`: settle today + yesterday, publish.
- **06:15 Sunday** — `the-force-full-refresh.sh`: fetch recent missing
  result/racecard pages, rebuild full 10-year DB, backtest, swap DB/rates,
  rebuild today/yesterday and publish.
- Logs: `~/racing-scripts/cache/the-force-*.log`.
- **PP returns**: drop Bet365 Position Payout captures for The Force into
  `~/racing-scripts/pp_actual/<date>.json` (`scoped.the-force.races` or the
  main `races` grid; same schema as The One, multiples per £1 by finishing
  position) and rebuild the tracker (`write_tracker()` via the next morning/
  evening run or `the_force_build.py --days 1`) — those legs switch from proxy
  to actual PP, the pick chips show the captured 10p returns and the bank
  recalculates. On 1 Jan 2027 the 10p My Bets screenshots for all 19 picked
  horses (24 legs, Dragonflame included at 28p/12p/8p) were loaded into
  `scoped.the-force`.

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
