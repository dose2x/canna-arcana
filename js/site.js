// Canna Arcana website. Uses the app's own card art (app/js/art.js).
// No network calls, no trackers.
(() => {
"use strict";

// ---- Links. Fill these in once the GitHub repository exists; null shows "coming soon". ----
const LINKS = {
  github:  null,
  app:     "app/", // the app lives in app/ of this same repository
  issues:  null,
  license: null,
  coffee:  "https://buymeacoffee.com/zephyrdynamics",
};

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const A = window.SVArt;
document.documentElement.classList.remove("no-js");

let toastEl, toastT;
function toast(msg) {
  if (!toastEl) { toastEl = Object.assign(document.createElement("div"), { className: "toast" }); toastEl.setAttribute("role", "status"); document.body.append(toastEl); }
  toastEl.textContent = msg; toastEl.classList.add("on");
  clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("on"), 3200);
}

const SOON = { github: "The GitHub page is on its way. Check back soon.", issues: "Issue reports open with the GitHub page.", license: "The license will live in the GitHub repository." };
for (const a of $$("[data-link]")) {
  const key = a.dataset.link, url = LINKS[key];
  if (url) { a.href = url; if (/^https?:/.test(url)) { a.target = "_blank"; a.rel = "noopener"; } continue; }
  a.href = "#"; a.setAttribute("aria-disabled", "true");
  a.addEventListener("click", e => { e.preventDefault(); toast(SOON[key] || "Coming soon."); });
}
if (LINKS.github) for (const el of $$("[data-clone]")) el.textContent = `git clone ${LINKS.github.replace(/\/$/, "")}.git`;
for (const el of $$("[data-year]")) el.textContent = new Date().getFullYear();

if (A) {
  for (const el of $$("[data-seal]")) el.innerHTML = A.seal(30);
  for (const el of $$("[data-glyph]")) el.outerHTML = A.glyph({ lean: el.dataset.glyph }, 20);
  for (const el of $$("[data-glyph-lg]")) el.outerHTML = A.glyph({ lean: el.dataset.glyphLg }, 56);
  for (const el of $$("[data-guide-card]")) el.innerHTML = A.pack({ id: "wc", name: "Wedding Cake", lean: "Hybrid", flowerDays: 63, qty: 4, parents: 2, label: "The Wedding Cake card: a hybrid leaf, nine moons, four seeds and two stars" });

  const rows = [
    ["Wedding Cake", "Sample Seed Co.", "Hybrid", "56–63 days", 4],
    ["Gelato 41", "Sample Seed Co.", "Hybrid", "56–63 days", 1],
    ["Sour Diesel", "Example Farms", "Sativa", "70–77 days", 2],
    ["Granddaddy Purple", "Example Farms", "Indica", "56–70 days", 5],
    ["Durban Poison Auto", "Example Farms", "Sativa", "10–11 wks seed to harvest", 5],
  ];
  const tb = $("#ledger tbody");
  if (tb) tb.innerHTML = rows.map(([n, b, l, fl, q]) => `<tr><td class="nm"><b>${n}</b><span>${b}</span></td><td><span class="lean">${A.glyph({ lean: l }, 18)}${l}</span></td><td class="hide-sm">${fl}</td><td class="num${q === 1 ? " last" : ""}">${q}</td></tr>`).join("");
}

// ---- the plate: a real card with its parts labeled ----
// Card geometry comes from art.js: a 560 x 300 card, halo centred at (280, 150) with radius 90.
const plate = $("#plate"), key = $("#key");
if (plate && A) {
  const W = 560, H = 300, cx = 280, cy = 150, hr = 90;
  const f = { name: $("#tName"), weeks: $("#tWeeks"), qty: $("#tQty"), par: $("#tPar"), auto: $("#tAuto") }, leanG = $("#tLean");
  let lean = "Hybrid";
  const clamp = (el) => Math.max(+el.min, Math.min(+el.max, Math.round(+el.value || 0)));
  const narrow = matchMedia("(max-width: 720px)");
  const esc = t => String(t).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));

  // where each part sits on the card, matching art.js
  const moonAt = (weeks) => {
    const i = Math.floor((weeks - 1) * .25), t = Math.PI * (1.08 + .84 * (weeks === 1 ? .5 : i / (weeks - 1)));
    return [cx + Math.cos(t) * (hr + 26), cy + Math.sin(t) * (hr + 26) + hr * .55];
  };
  const label = (i, x, y, ax, ay, val, txt, top) => {
    const ly = top ? -22 : 326, vy = top ? -54 : 352, ty = top ? -34 : 372;
    return `<g class="ann" style="--i:${i}">
      <path class="ann-line" d="M${x} ${ly}L${ax.toFixed(1)} ${ay.toFixed(1)}"/>
      <circle class="ann-dot" cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="2.6"/>
      <g class="ann-t"><text class="ann-val" x="${x}" y="${vy}" text-anchor="middle">${esc(val)}</text>
      <text class="ann-txt" x="${x}" y="${ty}" text-anchor="middle">${esc(txt)}</text></g></g>`;
  };

  function draw(intro) {
    const weeks = clamp(f.weeks), qty = clamp(f.qty), par = clamp(f.par), auto = f.auto.checked;
    const name = f.name.value.trim() || "Mystery Freebie";
    const card = A.pack({ id: "demo", name, lean, flowerDays: weeks * 7, s2h: auto, qty, last: qty === 1, parents: par,
      label: `${name}: ${lean || "unknown lean"}, ${weeks} weeks, ${qty} seeds left, ${par} parents` });

    const parts = [
      { val: weeks ? `${weeks} moon${weeks === 1 ? "" : "s"}` : "No moons", txt: !weeks ? "flower time unknown" : auto ? "hollow: seed to harvest" : "one per week of flower",
        at: weeks ? moonAt(weeks) : [cx - 40, cy - hr], x: 150, top: true },
      { val: `${par} star${par === 1 ? "" : "s"}`, txt: "one per parent", at: par ? [W - 52, H * .3 - 6] : [W - 52, H * .3], x: 470, top: true },
      { val: `${qty} seed${qty === 1 ? "" : "s"}`, txt: qty === 1 ? "the last one, ringed" : qty ? "left in the pack" : "the pack is empty",
        at: [46, H * .3 + Math.floor(Math.max(0, qty - 1) / 4) * 24 + 8], x: 80, top: false },
      { val: lean ? `${lean} leaf` : "Gold seed", txt: lean ? "its shape is the lean" : "the lean is unknown", at: [cx + 34, cy + 16], x: 440, top: false },
    ];
    const ann = parts.map((p, i) => label(i, p.x, 0, p.at[0], p.at[1], p.val, p.txt, p.top)).join("");
    const vb = narrow.matches ? `0 0 ${W} ${H}` : `-30 -82 620 474`;
    plate.innerHTML = `<svg viewBox="${vb}" class="${intro ? "intro" : ""}" role="img" aria-label="${esc(name)} card">${card.replace("<svg ", `<svg x="0" y="0" width="${W}" height="${H}" `)}${ann}</svg>`;
    key.innerHTML = parts.map(p => `<li><b>${esc(p.val)}</b>${esc(p.txt)}</li>`).join("");
  }

  $("#tune").addEventListener("submit", e => e.preventDefault());
  for (const el of Object.values(f)) el.addEventListener(el.type === "checkbox" ? "change" : "input", () => draw(false));
  leanG.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; lean = b.dataset.v; for (const x of leanG.children) x.setAttribute("aria-pressed", x === b); draw(false); });
  narrow.addEventListener?.("change", () => draw(false));
  draw(true);
}

// ---- grow-log demo ----
const out = $("#stepOut");
for (const b of $$("[data-step]")) b.addEventListener("click", () => { out.value = out.textContent = Math.max(0, Math.min(99, +out.textContent + +b.dataset.step)); });
for (const g of $$(".dots[data-rate]")) {
  g.innerHTML = [1, 2, 3, 4, 5].map(n => `<button type="button" aria-label="${n} of 5" aria-pressed="${n === +g.dataset.rate}" class="${n <= +g.dataset.rate ? "on" : ""}">${n}</button>`).join("");
  g.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const v = +b.textContent; for (const x of g.children) { x.classList.toggle("on", +x.textContent <= v); x.setAttribute("aria-pressed", x === b); } });
}
for (const seg of $$(".seg[data-single]")) seg.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; for (const x of seg.children) x.setAttribute("aria-pressed", x === b); });

// ---- pedigree wires ----
function wires() {
  const ped = $("#ped"); if (!ped) return;
  const svg = $(".wires", ped), box = ped.getBoundingClientRect(), node = k => $(`[data-k="${k}"]`, ped);
  const links = [["icc", "wc"], ["icc", "g33"], ["wc", "tk"], ["wc", "am"], ["g33", "ss"], ["g33", "tm"]];
  svg.innerHTML = links.map(([c, p]) => {
    const a = node(c)?.getBoundingClientRect(), b = node(p)?.getBoundingClientRect();
    if (!a || !b || !b.width) return "";
    const x1 = a.right - box.left, y1 = a.top + a.height / 2 - box.top, x2 = b.left - box.left, y2 = b.top + b.height / 2 - box.top, m = (x1 + x2) / 2;
    return `<path d="M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}"/>`;
  }).join("");
}
wires(); addEventListener("resize", wires); document.fonts?.ready.then(wires);

// ---- guide: highlight the section in view ----
const toc = $$(".toc a");
if (toc.length && "IntersectionObserver" in window) {
  const map = new Map(toc.map(a => [a.getAttribute("href").slice(1), a]));
  const spy = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { toc.forEach(a => a.classList.remove("on")); map.get(e.target.id)?.classList.add("on"); } }), { rootMargin: "-20% 0px -70% 0px" });
  for (const id of map.keys()) { const sec = document.getElementById(id); if (sec) spy.observe(sec); }
}

// ---- copy ----
for (const b of $$("[data-copy]")) b.addEventListener("click", async () => {
  const text = $("#" + b.dataset.copy).textContent.split("\n").filter(l => !l.startsWith("#")).join("\n").trim();
  try { await navigator.clipboard.writeText(text); b.textContent = "Copied"; } catch { b.textContent = "Select and copy"; }
  setTimeout(() => (b.textContent = "Copy"), 1800);
});
})();
