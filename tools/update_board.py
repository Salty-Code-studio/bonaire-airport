#!/usr/bin/env python3
"""Reads BIA's own arrivals and departures pages and writes assets/board.js.

Their board lists today and tomorrow under date headings. We keep the schedule
(time, flight, destination) per date. Statuses on our site stay simulated live.
Run: python3 tools/update_board.py   (stdlib only, used by the GitHub Action)
"""
import datetime, html, json, pathlib, re, sys, unicodedata, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
BASE = "https://bonaireinternationalairport.com/flight-information/"
UA = {"User-Agent": "Mozilla/5.0 (concept-site board sync; Salty Code Studio)"}

def fold(s):
    return unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower().strip()

# city name on their board -> our place code (from assets/data.js)
data = (ROOT / "assets" / "data.js").read_text()
CODES = {fold(m.group(2)): m.group(1) for m in re.finditer(r'(\w{3}): \["([^"]+)"', data)}
CODES.update({"newark": "EWR", "new york": "EWR", "curacao": "CUR", "st. maarten": "SXM", "st maarten": "SXM", "sint maarten": "SXM", "rionegro": "MDE", "medellin": "MDE"})

def scrape(kind):
    raw = urllib.request.urlopen(urllib.request.Request(BASE + kind + "/", headers=UA), timeout=30).read().decode("utf-8", "replace")
    days, cur, unknown = {}, None, set()
    for m in re.finditer(r'<h2>(.*?)</h2>|<div class="flight d-flex[^"]*">(.*?)</div>\s*</div>', raw, re.S):
        if m.group(1):
            txt = re.sub(r"<[^>]+>", " ", m.group(1))
            try:
                cur = datetime.datetime.strptime(" ".join(txt.split()[1:4]), "%d %B %Y").date().isoformat()
                days.setdefault(cur, [])
            except ValueError:
                cur = None
            continue
        if not cur:
            continue
        cells = [html.unescape(re.sub(r"<[^>]+>", "", c)).strip() for c in re.findall(r"<div[^>]*>(.*?)$", m.group(2) + "\n", re.M)]
        cells = [c for c in cells if c]
        if len(cells) < 3 or not re.match(r"^\d{1,2}:\d{2}$", cells[0]):
            continue
        t, no, city = cells[0].zfill(5), cells[1].replace(" ", ""), cells[2]
        code = CODES.get(re.sub(r" (intl|international)$", "", fold(city)))
        if not code:
            unknown.add(city)
            continue
        st = cells[3] if len(cells) > 3 else ""
        days[cur].append([t, no, code] + ([st] if st and st.lower() != "on time" else []))
    if unknown:
        print(f"{kind}: skipped unknown cities {sorted(unknown)}", file=sys.stderr)
    return days

arr, dep = scrape("arrivals"), scrape("departures")
dates = sorted(set(arr) | set(dep))
if not dates or not any(arr.values()):
    sys.exit("no flights parsed, leaving board.js as it is")
board = {d: {"arrivals": sorted(arr.get(d, [])), "departures": sorted(dep.get(d, []))} for d in dates}
out = ROOT / "assets" / "board.js"
body = "/* Written by tools/update_board.py from BIA's own arrivals and departures pages. Do not edit. */\nwindow.BIA_BOARD = " + json.dumps({"days": board}, separators=(",", ":")) + ";\n"
if out.exists() and out.read_text() == body:
    print("board unchanged", dates)
else:
    out.write_text(body)
    print("board updated", {d: (len(v["arrivals"]), len(v["departures"])) for d, v in board.items()})
