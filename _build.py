#!/usr/bin/env python3
"""Static builder for the Flamingo Airport concept.

Source pages live in _src/pages/<url-path>.html (index.html = home, foo/bar.html -> /foo/bar/).
Each page starts with an HTML comment holding `key: value` lines:

  title:  <title> text (required)
  desc:   meta description
  group:  flights | getting | about   (sets the section tabs under the hero; omit for none)
  crumb:  Parent label|parent/path/   (breadcrumb above the h1; omit on top-level pages)
  h1:     page headline (omit together with `hero: custom` to write your own hero)
  sub:    one line under the h1
  photo:  image file in assets/img/ shown in the page hero (optional)
  hero:   custom   (page writes its own hero, e.g. the home page)
  scripts: data,app   (which assets/*.js to load, in order; default none)

In the body use {{root}} before every internal link or asset path, e.g. {{root}}flight-information/arrivals/
and {{root}}assets/img/reef.webp. The builder swaps it for the right ../ depth so the site works
under any sub-path (GitHub Pages project URL included).

Run:  python3 _build.py      (writes index.html files next to _src, i.e. into this folder)
"""
import pathlib, re, sys, html, hashlib

CUR = ' aria-current="page"'

ROOT = pathlib.Path(__file__).parent
SRC = ROOT / "_src" / "pages"

GROUPS = {
    "flights": ("Flights", [
        ("Arrivals", "flight-information/arrivals/"),
        ("Departures", "flight-information/departures/"),
        ("Before you fly", "flight-information/information-before-departure/"),
        ("Baggage rules", "baggage-rules/"),
        ("Weekly schedule", "flight-information/flight-schedule/"),
        ("Destinations", "destinations/"),
    ]),
    "getting": ("Getting here", [
        ("How to find us", "to-and-from-the-airport/"),
        ("Parking", "to-and-from-the-airport/parking/"),
        ("Car rental", "to-and-from-the-airport/car-rental/"),
    ]),
    "about": ("About", [
        ("About BIA", "about/"),
        ("About Bonaire", "about/about-bonaire/"),
        ("Airport and history", "about/airport-information/"),
        ("Organization", "about/airport-information/organization/"),
        ("Safety and security", "about/safety-and-security/"),
        ("News", "news/"),
        ("Contact", "about/contact-information/"),
    ]),
}
FOOT_LEGAL = [
    ("Documents and tariffs", "documents-tariffs/"),
    ("Procurement policy", "about/procurement-policy/"),
    ("BIA badge application", "application-bia-badge/"),
    ("Report a hazard", "hazard-reporting-form/"),
    ("Disclaimer", "disclaimer/"),
    ("Cookies", "cookie-information/"),
]


def parse(path):
    text = path.read_text()
    m = re.match(r"\s*<!--(.*?)-->\s*", text, re.S)
    if not m:
        sys.exit(f"{path}: missing front matter comment")
    meta = {}
    for line in m.group(1).strip().splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            meta[k.strip()] = v.strip()
    if "title" not in meta:
        sys.exit(f"{path}: missing title")
    return meta, text[m.end():]


def url_of(path):
    rel = path.relative_to(SRC).with_suffix("")
    parts = rel.parts
    if parts[-1] == "index":
        parts = parts[:-1]
    return "/".join(parts) + ("/" if parts else "")


def nav(root, current):
    items = []
    for key, (label, links) in GROUPS.items():
        active = any(current.startswith(p) for _, p in links) or (key == "about" and current.startswith("history"))
        sub = "".join(f'<a href="{root}{p}"{CUR if current == p else ""}>{l}</a>' for l, p in links)
        items.append(
            f'<div class="nav__group{" is-active" if active else ""}">'
            f'<button class="nav__btn" aria-expanded="false">{label}<i class="ph ph-caret-down" aria-hidden="true"></i></button>'
            f'<div class="nav__menu">{sub}</div></div>'
        )
    return "".join(items)


def mobile_menu(root):
    out = []
    for key, (label, links) in GROUPS.items():
        out.append(f'<div class="mnav__group"><p class="mnav__h">{label}</p>' + "".join(f'<a href="{root}{p}">{l}</a>' for l, p in links) + "</div>")
    return "".join(out)


def tabs(root, group, current):
    if group not in GROUPS:
        return ""
    label, links = GROUPS[group]
    a = "".join(f'<a href="{root}{p}"{CUR if current == p else ""}>{l}</a>' for l, p in links)
    return f'<nav class="tabs" aria-label="{label}"><div class="container tabs__inner">{a}</div></nav>'


def hero(root, meta):
    if meta.get("hero") == "custom":
        return ""
    crumb = ""
    if meta.get("crumb"):
        lab, href = meta["crumb"].split("|")
        crumb = f'<p class="crumb"><a href="{root}">Home</a><i class="ph ph-caret-right" aria-hidden="true"></i><a href="{root}{href}">{lab}</a></p>'
    else:
        crumb = f'<p class="crumb"><a href="{root}">Home</a></p>'
    sub = f'<p class="phero__sub">{meta["sub"]}</p>' if meta.get("sub") else ""
    photo = ""
    cls = "phero"
    if meta.get("photo"):
        cls += " phero--photo"
        photo = f'<figure class="phero__photo"><img src="{root}assets/img/{meta["photo"]}" alt="" fetchpriority="high"></figure>'
    return (f'<header class="{cls}"><div class="container phero__inner"><div class="phero__copy">{crumb}'
            f'<h1>{meta.get("h1", meta["title"])}</h1>{sub}</div>{photo}</div></header>')


def footer(root):
    cols = []
    for key, (label, links) in GROUPS.items():
        cols.append(f'<div><h3>{label}</h3>' + "".join(f'<a href="{root}{p}">{l}</a>' for l, p in links) + "</div>")
    legal = "".join(f'<a href="{root}{p}">{l}</a>' for l, p in FOOT_LEGAL)
    return f'''<footer class="foot">
  <div class="container foot-top">
    <div class="foot__id">
      <img src="{root}assets/img/bia-logo.png" alt="Bonaire International Airport" width="150" height="48" class="foot__logo">
      <p>Plasa Medardo SV Thielman 1<br>Kralendijk, Bonaire</p>
      <a href="tel:+5997175600" class="mono">+599 717 5600</a>
      <a href="mailto:info@bonaire-airport.com">info@bonaire-airport.com</a>
    </div>
    {"".join(cols)}
  </div>
  <div class="container foot-legal">{legal}</div>
  <p class="foot__mock container">Concept by Salty Code Studio for Bonaire International Airport N.V. Not the official site.</p>
</footer>'''


LAYOUT = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#084B95">
<link rel="icon" href="{root}assets/img/favicon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{root}assets/style.css">
<link rel="stylesheet" href="{root}assets/pages-travel.css">
<link rel="stylesheet" href="{root}assets/pages-about.css">
<script src="https://unpkg.com/@phosphor-icons/web@2.1.1" defer></script>
</head>
<body class="{bodycls}">
<a class="skip" href="#main">Skip to content</a>
<header class="nav{navcls}" id="top">
  <a class="nav__brand" href="{root}" aria-label="Bonaire International Airport home">
    <img src="{root}assets/img/bia-logo.png" alt="Bonaire International Airport" width="150" height="48">
  </a>
  <nav class="nav__links" aria-label="Main">{nav}</nav>
  <a class="nav__clock" href="{root}flight-information/arrivals/" aria-label="Bonaire time, see arrivals">
    <span class="mono" data-clock>--:--</span><span class="nav__clock-label">Bonaire</span>
  </a>
  <details class="mnav">
    <summary aria-label="Menu"><i class="ph ph-list" aria-hidden="true"></i></summary>
    <div class="mnav__panel">{mnav}</div>
  </details>
</header>
<main id="main">
{hero}
{tabs}
{body}
</main>
{footer}
<script src="{root}assets/site.js"></script>
{scripts}
</body>
</html>
"""


VER = hashlib.md5(b"".join(p.read_bytes() for p in sorted((ROOT / "assets").glob("*.[cj]s*")))).hexdigest()[:8]


def build():
    pages = sorted(SRC.rglob("*.html"))
    seen = []
    for path in pages:
        if path.name.startswith("_"):
            continue
        meta, body = parse(path)
        url = url_of(path)
        depth = url.count("/")
        root = "../" * depth or "./"
        custom = meta.get("hero") == "custom"
        names = [x.strip() for x in meta.get("scripts", "").split(",") if x.strip()]
        if "data" in names and "board" not in names:
            names.insert(names.index("data") + 1, "board")
        scripts = "".join(f'<script src="{root}assets/{n}.js"></script>' for n in names)
        out = LAYOUT.format(
            title=html.escape(meta["title"]), desc=html.escape(meta.get("desc", "")), root=root,
            bodycls=meta.get("body", "") + (" has-photo-hero" if custom else ""),
            navcls=" nav--over" if custom else "",
            nav=nav(root, url), mnav=mobile_menu(root), hero=hero(root, meta), tabs=tabs(root, meta.get("group"), url),
            body=body.strip(), footer=footer(root), scripts=scripts,
        ).replace("{{root}}", root)
        out = re.sub(r'(assets/[\w.-]+\.(?:css|js))"', lambda m: f'{m.group(1)}?v={VER}"', out)
        dest = ROOT / url / "index.html"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(out)
        seen.append(url or "/")
    # check internal links point at built pages
    built = {u.rstrip("/") for u in seen} | {""}
    bad = []
    for path in pages:
        if path.name.startswith("_"):
            continue
        _, body = parse(path)
        for href in re.findall(r'href="\{\{root\}\}([^"#?]*)', body):
            if href.startswith("assets/"):
                if not (ROOT / href).exists():
                    bad.append((path.name, href))
            elif href.rstrip("/") not in built:
                bad.append((str(path.relative_to(SRC)), href))
    for k, (l, links) in GROUPS.items():
        for _, p in links:
            if p.rstrip("/") not in built:
                bad.append(("nav", p))
    for _, p in FOOT_LEGAL:
        if p.rstrip("/") not in built:
            bad.append(("footer", p))
    print(f"built {len(seen)} pages")
    if bad:
        print("missing link targets:")
        for b in sorted(set(bad)):
            print("  ", *b)


if __name__ == "__main__":
    build()
