/* THE FORCE — all-weather handicap box ratings */
(() => {
  "use strict";

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const els = {
    app: $("#app"),
    tabs: $("#dateTabs"),
    prev: $("#prevDate"),
    next: $("#nextDate"),
    refresh: $("#refreshBtn"),
    modal: $("#modal"),
    modalBody: $("#modalBody"),
  };
  const state = { index: null, date: null, day: null, cats: new Map(), modalTab: "rules", loading: false };
  const GROUP_LABEL = {
    proven: "Proven", conditions: "Conditions", timing: "Timing",
    form: "Form", jockey: "Jockey", other: "Card",
  };

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
  const fmtPct = (v) => `${Number(v || 0).toFixed(1)}%`;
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

  /* ---------------- starfield ---------------- */
  function startStars() {
    const canvas = $("#stars");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, dpr = 1, stars = [], meteor = null;
    let nextMeteorAt = 0;

    function buildStars() {
      const n = Math.max(110, Math.min(360, Math.round((w * h) / 5600)));
      stars = Array.from({ length: n }, () => {
        const z = 0.25 + Math.random() * 0.85;
        const palette = Math.random() < 0.16 ? "#a7ffd0" : (Math.random() < 0.14 ? "#b9d4ff" : "#f4fbff");
        return {
          x: Math.random() * w, y: Math.random() * h, z,
          r: 0.35 + Math.random() * 1.35 * z + (Math.random() < 0.06 ? 1.0 : 0),
          ph: Math.random() * Math.PI * 2,
          tw: 0.35 + Math.random() * 1.6,
          base: 0.32 + Math.random() * 0.62,
          hue: palette,
        };
      });
    }
    function resize() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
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
          meteor.x += meteor.vx * dt;
          meteor.y += meteor.vy * dt;
          meteor.life += dt;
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
        ctx.beginPath();
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fill();
        if (s.r > 1.35) {
          ctx.globalAlpha = alpha * 0.34;
          ctx.beginPath();
          ctx.arc(x, y, s.r * 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (meteor) {
        const tailX = meteor.x - meteor.vx * 0.20;
        const tailY = meteor.y - meteor.vy * 0.20;
        const grad = ctx.createLinearGradient(tailX, tailY, meteor.x, meteor.y);
        const fade = Math.sin(Math.min(1, meteor.life / meteor.max) * Math.PI);
        grad.addColorStop(0, "rgba(150,255,200,0)");
        grad.addColorStop(0.7, `rgba(180,255,215,${0.55 * fade})`);
        grad.addColorStop(1, `rgba(255,255,255,${0.95 * fade})`);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.1;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(meteor.x, meteor.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    function loop(now) {
      draw(now, false);
      requestAnimationFrame(loop);
    }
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
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("sw.js").catch(() => {});
      });
    }
  }

  async function loadIndex() {
    try {
      const index = await fetchJSON("data/index.json");
      state.index = index;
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
      // warm the category metadata cache after first paint
      fetchJSON("data/categories.json").catch(() => {});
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
    // keep active tab visible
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
  function ptsLabel(c) {
    if (c.id === "card_number") return "5→1";
    if (c.id === "lifetime_aw_wins") return "1→5";
    if (c.id === "recent_form_5") return "5→1 ×5";
    return `${c.points} pts`;
  }
  function sampleShort(c) {
    return c.stat_source === "10y" ? "10y" : "detail";
  }
  function ptsRule(c) {
    if (c.id === "card_number") return "Card #1=5, #2=4, #3=3, #4=2, #5=1 (6+ = 0)";
    if (c.id === "lifetime_aw_wins") return "1 win=1 pt, 2=2, 3=3, 4=4, 5+ =5 pts";
    if (c.id === "recent_form_5") return "Last 5 finishes: 1st=5, 2nd=4, 3rd=3, 4th=2, 5th=1 (summed)";
    return `${c.points} pts`;
  }
  function sortRunners(runners) {
    return [...(runners || [])].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const ao = a.odds_dec == null ? 9999 : Number(a.odds_dec);
      const bo = b.odds_dec == null ? 9999 : Number(b.odds_dec);
      if (ao !== bo) return ao - bo;
      return (a.cloth || 99) - (b.cloth || 99);
    });
  }

  function renderDay() {
    const day = state.day;
    if (!day) return;
    const races = day.races || [];
    const runnerCount = races.reduce((n, r) => n + (r.runners || []).length, 0);
    const tj = day.top_jockey;
    const jockeyChip = tj
      ? `<span class="chip jockey" title="${esc(tj.month || "")}${tj.fallback ? " (most recent completed month)" : ""} · min ${20} rides"><span>★ Top jockey ${esc(tj.month ? monthName(tj.month) : "this month")}</span><b>${esc(tj.jockey)}</b><span>${fmtPct(tj.win_pct)} · ${tj.wins}/${tj.rides}</span></span>`
      : "";
    const head = `
<div class="day-head">
  <div class="day-head-left">
    <h2 class="day-title">${esc(day.date_long || longDate(day.date))}</h2>
    <p class="day-sub">${races.length} all-weather handicap${races.length === 1 ? "" : "s"} · ${runnerCount} runner${runnerCount === 1 ? "" : "s"} · sorted top score to bottom</p>
  </div>
  <div class="day-chips">
    ${jockeyChip}
    <button type="button" class="ghost-btn" data-modal="rules">How boxes work</button>
    <button type="button" class="ghost-btn" data-modal="archive">Category archive</button>
  </div>
</div>`;

    if (!races.length) {
      els.app.innerHTML = head + `<div class="empty">No all-weather handicaps found for this date.</div>`;
      return;
    }
    const jump = `
<div class="race-jump" aria-label="Jump to race">
  ${races.map((r, i) => `<button type="button" class="jump-chip" data-jump="race-${i}"><b>${esc(r.time)}</b>${esc(r.meeting)} <span style="opacity:.65">· ${r.field_size} ran</span></button>`).join("")}
</div>`;
    els.app.innerHTML = head + jump + races.map((r, i) => renderRace(r, i)).join("");
  }

  function monthName(ym) {
    const [y, m] = String(ym).split("-").map(Number);
    if (!y || !m) return ym;
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  }

  function renderRace(race, raceIndex) {
    const cats = (state.day.categories || []);
    // header cells
    const catHeads = cats.map((c) => {
      const title = `${c.label} — historical win rate ${fmtPct(c.win_pct)} (${c.hits}/${c.n}, ${sampleShort(c)} sample) — ${ptsRule(c)}`;
      return `<th scope="col" class="cat-head g-${esc(c.group)}" data-cat="${esc(c.id)}" title="${esc(title)}">
        <span class="cat-short">${esc(c.short)}</span>
        <span class="cat-pct">${fmtPct(c.win_pct)}</span>
        <span class="cat-pts">${esc(ptsLabel(c))}</span>
      </th>`;
    }).join("");

    const runners = sortRunners(race.runners);
    const rows = runners.map((r, idx) => {
      const rank = idx + 1;
      const jockey = r.jockey ? `${esc(r.jockey)}${r.jockey_claim ? ` <span class="clm">(${r.jockey_claim}lb)</span>` : ""}` : "—";
      const meta = [
        r.odds ? `<b>${esc(r.odds)}</b>` : "",
        r.weight ? esc(r.weight) : "",
        r.days != null ? `${r.days}d` : "",
        r.form ? `form ${esc(r.form)}` : "",
      ].filter(Boolean).join(" · ");
      const sub2 = [
        jockey,
        r.lifetime_aw_wins ? `${r.lifetime_aw_wins} AW win${r.lifetime_aw_wins === 1 ? "" : "s"}` : "",
        r.draw ? `st ${r.draw}` : "",
      ].filter(Boolean).join(" · ");
      const lr = r.last_run;
      const rowTitle = lr && lr.date
        ? `Last run: ${lr.date} ${lr.course || ""} ${lr.distance || ""} — ${ordinal(lr.position) || lr.position || "?"}${lr.class ? ` (Cl${lr.class})` : ""}${lr.comment ? ` · ${lr.comment}` : ""}`
        : "";
      const cells = cats.map((c) => {
        const pts = Number((r.boxes || {})[c.id] || 0);
        if (!pts) return `<td class="box-cell"><span class="box-miss" aria-hidden="true">·</span></td>`;
        const detail = (r.details || {})[c.id];
        const title = `${c.label}: +${pts} pts · historical win% ${fmtPct(c.win_pct)} (${c.hits}/${c.n})${detail ? ` · ${detail}` : ""}`;
        return `<td class="box-cell"><span class="box-hit g-${esc(c.group)} pts-${Math.min(25, pts)}" title="${esc(title)}" aria-label="${esc(c.short)} ${pts} points">${pts}</span></td>`;
      }).join("");
      return `<tr class="${rank === 1 ? "top-runner" : ""}" ${rowTitle ? `title="${esc(rowTitle)}"` : ""}>
        <th scope="row" class="sticky-horse">
          <div class="runner-cell">
            <span class="rank rank-${rank <= 3 ? rank : "n"}">${rank}</span>
            <span class="cloth">#${esc(r.cloth || "?")}</span>
            <span class="runner-main">
              <span class="runner-name">${esc(r.horse)}</span>
              <span class="runner-sub">${meta}</span>
              <span class="runner-sub">${sub2}</span>
            </span>
          </div>
        </th>
        ${cells}
        <td class="score-cell sticky-score">
          <span class="score-val">${r.score}</span>
          <span class="score-unit">pts</span>
        </td>
      </tr>`;
    }).join("");

    const tags = [
      race.class ? `Class ${esc(race.class)}` : "",
      race.distance ? esc(race.distance) : "",
      race.surface ? esc(String(race.surface).toLowerCase()) : "",
      race.going ? esc(race.going) : "",
    ].filter(Boolean).join(" · ");
    const tj = race.top_jockey || (state.day && state.day.top_jockey);
    return `
<section class="race-card" id="race-${raceIndex}" aria-label="${esc(race.time)} ${esc(race.meeting)}">
  <div class="race-head">
    <div class="race-head-main">
      <div class="race-line1"><span class="race-time">${esc(race.time)}</span><span class="race-meet">${esc(race.meeting)}</span><span class="race-tags">${tags}</span></div>
      <div class="race-title">${esc(race.name || "")}</div>
    </div>
    <div class="race-head-side">
      <span class="chip"><b>${race.field_size}</b> runner${race.field_size === 1 ? "" : "s"}</span>
      ${tj ? `<span class="chip jockey" title="Top jockey this month by win%"><span>★</span><b>${esc(tj.jockey)}</b><span>${fmtPct(tj.win_pct)}</span></span>` : ""}
      <span class="scroll-hint">swipe boxes →</span>
    </div>
  </div>
  <div class="matrix-wrap" tabindex="0" aria-label="Runner box scores, scroll horizontally for all categories">
    <table class="box-matrix">
      <thead>
        <tr>
          <th class="sticky-horse" scope="col">Runner · score order</th>
          ${catHeads}
          <th class="sticky-score" scope="col">Score</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  </div>
  <div class="race-foot">
    <span><b>How to read:</b> number in a box = points; <b>Score</b> = sum of boxes. Ties broken by shorter odds.</span>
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
  function renderModal() {
    const cats = (state.day && state.day.categories) || [];
    const tabs = `
<div class="modal-tabs">
  <button type="button" class="modal-tab ${state.modalTab === "rules" ? "on" : ""}" data-modal-tab="rules">How boxes work</button>
  <button type="button" class="modal-tab ${state.modalTab === "archive" ? "on" : ""}" data-modal-tab="archive">Historical category archive</button>
</div>`;
    if (state.modalTab === "rules") {
      els.modalBody.innerHTML = `
<h2 id="modalTitle">How THE FORCE scores</h2>
${tabs}
<p>Every runner in every all-weather handicap gets a glowing box for each category that applies. The number inside the box is the <b>points awarded</b> (not a percentage). Add the boxes and you get the runner's <b>Score</b>; runners are listed top score first. Equal scores are separated by shorter betting odds.</p>
<h3>Across the top of each race</h3>
<p>Each category header shows its <b>historical win%</b> — the share of past all-weather handicap winners that had that factor going into the race — plus the points it awards. Simple proven/seasonal factors use the 10-year UK all-weather handicap winners archive (races from 31 Dec 2016 to 31 Dec 2026, with 2015–16 as history). Runner-level factors use the detailed 2021–2026 sample with cached result pages and full run history.</p>
<h3>Points allocation</h3>
<ul>
  <li><b>Lifetime AW wins:</b> 1 win = 1 pt, 2 = 2 pts, 3 = 3 pts, 4 = 4 pts, 5+ wins = 5 pts.</li>
  <li><b>Card number:</b> #1 = 5 pts, #2 = 4, #3 = 3, #4 = 2, #5 = 1; #6+ = 0.</li>
  <li><b>Recent form (last 5 runs):</b> each finish scores 1st = 5, 2nd = 4, 3rd = 3, 4th = 2, 5th = 1 (summed, max 25).</li>
  <li><b>Won last time / 2nd last / 3rd last:</b> 5 / 3 / 2 pts.</li>
  <li><b>Proven:</b> previous C&amp;D winner 5, distance winner 3, course winner 3.</li>
  <li><b>Conditions:</b> claimer 2, top weight 2, dropped in grade 3, dropped in distance 3.</li>
  <li><b>Timing:</b> won fresh 3, wins this time of year 3, won within 14 days either side of today 4, ran ≤7 / ≤14 / ≤21 / ≤31 days ago = 4 / 3 / 2 / 1.</li>
  <li><b>Other:</b> hampered / not clear run / short of room last time 4, top jockey this month 4.</li>
</ul>
<p>For the three graded categories, the header win% is the share of past winners who scored in that category at all: any prior AW win for <b>Lifetime AW wins</b>, card 1–5 for <b>Card #</b>, and at least one win in the last five starts for <b>Form 5</b> (box points still vary by the runner's count/finishes).</p>
<h3>Definitions used</h3>
<ul>
  <li><b>Dropped in grade:</b> today's class is a lower grade than the last run (e.g. Cl4 → Cl5).</li>
  <li><b>Dropped in distance:</b> today's trip is at least 0.25f shorter than the last flat run.</li>
  <li><b>Won fresh:</b> has previously won first time out after a 60+ day break.</li>
  <li><b>Wins this time of year:</b> has won an AW handicap in this calendar month before.</li>
  <li><b>Within 14 days either side of today:</b> has won an AW handicap on a calendar date within ±14 days of today's date.</li>
  <li><b>Hampered / not clear run / short of room:</b> last-run comment mentions hampered, not clear run, no clear run, short of room, denied a run, squeezed, blocked, checked, no room, etc.</li>
  <li><b>Top jockey this month:</b> #1 jockey by win% this calendar month with at least 20 rides (falls back to the most recent completed month if the new month has too few rides).</li>
  <li><b>Ran ≤N days ago:</b> cumulative — a runner who raced 5 days ago qualifies for ≤7, ≤14, ≤21 and ≤31 and gets all four boxes.</li>
</ul>
<div class="note-box"><b>Play points only.</b> These are historical strike-rates and allocated points, not probabilities or a guarantee. Always check non-runners, going and latest market before betting. 18+.</div>`;
    } else {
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
<div class="note-box">Header percentages update only when the historical database is rebuilt. The number in each runner box is the allocated point value for that runner, not the historical percentage.</div>`;
    }
  }

  /* ---------------- events ---------------- */
  function bindGlobal() {
    els.tabs.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-date]");
      if (btn && btn.dataset.date !== state.date) loadDay(btn.dataset.date);
    });
    els.prev.addEventListener("click", () => {
      const d = adjacentDate(1); // dates newest-first, +1 = older
      if (d) loadDay(d);
    });
    els.next.addEventListener("click", () => {
      const d = adjacentDate(-1);
      if (d) loadDay(d);
    });
    els.refresh.addEventListener("click", () => {
      if (state.date) loadDay(state.date);
      else loadIndex();
    });
    els.app.addEventListener("click", (e) => {
      const jump = e.target.closest("[data-jump]");
      if (jump) {
        const target = document.getElementById(jump.dataset.jump);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      const mb = e.target.closest("[data-modal]");
      if (mb) openModal(mb.dataset.modal);
    });
    els.modal.addEventListener("click", (e) => {
      if (e.target.closest("[data-close]")) { closeModal(); return; }
      const tab = e.target.closest("[data-modal-tab]");
      if (tab) { state.modalTab = tab.dataset.modalTab; renderModal(); }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !els.modal.hidden) closeModal();
    });
  }

  init();
})();
