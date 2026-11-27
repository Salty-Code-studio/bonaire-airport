/* Flight tools. Each block only runs when its markup is on the page. Needs data.js + site.js. */
(() => {
  const D = window.BIA;
  const $ = (s, el = document) => el.querySelector(s);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const nowMins = window.bonMins, fmt = window.bonFmt;
  const ROOT = ((document.querySelector(".nav__brand")?.getAttribute("href") ?? "./").split("?")[0]) || "./";
  const todayIdx = () => { const d = new Date(Date.now() - 4 * 3600e3); return (d.getUTCDay() + 6) % 7; };

  /* ---------- Flights ---------- */
  function build(dir, list, day) {
    return list.map(([t, no, code, st = ""]) => {
      const [h, m] = t.split(":").map(Number);
      const p = D.places[code];
      const al = D.airlines[no.slice(0, 2)] || { name: no.slice(0, 2), short: no.slice(0, 2) };
      /* real status from BIA's board: "Arrived at 10:57", "Departed at 09:49", "Expected 14:20", "Cancelled" */
      let off = 0;
      const at = st.match(/(\d{1,2}):(\d{2})/);
      if (at) { off = (+at[1] * 60 + +at[2]) - (h * 60 + m); if (off < -720) off += 1440; if (off > 720) off -= 1440; }
      return { dir, no, code, al, city: p[0], regional: p[4], dur: p[3], sched: h * 60 + m + day * 1440, off, cancelled: /cancel/i.test(st), id: dir + no + t + day };
    });
  }
  /* board.js holds BIA's own board per date (refreshed by a GitHub Action); data.js is the fallback */
  const BOARD = (window.BIA_BOARD && window.BIA_BOARD.days) || {};
  const dayKey = (off) => new Date(Date.now() - 4 * 3600e3 + off * 864e5).toISOString().slice(0, 10);
  const dates = Object.keys(BOARD).sort();
  const pick = (dir, off) => (BOARD[dayKey(off)] || BOARD[dates[dates.length - 1]] || D)[dir] || D[dir];
  const ALL = [0, 1].flatMap((day) => [...build("arrivals", pick("arrivals", day), day), ...build("departures", pick("departures", day), day)]);

  function status(f, n) {
    if (f.cancelled) return { k: "done", txt: "Cancelled", at: f.sched };
    const actual = f.sched + f.off;
    if (f.dir === "arrivals") {
      if (n >= actual) return { k: "done", txt: "Landed " + fmt(actual), at: actual };
      if (n >= actual - 12) return { k: "live", txt: "Landing", at: actual };
      if (n >= actual - f.dur) return { k: "soon", txt: "In the air", at: actual };
      return { k: "", txt: f.off > 3 ? "Expected " + fmt(actual) : "On time", at: actual };
    }
    if (n >= actual) return { k: "done", txt: "Departed " + fmt(actual), at: actual };
    if (n >= f.sched - 40) return { k: "live", txt: "Boarding", at: actual };
    if (n >= f.sched - (f.regional ? 120 : 180)) return { k: "soon", txt: "Check-in open", at: actual };
    return { k: "", txt: "On time", at: actual };
  }
  const airborne = (f, n) => { const a = f.sched + f.off; return f.dir === "departures" ? n >= a && n < a + f.dur : n >= a - f.dur && n < a; };
  const upcoming = (dir, n, code) => ALL.filter((f) => f.dir === dir && (!code || f.code === code) && status(f, n).k !== "done").sort((a, b) => a.sched - b.sched);
  const tom = (f) => (f.sched >= 1440 ? "Tomorrow " : "");

  /* ---------- Next panel (home) ---------- */
  function renderNext(n) {
    for (const [dir, sel] of [["arrivals", "#next-in"], ["departures", "#next-out"]]) {
      const el = $(sel); if (!el) continue;
      el.innerHTML = upcoming(dir, n).slice(0, 3).map((f) => {
        const s = status(f, n);
        return `<li><span class="t">${fmt(f.sched)}</span><span class="c">${f.city}</span><span class="s ${s.k === "live" ? "live" : ""}">${tom(f)}${f.no} · ${s.txt}</span></li>`;
      }).join("");
    }
  }

  /* ---------- Board ---------- */
  const board = $(".board[data-dir]");
  let dir = board?.dataset.dir || "arrivals";
  const limit = board ? Number(board.dataset.limit || 0) : 0;
  const lastStatus = new Map();
  const rowHTML = (f, s, fresh) => `
    <div class="board__row ${s.k === "done" ? "is-past" : ""} ${fresh ? "is-new" : ""}" role="row">
      <span class="t" role="cell">${fmt(f.sched)}</span>
      <span class="city" role="cell">${f.city}</span>
      <span class="fl" role="cell">${f.no}</span>
      <span class="al hide-sm" role="cell">${f.al.name}</span>
      <span class="st st--${s.k || "plain"}" role="cell">${s.txt}</span>
    </div>`;
  /* Split-flap board (home): persistent tiles, only changed letters roll */
  const flap = board && board.hasAttribute("data-flap");
  const FL_SET = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:-";
  const FL_COLS = [["t", 5], ["city", 13], ["fl", 6], ["al hide-sm", 9], ["st", 14]];
  let flapRows = [], flapLive = false;
  function flapInit() {
    const wrap = $("#board-rows");
    wrap.innerHTML = Array.from({ length: limit || 6 }, () =>
      `<div class="board__row fl-row" role="row">${FL_COLS.map(([c, len]) =>
        `<span class="fl-cell ${c}" role="cell"><span class="fl-tiles" aria-hidden="true">${'<i class="fl-c"> </i>'.repeat(len)}</span><span class="sr"></span></span>`).join("")}</div>`).join("");
    flapRows = [...wrap.children].map((r) => [...r.children]);
    const go = () => { flapLive = true; renderBoard(nowMins()); };
    if (reduce || !("IntersectionObserver" in window)) return go();
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); go(); } }, { threshold: 0.35 });
    io.observe(board);
  }
  function flapSet(cell, text, len, row, col) {
    text = text.toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "").slice(0, len).padEnd(len, " ");
    cell.querySelector(".sr").textContent = text.trim();
    [...cell.querySelectorAll(".fl-c")].forEach((tile, i) => {
      const want = text[i];
      if (tile.dataset.want === want) return;
      tile.dataset.want = want;
      clearTimeout(tile._t);
      if (reduce) { tile.textContent = want; return; }
      let steps = 3 + ((i * 7 + row * 3 + col) % 6);
      const spin = () => {
        tile.textContent = steps > 0 ? FL_SET[(Math.random() * FL_SET.length) | 0] : tile.dataset.want;
        tile.classList.toggle("a"); tile.classList.toggle("b", !tile.classList.contains("a"));
        if (steps-- > 0) tile._t = setTimeout(spin, 55);
      };
      tile._t = setTimeout(spin, row * 90 + col * 40 + i * 22);
    });
  }
  function renderFlap(fs, n) {
    if (!flapRows.length) flapInit();
    if (!flapLive) return;
    flapRows.forEach((cells, r) => {
      const f = fs[r], s = f ? status(f, n) : null;
      const vals = f ? [fmt(f.sched), f.city, f.no, f.al.short, s.txt] : ["", "", "", "", ""];
      cells[0].parentElement.className = "board__row fl-row" + (s && s.k === "done" ? " is-past" : "");
      cells[4].className = "fl-cell st st--" + ((s && s.k) || "plain");
      cells.forEach((c, i) => flapSet(c, vals[i], FL_COLS[i][1], r, i));
    });
  }
  function renderBoard(n) {
    if (!board) return;
    const filterEl = $("#board-filter");
    const q = filterEl ? filterEl.value.trim().toLowerCase() : "";
    const match = (f) => !q || [f.no, f.city, f.al.name, f.code].some((v) => v.toLowerCase().includes(q));
    const list = ALL.filter((f) => f.dir === dir && match(f)).sort((a, b) => a.sched - b.sched);
    const html = (fs) => fs.map((f) => {
      const s = status(f, n);
      const fresh = lastStatus.has(f.id) && lastStatus.get(f.id) !== s.txt;
      lastStatus.set(f.id, s.txt);
      return rowHTML(f, s, fresh && !reduce);
    }).join("");
    if (limit) {
      const next = list.filter((f) => status(f, n).k !== "done" || n - status(f, n).at <= 20).slice(0, limit);
      if (flap) renderFlap(next, n); else $("#board-rows").innerHTML = html(next);
    } else {
      const today = list.filter((f) => f.sched < 1440);
      const past = today.filter((f) => status(f, n).k === "done" && n - status(f, n).at > 20);
      const current = today.filter((f) => !past.includes(f));
      const left = current.filter((f) => status(f, n).k !== "done").length;
      const tomorrow = left < 4 ? list.filter((f) => f.sched >= 1440).slice(0, 6 - left) : [];
      $("#board-past").innerHTML = html(past);
      $("#earlier-count").textContent = past.length;
      $("#board-earlier").hidden = past.length === 0;
      $("#board-rows").innerHTML = html(current) + (tomorrow.length ? `<div class="board__row board__row--day" role="row"><span role="cell">Tomorrow</span></div>` + html(tomorrow) : "");
    }
    const empty = $("#board-empty"); if (empty) empty.hidden = list.length > 0;
    const col = $("[data-colcity]"); if (col) col.textContent = dir === "arrivals" ? "From" : "To";
    const more = $("#board-more"); if (more) { const tp = new URLSearchParams(location.search).get("t"); more.href = ROOT + "flight-information/" + dir + "/" + (tp ? "?t=" + tp : ""); more.textContent = "All " + dir + " today"; }
  }
  document.querySelectorAll(".seg button").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll(".seg button").forEach((x) => x.setAttribute("aria-selected", x === b));
    dir = b.dataset.dir; renderBoard(nowMins());
  }));
  $("#board-filter")?.addEventListener("input", () => renderBoard(nowMins()));

  /* ---------- Lookup (home) ---------- */
  const q = $("#q");
  function renderLookup() {
    const fold = (x) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const v = fold(q.value.trim());
    const out = $("#lookup-results");
    if (v.length < 2) { out.innerHTML = ""; return; }
    const n = nowMins(); const seen = new Set();
    const hits = ALL.filter((f) => [f.no, f.city, f.code, f.al.name].some((x) => fold(x).includes(v)))
      .filter((f) => status(f, n).k !== "done" || f.sched < 1440)
      .sort((a, b) => (status(a, n).k === "done") - (status(b, n).k === "done") || a.sched - b.sched)
      .filter((f) => !seen.has(f.dir + f.no) && seen.add(f.dir + f.no)).slice(0, 3);
    if (!hits.length) { out.innerHTML = `<div class="hit hit--none">Nothing flies that today. Try a flight number like KL767.</div>`; return; }
    out.innerHTML = hits.map((f) => {
      const s = status(f, n), arr = f.dir === "arrivals";
      const route = arr ? `${f.city} to Bonaire` : `Bonaire to ${f.city}`;
      const day = f.sched >= 1440 ? " tomorrow" : "";
      const href = ROOT + "flight-information/" + f.dir + "/?f=" + encodeURIComponent(f.id) + (new URLSearchParams(location.search).get("t") ? "&t=" + new URLSearchParams(location.search).get("t") : "") + "#plan-tool";
      const go = s.k !== "done" ? `<a class="hit__go" href="${href}">${arr ? "Plan pickup" : "Plan my trip"}</a>` : `<a class="hit__go" href="${href.split("?")[0]}">See board</a>`;
      return `<div class="hit"><span class="hit__time">${fmt(f.sched)}</span><span class="hit__main"><b>${f.no} · ${route}</b><span>${arr ? "Lands" : "Leaves"}${day} · ${s.txt}</span></span>${go}</div>`;
    }).join("");
  }
  q?.addEventListener("input", renderLookup);

  /* ---------- Planner: pickup (arrivals) or get-there (departures) ---------- */
  const sel = $("#plan-flight");
  const mode = sel?.dataset.mode;
  const preset = new URLSearchParams(location.search).get("f");
  function fillPlan(n) {
    if (!sel) return;
    const keep = sel.value || preset;
    const list = mode === "pickup"
      ? ALL.filter((f) => f.dir === "arrivals" && n < f.sched + f.off + (f.regional ? 20 : 40))
      : ALL.filter((f) => f.dir === "departures" && n < f.sched + f.off);
    const opts = list.sort((a, b) => a.sched - b.sched).slice(0, 12);
    sel.innerHTML = opts.map((f) => `<option value="${f.id}">${tom(f)}${fmt(f.sched)}  ${f.no} ${mode === "pickup" ? "from" : "to"} ${f.city}</option>`).join("");
    if (keep && opts.some((f) => f.id === keep)) sel.value = keep;
  }
  function setText(id, v) {
    const el = $(id); if (!el) return;
    if (el.textContent !== v) { el.textContent = v; if (!reduce) { el.classList.remove("tick"); void el.offsetWidth; el.classList.add("tick"); } }
  }
  function renderPlan() {
    if (!sel) return;
    const n = nowMins();
    const f = ALL.find((x) => x.id === sel.value); if (!f) return;
    const s = status(f, n);
    if (mode === "pickup") {
      const land = f.sched + f.off, exit = f.regional ? 20 : 40, leave = land + exit - 10;
      setText("#plan-big", n >= leave ? "Now" : fmt(leave));
      $("#plan-label").textContent = n >= leave ? "Time to go" : "Leave Kralendijk at";
      $("#plan-a").textContent = fmt(land);
      $("#plan-b").textContent = fmt(land + exit);
      $("#plan-b-why").textContent = f.regional ? "Out the doors. Regional flights clear fast." : "Out the doors, after passport check and bags.";
      $("#plan-note").textContent = `${f.no}: ${s.txt}. Times are estimates; the drive from Kralendijk is about 10 minutes.`;
    } else {
      const open = f.sched - (f.regional ? 120 : 180), be = f.sched - (f.regional ? 75 : 120);
      setText("#plan-big", n >= be ? "Now" : fmt(be));
      $("#plan-label").textContent = n >= be ? "Head to the airport" : "Be at the airport by";
      $("#plan-a").textContent = fmt(open);
      $("#plan-b").textContent = fmt(f.sched);
      $("#plan-b-why").textContent = `${f.no} to ${f.city} leaves. Check with ${f.al.name} for when the desk closes.`;
      $("#plan-note").textContent = `${f.no}: ${s.txt}. Our advice, not airline policy: regional flights 75 minutes before, international 2 hours.`;
    }
  }
  sel?.addEventListener("change", renderPlan);

  /* ---------- Radar (destinations) ---------- */
  const svg = $("#radar-svg");
  const NS = "http://www.w3.org/2000/svg";
  const rOf = (m) => 440 * Math.log(1 + m / 20) / Math.log(1 + 600 / 20);
  const rad = (d) => (d * Math.PI) / 180;
  const bearing = (lat1, lon1, lat2, lon2) => { const p1 = rad(lat1), p2 = rad(lat2), dl = rad(lon2 - lon1); return Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)); };
  const el = (tag, attrs, parent = svg) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; };
  const labelTweak = { CUR: { dy: 24, side: 1 }, AUA: { dy: -14 }, SDQ: { dy: 2, side: 1 }, MIA: { dy: 4, side: 1 }, BAQ: { dy: 18 }, YYZ: { dy: -10, side: -1 }, EWR: { dy: 6, side: 1 } };
  const pos = {};
  function drawRadar() {
    if (!svg) return;
    [60, 180, 360, 600].forEach((m) => {
      const r = rOf(m);
      el("circle", { cx: 0, cy: 0, r, class: "ring" });
      el("text", { x: r * Math.sin(rad(140)) + 6, y: -r * Math.cos(rad(140)) + 4, class: "ring-label" }).textContent = m / 60 + " h";
    });
    const mapped = Object.entries(D.places).filter(([, p]) => p[5]);
    for (const [code, p] of mapped) {
      const b = bearing(D.home.lat, D.home.lon, p[1], p[2]), r = rOf(p[3]);
      pos[code] = { x: r * Math.sin(b), y: -r * Math.cos(b) };
      el("line", { x1: 0, y1: 0, x2: pos[code].x, y2: pos[code].y, class: "route" + (p[6] ? " route--off" : ""), "data-route": code });
    }
    for (const [code, p] of mapped) {
      const { x, y } = pos[code], tw = labelTweak[code] || {};
      const left = tw.side ? tw.side < 0 : x < 0;
      const a = el("a", { href: ROOT + "destinations/" + p[5] + "/" });
      el("circle", { cx: x, cy: y, r: 7, class: "dest" }, a);
      el("text", { x: x + (left ? -14 : 14), y: y + 6 + (tw.dy || 0), "text-anchor": left ? "end" : "start", class: "dest-label" }, a).textContent = p[0];
      el("text", { x: x + (left ? -14 : 14), y: y + 26 + (tw.dy || 0), "text-anchor": left ? "end" : "start", class: "dest-sub" }, a).textContent = code + " · " + (p[3] < 60 ? p[3] + " min" : (p[3] / 60).toFixed(1).replace(".0", "") + " h");
    }
    el("circle", { cx: 0, cy: 0, r: 11, class: "home" });
    el("text", { x: 16, y: 30, class: "home-label" }).textContent = "BON";
  }
  function renderRadar(n) {
    if (!svg) return;
    const g = $("#planes") || el("g", { id: "planes" });
    const up = ALL.filter((f) => pos[f.code] && airborne(f, n));
    svg.querySelectorAll(".route").forEach((r) => r.classList.toggle("on", up.some((f) => f.code === r.dataset.route)));
    const keep = new Set();
    for (const f of up) {
      const a = f.sched + f.off;
      let p = f.dir === "departures" ? (n - a) / f.dur : 1 - (a - n) / f.dur;
      p = Math.max(0, Math.min(1, p));
      const d = pos[f.code], t = f.dir === "departures" ? p : 1 - p;
      let node = g.querySelector(`[data-id="${f.id}"]`);
      if (!node) {
        node = el("g", { "data-id": f.id, class: "plane" }, g);
        el("circle", { r: 7, fill: "currentColor" }, node);
        if (!reduce) {
          const ring = el("circle", { r: 7, fill: "none", stroke: "currentColor", "stroke-width": 2 }, node);
          el("animate", { attributeName: "r", values: "7;22", dur: "1.8s", repeatCount: "indefinite" }, ring);
          el("animate", { attributeName: "opacity", values: ".8;0", dur: "1.8s", repeatCount: "indefinite" }, ring);
        }
        el("text", { x: 12, y: -10, class: "plane-label" }, node).textContent = f.no;
      }
      node.setAttribute("transform", `translate(${(d.x * t).toFixed(1)} ${(d.y * t).toFixed(1)})`);
      keep.add(f.id);
    }
    g.querySelectorAll("[data-id]").forEach((nd) => { if (!keep.has(nd.dataset.id)) nd.remove(); });
    const legend = $("#radar-legend");
    if (legend) legend.innerHTML = up.length
      ? up.slice(0, 5).map((f) => `<li><span class="mono">${f.no}</span><span>${f.dir === "departures" ? "Bonaire to " + f.city + ", left " : f.city + " to Bonaire, lands "}${fmt(f.sched + f.off)}</span></li>`).join("")
      : `<li><span class="quiet">Nothing in the air right now. Next movement ${(() => { const nx = ALL.filter((f) => status(f, n).k !== "done").sort((a, b) => a.sched - b.sched)[0]; return nx ? fmt(nx.sched) + ", " + nx.no : "tomorrow"; })()}.</span></li>`;
  }

  /* ---------- Week (schedule) ---------- */
  function renderWeek() {
    const rows = $("#week-rows"); if (!rows) return;
    const ti = todayIdx();
    const only = $("#week-today");
    document.querySelectorAll(".week__row--head .week__days b").forEach((b, i) => b.classList.toggle("today", i === ti));
    rows.innerHTML = D.week.filter((w) => !only?.checked || w.days[ti]).map((w) => `
      <div class="week__row" role="row">
        <span class="week__to" role="cell">${w.to}<small><span class="show-sm">${w.airline}${w.note ? " · " : ""}</span>${w.note || ""}</small></span>
        <span class="week__al hide-sm" role="cell">${w.airline}</span>
        <span class="week__days" role="cell" aria-label="${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].filter((_, i) => w.days[i]).join(", ")}">
          ${w.days.map((d, i) => `<i class="day ${d ? "on" : ""} ${i === ti ? "today" : ""}"></i>`).join("")}
        </span>
      </div>`).join("");
  }
  $("#week-today")?.addEventListener("change", renderWeek);

  /* ---------- City pages: next flights to/from this city ---------- */
  const cityBox = $("[data-city-flights]");
  function renderCity(n) {
    if (!cityBox) return;
    const code = cityBox.dataset.cityFlights;
    const row = (f) => { const s = status(f, n); return `<li><span class="mono t">${tom(f)}${fmt(f.sched)}</span><span>${f.no} · ${f.al.name}</span><span class="st st--${s.k || "plain"}">${s.txt}</span></li>`; };
    const out = upcoming("departures", n, code).slice(0, 3), inn = upcoming("arrivals", n, code).slice(0, 3);
    cityBox.innerHTML = `
      <div><h3>Bonaire to ${D.places[code][0]}</h3><ul class="cityfl">${out.map(row).join("") || "<li class='quiet'>No flights on today's board.</li>"}</ul></div>
      <div><h3>${D.places[code][0]} to Bonaire</h3><ul class="cityfl">${inn.map(row).join("") || "<li class='quiet'>No flights on today's board.</li>"}</ul></div>`;
  }

  /* ---------- Loop ---------- */
  drawRadar(); renderWeek();
  function tick() { const n = nowMins(); renderNext(n); renderBoard(n); fillPlan(n); renderPlan(); renderRadar(n); renderCity(n); }
  tick();
  setInterval(tick, 15000);
  if (svg) setInterval(() => renderRadar(nowMins()), 2000);
})();
