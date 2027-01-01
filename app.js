/* THE FORCE — all-weather handicap box ratings */
(() => {
  "use strict";

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const els = {
    app: $("#app"), tabs: $("#dateTabs"), prev: $("#prevDate"), next: $("#nextDate"),
    refresh: $("#refreshBtn"), modal: $("#modal"), modalBody: $("#modalBody"),
  };
  const WEIGHT_KEY = "theforce.weights.v1";
  const BANK_KEY = "theforce.bankOverrides.v1";
  const BANK_UNIT = 0.10;
  const VALUE_PICK_FROM = "2027-01-02";
  const REPLAY_BASE = "https://replay-room.tail4e283e.ts.net:8443";
  let bankMem = {};
  const DEFAULT_TIERS = {
    lifetime_aw_wins: [1, 2, 3, 4, 5],
    market_rank: [5, 4, 3, 2, 1],
    card_number: [5, 4, 3, 2, 1],
    recent_form_5: [5, 4, 3, 2, 1],
  };
  const TIER_IDS = Object.keys(DEFAULT_TIERS);
  const state = {
    index: null, date: null, day: null, cats: new Map(), loading: false,
    modalTab: "rules", tracker: null, backtest: null, pctModel: null,
    groupFilter: "all", runnerDetail: null,
    sortMode: (() => { try { return localStorage.getItem("theforce.sort.v1") || "chance"; } catch (_) { return "chance"; } })(),
    weights: loadWeights(),
  };
  const GROUP_LABEL = {
    proven: "Proven", market: "Market", conditions: "Conditions", timing: "Timing",
    form: "Form", jockey: "Jockey", trainer: "Trainer", other: "Card",
  };
  const GROUP_ORDER = ["proven", "market", "conditions", "timing", "form", "jockey", "trainer", "other"];

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
  const fmtPct = (v) => `${Number(v || 0).toFixed(1)}%`;
  const round2 = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
  const signed = (v, dec = 2) => (Number(v) > 0 ? "+" : Number(v) < 0 ? "−" : "") + Math.abs(Number(v) || 0).toFixed(dec);
  const money = (v) => {
    const n = Number(v) || 0;
    return (n < 0 ? "−" : "") + "£" + Math.abs(n).toFixed(2);
  };
  const signedMoney = (v) => {
    const n = Number(v) || 0;
    return (n > 0 ? "+" : n < 0 ? "−" : "") + "£" + Math.abs(n).toFixed(2);
  };
  function todayISO() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function ordinal(n) {
    n = Number(n);
    if (!n) return "";
    if (n % 100 >= 11 && n % 100 <= 13) return n + "th";
    return n + ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th");
  }
  function longDate(iso) {
    const p = String(iso || "").split("-").map(Number);
    if (p.length !== 3 || p.some((x) => !x)) return iso || "";
    return new Date(Date.UTC(p[0], p[1] - 1, p[2])).toLocaleDateString("en-GB", {
      weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
    });
  }
  function tabDate(iso) {
    const p = String(iso || "").split("-").map(Number);
    if (p.length !== 3 || p.some((x) => !x)) return iso || "";
    return new Date(Date.UTC(p[0], p[1] - 1, p[2])).toLocaleDateString("en-GB", {
      weekday: "short", day: "numeric", month: "short", timeZone: "UTC",
    });
  }
  function monthName(ym) {
    const [y, m] = String(ym || "").split("-").map(Number);
    if (!y || !m) return ym || "";
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  }
  function toast(msg) {
    $$(".toast").forEach((x) => x.remove());
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }
  async function fetchJSON(path) {
    const res = await fetch(path + "?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return res.json();
  }

  /* ---------------- weights ---------------- */
  function loadWeights() {
    try {
      const raw = localStorage.getItem(WEIGHT_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        fixed: (parsed && typeof parsed.fixed === "object" && parsed.fixed) || {},
        tier: (parsed && typeof parsed.tier === "object" && parsed.tier) || {},
      };
    } catch (_) {
      return { fixed: {}, tier: {} };
    }
  }
  function saveWeights() {
    try { localStorage.setItem(WEIGHT_KEY, JSON.stringify(state.weights)); } catch (_) {}
  }
  function hasCustomWeights() {
    return Object.keys(state.weights.fixed || {}).length > 0 ||
      Object.keys(state.weights.tier || {}).length > 0;
  }
  function defaultTier(c) {
    if (Array.isArray(c.tier) && c.tier.length) return c.tier.map(Number);
    return (DEFAULT_TIERS[c.id] || [1, 1, 1, 1, 1]).slice();
  }
  function resolveTier(c) {
    const custom = (state.weights.tier || {})[c.id];
    if (Array.isArray(custom) && custom.length === 5) return custom.map((x) => Number(x) || 0);
    return defaultTier(c);
  }
  function resolveFixed(c) {
    const custom = (state.weights.fixed || {})[c.id];
    if (custom != null && Number.isFinite(Number(custom))) return Number(custom);
    return Number(c.points) || 0;
  }
  function resetWeights() {
    state.weights = { fixed: {}, tier: {} };
    saveWeights();
  }
  function applyPreset(name) {
    if (name === "default") {
      resetWeights();
    } else if (name === "balanced") {
      resetWeights();
      state.weights.tier.recent_form_5 = [3, 2, 1, 0, 0];
      saveWeights();
    } else if (name === "tuned" && state.backtest && state.backtest.tuned_weights) {
      const tw = state.backtest.tuned_weights;
      state.weights = {
        fixed: { ...(tw.fixed || {}) },
        tier: Object.fromEntries(Object.entries(tw.tier || {}).map(([k, v]) => [k, [...v]])),
      };
      saveWeights();
    } else return;
    toast(name === "default" ? "Default weights restored" : `Applied ${name} weights`);
    renderDay();
    renderModal();
  }
  function tierLabel(c) {
    const t = resolveTier(c);
    const last = t[t.length - 1];
    if (c.id === "lifetime_aw_wins") return `${t[0]}→${last}`;
    if (c.id === "recent_form_5") return `${t[0]}→${last}×5`;
    return `${t[0]}→${last}`;
  }
  function ptsLabel(c) {
    if (c.kind === "tier") return tierLabel(c);
    return `${resolveFixed(c)} pts`;
  }
  function computeRunner(r, cats) {
    const boxes = {};
    let score = 0;
    const orig = r.boxes || {};
    const units = r.units || {};
    for (const c of cats) {
      let pts = 0;
      if (c.kind === "fixed") {
        if (Number(orig[c.id] || 0) > 0) pts = resolveFixed(c);
      } else {
        const tier = resolveTier(c);
        if (c.id === "lifetime_aw_wins") {
          const n = Number(units.lifetime_aw_wins ?? r.lifetime_aw_wins ?? 0);
          if (n > 0) pts = tier[Math.min(n, tier.length) - 1];
        } else if (c.id === "market_rank") {
          const n = Number(units.market_rank ?? r.market_rank ?? 0);
          if (n >= 1 && n <= tier.length) pts = tier[n - 1];
        } else if (c.id === "card_number") {
          const n = Number(units.card_number ?? r.cloth ?? 0);
          if (n >= 1 && n <= tier.length) pts = tier[n - 1];
        } else if (c.id === "recent_form_5") {
          const arr = Array.isArray(units.recent_form_5) ? units.recent_form_5 : null;
          if (arr) {
            for (const p of arr) {
              const pi = Number(p);
              if (pi >= 1 && pi <= tier.length) pts += tier[pi - 1];
            }
          } else {
            pts = Number(orig.recent_form_5 || 0);
          }
        }
      }
      pts = Number(pts) || 0;
      if (pts > 0) {
        boxes[c.id] = pts;
        score += pts;
      }
    }
    return { ...r, boxes, score: round2(score) };
  }
  function prepRunners(runners, cats) {
    const scored = (runners || []).map((r) => computeRunner(r, cats));
    const byChance = state.sortMode === "chance" && scored.some((x) => x.chance_pct != null);
    scored.sort((a, b) => {
      if (byChance) {
        const ac = Number(a.chance_pct || 0), bc = Number(b.chance_pct || 0);
        if (bc !== ac) return bc - ac;
      } else if (b.score !== a.score) {
        return b.score - a.score;
      }
      const ao = a.odds_dec == null ? 9999 : Number(a.odds_dec);
      const bo = b.odds_dec == null ? 9999 : Number(b.odds_dec);
      if (ao !== bo) return ao - bo;
      return (a.cloth || 99) - (b.cloth || 99);
    });
    scored.forEach((x, i) => {
      x.rank = i + 1;
      x.is_favourite = x.market_rank === 1;
    });
    return scored;
  }

  function attachModel(runners) {
    if (!runners.length) return runners;
    const hasChance = runners.some((r) => r.chance_pct != null);
    const m = state.backtest && state.backtest.model;
    if (!hasChance && !m) return runners;
    const scores = runners.map((r) => Number(r.score) || 0);
    const n = scores.length;
    const top = Math.max(...scores);
    const mean = scores.reduce((a, b) => a + b, 0) / n;
    const std = Math.sqrt(scores.reduce((a, s) => a + (s - mean) * (s - mean), 0) / n) || 1;
    const raws = runners.map((r) => {
      const od = Number(r.odds_dec);
      return od > 1 ? 1 / od : 0;
    });
    const sumraw = raws.reduce((a, b) => a + b, 0);
    const probs = sumraw > 0 ? raws.map((x) => x / sumraw) : raws.map(() => 1 / n);
    runners.forEach((r, i) => {
      let p;
      if (hasChance) {
        if (r.chance_pct == null) return;
        p = Number(r.chance_pct) / 100;
      } else {
        const sc = scores[i];
        const f = [
          sc, sc - top, (sc - mean) / std, sc === top ? 1 : 0,
          Math.log(Math.max(probs[i], 0.004)), probs[i], n,
        ];
        let z = Number(m.intercept) || 0;
        for (let j = 0; j < f.length; j++) {
          const x = (f[j] - Number(m.mean[j] || 0)) / (Number(m.std[j]) || 1);
          z += x * Number(m.coef[j] || 0);
        }
        z = Math.max(-30, Math.min(30, z));
        p = 1 / (1 + Math.exp(-z));
      }
      const od = Number(r.odds_dec);
      r.model_prob = p;
      r.market_prob = probs[i];
      r.edge = p - probs[i];
      r.fair_odds = p > 0 ? 1 / p : null;
      r.ev = od > 1 ? p * od - 1 : null;
      r.is_value = r.ev != null && r.ev >= 0.05;
    });
    return runners;
  }

  function formBucket(pts) {
    const n = Number(pts) || 0;
    if (n <= 0) return 0;
    if (n <= 4) return 1;
    if (n <= 8) return 2;
    if (n <= 12) return 3;
    if (n <= 16) return 4;
    if (n <= 20) return 5;
    return 6;
  }
  function pctLevelKey(cid, r) {
    if (cid === "market_rank") return String(Math.min(6, Math.max(1, Number(r.market_rank) || 1)));
    if (cid === "lifetime_aw_wins") return String(Math.min(5, Math.max(0, Number(r.lifetime_aw_wins) || 0)));
    if (cid === "card_number") {
      const n = Number(r.cloth) || 0;
      return String(n >= 1 && n <= 5 ? n : 6);
    }
    if (cid === "recent_form_5") return String(formBucket((r.boxes || {}).recent_form_5));
    if (cid === "trainer_14d") return String(Math.min(3, Math.max(0, Number(r.trainer_wins_14d) || 0)));
    return ((r.boxes || {})[cid] > 0) ? "1" : "0";
  }
  function factorStat(cid, r) {
    const p = state.pctModel;
    const f = p && p.factors && p.factors[cid];
    if (!f) return null;
    const key = pctLevelKey(cid, r);
    const lv = f.levels && f.levels[key];
    return lv ? { ...lv, level: key, level_label: lv.label } : null;
  }

  function prepRace(race) {
    const allCats = (state.day && state.day.categories) || [];
    const runners = attachModel(prepRunners(race.runners, allCats));
    let modelPick = null;
    const valueRule = String(state.date || "") >= VALUE_PICK_FROM;
    if (runners.some((r) => r.model_prob != null)) {
      const oddsOf = (r) => r.odds_dec == null ? 9999 : Number(r.odds_dec);
      const clothOf = (r) => Number(r.cloth || 99);
      const sorted = [...runners];
      if (valueRule) {
        sorted.sort((a, b) => {
          const ae = Number(a.edge == null ? -Infinity : a.edge);
          const be = Number(b.edge == null ? -Infinity : b.edge);
          if (be !== ae) return be - ae;
          if (b.model_prob !== a.model_prob) return b.model_prob - a.model_prob;
          if (oddsOf(a) !== oddsOf(b)) return oddsOf(a) - oddsOf(b);
          return clothOf(a) - clothOf(b);
        });
      } else {
        sorted.sort((a, b) => {
          if (b.model_prob !== a.model_prob) return b.model_prob - a.model_prob;
          if (oddsOf(a) !== oddsOf(b)) return oddsOf(a) - oddsOf(b);
          return clothOf(a) - clothOf(b);
        });
      }
      modelPick = sorted[0] || null;
      if (modelPick) {
        modelPick.is_model_pick = true;
        modelPick.pick_rule = valueRule ? "value" : "chance";
      }
    }
    return { allCats, runners, modelPick, valueRule };
  }

  /* ---------------- daily bank (per date, local override) ---------------- */
  function loadBankOverrides() {
    try {
      const raw = localStorage.getItem(BANK_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) { return { ...bankMem }; }
  }
  function saveBankOverride(date, amount) {
    const all = loadBankOverrides();
    if (amount == null) delete all[date];
    else all[date] = round2(amount);
    bankMem = all;
    try { localStorage.setItem(BANK_KEY, JSON.stringify(all)); } catch (_) {}
  }
  function blankBankRec() {
    return { staked: 0, returned: 0, pl: 0, pending: 0, settled: 0, wins: 0, places: 0, losses: 0, actual_bets: 0, proxy_bets: 0 };
  }
  function computeCustomBank(rec, amount) {
    const open = round2(amount);
    const unit = BANK_UNIT;
    const total = blankBankRec();
    const box = blankBankRec();
    const chance = blankBankRec();
    for (const leg of (rec && rec.legs) || []) {
      if (leg.status === "void") continue;
      const kindRec = leg.kind === "box" ? box : chance;
      const recs = [total, kindRec];
      for (const r of recs) {
        r.staked = round2(r.staked + unit);
        if (leg.pp_source === "actual") r.actual_bets++;
        else r.proxy_bets++;
      }
      if (leg.status === "pending") {
        for (const r of recs) r.pending++;
        continue;
      }
      const mult = Number(leg.pp_mult) || 0;
      const ret = round2(unit * mult);
      const pnl = round2(ret - unit);
      for (const r of recs) {
        r.returned = round2(r.returned + ret);
        r.pl = round2(r.pl + pnl);
        r.settled++;
        if (Number(leg.pos) === 1) r.wins++;
        else if (Number(leg.pos) >= 2 && Number(leg.pos) <= (leg.pp_mults || []).length) r.places++;
        else r.losses++;
      }
    }
    const settledStaked = round2(total.staked - round2(total.pending * unit, 2));
    const pl = round2(total.returned - settledStaked);
    return {
      ...total, date: rec.date, open, unit, now: round2(open + pl), pl,
      box, chance, races: rec.races, picks: rec.picks, horses: rec.horses, custom: true,
    };
  }
  function bankRecordFor(date) {
    const bank = state.tracker && state.tracker.bank;
    return bank && (bank.by_day || []).find((d) => d.date === date) || null;
  }
  function effectiveBank(date) {
    const rec = bankRecordFor(date);
    if (!rec) return null;
    const bank = (state.tracker && state.tracker.bank) || {};
    const overrides = loadBankOverrides();
    const custom = Object.prototype.hasOwnProperty.call(overrides, date) && Number(overrides[date]) > 0;
    if (custom) {
      return {
        ...computeCustomBank(rec, Number(overrides[date])),
        start: bank.start || "", start_amt: Number(bank.start_amt) || 0, custom: true,
      };
    }
    return {
      ...rec, start: bank.start || "", start_amt: Number(bank.start_amt) || 0, custom: false,
    };
  }
  function renderBank(day) {
    if (!day) return "";
    const b = effectiveBank(day.date);
    if (!b) return "";
    const plCls = Number(b.pl) > 0 ? "up" : Number(b.pl) < 0 ? "dn" : "";
    const chip = (html) => `<span class="bank-chip">${html}</span>`;
    const record = `${b.wins || 0}W · ${b.places || 0}P · ${b.losses || 0}L`;
    const open = Number(b.open) || 0;
    const box = b.box || {};
    const chance = b.chance || {};
    const plColor = (v) => Number(v) > 0 ? "up" : Number(v) < 0 ? "dn" : "";
    const dayLabel = day.date === todayISO() ? "today" : "day";
    const pickWord = String(day.date || "") >= VALUE_PICK_FROM ? "Value" : "Chance";
    return `
<section class="bankcard" aria-label="Rolling bank">
  <div class="bank-head">
    <div>
      <div class="bank-label">${b.custom ? "My bank" : "Bank"} · Box + ${pickWord} picks · 10p each · Bet365 Position Payout</div>
      <div class="bank-amount"><span>${money(open)}</span><i>→</i><b>${money(b.now)}</b></div>
    </div>
    <span class="bank-pl ${plCls}">${signedMoney(b.pl)} ${dayLabel}</span>
  </div>
  <div class="bank-set">
    <label for="bankInput">Bank for this day £</label>
    <input id="bankInput" type="number" inputmode="decimal" step="0.01" min="0.01" value="${open.toFixed(2)}" aria-label="My bank for this day">
    <button type="button" id="bankApply" class="bank-btn">Set</button>
    ${b.custom ? `<button type="button" id="bankReset" class="bank-btn ghost">App bank</button>` : ""}
  </div>
  <div class="bank-note">${b.custom
    ? "Custom bank saved on this device for this date — flat 10p per pick, stakes and PP returns recalculated."
    : `Using the app bank — flat 10p on both Box and ${pickWord} picks (same horse = 20p). Enter your own bank for this day on this device.`}</div>
  <div class="bank-chips">
    ${chip(`<b>10p</b> per pick`)}
    ${chip(`staked <b>${money(b.staked)}</b>`)}
    ${chip(`returned <b>${money(b.returned)}</b>`)}
    ${chip(`<b>${record}</b>`)}
    ${(b.actual_bets || b.proxy_bets) ? chip(`PP <b>${b.actual_bets || 0}</b> actual${b.proxy_bets ? ` · <b>${b.proxy_bets}</b> proxy` : ""}`) : ""}
    ${b.pending ? chip(`<b>${b.pending}</b> pending`) : ""}
    ${chip(`${b.races || 0} races · ${b.horses || 0} horses · ${b.picks || 0} picks`)}
    ${chip(`Box pick <b class="${plColor(box.pl)}">${signedMoney(box.pl || 0)}</b>`)}
    ${chip(`${pickWord} pick <b class="${plColor(chance.pl)}">${signedMoney(chance.pl || 0)}</b>`)}
    ${b.start ? chip(`since ${esc(b.start)} · ${money(b.start_amt || 0)} start`) : ""}
  </div>
</section>`;
  }

  function ppLegFor(race, kind, pick) {
    const rec = bankRecordFor(state.date);
    if (!rec) return null;
    const legs = rec.legs || [];
    const time = race.time || "", meeting = race.meeting || "";
    const pickName = pick ? String(pick.horse || "").toLowerCase() : "";
    return legs.find((l) => l.kind === kind &&
      ((l.race_id != null && race.race_id != null && l.race_id === race.race_id) ||
        (l.time === time && l.meeting === meeting)) &&
      (!pickName || String(l.horse || "").toLowerCase() === pickName)) || null;
  }
  function ppReturnsHtml(leg) {
    const mults = (leg && leg.pp_mults) || [];
    if (!mults.length) return "";
    const ord = ["1st", "2nd", "3rd", "4th", "5th"];
    const txt = mults.map((m, i) =>
      `${ord[i] || `${i + 1}th`} ${money(round2(Number(m) * BANK_UNIT))}`).join(" · ");
    const actual = leg.pp_source === "actual";
    const title = actual
      ? "Bet365 Position Payout returns for a 10p stake (captured actual)"
      : "Bet365 Position Payout returns for a 10p stake (80% proxy estimate)";
    return `<span class="pp-returns ${actual ? "actual" : "proxy"}" title="${esc(title)}">${txt}</span>`;
  }

  /* ---------------- starfield ---------------- */
  function startStars() {
    const canvas = $("#stars");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, dpr = 1, stars = [], meteor = null, nextMeteorAt = 0;
    function buildStars() {
      const n = Math.max(110, Math.min(380, Math.round((w * h) / 5400)));
      stars = Array.from({ length: n }, () => {
        const z = 0.25 + Math.random() * 0.85;
        const palette = Math.random() < 0.18 ? "#9fd4ff" : (Math.random() < 0.16 ? "#c7ddff" : "#f8fbff");
        return {
          x: Math.random() * w, y: Math.random() * h, z,
          r: 0.35 + Math.random() * 1.35 * z + (Math.random() < 0.06 ? 1.0 : 0),
          ph: Math.random() * Math.PI * 2, tw: 0.35 + Math.random() * 1.6,
          base: 0.32 + Math.random() * 0.62, hue: palette,
        };
      });
    }
    function resize() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = w + "px"; canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildStars();
      draw(performance.now(), true);
    }
    function draw(now, still = false) {
      if (!still) {
        if (!nextMeteorAt) nextMeteorAt = now + 2500 + Math.random() * 4500;
        if (!meteor && now > nextMeteorAt) {
          const fromLeft = Math.random() < 0.5;
          meteor = {
            x: fromLeft ? -40 : w * (0.35 + Math.random() * 0.55),
            y: h * (0.05 + Math.random() * 0.38),
            vx: (fromLeft ? 1 : -0.55) * (360 + Math.random() * 180),
            vy: 170 + Math.random() * 90,
            life: 0, max: 0.85 + Math.random() * 0.4,
          };
          nextMeteorAt = now + 6000 + Math.random() * 8000;
        }
        if (meteor) {
          const dt = Math.min(0.05, (now - (meteor.last || now)) / 1000 || 0.016);
          meteor.last = now;
          meteor.x += meteor.vx * dt; meteor.y += meteor.vy * dt; meteor.life += dt;
          if (meteor.life > meteor.max) meteor = null;
        }
      }
      ctx.clearRect(0, 0, w, h);
      const t = now / 1000;
      for (const s of stars) {
        const alpha = Math.max(0.08, s.base * (0.56 + 0.44 * Math.sin(t * s.tw + s.ph)));
        let x = s.x, y = s.y;
        if (!still) {
          x = (s.x + t * 5.2 * s.z) % (w + 10);
          y = (s.y + t * 2.1 * s.z) % (h + 10);
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.hue;
        ctx.beginPath(); ctx.arc(x, y, s.r, 0, Math.PI * 2); ctx.fill();
        if (s.r > 1.35) {
          ctx.globalAlpha = alpha * 0.34;
          ctx.beginPath(); ctx.arc(x, y, s.r * 3.2, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (meteor) {
        const tailX = meteor.x - meteor.vx * 0.20;
        const tailY = meteor.y - meteor.vy * 0.20;
        const grad = ctx.createLinearGradient(tailX, tailY, meteor.x, meteor.y);
        const fade = Math.sin(Math.min(1, meteor.life / meteor.max) * Math.PI);
        grad.addColorStop(0, "rgba(120,190,255,0)");
        grad.addColorStop(0.7, `rgba(150,210,255,${0.58 * fade})`);
        grad.addColorStop(1, `rgba(245,250,255,${0.98 * fade})`);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.1; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(tailX, tailY); ctx.lineTo(meteor.x, meteor.y); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    function loop(now) { draw(now, false); requestAnimationFrame(loop); }
    window.addEventListener("resize", resize, { passive: true });
    resize();
    if (!reduce) requestAnimationFrame(loop);
  }

  /* ---------------- data loading ---------------- */
  async function init() {
    startStars();
    registerSW();
    bindGlobal();
    await loadIndex();
  }
  function registerSW() {
    if ("serviceWorker" in navigator) {
      const hadController = !!navigator.serviceWorker.controller;
      let reloaded = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (hadController && !reloaded) {
          reloaded = true;
          location.reload();
        }
      });
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("sw.js", { updateViaCache: "none" })
          .then((reg) => reg.update().catch(() => {}))
          .catch(() => {});
      });
    }
  }
  async function loadIndex() {
    try {
      const [index, tracker, backtest] = await Promise.all([
        fetchJSON("data/index.json"),
        fetchJSON("data/tracker.json").catch(() => null),
        fetchJSON("data/backtest.json").catch(() => null),
      ]);
      const pct = await fetchJSON("data/pct_model.json").catch(() => null);
      state.index = index;
      state.tracker = tracker;
      state.backtest = backtest;
      state.pctModel = pct;
      const params = new URLSearchParams(location.search);
      const wanted = params.get("date");
      const dates = index.dates || [];
      const date = (wanted && dates.includes(wanted)) ? wanted : (index.latest || dates[0]);
      if (!date) throw new Error("No dates in index");
      renderDateTabs(dates, date);
      await loadDay(date);
    } catch (err) {
      els.app.innerHTML = `<div class="empty">Could not load The Force data.<br><small>${esc(err.message || err)}</small></div>`;
    }
  }
  async function loadDay(date) {
    if (state.loading) return;
    state.loading = true;
    state.date = date;
    els.refresh.classList.add("spin");
    try {
      const day = await fetchJSON(`data/${date}.json`);
      state.day = day;
      state.cats = new Map((day.categories || []).map((c) => [c.id, c]));
      if (state.index && state.index.dates) renderDateTabs(state.index.dates, date);
      renderDay();
      const url = new URL(location.href);
      url.searchParams.set("date", date);
      history.replaceState(null, "", url.toString());
      window.scrollTo({ top: 0, behavior: "auto" });
    } catch (err) {
      els.app.innerHTML = `<div class="empty">No scores for ${esc(date)} yet.<br><small>${esc(err.message || err)}</small></div>`;
    } finally {
      state.loading = false;
      setTimeout(() => els.refresh.classList.remove("spin"), 350);
    }
  }
  function renderDateTabs(dates, active) {
    els.tabs.innerHTML = (dates || []).map((d) =>
      `<button type="button" class="date-tab ${d === active ? "on" : ""}" data-date="${esc(d)}">${esc(tabDate(d))}</button>`
    ).join("");
    const on = $(".date-tab.on", els.tabs);
    if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest", inline: "center" });
  }
  function adjacentDate(step) {
    const dates = (state.index && state.index.dates) || [];
    const i = dates.indexOf(state.date);
    if (i < 0) return null;
    return dates[i + step] || null;
  }

  /* ---------------- rendering ---------------- */
  function sampleShort(c) { return c.stat_source === "10y" ? "10y" : "detail"; }
  function ptsRule(c) {
    if (c.id === "card_number") return `Card #1=${resolveTier(c)[0]}, #2=${resolveTier(c)[1]}, #3=${resolveTier(c)[2]}, #4=${resolveTier(c)[3]}, #5=${resolveTier(c)[4]} (6+ = 0)`;
    if (c.id === "market_rank") return `Betting market: 1st fav=${resolveTier(c)[0]}, 2nd=${resolveTier(c)[1]}, 3rd=${resolveTier(c)[2]}, 4th=${resolveTier(c)[3]}, 5th=${resolveTier(c)[4]}, 6th+ = 0`;
    if (c.id === "lifetime_aw_wins") return `1 win=${resolveTier(c)[0]}, 2=${resolveTier(c)[1]}, 3=${resolveTier(c)[2]}, 4=${resolveTier(c)[3]}, 5+ =${resolveTier(c)[4]}`;
    if (c.id === "recent_form_5") return `Last 5 finishes: 1st=${resolveTier(c)[0]}, 2nd=${resolveTier(c)[1]}, 3rd=${resolveTier(c)[2]}, 4th=${resolveTier(c)[3]}, 5th=${resolveTier(c)[4]} (summed)`;
    return `${resolveFixed(c)} pts`;
  }
  function resultBadge(r) {
    if (!r) return "";
    const pos = Number(r.today_pos || 0);
    const txt = String(r.today_result || "").trim();
    if (!txt && !pos) return "";
    const label = txt || ordinal(pos);
    const cls = pos === 1 ? "win" : (pos >= 2 && pos <= 3) ? "place" : "loss";
    return `<span class="res-badge ${cls}">${esc(label)}</span>`;
  }
  function pickResultBadge(r) {
    if (!r) return "";
    const pos = Number(r.today_pos || 0);
    const txt = String(r.today_result || "").trim();
    let won = pos === 1, placed = pos >= 2 && pos <= 3;
    if (!won && !placed && txt) {
      if (/^1st$/i.test(txt)) won = true;
      else if (/^(2nd|3rd)$/i.test(txt)) placed = true;
    }
    if (!won && !placed) return "";
    return `<span class="pick-res ${won ? "win" : "place"}" title="Result: ${esc(txt || ordinal(pos))}">${won ? "WON" : "PLACED"}</span>`;
  }
  function settledPos(item) {
    if (!item) return null;
    const pos = Number(item.today_pos || 0);
    const res = String(item.today_result || "").trim();
    if (pos > 0) return pos;
    if (res) return 0;
    return null;
  }

  function renderTracker() {
    const t = state.tracker;
    if (!t || !t.picks || !t.picks.settled) return "";
    const p = t.picks;
    const mp = t.model_picks || {};
    const vp = t.value_chance_picks || {};
    const rf = t.roi_filter_picks || {};
    const v = t.value_picks || {};
    const f = t.market_favourites || {};
    const pnlCls = (x) => Number(x) >= 0 ? "up" : "dn";
    const parts = [`<span class="t-title">★ TRACKER · DEFAULT WEIGHTS</span>`];
    if (rf.settled) {
      parts.push(`<span class="pill model"><b>★ ROI filter</b> <b>${rf.wins}/${rf.settled}</b> · ${fmtPct(rf.win_pct)} · P/L <b class="${pnlCls(rf.pnl)}">${signed(rf.pnl)}u</b> · ROI <b class="${pnlCls(rf.roi_pct)}">${signed(rf.roi_pct, 1)}%</b></span>`);
    }
    if (vp.settled) {
      parts.push(`<span class="pill model"><b>Value pick</b> <b>${vp.wins}/${vp.settled}</b> · ${fmtPct(vp.win_pct)} · P/L <b class="${pnlCls(vp.pnl)}">${signed(vp.pnl)}u</b> · ROI <b class="${pnlCls(vp.roi_pct)}">${signed(vp.roi_pct, 1)}%</b></span>`);
    }
    if (mp.settled) {
      parts.push(`<span class="pill model"><b>Chance pick</b> <b>${mp.wins}/${mp.settled}</b> · ${fmtPct(mp.win_pct)} · P/L <b class="${pnlCls(mp.pnl)}">${signed(mp.pnl)}u</b> · ROI <b class="${pnlCls(mp.roi_pct)}">${signed(mp.roi_pct, 1)}%</b></span>`);
    }
    parts.push(`<span class="pill">Box pick: <b>${p.wins}/${p.settled}</b> · ${fmtPct(p.win_pct)} · ROI <b class="${pnlCls(p.roi_pct)}">${signed(p.roi_pct, 1)}%</b></span>`);
    if (v.settled) parts.push(`<span class="pill">Non-fav box: <b>${v.wins}/${v.settled}</b> · ROI ${signed(v.roi_pct, 1)}%</span>`);
    if (f.settled) parts.push(`<span class="pill">Market fav: <b>${f.wins}/${f.settled}</b> · ${fmtPct(f.win_pct)}</span>`);
    parts.push(`<span class="pill">${t.days_with_results || 0}d · ${t.races} races</span>`);
    parts.push(`<button type="button" class="tracker-btn" data-modal="tracker">Tracker →</button><button type="button" class="tracker-btn" data-modal="backtest">Backtest lab →</button>`);
    return `<section class="tracker-card" aria-label="Model and box pick results">${parts.join("")}</section>`;
  }

  function renderDay() {
    const day = state.day;
    if (!day) return;
    const races = day.races || [];
    const runnerCount = races.reduce((n, r) => n + (r.runners || []).length, 0);
    const custom = hasCustomWeights();
    const customBit = custom
      ? `<span class="chip" style="border-color:rgba(255,232,31,.45);color:#ffe98a"><b>Custom weights</b></span><button type="button" class="ghost-btn" data-preset="default">Reset weights</button>`
      : "";
    const head = `
<div class="day-head">
  <div class="day-head-left">
    <h2 class="day-title">${esc(day.date_long || longDate(day.date))}</h2>
    <p class="day-sub">${races.length} all-weather handicap${races.length === 1 ? "" : "s"} · ${runnerCount} runner${runnerCount === 1 ? "" : "s"} · ${state.sortMode === "chance" ? "ranked by % chance" : "ranked by box score"} · ${(day.categories || []).length} categories · tap a score box for all ${(day.categories || []).length} stat boxes</p>
  </div>
  <div class="day-chips">
    ${customBit}
    <button type="button" class="ghost-btn" data-modal="rules">How boxes work</button>
    <button type="button" class="ghost-btn" data-modal="archive">Category archive</button>
    <button type="button" class="ghost-btn" data-modal="weights">Weights</button>
    <button type="button" class="ghost-btn" data-modal="tracker">Tracker</button>
    <button type="button" class="ghost-btn" data-modal="backtest">Backtest lab</button>
  </div>
</div>`;

    if (!races.length) {
      els.app.innerHTML = renderTracker() + renderBank(day) + head + `<div class="empty">No all-weather handicaps found for this date.</div>`;
      return;
    }
    const sortRow = `
<div class="sort-row" aria-label="Sort runners">
  <span class="sort-label">Rank by</span>
  <button type="button" class="sort-chip ${state.sortMode === "chance" ? "on" : ""}" data-sort-mode="chance">% Chance</button>
  <button type="button" class="sort-chip ${state.sortMode === "score" ? "on" : ""}" data-sort-mode="score">Box pts</button>
  <span class="sort-hint">Chance % starts from market probability (big prices stay low) and adjusts by each stat's historical strike-rate vs market.</span>
</div>`;
    const jump = `
<div class="race-jump" aria-label="Jump to race">
  ${races.map((r, i) => `<button type="button" class="jump-chip" data-jump="race-${i}"><b>${esc(r.time)}</b>${esc(r.meeting)} <span style="opacity:.65">· ${r.field_size} ran</span></button>`).join("")}
</div>`;
    els.app.innerHTML = renderTracker() + renderBank(day) + head + sortRow + jump + races.map((r, i) => renderRace(r, i)).join("");
  }

  function renderRace(race, raceIndex) {
    const { allCats, runners, modelPick } = prepRace(race);
    const boxPick = [...runners].sort((a, b) => (b.score - a.score) ||
      ((a.odds_dec == null ? 9999 : Number(a.odds_dec)) - (b.odds_dec == null ? 9999 : Number(b.odds_dec))) ||
      ((a.cloth || 99) - (b.cloth || 99)))[0];
    const fav = runners.find((x) => x.market_rank === 1) || null;

    const rfi = race.roi_filter || null;
    const rows = runners.map((r, idx) => {
      const rank = idx + 1;
      const jockey = r.jockey ? `${esc(r.jockey)}${r.jockey_claim ? ` <span class="clm">(${r.jockey_claim}lb)</span>` : ""}` : "—";
      const meta = [
        r.odds ? `<b>${esc(r.odds)}</b>` : "",
        r.weight ? esc(r.weight) : "",
        r.days != null ? `${r.days}d` : "",
        r.form ? `form ${esc(r.form)}` : "",
      ].filter(Boolean).join(" · ");
      const edgeClass = r.edge != null ? (r.edge >= 0 ? "edge-up" : "edge-down") : "";
      const sub2 = [
        jockey,
        r.market_rank ? `<span class="mkt">mkt #${r.market_rank}</span>` : "",
        r.ev != null ? `<span class="${edgeClass}">EV ${signed(r.ev * 100, 1)}%</span>` : "",
        r.lifetime_aw_wins ? `${r.lifetime_aw_wins} AW win${r.lifetime_aw_wins === 1 ? "" : "s"}` : "",
        r.draw ? `st ${r.draw}` : "",
      ].filter(Boolean).join(" · ");
      const lr = r.last_run;
      const rowTitle = lr && lr.date
        ? `Last run: ${lr.date} ${lr.course || ""} ${lr.distance || ""} — ${ordinal(lr.position) || lr.position || "?"}${lr.class ? ` (Cl${lr.class})` : ""}${lr.comment ? ` · ${lr.comment}` : ""}`
        : "";
      const tags = [
        rfi && r.is_favourite ? `<span class="tag-roi">ROI FILTER</span>` : "",
        r.is_value ? `<span class="tag-value">VALUE</span>` : "",
        r.is_model_pick ? `<span class="tag-model">${r.pick_rule === "value" ? "VALUE PICK" : "CHANCE PICK"}</span>` : "",
        r === boxPick ? `<span class="tag-box">BOX PICK</span>` : "",
        r.is_favourite ? `<span class="tag-fav">FAV</span>` : "",
        resultBadge(r),
      ].join("");
      const chanceTxt = r.chance_pct != null ? `${Number(r.chance_pct).toFixed(1)}%` : `${r.score}`;
      const unitTxt = r.chance_pct != null ? `chance · ${r.score} pts` : `pts · ${allCats.length} boxes`;
      return `<li class="runner-row ${rank === 1 ? "top-runner" : ""} ${r.is_model_pick ? "model-pick-row" : ""}" data-race="${raceIndex}" data-runner="${idx}" ${rowTitle ? `title="${esc(rowTitle)}"` : ""}>
        <span class="rank rank-${rank <= 3 ? rank : "n"}">${rank}</span>
        <span class="cloth">#${esc(r.cloth || "?")}</span>
        <div class="runner-main">
          <span class="runner-name">${esc(r.horse)}${tags}</span>
          <span class="runner-sub">${meta}</span>
          <span class="runner-sub">${sub2}</span>
        </div>
        <button type="button" class="score-btn ${rank === 1 ? "top" : ""}" data-open-runner="${idx}" aria-label="Open all ${allCats.length} stat boxes for ${esc(r.horse)}" title="Tap for all ${allCats.length} stat boxes · ${r.score} box pts">
          <span class="score-val">${chanceTxt}</span>
          <span class="score-unit">${unitTxt}</span>
        </button>
      </li>`;
    }).join("");

    const tags = [
      race.class ? `Class ${esc(race.class)}` : "",
      race.distance ? esc(race.distance) : "",
      race.surface ? esc(String(race.surface).toLowerCase()) : "",
      race.going ? esc(race.going) : "",
    ].filter(Boolean).join(" · ");
    const favResult = fav ? resultBadge(fav) : "";
    const boxLeg = ppLegFor(race, "box", boxPick);
    const chanceLeg = ppLegFor(race, "chance", modelPick);
    const pickBits = [];
    if (boxPick) {
      const pp = ppReturnsHtml(boxLeg);
      pickBits.push(`<span class="pick-chip box"><span class="pick-head">★ Box pick: <b>${esc(boxPick.horse)}</b> ${pickResultBadge(boxPick)}</span>${pp ? `<span class="pick-pp">${pp}</span>` : ""}</span>`);
    }
    if (modelPick) {
      const pp = ppReturnsHtml(chanceLeg);
      const pickLabel = modelPick.pick_rule === "value" ? "Value pick" : "Chance pick";
      pickBits.push(`<span class="pick-chip model"><span class="pick-head">◆ ${pickLabel}: <b>${esc(modelPick.horse)}</b> ${pickResultBadge(modelPick)}</span>${pp ? `<span class="pick-pp">${pp}</span>` : ""}</span>`);
    }
    if (fav) {
      pickBits.push(`<span class="pick-chip fav">Fav: <b>${esc(fav.horse)}</b> · ${esc(fav.odds || "")}${favResult ? ` ${favResult}` : ""}</span>`);
    }
    if (rfi) {
      const rfResult = fav ? resultBadge(fav) : "";
      pickBits.push(`<span class="pick-chip roi">★ ROI filter qualifier: <b>Fav ${esc(rfi.horse)}</b> @ ${esc(rfi.odds)} · overround ${Number(rfi.overround).toFixed(2)} · ${rfi.field_size} ran${rfResult ? ` ${rfResult}` : ""}</span>`);
    }
    return `
<section class="race-card" id="race-${raceIndex}" aria-label="${esc(race.time)} ${esc(race.meeting)}">
  <div class="race-head">
    <div class="race-head-main">
      <div class="race-line1"><span class="race-time">${esc(race.time)}</span><span class="race-meet">${esc(race.meeting)}</span><span class="race-tags">${tags}</span></div>
      <div class="race-title">${esc(race.name || "")}</div>
    </div>
    <div class="race-head-side">
      <span class="chip"><b>${race.field_size}</b> runner${race.field_size === 1 ? "" : "s"}</span>
      <div class="pick-summary race-picks">${pickBits.join("")}</div>
    </div>
  </div>
  <div class="runner-list-wrap">
    <div class="runner-list-head"><span>Runner · score order</span><span>Tap a score box for all ${allCats.length} stat boxes →</span></div>
    <ul class="runner-list">${rows}</ul>
  </div>
  <div class="race-foot">
    <span><b>How to read:</b> runner Score = sum of the category boxes. Tap the score box to open every stat box, points and reasons.</span>
    <span>Header % = historical AW handicap winner rate for that factor.</span>
  </div>
</section>`;
  }

  /* ---------------- modal ---------------- */
  function openModal(tab = "rules") {
    state.modalTab = tab;
    renderModal();
    els.modal.hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeModal() {
    els.modal.hidden = true;
    document.body.style.overflow = "";
  }
  function modalTabs() {
    const tabs = [["rules", "How boxes work"], ["archive", "Category archive"], ["weights", "Weights"], ["tracker", "Tracker"], ["backtest", "Backtest lab"]];
    return `<div class="modal-tabs">${tabs.map(([id, label]) =>
      `<button type="button" class="modal-tab ${state.modalTab === id ? "on" : ""}" data-modal-tab="${id}">${label}</button>`).join("")}</div>`;
  }
  function renderModal() {
    const cats = (state.day && state.day.categories) || [];
    const tabs = modalTabs();
    if (state.modalTab === "rules") {
      els.modalBody.innerHTML = `
<h2 id="modalTitle">How THE FORCE scores</h2>
${tabs}
<p>Every runner in every all-weather handicap gets a glowing box for each category that applies. The number inside the box is the <b>points awarded</b> (not a percentage). Add the boxes and you get the runner's <b>Score</b>; runners are listed top score first. Equal scores are separated by shorter betting odds.</p>
<h3>Across the top of each race</h3>
<p>Each category header shows its <b>historical win%</b> — the share of past all-weather handicap winners that had that factor going into the race — plus the points it awards. Simple proven/seasonal factors use the 10-year UK all-weather handicap winners archive (races from 31 Dec 2016 to 31 Dec 2026, with 2015–16 as history). Runner-level factors use the detailed 2021–2026 sample with cached result pages and full run history (mostly 2024–26).</p>
<h3>Points allocation</h3>
<ul>
  <li><b>Betting market rank:</b> 1st favourite = 5 pts, 2nd = 4, 3rd = 3, 4th = 2, 5th = 1; 6th+ = 0.</li>
  <li><b>Lifetime AW wins:</b> 1 win = 1 pt, 2 = 2 pts, 3 = 3 pts, 4 = 4 pts, 5+ wins = 5 pts.</li>
  <li><b>Card number:</b> #1 = 5 pts, #2 = 4, #3 = 3, #4 = 2, #5 = 1; #6+ = 0.</li>
  <li><b>Recent form (last 5 runs):</b> each finish scores 1st = 5, 2nd = 4, 3rd = 3, 4th = 2, 5th = 1 (summed, max 25).</li>
  <li><b>Won last time / 2nd last / 3rd last:</b> 5 / 3 / 2 pts.</li>
  <li><b>Proven:</b> previous C&amp;D winner 5, distance winner 3, course winner 3.</li>
  <li><b>Conditions:</b> claimer 2, top weight 2, dropped in grade 3, dropped in distance 3, handicap mark dropped 3, weight dropped 2, headgear changed 2, strong draw band 3.</li>
  <li><b>Timing:</b> won fresh 3, wins this time of year 3, won within 14 days either side of today 4, ran ≤7 / ≤14 / ≤21 / ≤31 days ago = 4 / 3 / 2 / 1.</li>
  <li><b>Form / connections:</b> troubled last time 4, top jockey this month 4, jockey course strike-rate 3, top trainer this month 4.</li>
</ul>
<p>For graded categories, the header win% is the share of past winners who scored in that category at all: any prior AW win for <b>Lifetime AW wins</b>, top-5 market for <b>Market</b>, card 1–5 for <b>Card #</b>, and at least one win in the last five starts for <b>Form 5</b> (box points still vary by the runner's count/rank/finishes).</p>
<h3>Probability pick &amp; edge</h3>
<p>With default weights, each runner's <b>Chance%</b> starts from the market-implied probability (1/odds, normalised to 100% per race) and is adjusted by the stat lifts: Chance% ∝ market probability × Π(lift<sup>0.55</sup>). <b>Chance pick</b> (used up to 1 Jan 2027) was the runner with the highest Chance% — almost always the market favourite. From <b>2 Jan 2027</b> the pick is the <b>Value pick</b>: the runner with the highest <b>Chance% − market-implied probability</b> (biggest positive edge over the market), so it can be a non-favourite the stats rate above the market; it is tagged <b>VALUE PICK</b> (earlier days keep <b>CHANCE PICK</b>). The highest-scoring box runner remains the <b>Box pick</b>. A runner gets the separate <b>VALUE</b> tag only when Chance% × current odds gives EV ≥ 5% — otherwise it is marked <b>NO VALUE</b> and you should not feel forced to bet. The tracker shows the records separately. The probability layer uses default weights only.</p>
<h3>ROI filter</h3>
<p>The full 10-year study found one selective rule that beat SP across train, validation and test: <b>back the market favourite only when its decimal odds are 4.0–7.99, the race overround (sum of 1/odds) is under 1.20, and there are 7–12 runners.</b> When a race qualifies it gets the <b>★ ROI filter qualifier</b> chip and the favourite row gets the <b>ROI FILTER</b> tag. It is selective — most races do not qualify.</p>
<h3>Tap a score box</h3>
<p>The main screen lists runners with their total score only. Tap any <b>score box</b> to open all stat boxes for that runner, with points, historical win%, reasons, last run, racecard remark, Probability/EV panel and runner details.</p>
<h3>Definitions used</h3>
<ul>
  <li><b>Dropped in grade:</b> today's class is a lower grade than the last run (e.g. Cl4 → Cl5).</li>
  <li><b>Dropped in distance:</b> today's trip is at least 0.25f shorter than the last flat run.</li>
  <li><b>Handicap mark dropped:</b> official rating is at least 2lb lower than the last run.</li>
  <li><b>Weight dropped:</b> declared weight is at least 2lb less than the last run where the previous weight is known.</li>
  <li><b>Headgear changed:</b> today's headgear symbols differ from the last run (All Info previous-run record).</li>
  <li><b>Strong draw band:</b> runner is in a low (1–4) or high (last four stalls) draw band that historically beats this course/distance baseline by 12%+ with 60+ runs in the band and 150+ runs overall.</li>
  <li><b>Jockey course strike-rate:</b> jockey wins at 15%+ at today's course with at least 10 rides there.</li>
  <li><b>Top jockey / top trainer this month:</b> #1 by win% this calendar month — jockey min 20 rides, trainer min 15 runs; falls back to the most recent completed month early in a new month.</li>
  <li><b>Won fresh:</b> has previously won first time out after a 60+ day break.</li>
  <li><b>Wins this time of year / ±14 days:</b> has won an AW handicap in this calendar month / on a calendar date within ±14 days of today before.</li>
  <li><b>Hampered / not clear run / short of room:</b> last-run comment mentions hampered, not clear run, short of room, denied run, checked, squeezed, blocked, no room etc.</li>
  <li><b>Ran ≤N days ago:</b> cumulative — a runner out 5 days ago gets all four boxes for ≤7, ≤14, ≤21, ≤31.</li>
</ul>
<div class="note-box"><b>Play points only.</b> These are historical strike-rates and allocated points, not probabilities or a guarantee. Always check non-runners, going and latest market before betting. 18+.</div>`;
    } else if (state.modalTab === "archive") {
      const rows = cats.map((c) => `
<tr>
  <td><b>${esc(c.label)}</b><br><span style="color:#8fa6a0;font-size:10px">${esc(c.description || "")}</span></td>
  <td><span class="pill-group g-${esc(c.group)}">${esc(GROUP_LABEL[c.group] || c.group)}</span></td>
  <td class="num">${esc(ptsLabel(c))}</td>
  <td class="num">${fmtPct(c.win_pct)}</td>
  <td class="small">${c.hits}/${c.n}<br>${c.stat_source === "10y" ? "10-year AW hcp archive" : "detailed 2021–26 sample"}</td>
</tr>`).join("");
      els.modalBody.innerHTML = `
<h2 id="modalTitle">Historical category archive</h2>
${tabs}
<p>Win% is the share of historical all-weather handicap winners who had the factor before winning. The 10-year sample runs from <b>31 Dec 2016 to 31 Dec 2026</b>; detailed categories use races with cached Sporting Life result pages and full run history (2021–2026, mostly 2024–26).</p>
<div class="legend-scroll">
<table class="legend-table">
  <thead><tr><th>Category</th><th>Group</th><th>Box pts</th><th>Winner rate</th><th>Winners / sample</th></tr></thead>
  <tbody>${rows}</tbody>
</table>
</div>
<div class="note-box">The number in each runner box is the allocated point value for that runner, not the historical percentage. Weight/mark/headgear sample sizes are smaller because the previous run must be in the detailed archive.</div>`;
    } else if (state.modalTab === "weights") {
      renderWeightsModal(tabs);
    } else if (state.modalTab === "tracker") {
      renderTrackerModal(tabs);
    } else if (state.modalTab === "backtest") {
      renderBacktestModal(tabs);
    } else if (state.modalTab === "runner") {
      renderRunnerModal();
    }
  }

  function openRunnerDetail(raceIndex, runnerIndex) {
    const race = state.day && (state.day.races || [])[raceIndex];
    if (!race) return;
    const { allCats, runners } = prepRace(race);
    const runner = runners[runnerIndex];
    if (!runner) return;
    state.runnerDetail = { runner, race, raceIndex, allCats };
    openModal("runner");
  }

  function renderRunnerModal() {
    const d = state.runnerDetail;
    if (!d) { closeModal(); return; }
    const { runner: r, race, allCats } = d;
    const catById = new Map(allCats.map((c) => [c.id, c]));
    const statBoxes = allCats.map((c) => ({
      c, pts: Number((r.boxes || {})[c.id] || 0), detail: (r.details || {})[c.id] || "",
      fs: factorStat(c.id, r),
    }));
    const trainerStat = factorStat("trainer_14d", r);
    const boxes = statBoxes.filter((x) => x.pts > 0)
      .sort((a, b) => b.pts - a.pts || (a.c.label < b.c.label ? -1 : 1));
    const hitCount = boxes.length;
    const reasons = boxes.slice(0, 4).map((x) => `${x.c.short} +${x.pts}`).join(" · ") || "No boxes";
    const metaItems = [
      ["Jockey", r.jockey ? `${r.jockey}${r.jockey_claim ? ` (${r.jockey_claim}lb claim)` : ""}` : "—"],
      ["Trainer", r.trainer || "—"],
      ["Weight", r.weight || "—"],
      ["Official rating", r.official_rating != null ? r.official_rating : "—"],
      ["Days since last run", r.days != null ? r.days : "—"],
      ["Form (last 6)", r.form || "—"],
      ["Draw", r.draw != null ? r.draw : "—"],
      ["Lifetime AW wins", r.lifetime_aw_wins != null ? r.lifetime_aw_wins : "—"],
      ["Market rank", r.market_rank ? `#${r.market_rank}` : "—"],
      ["Headgear", (r.headgear || []).join(", ") || "none"],
      ["Timeform stars", r.timeform_stars ? `${"★".repeat(Math.min(5, r.timeform_stars))} (${r.timeform_stars})` : "—"],
    ];
    const lr = r.last_run;
    const ev = r.ev;
    const edgeHtml = r.model_prob != null ? `
<div class="rd-edge ${r.edge >= 0 ? "pos" : "neg"}">
  <div><span>FORCE chance</span><b>${fmtPct(r.model_prob * 100)}</b></div>
  <div><span>Fair odds</span><b>${r.fair_odds ? r.fair_odds.toFixed(2) : "—"}</b></div>
  <div><span>Market probability</span><b>${fmtPct(r.market_prob * 100)}</b></div>
  <div><span>Edge vs market</span><b>${signed(r.edge * 100, 1)}%</b></div>
  <div><span>EV at ${esc(r.odds || "odds")}</span><b style="color:${ev >= 0.05 ? "#bfdbfe" : (ev >= 0 ? "#ffffff" : "#ff9a9a")}">${ev != null ? signed(ev * 100, 1) + "%" : "—"}</b></div>
  <div><span>Value call (EV ≥ 5%)</span><b style="color:${r.is_value ? "#bfdbfe" : "#ff9a9a"}">${r.is_value ? "VALUE" : "NO VALUE"}</b></div>
</div>` : `<div class="note-box">Chance % needs a priced market.</div>`;
    els.modalBody.innerHTML = `
<button type="button" class="preset-btn rd-back" data-modal-tab="rules">← Back</button>
<div class="rd-head">
  <div>
    <div class="rd-kicker">#${esc(r.cloth || "?")} · ${esc(race.meeting)} ${esc(race.time)} · rank ${r.rank} of ${race.field_size}</div>
    <h2 id="modalTitle" style="margin-top:3px">${esc(r.horse)} ${resultBadge(r)}</h2>
    <div class="rd-sub">${esc(race.name || "")}</div>
  </div>
  <div class="rd-score"><b>${r.chance_pct != null ? Number(r.chance_pct).toFixed(1) + "%" : r.score}</b><span>${r.chance_pct != null ? `chance · box ${r.score} pts` : "pts"}</span></div>
</div>
<div class="rd-chips">
  <span class="pill">${esc(r.odds || "—")}${r.market_rank ? ` · market #${r.market_rank}` : ""}</span>
  <span class="pill">${esc(reasons)}</span>
  ${r.is_value ? `<span class="tag-value" style="font-size:10px;padding:3px 7px">VALUE (EV ≥ 5%)</span>` : ""}
  ${r.is_favourite ? `<span class="tag-fav" style="font-size:10px;padding:3px 7px">MARKET FAVOURITE</span>` : ""}
</div>
${edgeHtml}
<h3>All ${allCats.length} stat boxes + trainer form <span class="rd-stat-note">${hitCount} awarded · box score ${r.score}</span></h3>
<div class="stat-grid">
  ${statBoxes.map((x) => {
    const fs = x.fs;
    const rate = fs && fs.win_pct != null ? Number(fs.win_pct) : Number(x.c.win_pct);
    const tip = fs
      ? `${x.c.label} — level: ${fs.level_label || fs.level} — strike rate ${fmtPct(rate)} vs ${fmtPct(fs.expected_win_pct)} market expected — lift x${Number(fs.lift).toFixed(2)}${x.detail ? " — " + x.detail : ""}`
      : `${x.c.label} — ${fmtPct(rate)}${x.detail ? " — " + x.detail : ""}`;
    return `
  <div class="stat-box g-${esc(x.c.group)} ${x.pts > 0 ? "hit" : "miss"}" title="${esc(tip)}">
    <div class="stat-top"><span class="stat-short">${esc(x.c.short)}</span><span class="stat-pct">${fmtPct(rate)}</span></div>
    <div class="stat-mid"><b class="stat-pts">${x.pts > 0 ? `+${x.pts}` : "0"}</b><span class="stat-label">${esc(x.c.label)}${fs && fs.level_label && fs.level_label !== "Yes" && fs.level_label !== "No" ? ` · ${esc(fs.level_label)}` : ""}</span></div>
    ${x.pts > 0 ? `<div class="stat-detail">${esc(x.detail || x.c.description || "")}${fs ? ` · lift x${Number(fs.lift).toFixed(2)}` : ""}</div>` : (fs ? `<div class="stat-detail">win ${fmtPct(rate)} · lift x${Number(fs.lift).toFixed(2)}</div>` : "")}
  </div>`;
  }).join("")}
  ${trainerStat ? (() => {
    const ts = trainerStat;
    const wins14 = Number(r.trainer_wins_14d) || 0;
    const inForm = wins14 >= 2;
    return `
  <div class="stat-box g-trainer ${inForm ? "hit" : "miss"}" title="${esc("In-form trainer — " + ts.level_label + " in last 14 days — wins " + fmtPct(ts.win_pct) + " vs " + fmtPct(ts.expected_win_pct) + " market expected · lift x" + Number(ts.lift).toFixed(2))}">
    <div class="stat-top"><span class="stat-short">TRN 14D</span><span class="stat-pct">${fmtPct(ts.win_pct)}</span></div>
    <div class="stat-mid"><b class="stat-pts">${inForm ? "✓" : "—"}</b><span class="stat-label">In-form trainer · ${wins14} win${wins14 === 1 ? "" : "s"} in last 14 days</span></div>
    <div class="stat-detail">win ${fmtPct(ts.win_pct)} vs ${fmtPct(ts.expected_win_pct)} expected · lift x${Number(ts.lift).toFixed(2)} · ${inForm ? "2+ wins = in form" : "not 2+ wins"}</div>
  </div>`;
  })() : ""}
</div>
<h3>Runner details</h3>
<div class="rd-meta">
  ${metaItems.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join("")}
</div>
<h3>Last run</h3>
<div class="rd-last">
  ${lr ? `<div class="rd-last-head">
    <b>${esc(lr.date || "")} · ${esc(lr.course || "")} ${esc(lr.distance || "")} · ${esc(lr.position != null ? ordinal(lr.position) || lr.position : "?")}${lr.class ? ` · Cl${esc(lr.class)}` : ""}</b>
    ${lr.replay_id ? `<a class="replay-btn" href="watch.html?pk=${encodeURIComponent(lr.replay_id)}&horse=${encodeURIComponent(r.horse || "")}" target="_blank" rel="noopener" title="Play this last run from the 1TB archive via Tailscale (Yoda replay page; PIN may be asked once)">▶ Replay last run</a>` : ""}
  </div>
  <p>${esc(lr.comment || "No comment recorded.")}</p>` : `<p>No previous run recorded.</p>`}
</div>
${r.commentary ? `<h3>Racecard / Timeform remark</h3><div class="rd-last"><p style="margin-top:0">${esc(r.commentary)}</p></div>` : ""}
<div class="preset-row" style="margin-top:14px"><button type="button" class="preset-btn" data-close="1">Close breakdown</button></div>`;
  }

  function renderTrackerModal(tabs) {
    const t = state.tracker;
    if (!t) {
      els.modalBody.innerHTML = `<h2 id="modalTitle">Tracker</h2>${tabs}<p>No tracker data yet.</p>`;
      return;
    }
    const card = (label, s, cls = "") => `
<div class="bt-card ${cls}">
  <div class="bt-label">${esc(label)}</div>
  <div class="bt-big">${fmtPct(s.win_pct || 0)} <span>win</span></div>
  <div class="bt-line"><b>${s.wins || 0}/${s.settled || 0}</b> winners · places ${fmtPct(s.place_pct || 0)}</div>
  <div class="bt-line">ROI at SP <b class="${Number(s.roi_pct) >= 0 ? "up" : "dn"}">${signed(s.roi_pct || 0, 1)}%</b> · P/L ${signed(s.pnl || 0)}u</div>
  ${s.fair_roi_pct != null ? `<div class="bt-line">Fair-odds ROI <b class="${Number(s.fair_roi_pct) >= 0 ? "up" : "dn"}">${signed(s.fair_roi_pct || 0, 1)}%</b></div>` : ""}
</div>`;
    const mp = t.model_picks || {};
    const vp = t.value_chance_picks || {};
    const p = t.picks || {};
    const rf = t.roi_filter_picks || {};
    const v = t.value_picks || {};
    const f = t.market_favourites || {};
    const useValue = !!vp.settled;
    const active = useValue ? vp : (mp.settled ? mp : p);
    const activeLabel = useValue ? "Value pick" : (mp.settled ? "Chance pick" : "Box pick");
    const activeHistory = (useValue
      ? (t.value_chance_history || [])
      : ((t.model_history && t.model_history.length ? t.model_history : t.history) || []));
    const sourceHistory = t.history || [];
    // cumulative P/L chart from by_day
    const byDay = active.by_day || [];
    let chart = "<p>No settled picks yet.</p>";
    if (byDay.length) {
      const W = 640, H = 150, pad = 12;
      let cum = 0;
      const series = byDay.map((d) => { cum += Number(d.pnl || 0); return { d: d.date, y: cum }; });
      const vals = series.map((x) => x.y);
      const minY = Math.min(0, ...vals), maxY = Math.max(0, ...vals);
      const span = (maxY - minY) || 1;
      const xOf = (i) => pad + (series.length === 1 ? 0.5 : i / (series.length - 1)) * (W - pad * 2);
      const yOf = (v) => pad + (1 - (v - minY) / span) * (H - pad * 2);
      const pts = series.map((x, i) => `${xOf(i).toFixed(1)},${yOf(x.y).toFixed(1)}`).join(" ");
      const zeroY = yOf(0).toFixed(1);
      const last = series[series.length - 1];
      const color = last.y >= 0 ? "#5cff8f" : "#ff8f8f";
      chart = `<div class="tr-chart"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Cumulative P/L">
        <line x1="${pad}" y1="${zeroY}" x2="${W - pad}" y2="${zeroY}" stroke="rgba(255,255,255,.18)" stroke-dasharray="4 4"/>
        <polyline fill="none" stroke="${color}" stroke-width="2.4" points="${pts}" stroke-linejoin="round" stroke-linecap="round"/>
        <circle cx="${xOf(series.length - 1).toFixed(1)}" cy="${yOf(last.y).toFixed(1)}" r="4" fill="${color}"/>
      </svg>
      <div class="tr-chart-meta"><span>${esc(series[0].d)}</span><span>${esc(last.d)} · <b style="color:${color}">${signed(last.y)}u</b> cumulative (${esc(activeLabel)})</span></div></div>`;
    }
    // odds bands for probability picks or box picks
    const bands = [["≤3.0", 0, 3.0], ["3.1–6.0", 3.0001, 6.0], ["6.1–10.0", 6.0001, 10.0], [">10.0", 10.0001, 99999]];
    const bandStats = bands.map(([label, lo, hi]) => {
      const arr = activeHistory.filter((h) => Number(h.odds_dec) >= lo && Number(h.odds_dec) <= hi);
      const wins = arr.filter((h) => h.won).length;
      const pnl = arr.reduce((a, h) => a + Number(h.pnl || 0), 0);
      return { label, n: arr.length, wins, win: arr.length ? 100 * wins / arr.length : 0, pnl, roi: arr.length ? 100 * pnl / arr.length : 0 };
    });
    const bandRows = bandStats.map((b) => `<tr>
      <td><b>${esc(b.label)}</b></td><td class="num">${b.n}</td><td class="num">${b.wins}</td>
      <td class="num">${b.n ? b.win.toFixed(1) + "%" : "—"}</td>
      <td class="num" style="color:${b.pnl >= 0 ? "#7dff9f" : "#ff8f8f"}">${b.n ? signed(b.roi, 1) + "%" : "—"}</td>
      <td class="num" style="color:${b.pnl >= 0 ? "#7dff9f" : "#ff8f8f"}">${signed(b.pnl)}u</td>
    </tr>`).join("");
    const rows = activeHistory.slice(0, 80).map((h) => `<tr>
      <td class="small">${esc(h.date)}<br>${esc(h.time || "")}</td>
      <td>${esc(h.meeting || "")}<br><span style="color:#8fa6a0;font-size:10px">${esc((h.race || "").slice(0, 40))}</span></td>
      <td><b>${esc(h.horse || "")}</b>${h.model_prob != null ? `<br><span style="color:#8fa6a0;font-size:10px">${fmtPct(h.model_prob * 100)} · edge ${signed((h.edge || 0) * 100, 1)}%</span>` : ""}</td>
      <td class="num">${h.market_rank ? `#${h.market_rank}` : "—"}</td>
      <td class="num">${esc(h.odds || "—")}</td>
      <td class="num">${h.score != null ? h.score : "—"}</td>
      <td class="num">${esc(h.result || (h.pos ? ordinal(h.pos) : "—"))}</td>
      <td class="num" style="color:${Number(h.pnl) >= 0 ? "#7dff9f" : "#ff8f8f"}">${signed(h.pnl || 0, 2)}</td>
    </tr>`).join("");
    els.modalBody.innerHTML = `
<h2 id="modalTitle">Results &amp; ROI tracker</h2>
${tabs}
<p>Default-weight selections across <b>${t.days_with_results || 0}</b> settled day${t.days_with_results === 1 ? "" : "s"} (<b>${t.races}</b> races). The <b>chance pick</b> (up to 1 Jan 2027) is the runner with the highest FORCE % chance (market probability adjusted by each stat's historical strike-rate/lift). From <b>2 Jan 2027</b> the <b>value pick</b> is the runner with the highest <b>Chance% − market-implied probability</b> (biggest edge over the market). The <b>box pick</b> is the top box score. Flat 1u win stakes at recorded odds.</p>
<div class="bt-grid">
  ${rf.settled ? card("ROI filter", rf, "tuned") : ""}
  ${vp.settled ? card("Value pick", vp) : ""}
  ${mp.settled ? card("Chance pick (highest chance)", mp) : ""}
  ${card("Box pick", p)}
  ${card("Non-fav box pick", v)}
  ${card("Market favourite", f, "fav")}
</div>
${rf.settled ? `<p class="bt-meta"><b>ROI filter rule:</b> back the market favourite only when decimal odds are 4.0–7.99, race overround < 1.20 and 7–12 runners. ${rf.wins}/${rf.settled} winners so far in loaded days.</p>` : ""}
${chart}
<h3>${esc(activeLabel)} performance by odds band</h3>
<div class="legend-scroll"><table class="legend-table">
  <thead><tr><th>Odds band</th><th>Bets</th><th>Wins</th><th>Win%</th><th>ROI</th><th>P/L</th></tr></thead>
  <tbody>${bandRows}</tbody>
</table></div>
<h3>${esc(activeLabel)} history (latest 80)</h3>
<div class="legend-scroll tr-history"><table class="legend-table">
  <thead><tr><th>Date</th><th>Race</th><th>Pick</th><th>Mkt</th><th>Odds</th><th>Box</th><th>Result</th><th>P/L</th></tr></thead>
  <tbody>${rows}</tbody>
</table></div>
<div class="note-box">The ROI shown is historical paper P/L on the loaded days only, using recorded odds — not a promise of future profit. Custom weights are not included in this published tracker; it always tracks the default model.</div>`;
  }

  function renderWeightsModal(tabs) {
    const cats = (state.day && state.day.categories) || [];
    const order = [...cats].sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group));
    const rows = order.map((c) => {
      let control;
      if (c.kind === "fixed") {
        const val = resolveFixed(c);
        control = `<input class="w-input" type="number" step="0.5" min="0" max="25" value="${val}" data-fixed-id="${esc(c.id)}" aria-label="${esc(c.label)} points">`;
      } else {
        const tier = resolveTier(c);
        control = `<span class="tier-inputs">${tier.map((v, i) =>
          `<input class="w-input tier" type="number" step="0.5" min="0" max="30" value="${v}" data-tier-id="${esc(c.id)}" data-tier-idx="${i}" aria-label="${esc(c.label)} tier ${i + 1}">`).join("")}</span>`;
      }
      return `<tr>
        <td><b>${esc(c.label)}</b><br><span style="color:#8fa6a0;font-size:10px">${esc(c.description || "")}</span></td>
        <td><span class="pill-group g-${esc(c.group)}">${esc(GROUP_LABEL[c.group] || c.group)}</span></td>
        <td class="num">${esc(ptsLabel(c))}</td>
        <td>${control}</td>
      </tr>`;
    }).join("");
    const tunedBtn = state.backtest && state.backtest.tuned_weights
      ? `<button type="button" class="preset-btn" data-preset="tuned">Apply backtest-tuned weights</button>` : "";
    els.modalBody.innerHTML = `
<h2 id="modalTitle">Weights &amp; tuning</h2>
${tabs}
<p>Change any box value or tier; scores and rankings recalculate immediately on this device. For tier categories the five inputs are the point values for levels 1→5: <b>Lifetime AW wins</b> (1,2,3,4,5+ wins), <b>Market rank</b> (1st–5th in betting), <b>Card #</b> (#1–#5), <b>Form 5</b> (finish 1st–5th; summed).</p>
<div class="preset-row">
  <button type="button" class="preset-btn" data-preset="default">Default weights</button>
  <button type="button" class="preset-btn" data-preset="balanced">Scale FORM 5 to 3-2-1-0-0</button>
  ${tunedBtn}
</div>
<div class="legend-scroll">
<table class="legend-table weight-table">
  <thead><tr><th>Category</th><th>Group</th><th>Points</th><th>Edit value</th></tr></thead>
  <tbody>${rows}</tbody>
</table>
</div>
<div class="note-box">Custom weights are saved in this browser only. Header percentages still show the historical winner rates; the box numbers and final Score use your weights. Use <b>Backtest lab</b> to see how the default and tuned presets performed historically.</div>`;
  }

  function renderBacktestModal(tabs) {
    const b = state.backtest;
    if (!b) {
      els.modalBody.innerHTML = `<h2 id="modalTitle">Backtest lab</h2>${tabs}<p>No backtest file yet. Run the backtest builder to generate <code>data/backtest.json</code>.</p>`;
      return;
    }
    const card = (label, s, cls = "", pp = null) => `
<div class="bt-card ${cls}">
  <div class="bt-label">${esc(label)}</div>
  <div class="bt-big">${fmtPct(s.win_pct)} <span>win</span></div>
  <div class="bt-line"><b>${s.wins}/${s.settled}</b> winners · places ${fmtPct(s.place_pct)}</div>
  <div class="bt-line">ROI at SP <b class="${Number(s.roi_pct) >= 0 ? "up" : "dn"}">${signed(s.roi_pct, 1)}%</b> · P/L ${signed(s.pnl)}u</div>
  ${pp && pp.settled ? `<div class="bt-line">PP ROI <b class="${Number(pp.roi_pct) >= 0 ? "up" : "dn"}">${signed(pp.roi_pct, 1)}%</b> · PP P/L ${signed(pp.pnl)}u <span style="color:#8fa6c4">(proxy)</span></div>` : ""}
  ${s.fair_roi_pct != null ? `<div class="bt-line">Fair-odds ROI <b class="${Number(s.fair_roi_pct) >= 0 ? "up" : "dn"}">${signed(s.fair_roi_pct, 1)}%</b></div>` : ""}
</div>`;
    const sample = b.sample || {};
    const tuned = b.tuned || {};
    const def = b.default || {};
    const fav = b.market_favourite || {};
    const pct = state.pctModel || null;
    const ev = (pct && pct.eval) || {};
    const chanceStats = ev.chance_pick_test || null;
    const valueStats = ev.value_pick_test || null;
    const valueByYear = ev.value_pick_by_year || [];
    const valuePP = ev.value_pick_pp_test || null;
    const chancePP = ev.chance_pick_pp_test || null;
    const marketPP = ev.market_pick_pp_test || null;
    const valuePPYear = ev.value_pick_pp_by_year || [];
    const roiF = b.roi_filter || {};
    const mdl = b.model || {};
    const tunedBtn = b.tuned_weights ? `<button type="button" class="preset-btn" data-preset="tuned">Apply tuned weights</button>` : "";
    const weightsRows = (b.weights_table || []).map((w) => `<tr>
      <td><b>${esc(w.label)}</b></td><td><span class="pill-group g-${esc(w.group)}">${esc(GROUP_LABEL[w.group] || w.group)}</span></td>
      <td class="num">${esc(w.default)}</td><td class="num">${esc(w.tuned)}</td><td class="num">${esc(w.delta)}</td>
    </tr>`).join("");
    els.modalBody.innerHTML = `
<h2 id="modalTitle">Backtest lab</h2>
${tabs}
<p>${esc(b.note || "Historical backtest on detailed races.")}</p>
<div class="bt-grid">
  ${roiF.test && roiF.test.settled ? card("★ ROI filter (test split)", roiF.test, "tuned") : ""}
  ${valueStats && valueStats.settled ? card("Value pick (highest Chance% − market)", valueStats, "", valuePP) : ""}
  ${chanceStats && chanceStats.settled ? card("Chance % highest-prob pick (legacy)", chanceStats, "", chancePP) : ""}
  ${card("Default box weights", def)}
  ${card("Tuned box weights", tuned)}
  ${card("Market favourite baseline", fav, "fav", marketPP)}
</div>
${roiF.test && roiF.test.settled ? `<p class="bt-meta"><b>ROI filter rule:</b> ${esc(roiF.rule || "")} Test: <b>${roiF.test.wins}/${roiF.test.settled}</b> · win ${fmtPct(roiF.test.win_pct)} · ROI <b class="${Number(roiF.test.roi_pct) >= 0 ? "up" : "dn"}">${signed(roiF.test.roi_pct, 1)}%</b> · train ${signed((roiF.train || {}).roi_pct || 0, 1)}% (${(roiF.train || {}).settled || 0} bets) · validation ${signed((roiF.val || {}).roi_pct || 0, 1)}% (${(roiF.val || {}).settled || 0} bets).</p>` : ""}
${roiF.by_year && roiF.by_year.length ? `<p class="bt-meta"><b>ROI filter by year:</b> ${roiF.by_year.map((x) => `${x.year}: ${signed(x.roi_pct, 1)}% (${x.settled})`).join(" · ")}</p>` : ""}
${valuePPYear.length ? `<p class="bt-meta"><b>Value pick by year — PP ROI:</b> ${valuePPYear.filter((x) => x.settled >= 20).map((x) => `${x.year}: ${signed(x.roi_pct, 1)}% (${x.settled})`).join(" · ")}</p>` : ""}
${valueByYear.length ? `<p class="bt-meta"><b>Value pick by year — SP ROI:</b> ${valueByYear.filter((x) => x.settled >= 20).map((x) => `${x.year}: ${signed(x.roi_pct, 1)}% (${x.settled})`).join(" · ")}</p>` : ""}
${valueStats && valueStats.settled && ev.value_pick_train ? `<p class="bt-meta"><b>Value pick splits (SP / fair / PP proxy):</b> train ${signed(ev.value_pick_train.roi_pct, 1)}% / ${signed(ev.value_pick_train.fair_roi_pct, 1)}% / ${signed((ev.value_pick_pp_train || {}).roi_pct || 0, 1)}% (${ev.value_pick_train.settled}) · validation ${signed((ev.value_pick_val || {}).roi_pct || 0, 1)}% / ${signed((ev.value_pick_val || {}).fair_roi_pct || 0, 1)}% / ${signed((ev.value_pick_pp_val || {}).roi_pct || 0, 1)}% (${(ev.value_pick_val || {}).settled || 0}) · test ${signed(valueStats.roi_pct, 1)}% / ${signed(valueStats.fair_roi_pct, 1)}% / ${signed((valuePP || {}).roi_pct || 0, 1)}% (${valueStats.settled}).</p>` : ""}
<p class="bt-meta"><b>Sample:</b> ${sample.races || 0} races · ${sample.runners || 0} runners · ${esc(sample.date_min || "")} → ${esc(sample.date_max || "")}${sample.coverage_note ? ` · ${esc(sample.coverage_note)}` : ""}</p>
${pct && pct.eval ? `<p class="bt-meta"><b>Chance % model:</b> market implied probability adjusted by each stat's historical strike-rate/lift (alpha ${pct.alpha}). Out-of-sample test log loss <b>${pct.eval.test_model_logloss}</b> vs market <b>${pct.eval.test_market_logloss}</b> · Brier <b>${pct.eval.test_model_brier}</b> vs market <b>${pct.eval.test_market_brier}</b>. Every stat analysed separately: fav ${(((pct.factors || {}).market_rank || {}).levels || {})["1"]?.win_pct ?? "—"}% win, 2nd fav ${(((pct.factors || {}).market_rank || {}).levels || {})["2"]?.win_pct ?? "—"}%; in-form trainer 2+ wins last 14d ${pct.derived && pct.derived.trainer_2wins_14d ? pct.derived.trainer_2wins_14d.win_pct : "—"}%.</p>` : ""}
${mdl.test_logloss != null ? `<p class="bt-meta"><b>Legacy score+market model:</b> test log loss <b>${mdl.test_logloss}</b> vs market <b>${mdl.market_logloss}</b>.</p>` : ""}
<div class="preset-row">${tunedBtn}<button type="button" class="preset-btn" data-preset="default">Reset to default</button></div>
${weightsRows ? `<h3>Tuned weight changes (fixed categories)</h3>
<div class="legend-scroll"><table class="legend-table"><thead><tr><th>Category</th><th>Group</th><th>Default</th><th>Tuned</th><th>Δ</th></tr></thead><tbody>${weightsRows}</tbody></table></div>` : ""}
<div class="note-box"><b>Reality check:</b> SP ROI is win-only at Bet365 SP (≈22% overround). The bets actually placed in The Force are <b>Position Payout</b> (1st, 2nd, 3rd/4th all pay), so the <b>PP ROI (proxy)</b> lines are the relevant ones. On the 10-year Position Payout proxy (80% of win for 1st + standard PP places), the <b>Value pick</b> scores train <b>${signed((ev.value_pick_pp_train || {}).roi_pct || 0, 1)}%</b>, validation <b>${signed((ev.value_pick_pp_val || {}).roi_pct || 0, 1)}%</b>, test <b>${signed((valuePP || {}).roi_pct || 0, 1)}%</b>, all 18,660 races <b>${signed((ev.value_pick_pp_all || {}).roi_pct || 0, 1)}%</b> — much better than the SP figures (test SP ${signed((valueStats || {}).roi_pct || 0, 1)}%). Test split: Value pick PP ${signed((valuePP || {}).roi_pct || 0, 1)}%, old Chance% pick PP ${signed((chancePP || {}).roi_pct || 0, 1)}%, market favourite PP ${signed((marketPP || {}).roi_pct || 0, 1)}%. PP proxy is not a promise of captured Bet365 prices; 2026 was negative. Do not force a bet: the app tags <b>VALUE</b> only when model probability × current odds gives EV ≥ 5%. Market favourite baseline = backing the shortest-priced runner in every sampled race. Not a promise of future profit.</div>`;
  }

  /* ---------------- events ---------------- */
  function bindGlobal() {
    els.tabs.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-date]");
      if (btn && btn.dataset.date !== state.date) loadDay(btn.dataset.date);
    });
    els.prev.addEventListener("click", () => {
      const d = adjacentDate(1);
      if (d) loadDay(d);
    });
    els.next.addEventListener("click", () => {
      const d = adjacentDate(-1);
      if (d) loadDay(d);
    });
    els.refresh.addEventListener("click", async () => {
      try {
        if ("serviceWorker" in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) await reg.update();
        }
      } catch (_) {}
      if (state.date) loadDay(state.date);
      else loadIndex();
    });
    els.app.addEventListener("click", (e) => {
      const bankBtn = e.target.closest("#bankApply, #bankReset");
      if (bankBtn) {
        if (bankBtn.id === "bankReset") {
          saveBankOverride(state.date, null);
          const y = window.scrollY;
          renderDay();
          window.scrollTo(0, y);
          toast("Using app bank for " + state.date);
          return;
        }
        const inp = $("#bankInput");
        const val = parseFloat(inp ? inp.value : "");
        if (!Number.isFinite(val) || val <= 0) {
          toast("Enter a bank amount above £0");
          if (inp) inp.focus();
          return;
        }
        saveBankOverride(state.date, val);
        const y = window.scrollY;
        renderDay();
        window.scrollTo(0, y);
        toast("Bank set to " + money(val));
        return;
      }
      const jump = e.target.closest("[data-jump]");
      if (jump) {
        const target = document.getElementById(jump.dataset.jump);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      const sm = e.target.closest("[data-sort-mode]");
      if (sm) {
        state.sortMode = sm.dataset.sortMode === "score" ? "score" : "chance";
        try { localStorage.setItem("theforce.sort.v1", state.sortMode); } catch (_) {}
        const y = window.scrollY;
        renderDay();
        window.scrollTo(0, y);
        return;
      }
      const gf = e.target.closest("[data-group-filter]");
      if (gf) {
        state.groupFilter = gf.dataset.groupFilter;
        const y = window.scrollY;
        renderDay();
        window.scrollTo(0, y);
        return;
      }
      const preset = e.target.closest("[data-preset]");
      if (preset) { applyPreset(preset.dataset.preset); return; }
      const row = e.target.closest("[data-runner]");
      if (row) {
        openRunnerDetail(Number(row.dataset.race), Number(row.dataset.runner));
        return;
      }
      const mb = e.target.closest("[data-modal]");
      if (mb) openModal(mb.dataset.modal);
    });
    els.modal.addEventListener("click", (e) => {
      if (e.target.closest("[data-close]")) { closeModal(); return; }
      const preset = e.target.closest("[data-preset]");
      if (preset) { applyPreset(preset.dataset.preset); return; }
      const tab = e.target.closest("[data-modal-tab]");
      if (tab) { state.modalTab = tab.dataset.modalTab; renderModal(); }
    });
    els.modal.addEventListener("input", (e) => {
      const el = e.target;
      if (!el || !el.matches) return;
      if (el.matches("[data-fixed-id]")) {
        const id = el.dataset.fixedId;
        const val = Number(el.value);
        if (Number.isFinite(val) && val >= 0) {
          state.weights.fixed = state.weights.fixed || {};
          state.weights.fixed[id] = val;
          saveWeights();
          renderDay();
          // keep the "Points" summary in this row in sync without rebuilding inputs
          const tr = el.closest("tr");
          const sum = tr && tr.querySelector("td.num");
          if (sum) sum.textContent = `${val} pts`;
        }
      } else if (el.matches("[data-tier-id]")) {
        const id = el.dataset.tierId;
        const idx = Number(el.dataset.tierIdx);
        const val = Number(el.value);
        if (Number.isFinite(val) && val >= 0) {
          const cur = resolveTier(state.cats.get(id) || { id });
          cur[idx] = val;
          state.weights.tier = state.weights.tier || {};
          state.weights.tier[id] = cur;
          saveWeights();
          renderDay();
          const c = state.cats.get(id);
          const tr = el.closest("tr");
          const sum = tr && tr.querySelector("td.num");
          if (sum && c) sum.textContent = ptsLabel(c);
        }
      }
    });
    els.app.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target && e.target.id === "bankInput") {
        e.preventDefault();
        const b = $("#bankApply");
        if (b) b.click();
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !els.modal.hidden) closeModal();
    });
  }

  init();
})();
