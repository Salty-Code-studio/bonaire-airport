/* Runs on every page: Bonaire clock, nav state, dropdowns, reveal on scroll. */
(() => {
  const pinned = new URLSearchParams(location.search).get("t");
  const pinStart = Date.now();
  window.bonMins = function () {
    if (pinned && /^\d{1,2}:\d{2}$/.test(pinned)) {
      const [h, m] = pinned.split(":").map(Number);
      return h * 60 + m + (Date.now() - pinStart) / 60000;
    }
    const d = new Date(Date.now() - 4 * 3600e3);
    return d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60;
  };
  window.bonFmt = (m) => {
    m = ((Math.round(m) % 1440) + 1440) % 1440;
    return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  };
  /* keep ?t= on internal links so a pinned demo clock survives navigation */
  if (pinned) document.querySelectorAll('a[href]:not([href^="http"]):not([href^="mailto"]):not([href^="tel"]):not([href^="#"])').forEach((a) => {
    const [base, hash] = a.getAttribute("href").split("#");
    a.setAttribute("href", base + (base.includes("?") ? "&" : "?") + "t=" + pinned + (hash ? "#" + hash : ""));
  });

  const tick = () => document.querySelectorAll("[data-clock]").forEach((el) => (el.textContent = bonFmt(bonMins())));
  tick(); setInterval(tick, 5000);

  /* nav: transparent over photo heroes, solid elsewhere */
  const nav = document.querySelector(".nav");
  const heroCopy = document.querySelector(".hero__copy");
  if (nav && heroCopy) {
    new IntersectionObserver(([e]) => nav.classList.toggle("is-solid", !e.isIntersecting), { rootMargin: "-64px 0px 0px 0px" }).observe(heroCopy);
  } else if (nav) nav.classList.add("is-solid");

  /* dropdowns: hover on desktop, click/keyboard everywhere */
  document.querySelectorAll(".nav__group").forEach((g) => {
    const b = g.querySelector(".nav__btn");
    b.addEventListener("click", () => {
      const open = b.getAttribute("aria-expanded") !== "true";
      document.querySelectorAll(".nav__btn").forEach((x) => x.setAttribute("aria-expanded", "false"));
      b.setAttribute("aria-expanded", String(open));
    });
  });
  document.addEventListener("click", (e) => { if (!e.target.closest(".nav__group")) document.querySelectorAll(".nav__btn").forEach((x) => x.setAttribute("aria-expanded", "false")); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") document.querySelectorAll(".nav__btn").forEach((x) => x.setAttribute("aria-expanded", "false")); });

  /* keep the active tab in view on phones */
  const cur = document.querySelector('.tabs [aria-current="page"]');
  if (cur) { const bar = cur.parentElement; const left = cur.offsetLeft - 16; if (left + cur.offsetWidth > bar.clientWidth) bar.scrollLeft = left; }

  /* reveal */
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.1 });
    document.querySelectorAll("[data-reveal], main section .h2").forEach((n) => { n.classList.add("reveal"); io.observe(n); });
  }
})();
