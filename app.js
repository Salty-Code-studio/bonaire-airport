(() => {
  const D = window.BIA;
  const $ = (s, el = document) => el.querySelector(s);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Bonaire clock (UTC-4, no DST). ?t=HH:MM pins the time for demos. ---------- */
  const pinned = new URLSearchParams(location.search).get("t");
  const pinStart = Date.now();
  function nowMins() {
    if (pinned && /^\d{1,2}:\d{2}$/.test(pinned)) {
      const [h, m] = pinned.split(":").map(Number);
      return h * 60 + m + (Date.now() - pinStart) / 60000;
    }
    const d = new Date(Date.now() - 4 * 3600e3);
    return d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60;
  }
  const fmt = (m) => {
    m = ((Math.round(m) % 1440) + 1440) % 1440;
    return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  };
  const todayIdx = () => { const d = new Date(Date.now() - 4 * 3600e3); return (d.getUTCDay() + 6) % 7; };

  /* ---------- Flights ---------- */
  const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  function build(dir, list, day) {
    return list.map(([t, no, code]) => {
      const [h, m] = t.split(":").map(Number);
      const p = D.places[code];
      const al = D.airlines[no.slice(0, 2)] || { name: no.slice(0, 2), short: no.slice(0, 2) };
      return {
        dir, no, code, al, city: p[0], regional: p[4], dur: p[3],
        sched: h * 60 + m + day * 1440,
        off: (hash(no + dir + day) % 13) - 6,
        id: dir + no + t + day
      };
    });
  }
  const ALL = [0, 1].flatMap((day) => [...build("arrivals", D.arrivals, day), ...build("departures", D.departures, day)]);

  function status(f, n) {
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
  const airborne = (f, n) => {
    const a = f.sched + f.off;
    return f.dir === "departures" ? n >= a && n < a + f.dur : n >= a - f.dur && n < a;
  };

  /* ---------- Clock ---------- */
  function tickClock() { document.querySelectorAll("[data-clock]").forEach((el) => (el.textContent = fmt(nowMins()))); }

  /* ---------- Next panel ---------- */
  function renderNext(n) {
    for (const [dir, el] of [["arrivals", "#next-in"], ["departures", "#next-out"]]) {
      const up = ALL.filter((f) => f.dir === dir && status(f, n).k !== "done").sort((a, b) => a.sched - b.sched).slice(0, 3);
      $(el).innerHTML = up.map((f) => {
        const s = status(f, n);
        const tom = f.sched >= 1440 ? "Tomorrow " : "";
        return `<li><span class="t">${fmt(f.sched)}</span><span class="c">${f.city}</span><span class="s ${s.k === "live" ? "live" : ""}">${tom}${f.no} · ${s.txt}</span></li>`;
      }).join("");
    }
  }

  /* ---------- Board ---------- */
  let dir = "arrivals";
  let lastStatus = new Map();
  const rowHTML = (f, s, fresh) => `
    <div class="board__row ${s.k === "done" ? "is-past" : ""} ${fresh ? "is-new" : ""}" role="row">
      <span class="t" role="cell">${fmt(f.sched)}</span>
      <span class="city" role="cell">${f.city}</span>
      <span class="fl" role="cell">${f.no}</span>
      <span class="al hide-sm" role="cell">${f.al.name}</span>
      <span class="st st--${s.k || "plain"}" role="cell">${s.txt}</span>
    </div>`;

  function renderBoard(n) {
    const q = $("#board-filter").value.trim().toLowerCase();
    const match = (f) => !q || [f.no, f.city, f.al.name, f.code].some((v) => v.toLowerCase().includes(q));
    const list = ALL.filter((f) => f.dir === dir && match(f)).sort((a, b) => a.sched - b.sched);
    const today = list.filter((f) => f.sched < 1440);
    const past = today.filter((f) => status(f, n).k === "done" && n - status(f, n).at > 20);
    const current = today.filter((f) => !past.includes(f));
    const upcomingToday = current.filter((f) => status(f, n).k !== "done").length;
    const tomorrow = upcomingToday < 4 ? list.filter((f) => f.sched >= 1440).slice(0, 6 - upcomingToday) : [];

    const html = (fs) => fs.map((f) => {
      const s = status(f, n);
      const fresh = lastStatus.has(f.id) && lastStatus.get(f.id) !== s.txt;
      lastStatus.set(f.id, s.txt);
      return rowHTML(f, s, fresh && !reduce);
    }).join("");

    $("#board-past").innerHTML = html(past);
    $("#earlier-count").textContent = past.length;
    $("#board-earlier").hidden = past.length === 0;
    $("#board-rows").innerHTML = html(current) + (tomorrow.length ? `<div class="board__row board__row--head" role="row" style="display:grid"><span role="cell">Tomorrow</span></div>` + html(tomorrow) : "");
    $("#board-empty").hidden = list.length > 0;
    $("[data-colcity]").textContent = dir === "arrivals" ? "From" : "To";
  }

  document.querySelectorAll(".seg button").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll(".seg button").forEach((x) => x.setAttribute("aria-selected", x === b));
    dir = b.dataset.dir;
    renderBoard(nowMins());
  }));
  $("#board-filter").addEventListener("input", () => renderBoard(nowMins()));

  /* ---------- Lookup ---------- */
  const q = $("#q");
  function renderLookup() {
    const v = q.value.trim().toLowerCase();
    const out = $("#lookup-results");
    if (v.length < 2) { out.innerHTML = ""; return; }
    const n = nowMins();
    const seen = new Set();
    const hits = ALL.filter((f) => [f.no, f.city, f.code, f.al.name].some((x) => x.toLowerCase().includes(v)))
      .filter((f) => status(f, n).k !== "done" || f.sched < 1440)
      .sort((a, b) => (status(a, n).k === "done") - (status(b, n).k === "done") || a.sched - b.sched)
      .filter((f) => !seen.has(f.dir + f.no) && seen.add(f.dir + f.no))
      .slice(0, 3);
    if (!hits.length) { out.innerHTML = `<div class="hit hit--none">Nothing flies that today. Try a flight number like KL767.</div>`; return; }
    out.innerHTML = hits.map((f) => {
      const s = status(f, n);
      const arr = f.dir === "arrivals";
      const route = arr ? `${f.city} to Bonaire` : `Bonaire to ${f.city}`;
      const verb = arr ? "Lands" : "Leaves";
      const day = f.sched >= 1440 ? " tomorrow" : "";
      const go = arr && s.k !== "done" ? `<a class="hit__go" href="#pickup" data-pick="${f.id}">Plan pickup</a>` : `<a class="hit__go" href="#board" data-dir="${f.dir}">See board</a>`;
      return `<div class="hit"><span class="hit__time">${fmt(f.sched)}</span><span class="hit__main"><b>${f.no} · ${route}</b><span>${verb}${day} · ${s.txt}</span></span>${go}</div>`;
    }).join("");
  }
  q.addEventListener("input", renderLookup);
  $("#lookup-results").addEventListener("click", (e) => {
    const a = e.target.closest("a"); if (!a) return;
    if (a.dataset.pick) { $("#pickup-flight").value = a.dataset.pick; renderPlan(); }
    if (a.dataset.dir) document.querySelector(`.seg button[data-dir="${a.dataset.dir}"]`).click();
  });

  /* ---------- Pickup planner ---------- */
  const sel = $("#pickup-flight");
  function fillPickup(n) {
    const keep = sel.value;
    const arr = ALL.filter((f) => f.dir === "arrivals" && n < f.sched + f.off + (f.regional ? 20 : 40)).sort((a, b) => a.sched - b.sched).slice(0, 10);
    sel.innerHTML = arr.map((f) => `<option value="${f.id}">${f.sched >= 1440 ? "Tomorrow " : ""}${fmt(f.sched)}  ${f.no} from ${f.city}</option>`).join("");
    if (keep && arr.some((f) => f.id === keep)) sel.value = keep;
  }
  function setText(id, v) {
    const el = $(id);
    if (el.textContent !== v) { el.textContent = v; if (!reduce) { el.classList.remove("tick"); void el.offsetWidth; el.classList.add("tick"); } }
  }
  function renderPlan() {
    const n = nowMins();
    const f = ALL.find((x) => x.id === sel.value); if (!f) return;
    const land = f.sched + f.off;
    const exit = f.regional ? 20 : 40;
    const leave = land + exit - 10;
    const s = status(f, n);
    setText("#plan-leave", n >= leave ? "Now" : fmt(leave));
    $("#plan-land").textContent = fmt(land);
    $("#plan-out").textContent = fmt(land + exit);
    $("#plan-out-why").textContent = f.regional ? "Out the doors. Regional flights clear fast." : "Out the doors, after passport check and bags.";
    $("#plan-note").textContent = `${f.no} is ${s.txt.toLowerCase()}. Times are estimates; the drive from Kralendijk is about 10 minutes.`;
    document.querySelector(".plan__label").textContent = n >= leave ? "Time to go" : "Leave Kralendijk at";
  }
  sel.addEventListener("change", renderPlan);

  /* ---------- Radar ---------- */
  const svg = $("#radar-svg");
  const NS = "http://www.w3.org/2000/svg";
  /* log scale so the Caribbean hops get room next to the 9.5 h Amsterdam run */
  const rOf = (m) => 440 * Math.log(1 + m / 20) / Math.log(1 + 600 / 20);
  const rad = (d) => (d * Math.PI) / 180;
  function bearing(lat1, lon1, lat2, lon2) {
    const p1 = rad(lat1), p2 = rad(lat2), dl = rad(lon2 - lon1);
    return Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl));
  }
  const el = (tag, attrs, parent = svg) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; };
  const labelTweak = { CUR: { dy: 28 }, AUA: { dy: -14 }, SDQ: { dy: 2, side: 1 }, MIA: { dy: 8 } };
  const pos = {};
  function drawRadar() {
    [60, 180, 360, 600].forEach((m) => {
      const r = rOf(m);
      el("circle", { cx: 0, cy: 0, r, class: "ring" });
      const t = el("text", { x: r * Math.sin(rad(140)) + 6, y: -r * Math.cos(rad(140)) + 4, class: "ring-label" });
      t.textContent = m / 60 + " h";
    });
    for (const [code, p] of Object.entries(D.places)) {
      const b = bearing(D.home.lat, D.home.lon, p[1], p[2]);
      const r = rOf(p[3]);
      const x = r * Math.sin(b), y = -r * Math.cos(b);
      pos[code] = { x, y };
      el("line", { x1: 0, y1: 0, x2: x, y2: y, class: "route", "data-route": code });
    }
    for (const [code, p] of Object.entries(D.places)) {
      const { x, y } = pos[code];
      el("circle", { cx: x, cy: y, r: 7, class: "dest" });
      const tw = labelTweak[code] || {};
      const left = tw.side ? tw.side < 0 : x < 0;
      const t = el("text", { x: x + (left ? -14 : 14), y: y + 6 + (tw.dy || 0), "text-anchor": left ? "end" : "start", class: "dest-label" });
      t.textContent = p[0];
      const s = el("text", { x: x + (left ? -14 : 14), y: y + 26 + (tw.dy || 0), "text-anchor": left ? "end" : "start", class: "dest-sub" });
      s.textContent = code + " · " + (p[3] < 60 ? p[3] + " min" : (p[3] / 60).toFixed(1).replace(".0", "") + " h");
    }
    el("circle", { cx: 0, cy: 0, r: 11, class: "home" });
    const h = el("text", { x: 16, y: 30, class: "home-label" }); h.textContent = "BON";
  }
  const planeLayer = () => $("#planes") || el("g", { id: "planes" });
  function renderRadar(n) {
    const g = planeLayer();
    const up = ALL.filter((f) => airborne(f, n));
    svg.querySelectorAll(".route").forEach((r) => r.classList.toggle("on", up.some((f) => f.code === r.dataset.route)));
    const keep = new Set();
    for (const f of up) {
      const a = f.sched + f.off;
      let p = f.dir === "departures" ? (n - a) / f.dur : 1 - (a - n) / f.dur;
      p = Math.max(0, Math.min(1, p));
      const d = pos[f.code];
      const t = f.dir === "departures" ? p : 1 - p;
      const x = d.x * t, y = d.y * t;
      let node = g.querySelector(`[data-id="${f.id}"]`);
      if (!node) {
        node = el("g", { "data-id": f.id, class: "plane" }, g);
        el("circle", { r: 7, fill: "currentColor" }, node);
        if (!reduce) {
          const ring = el("circle", { r: 7, fill: "none", stroke: "currentColor", "stroke-width": 2 }, node);
          el("animate", { attributeName: "r", values: "7;22", dur: "1.8s", repeatCount: "indefinite" }, ring);
          el("animate", { attributeName: "opacity", values: ".8;0", dur: "1.8s", repeatCount: "indefinite" }, ring);
        }
        const lbl = el("text", { x: 12, y: -10, class: "plane-label" }, node); lbl.textContent = f.no;
      }
      node.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      keep.add(f.id);
    }
    g.querySelectorAll("[data-id]").forEach((nd) => { if (!keep.has(nd.dataset.id)) nd.remove(); });

    const legend = $("#radar-legend");
    legend.innerHTML = up.length
      ? up.slice(0, 5).map((f) => `<li><span class="mono">${f.no}</span><span>${f.dir === "departures" ? "Bonaire to " + f.city : f.city + " to Bonaire"}, ${f.dir === "departures" ? "left " + fmt(f.sched + f.off) : "lands " + fmt(f.sched + f.off)}</span></li>`).join("")
      : `<li><span class="quiet">Nothing in the air right now. Next movement ${(() => { const nx = ALL.filter((f) => status(f, n).k !== "done").sort((a, b) => a.sched - b.sched)[0]; return nx ? fmt(nx.sched) + ", " + nx.no : "tomorrow"; })()}.</span></li>`;
  }

  /* ---------- Week ---------- */
  function renderWeek() {
    const ti = todayIdx();
    document.querySelectorAll(".week__row--head .week__days b").forEach((b, i) => b.classList.toggle("today", i === ti));
    $("#week-rows").innerHTML = D.week.map((w) => `
      <div class="week__row" role="row">
        <span class="week__to" role="cell">${w.to}<small><span class="show-sm">${w.airline}${w.note ? " · " : ""}</span>${w.note || ""}</small></span>
        <span class="week__al hide-sm" role="cell">${w.airline}</span>
        <span class="week__days" role="cell" aria-label="${["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].filter((_, i) => w.days[i]).join(", ")}">
          ${w.days.map((d, i) => `<i class="day ${d ? "on" : ""} ${i === ti ? "today" : ""}"></i>`).join("")}
        </span>
      </div>`).join("");
  }

  /* ---------- Nav + reveal ---------- */
  const nav = $(".nav");
  new IntersectionObserver(([e]) => nav.classList.toggle("is-solid", !e.isIntersecting), { rootMargin: "-64px 0px 0px 0px" }).observe($(".hero__copy"));
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12 });
  document.querySelectorAll("main > section:not(.hero) .h2, .board, .plan, .radar, .week, .path li, .lots, .times, .history figure, .leaving-photo").forEach((n, i) => {
    n.classList.add("reveal"); n.style.transitionDelay = (n.matches(".path li") ? (i % 4) * 90 : 0) + "ms"; io.observe(n);
  });

  /* ---------- Loop ---------- */
  drawRadar();
  renderWeek();
  function tick() {
    const n = nowMins();
    tickClock();
    renderNext(n);
    renderBoard(n);
    fillPickup(n);
    renderPlan();
    renderRadar(n);
  }
  tick();
  setInterval(tick, 15000);
  setInterval(() => { tickClock(); renderRadar(nowMins()); }, 2000);
})();
