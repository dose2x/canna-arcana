(() => {
"use strict";
const { db, toCsv, readFile, download, SAMPLE } = window.SVStore;
const Art = window.SVArt;
const TRAITS = [
  ["type", "Seed type", "Photo, Auto or Regular"],
  ["dominance", "Indica / sativa", "e.g. Indica-dominant hybrid (70/30)"],
  ["flower", "Flower time", "e.g. 56-63 days"],
  ["lineage", "Lineage", "Parent x Parent"],
  ["thc", "THC", "e.g. 22-28%"],
  ["cbd", "CBD", "e.g. under 1%"],
  ["yield", "Yield", "e.g. High, 450-550 g/m² indoor"],
  ["height", "Height", "e.g. Medium, 80-120 cm"],
  ["stretch", "Stretch", "Low, Medium or High"],
  ["difficulty", "Difficulty", "Easy, Medium or Hard"],
  ["terpenes", "Terpenes", "comma separated", true],
  ["flavors", "Smell & taste", "comma separated", true],
  ["effects", "Effects", "comma separated", true],
  ["resistance", "Resistance", "mold, pests and so on"],
  ["tips", "Grow tips", "training, feeding and so on"],
  ["description", "Description", "anything else"],
];
const AXIS = [42, 105]; // shared flower-window scale: 6 to 15 weeks, in days
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { return null; } };
const safeUrl = window.SVStore.safeUrl;
const XSVG = '<svg viewBox="0 0 14 14"><path d="M2 2l10 10M12 2 2 12"/></svg>';
const EXT = '<svg class="ext" viewBox="0 0 10 10" aria-hidden="true"><path d="M4 1.5H1.5v7h7V6M6 1.5h2.5V4M8.5 1.5 4.5 5.5"/></svg>';

let seeds = [], loaded = false, popped = false;
const saved = store("sv-ui") || {};
const ui = { famPick: null, bloodOpen: new Set(), q: "", breeder: "", view: location.hash === "#family" ? "family" : "all", sort: saved.sort || "name", dir: saved.dir || 1, type: "All", lean: "All", facet: new Set(), facetsOpen: false };
let openId = null, editKey = null, delArmed = false;

// ---------- derived values ----------
const has = v => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length);
// Counts and ratings are written into the page, so only a real finite number passes.
const num = v => typeof v === "number" && Number.isFinite(v) ? v : null;
const val = (s, k) => has(s.my?.[k]) ? s.my[k] : s.web?.[k];
const srcOf = (s, k) => {
  if (has(s.my?.[k])) return { tier: "mine" };
  if (!has(s.web?.[k])) return null;
  const src = (s.sources || [])[s.webSrc?.[k]];
  return src ? { tier: src.tier === "breeder" ? "breeder" : "web", url: safeUrl(src.url), label: src.label } : { tier: "web" };
};
const list = v => Array.isArray(v) ? v : (v ? String(v).split(/\s*,\s*/).filter(Boolean) : []);
function flowerRange(t) {
  if (!t) return null; t = String(t).toLowerCase();
  const n = (t.match(/\d+(\.\d+)?/g) || []).map(Number).slice(0, 2); if (!n.length) return null;
  const weeks = /week|\bw\b/.test(t) || Math.max(...n) <= 20;
  const r = n.map(x => Math.round(weeks ? x * 7 : x));
  return { lo: Math.min(...r), hi: Math.max(...r), s2h: /seed|sprout|harvest/.test(t) };
}
const flowerDays = t => { const r = flowerRange(t); return r ? Math.round((r.lo + r.hi) / 2) : null; };
function domClass(t) {
  if (!t) return null; t = String(t).toLowerCase();
  if (/sativa[- ]?(dom|lean)|mostly sativa|pure sativa|^sativa|\bsativa$/.test(t) && !/indica[- ]?(dom|lean)/.test(t)) return "Sativa";
  if (/indica[- ]?(dom|lean)|mostly indica|pure indica|^indica|\bindica$/.test(t)) return "Indica";
  return "Hybrid";
}
const thcMax = t => { const n = (String(t || "").match(/\d+(\.\d+)?/g) || []).map(Number).filter(x => x <= 40); return n.length ? Math.max(...n) : null; };
const levelNum = t => { t = String(t || "").toLowerCase(); if (!t) return null; if (/very high|xl|huge|heavy/.test(t)) return 4; if (/high/.test(t)) return 3; if (/med|average|moderate/.test(t)) return 2; if (/low|small/.test(t)) return 1; return null; };
const diffNum = t => { t = String(t || "").toLowerCase(); if (!t) return null; if (/easy|beginner/.test(t)) return 1; if (/hard|difficult|advanced|expert/.test(t)) return 3; if (/mod|med|intermediate/.test(t)) return 2; return null; };
const known = s => TRAITS.filter(([k]) => k !== "description" && has(val(s, k))).length;
const thin = s => known(s) < 5;
const isLow = s => typeof s.qty === "number" && s.qty <= 1;
const isRegrow = s => /^y/i.test(s.regrow || "");
const photosUrl = s => "https://www.google.com/search?tbm=isch&q=" + encodeURIComponent(`${s.name} ${s.breeder || ""} cannabis strain bud`);
const plural = (n, a, b) => `${n.toLocaleString()} ${n === 1 ? a : (b || a + "s")}`;
const typeOf = s => { const t = val(s, "type"); return ["Photo", "Auto", "Regular"].includes(t) ? t : null; };
const look4 = s => ({ lean: domClass(val(s, "dominance")), type: typeOf(s), last: isLow(s) });
const LEANS = { Indica: "Indica", Sativa: "Sativa", Hybrid: "Hybrid" };
const leanTag = dom => dom ? `<span class="lean">${Art.glyph({ lean: dom, type: "none" }, 14)}${dom}</span>` : `<span class="dim">–</span>`;

function sortKey(s, k) {
  switch (k) {
    case "name": return s.name?.toLowerCase();
    case "breeder": return (s.breeder || "~").toLowerCase() + " " + s.name.toLowerCase();
    case "qty": return s.qty;
    case "flowerDays": return flowerDays(val(s, "flower"));
    case "thcMax": return thcMax(val(s, "thc"));
    case "yield": return levelNum(val(s, "yield"));
    case "difficulty": return diffNum(val(s, "difficulty"));
    default: return s[k];
  }
}

// ---------- filtering ----------
const haystack = s => [s.name, s.breeder, s.notes, s.starts, ...TRAITS.map(([k]) => list(val(s, k)).join(" "))].join(" ").toLowerCase();
function passes(s, skip) {
  const words = ui.q.toLowerCase().split(/\s+/).filter(Boolean);
  if (skip !== "breeder" && ui.breeder && s.breeder !== ui.breeder) return false;
  if (skip !== "view") { if (ui.view === "low" && !isLow(s)) return false; if (ui.view === "regrow" && !isRegrow(s)) return false; if (ui.view === "thin" && !thin(s)) return false; }
  if (skip !== "type" && ui.type !== "All" && (val(s, "type") || "Unknown") !== ui.type) return false;
  if (skip !== "lean" && ui.lean !== "All" && domClass(val(s, "dominance")) !== ui.lean) return false;
  if (ui.facet.size) { const all = [...list(val(s, "effects")), ...list(val(s, "flavors")), ...list(val(s, "terpenes"))].map(x => x.toLowerCase()); for (const f of ui.facet) if (!all.includes(f)) return false; }
  if (words.length) { const h = haystack(s); for (const w of words) if (!h.includes(w)) return false; }
  return true;
}
function sorted(arr) {
  const k = ui.sort, d = ui.dir;
  return [...arr].sort((a, b) => { const x = sortKey(a, k), y = sortKey(b, k); if (x == null && y == null) return a.name.localeCompare(b.name); if (x == null) return 1; if (y == null) return -1; return (x < y ? -1 : x > y ? 1 : a.name.localeCompare(b.name)) * d; });
}
const filtered = () => sorted(seeds.filter(s => passes(s)));
const anyFilter = () => ui.q || ui.breeder || ui.view !== "all" || ui.type !== "All" || ui.lean !== "All" || ui.facet.size;

// ---------- render ----------
function renderSide() {
  const views = [["all", "All strains", seeds.length], ["low", "Down to one seed", seeds.filter(isLow).length, "low"], ["regrow", "Marked to regrow", seeds.filter(isRegrow).length], ["thin", "Needs more info", seeds.filter(thin).length], ["family", "Family tree", (buildIndex(), seeds.filter(hasLineage).length), "tree"]];
  const icon = m => m === "tree" ? '<svg class="ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="1.5" y="6" width="4" height="4"/><rect x="10.5" y="1.5" width="4" height="4"/><rect x="10.5" y="10.5" width="4" height="4"/><path d="M5.5 8h2.5M8 3.5v9M8 3.5h2.5M8 12.5h2.5"/></svg>'
    : m === "low" ? '<svg class="ic" viewBox="0 0 16 16"><rect x="4" y="4" width="8" height="8" transform="rotate(45 8 8)" fill="#ff4632" stroke="currentColor" stroke-width="1.6"/></svg>'
    : '<svg class="ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="8" cy="8" r="5.5"/></svg>';
  $("#views").innerHTML = views.map(([id, label, n, mark]) => `<button data-view="${id}" aria-current="${ui.view === id}">${icon(mark)}<span>${label}</span><span class="n">${n}</span></button>`).join("");
  const bc = new Map(); for (const s of seeds) if (s.breeder) bc.set(s.breeder, (bc.get(s.breeder) || 0) + 1);
  const bs = [...bc.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  $("#breeders").innerHTML = bs.length ? `<button data-breeder="" aria-current="${!ui.breeder}"><span>Every breeder</span><span class="n">${bs.length}</span></button>` + bs.map(([b, n]) => `<button data-breeder="${esc(b)}" aria-current="${ui.breeder === b}" title="${esc(b)}"><span>${esc(b)}</span><span class="n">${n}</span></button>`).join("")
    : `<p class="dim" style="font-size:13px;margin:0 4px">Breeders appear here as you add packs.</p>`;
  $("#sampleBtn").hidden = seeds.length > 0;
  $("#eraseBtn").hidden = !seeds.length;
}
function renderHead(rows) {
  const low = seeds.filter(isLow);
  const viewName = { all: loaded && !seeds.length ? "Seed Vault" : "All strains", low: "Down to one seed", regrow: "Marked to regrow", thin: "Needs more info", family: "Family tree" }[ui.view];
  $("#title").textContent = ui.breeder ? ui.breeder : viewName;
  document.title = ui.breeder || ui.view !== "all" ? `${$("#title").textContent} · Seed Vault` : "Seed Vault";
  if (!loaded) return;
  if (!seeds.length) { $("#finding").textContent = "A seed inventory for home growers. Count your packs, log your grows, see how your strains are related."; return; }
  $("#finding").innerHTML = low.length
    ? `<span class="mark" aria-hidden="true"></span><b>${plural(low.length, "strain")} ${low.length === 1 ? "is" : "are"} down to the last seed</b>, out of ${plural(seeds.length, "strain")} in the vault.${ui.view !== "low" ? '<button class="linkact" data-view="low">Show them</button>' : '<button class="linkact" data-view="all">Back to all strains</button>'}`
    : `Every strain has at least two seeds left, across ${plural(seeds.length, "strain")}.`;
  const seedsN = rows.reduce((a, s) => a + (num(s.qty) || 0), 0), br = new Set(rows.map(s => s.breeder).filter(Boolean)).size, lowN = rows.filter(isLow).length;
  const counted = rows.filter(s => typeof s.qty === "number").length, zero = rows.filter(s => s.qty === 0).length;
  const byBreeder = new Map(); for (const s of rows) if (s.breeder) byBreeder.set(s.breeder, (byBreeder.get(s.breeder) || 0) + 1);
  const topB = [...byBreeder.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  $("#kpis").innerHTML = `
    <div class="kpi"><span>Strains</span><b class="num">${rows.length}</b><small>${anyFilter() ? `of ${seeds.length} total` : `${seeds.filter(s => s.qty == null).length} with no count yet`}</small></div>
    <div class="kpi"><span>Seeds in stock</span><b class="num">${seedsN}</b><small>${counted ? `about ${Math.round(seedsN / counted)} per strain` : "none counted yet"}</small></div>
    <div class="kpi"><span>Breeders</span><b class="num">${br}</b><small title="${esc(topB?.[0] || "")}">${topB && br > 1 ? `${topB[1]} from ${esc(topB[0])}, the most` : "&nbsp;"}</small></div>
    <div class="kpi"><span>Down to one seed</span><b class="num">${lowN ? '<i class="mark" aria-hidden="true"></i>' : ""}${lowN}</b><small>${lowN ? (zero ? `${zero} already at zero` : "one seed each") : "none running low"}</small></div>`;
}
function renderMap(rows) {
  const host = $("#map"); if (!host) return;
  const width = Math.max(280, Math.round(host.getBoundingClientRect().width || 900));
  const inView = new Set(rows.map(s => s.id));
  // The map shows the whole vault in the current sort; strains outside the filter fade.
  const items = sorted(seeds).map(s => {
    const l = look4(s), q = num(s.qty);
    const cap = `<b>${esc(s.name)}</b> · ${esc(s.breeder || "breeder unknown")} · ${q == null ? "no count" : plural(q, "seed")}${l.lean ? " · " + l.lean : ""}${l.type ? " · " + l.type : ""}`;
    return { id: s.id, idAttr: esc(s.id), capAttr: esc(cap), qty: q, ...l, off: !inView.has(s.id) };
  });
  const counts = { Photo: 0, Auto: 0, Regular: 0 }; for (const s of seeds) { const t = typeOf(s); if (t) counts[t]++; }
  const label = `${plural(seeds.length, "strain")}: ${counts.Photo} photoperiod, ${counts.Auto} autoflower, ${counts.Regular} regular. ${rows.length < seeds.length ? `${rows.length} match the filters.` : ""}`;
  const m = Art.map(items, width, { pop: !popped && !matchMedia("(prefers-reduced-motion: reduce)").matches, label });
  host.innerHTML = m.svg; popped = true;
  host.dataset.w = width;
}
function renderLegend() {
  const g = (lean, type, last) => Art.glyph({ lean, type, last }, 16, "#ffffff");
  const o = lean => Art.glyph({ lean, type: "none" }, 16, "#ffffff");
  $("#legend").innerHTML = [
    [o("Indica"), "Indica"], [o("Sativa"), "Sativa"], [o("Hybrid"), "Hybrid"], [o(null), "Lean unknown"],
    [g("Indica", "Photo"), "Photoperiod"], [g("Indica", "Auto"), "Autoflower"], [g("Indica", "Regular"), "Regular"], [g("Indica", null), "Type unknown"],
    [g("Indica", "Auto", true), "Last seed"],
  ].map(([s, t]) => `<span>${s}${t}</span>`).join("") + `<span>Bigger shape, more seeds</span>`;
}
function renderTabs() {
  const base = seeds.filter(s => passes(s, "type"));
  const n = t => t === "All" ? base.length : base.filter(s => (val(s, "type") || "Unknown") === t).length;
  const tabs = ["All", "Photo", "Auto", "Regular", "Unknown"].filter(t => t === "All" || n(t) > 0 || ui.type === t);
  const label = { All: "All types", Photo: "Photoperiod", Auto: "Autoflower", Regular: "Regular", Unknown: "Type unknown" };
  $("#tabs").innerHTML = tabs.map(t => `<button role="tab" data-type="${t}" aria-selected="${ui.type === t}">${t !== "All" ? `<i class="sw" style="background:${Art.typeColour(t === "Unknown" ? null : t)}"></i>` : ""}${label[t]}<span class="n">${n(t)}</span></button>`).join("");
  const lb = seeds.filter(s => passes(s, "lean"));
  $("#lean").innerHTML = ["All", "Indica", "Hybrid", "Sativa"].map(l => `<button data-lean="${l}" aria-pressed="${ui.lean === l}">${l !== "All" ? Art.glyph({ lean: l, type: "none" }, 14) : ""}${l} <span class="num" style="opacity:.7">${l === "All" ? lb.length : lb.filter(s => domClass(val(s, "dominance")) === l).length}</span></button>`).join("");
}
function facetCounts() {
  const c = new Map();
  for (const s of seeds) for (const k of ["effects", "flavors", "terpenes"]) for (const x of list(val(s, k))) { const key = x.toLowerCase(); c.set(key, { k, n: (c.get(key)?.n || 0) + 1 }); }
  return c;
}
function renderFacets() {
  const fc = [...facetCounts().entries()].sort((a, b) => b[1].n - a[1].n);
  const f = $("#facets"); f.classList.toggle("open", ui.facetsOpen);
  $("#facetBtn").setAttribute("aria-expanded", ui.facetsOpen);
  $("#facetBtn").textContent = `Effects & flavors${ui.facet.size ? ` (${ui.facet.size})` : ""}`;
  const chip = ([key, v]) => `<button class="chip" data-facet="${esc(key)}" aria-pressed="${ui.facet.has(key)}">${esc(key)}<span class="n">${v.n}</span></button>`;
  f.innerHTML = fc.length ? [["effects", "Effects"], ["flavors", "Smell & taste"], ["terpenes", "Terpenes"]].map(([k, l]) => { const g = fc.filter(([, v]) => v.k === k).slice(0, 18); return g.length ? `<h3>${l}</h3>${g.map(chip).join("")}` : ""; }).join("")
    : `<span class="dim">No effects or flavors recorded yet.</span>`;
}
function fwCell(s) {
  const fl = val(s, "flower"), r = flowerRange(fl);
  if (!r) return `<div class="fw"><div class="track"></div><span class="val">–</span></div>`;
  const span = AXIS[1] - AXIS[0], cl = x => Math.min(Math.max(x, AXIS[0]), AXIS[1]);
  const left = (cl(r.lo) - AXIS[0]) / span * 100, w = Math.max((cl(r.hi) - cl(r.lo)) / span * 100, 2.5);
  const label = r.lo === r.hi ? `${r.lo} d` : `${r.lo}–${r.hi} d`;
  return `<div class="fw" title="${esc(fl)}${r.s2h ? " (seed to harvest)" : ""}"><div class="track"><i class="bar${r.s2h ? " s2h" : ""}" style="left:${left}%;width:${w}%"></i></div><span class="val">${label}</span></div>`;
}
function renderFirstRun() {
  const empty = loaded && !seeds.length;
  $("#firstRun").hidden = !empty;
  $("#listView").hidden = empty || ui.view === "family";
  if (!empty) return;
  $("#firstRun").innerHTML = `<section class="firstrun" aria-labelledby="frTitle">
    <div class="art">${Art.poster()}</div>
    <div class="copy">
      <h2 id="frTitle">Start your vault</h2>
      <p>Log each seed pack once, then keep count as you pop them. Every strain turns into a shape: its lean picks the shape, its seed type the colour, the seeds you have left its size.</p>
      <div class="row"><button class="btn primary" data-act="add">Add your first pack</button><button class="btn pink" data-act="sample">Try the sample vault</button><button class="btn" data-act="import">Import a backup or CSV</button></div>
      <p class="small">Your vault is saved in this browser only. Nothing is sent anywhere. Use Back up to keep a copy.</p>
    </div></section>`;
}
function renderTable() {
  const rows = filtered();
  renderHead(rows); renderTabs(); renderFacets(); renderMap(rows);
  const cols = [["", ""], ["name", "Strain"], ["", "Type"], ["", "Lean"], ["flowerDays", "Flower window, 6–15 weeks"], ["thcMax", "THC", 1], ["", "Smell & effects"], ["growRating", "Grow / smoke", 1], ["qty", "Seeds", 1]];
  const head = `<div class="tr head" role="row">${cols.map(([k, l, r], i) => {
    const cls = `${r ? "r" : ""} ${["", "c-name", "c-type", "c-lean", "c-fw", "c-thc", "c-flav", "c-rate", "c-qty"][i]}`;
    return k ? `<button role="columnheader" class="${cls}" data-sort="${k}" ${ui.sort === k ? `aria-sort="${ui.dir > 0 ? "ascending" : "descending"}"` : ""}>${l}</button>` : `<span role="columnheader" class="${cls}">${l || '<span class="sr">Shape</span>'}</span>`;
  }).join("")}</div>`;
  if (!loaded) {
    $("#table").innerHTML = head + Array.from({ length: 6 }, () => `<div class="tr body loading" aria-hidden="true"><div class="bar-skel" style="height:30px"></div><div class="bar-skel" style="width:60%"></div><div class="bar-skel"></div><div class="bar-skel"></div><div class="bar-skel"></div><div class="bar-skel"></div><div class="bar-skel c-flav"></div><div class="bar-skel"></div><div class="bar-skel"></div></div>`).join("");
    return;
  }
  const body = rows.map(s => {
    const type = val(s, "type"), dom = domClass(val(s, "dominance")), thc = thcMax(val(s, "thc"));
    const minis = [...list(val(s, "flavors")).slice(0, 2), ...list(val(s, "effects")).slice(0, 1)];
    const g = num(s.growRating), sm = num(s.smokeRating), fd = flowerRange(val(s, "flower"));
    return `<div class="tr body${openId === s.id ? " sel" : ""}" role="row" tabindex="0" data-id="${esc(s.id)}">
      <div role="cell">${Art.glyph(look4(s), 30)}</div>
      <div class="c-name name" role="cell"><b>${esc(s.name)}${thin(s) ? '<i class="thin" title="Fewer than 5 traits known"></i>' : ""}</b><span>${esc(s.breeder || "Breeder unknown")}</span></div>
      <div class="c-meta" role="cell">${type ? `<span>${esc(type)}</span>` : ""}${dom ? `<span>${dom}</span>` : ""}${fd ? `<span class="num">${fd.lo === fd.hi ? fd.lo : fd.lo + "–" + fd.hi} d</span>` : ""}${thc ? `<span class="num">THC ${thc}%</span>` : ""}</div>
      <div class="c-type type" role="cell">${type ? esc(type) : '<span class="dim">–</span>'}</div>
      <div class="c-lean" role="cell">${leanTag(dom)}</div>
      <div class="c-fw" role="cell">${fwCell(s)}</div>
      <div class="c-thc r num" role="cell">${thc ? thc + '<span class="dim">%</span>' : '<span class="dim">–</span>'}</div>
      <div class="c-flav flav" role="cell">${minis.map(m => `<span>${esc(m)}</span>`).join("") || '<span class="dim" style="border:0;padding:0">–</span>'}</div>
      <div class="c-rate rate" role="cell">${g != null || sm != null ? `${g ?? "–"}<span class="dim"> / </span>${sm ?? "–"}` : '<span class="dim">–</span>'}</div>
      <div class="c-qty r" role="cell"><span class="qty">${isLow(s) ? '<i class="mark" title="Last seed"></i>' : ""}${num(s.qty) ?? '<span class="dim">–</span>'}</span></div>
    </div>`;
  }).join("");
  $("#table").innerHTML = head + (body || `<div class="empty">No strains match these filters. <button class='linkact' id='clearAll'>Clear filters</button></div>`);
  const c = $("#clearAll"); if (c) c.onclick = clearAll;
}
function clearAll() { ui.q = ""; $("#q").value = ""; ui.breeder = ""; ui.view = "all"; ui.type = "All"; ui.lean = "All"; ui.facet.clear(); render(); }
function render() {
  $("#sort").value = ui.sort; renderSide(); renderFirstRun();
  const fam = ui.view === "family", empty = loaded && !seeds.length;
  $("#familyView").hidden = !fam || empty;
  if (empty) { renderHead([]); }
  else if (fam) { renderHead([]); renderFamily(); }
  else renderTable();
  if (openId) renderDrawer();
}

// ---------- drawer ----------
const seedById = id => seeds.find(s => s.id === id);
let lastFocus = null;
function openDrawer(id) { if (!openId) lastFocus = document.activeElement; openId = id; editKey = null; delArmed = false; renderDrawer(); markSel(); $("#drawerHost .drawer")?.focus(); }
function closeDrawer() { const last = openId; openId = null; editKey = null; $("#drawerHost").innerHTML = ""; markSel(); const r = last && document.querySelector(`.tr.body[data-id="${CSS.escape(last)}"]`); (r || lastFocus)?.focus?.(); }
function markSel() { document.querySelectorAll(".tr.body").forEach(r => r.classList.toggle("sel", r.dataset.id === openId)); }
function packFor(s) {
  const l = look4(s), lin = lineageOf(s) || { parents: (look(s.name).anc?.parents || []) };
  return Art.pack({ id: s.id, name: s.name, ...l, qty: num(s.qty) || 0, flowerDays: flowerDays(val(s, "flower")), parents: lin.parents.length, label: `Pack art for ${s.name}: ${l.lean || "lean unknown"}, ${l.type || "type unknown"}, ${num(s.qty) ?? "no"} seeds drawn` });
}
function renderDrawer() {
  const isNew = openId === "__new";
  const s = isNew ? { id: "__new", name: "", qty: 1, my: {}, web: {}, sources: [] } : seedById(openId);
  if (!s) { closeDrawer(); return; }
  const host = $("#drawerHost");
  const keep = host.querySelector(".drawer")?.scrollTop || 0;
  if (isNew) {
    host.innerHTML = `<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="dTitle" tabindex="-1">
      <div class="dhead plain"><div><h2 id="dTitle">Add a seed pack</h2><div class="meta">Log the basics now. Fill in traits after it is saved.</div></div><button class="x" data-close aria-label="Close">${XSVG}</button></div>
      <div class="dsec log">
        <div class="full"><label for="nName">Strain name</label><input id="nName" class="fld" placeholder="e.g. Purple Punch" maxlength="200"></div>
        <div class="full"><label for="nBreeder">Breeder</label><input id="nBreeder" class="fld" list="breederList" placeholder="Who made the seeds" maxlength="200"><datalist id="breederList">${[...new Set(seeds.map(x => x.breeder).filter(Boolean))].sort().map(b => `<option value="${esc(b)}">`).join("")}</datalist></div>
        <div><label for="nQty">Seeds in the pack</label><input id="nQty" class="fld num" type="number" min="0" value="1"></div>
        <div><label for="nType">Seed type</label><select id="nType" class="fld"><option value="">Not sure</option><option>Photo</option><option>Auto</option><option>Regular</option></select></div>
        <div class="full"><label for="nDom">Lean</label><select id="nDom" class="fld"><option value="">Not sure</option><option>Indica</option><option value="Indica-dominant hybrid">Indica-dominant hybrid</option><option>Hybrid</option><option value="Sativa-dominant hybrid">Sativa-dominant hybrid</option><option>Sativa</option></select></div>
        <div class="full"><label for="nLineage">Lineage (optional)</label><input id="nLineage" class="fld" placeholder="Parent x Parent" maxlength="400"></div>
      </div>
      <div class="dsec"><button class="btn primary" id="nSave">Save seed pack</button><div class="save-state" id="nState" role="status"></div></div>
    </aside>`;
    $("#nName").focus();
    $("#nSave").onclick = async () => {
      const name = $("#nName").value.trim(); if (!name) { $("#nState").textContent = "Give the strain a name first."; $("#nName").focus(); return; }
      const breeder = $("#nBreeder").value.trim() || null;
      let id = db.idFor(name, breeder);
      while (seedById(id)) id += "-x";
      const my = {}; if ($("#nType").value) my.type = $("#nType").value; if ($("#nDom").value) my.dominance = $("#nDom").value; if ($("#nLineage").value.trim()) my.lineage = $("#nLineage").value.trim();
      const doc = { name, breeder, qty: Math.max(0, Number($("#nQty").value) || 0), growRating: null, smokeRating: null, starts: null, regrow: null, notes: null, my, web: {}, webSrc: {}, sources: [], added: new Date().toISOString().slice(0, 10) };
      $("#nState").textContent = "Saving…";
      try { await db.doc("seeds/" + id).set(doc); seeds.push({ id, ...doc }); openDrawer(id); render(); toast("Seed pack added"); }
      catch (e) { $("#nState").textContent = "Couldn't save. " + (e.message || e.code); }
    };
    $("#nName").onkeydown = e => { if (e.key === "Enter") $("#nSave").click(); };
    bindClose(); return;
  }
  const type = val(s, "type"), dom = domClass(val(s, "dominance"));
  const breederSrc = (s.sources || []).find(x => x.tier === "breeder" && safeUrl(x.url));
  const photoUrl = safeUrl(s.web?.photo || s.my?.photo);
  const badgeTxt = t => t === "mine" ? "Mine" : t === "breeder" ? "Breeder" : "Web";
  const traitRow = ([k, label, hint, isList]) => {
    const v = val(s, k), src = srcOf(s, k), shown = isList ? list(v).join(", ") : v;
    if (editKey === k) {
      const mine = s.my?.[k], webv = s.web?.[k];
      const cur = esc(isList ? list(mine).join(", ") : mine ?? "");
      return `<div class="trait"><span>${label}</span><div class="editing">
        ${k === "description" || k === "tips" ? `<textarea class="fld" id="edVal" aria-label="${label}">${cur}</textarea>` : `<input class="fld" id="edVal" value="${cur}" placeholder="${esc(hint)}" aria-label="${label}">`}
        <div class="hint">${has(webv) ? `Looked-up value: ${esc(isList ? list(webv).join(", ") : webv)}. Leave the box empty to keep using it.` : esc(hint)}</div>
        <div class="btns"><button class="btn primary sm" data-save="${k}">Save</button><button class="btn sm" data-cancel>Cancel</button>${has(mine) ? `<button class="btn sm" data-clear="${k}">Remove my value</button>` : ""}</div>
      </div></div>`;
    }
    const badge = src ? (src.url ? `<a class="src ${src.tier}" href="${esc(src.url)}" target="_blank" rel="noopener" title="${esc(src.label || src.url)}">${badgeTxt(src.tier)}${EXT}</a>` : `<span class="src ${src.tier}">${badgeTxt(src.tier)}</span>`) : "";
    return `<div class="trait"><span>${label}</span><div class="v ${shown ? "" : "none"}">${shown ? esc(shown) : "Not filled in"}</div><div class="tools">${badge}<button class="edit" data-edit="${k}" aria-label="Edit ${label}">Edit</button></div></div>`;
  };
  const seg = (field, opts) => `<span class="seg">${opts.map(o => `<button data-seg="${field}" data-v="${o}" aria-pressed="${(s[field] || "") === o}">${o}</button>`).join("")}</span>`;
  const score = field => { const r = num(s[field]); return `<span class="score" role="group" aria-label="${field === "growRating" ? "Grow" : "Smoke"} rating">${[1, 2, 3, 4, 5].map(n => { const on = r != null && n <= Math.round(r); return `<button data-rate="${field}" data-v="${n}" class="${on ? (n === Math.round(r) ? "top" : "on") : ""}" aria-pressed="${on && n === Math.round(r)}" aria-label="${n} of 5">${n}</button>`; }).join("")}</span>${r != null ? `<button class="clear" data-rate="${field}" data-v="">Clear</button>` : ""}`; };
  const fr = flowerRange(val(s, "flower"));
  host.innerHTML = `<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="dTitle" tabindex="-1">
    <div class="cover">${packFor(s)}<button class="x" data-close aria-label="Close">${XSVG}</button></div>
    <div class="dhead"><h2 id="dTitle">${esc(s.name)}</h2><div class="meta"><span>${esc(s.breeder || "Breeder unknown")}</span>${type ? `<span>${esc(type)}</span>` : ""}${dom ? leanTag(dom) : ""}${fr ? `<span class="num">${fr.lo === fr.hi ? fr.lo : fr.lo + "–" + fr.hi} days${fr.s2h ? " seed to harvest" : ""}</span>` : ""}${isLow(s) ? `<span class="last">${s.qty === 0 ? "Out of seeds" : "Last seed"}</span>` : ""}</div></div>
    <div class="dlinks"><a class="btn sm" href="${photosUrl(s)}" target="_blank" rel="noopener">Photos${EXT}</a>${photoUrl ? `<a class="btn sm" href="${esc(photoUrl)}" target="_blank" rel="noopener">Breeder photo${EXT}</a>` : ""}${breederSrc ? `<a class="btn sm" href="${esc(safeUrl(breederSrc.url))}" target="_blank" rel="noopener">Breeder page${EXT}</a>` : ""}</div>
    <div class="dsec"><h3>My log</h3><div class="log">
      <div><span class="lbl" id="qtyLbl">Seeds in stock</span><span class="stepper"><button data-qty="-1" aria-label="One less">−</button><input id="qtyIn" type="number" min="0" value="${num(s.qty) ?? ""}" aria-labelledby="qtyLbl"><button data-qty="1" aria-label="One more">+</button></span></div>
      <div><span class="lbl">Regrow?</span>${seg("regrow", ["Yes", "Maybe", "No"])}</div>
      <div><span class="lbl">Grow rating</span>${score("growRating")}</div>
      <div><span class="lbl">Smoke rating</span>${score("smokeRating")}</div>
      <div class="full"><label for="startsIn">Starts and grows</label><input id="startsIn" class="fld" value="${esc(s.starts || "")}" placeholder="e.g. Popped 3 on 11/2, 2 sprouted"></div>
      <div class="full"><label for="notesIn">Notes</label><textarea id="notesIn" class="fld" placeholder="Pheno notes, feeding, smell in late flower">${esc(s.notes || "")}</textarea></div>
    </div><div class="save-state" id="saveState" role="status"></div></div>
    ${familyBlock(s)}
    <div class="dsec"><h3>Traits</h3><div class="traits">${TRAITS.map(traitRow).join("")}</div></div>
    ${(s.sources || []).length ? `<div class="dsec"><h3>Sources</h3><ul class="srclist">${s.sources.map(x => { const u = safeUrl(x.url); return `<li><span class="src ${x.tier === "breeder" ? "breeder" : "web"}">${x.tier === "breeder" ? "Breeder" : "Web"}</span>${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(x.label || u)}</a>` : `<span>${esc(x.label || "Link removed (not a web address)")}</span>`}</li>`; }).join("")}</ul></div>` : ""}
    <div class="dsec"><h3>Edit strain</h3><div class="log">
      <div class="full"><label for="nmIn">Name</label><input id="nmIn" class="fld" value="${esc(s.name)}" maxlength="200"></div>
      <div class="full"><label for="brIn">Breeder</label><input id="brIn" class="fld" value="${esc(s.breeder || "")}" maxlength="200"></div>
      <div class="full"><button class="btn sm danger" id="delBtn">${delArmed ? `Delete ${esc(s.name)} for good` : "Delete strain"}</button>${delArmed ? ' <button class="btn sm" id="delCancel">Keep it</button>' : ""}</div>
    </div></div>
  </aside>`;
  host.querySelector(".drawer").scrollTop = keep;
  bindClose();
  const d = host.querySelector(".drawer");
  d.onclick = async e => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.dataset.qty) patch(s, { qty: Math.max(0, (num(s.qty) || 0) + Number(t.dataset.qty)) });
    else if (t.dataset.seg) { const v = t.dataset.v; patch(s, { [t.dataset.seg]: s[t.dataset.seg] === v ? null : v }); }
    else if (t.dataset.rate) patch(s, { [t.dataset.rate]: t.dataset.v ? Number(t.dataset.v) : null });
    else if (t.dataset.edit) { editKey = t.dataset.edit; renderDrawer(); $("#edVal")?.focus(); }
    else if (t.dataset.cancel !== undefined) { editKey = null; renderDrawer(); }
    else if (t.dataset.save) { const k = t.dataset.save, def = TRAITS.find(x => x[0] === k); const v = $("#edVal").value.trim(); const my = { ...(s.my || {}) }; if (!v) delete my[k]; else my[k] = def[3] ? list(v) : v; editKey = null; patch(s, { my }); }
    else if (t.dataset.clear) { const my = { ...(s.my || {}) }; delete my[t.dataset.clear]; editKey = null; patch(s, { my }); }
    else if (t.id === "delBtn") { if (!delArmed) { delArmed = true; renderDrawer(); } else { try { await db.doc("seeds/" + s.id).delete(); seeds = seeds.filter(x => x.id !== s.id); closeDrawer(); render(); toast("Strain deleted"); } catch (err) { toast("Couldn't delete. " + (err.message || err.code)); } } }
    else if (t.id === "delCancel") { delArmed = false; renderDrawer(); }
    else if (t.dataset.famopen) { ui.famPick = t.dataset.famopen; closeDrawer(); setView("family"); render(); window.scrollTo(0, 0); }
  };
  const onChange = (sel, field, tf = v => v.trim() || null) => { const el = $(sel, d); el.onchange = () => { const v = tf(el.value); if (v !== (s[field] ?? null)) patch(s, { [field]: v }); }; };
  onChange("#qtyIn", "qty", v => v === "" ? null : Math.max(0, Math.round(Number(v)) || 0));
  onChange("#startsIn", "starts"); onChange("#notesIn", "notes");
  onChange("#nmIn", "name", v => v.trim() || s.name); onChange("#brIn", "breeder");
  const ev = $("#edVal", d); if (ev) ev.onkeydown = e => { if (e.key === "Enter" && ev.tagName === "INPUT") d.querySelector("[data-save]").click(); if (e.key === "Escape") { editKey = null; renderDrawer(); e.stopPropagation(); } };
}
function bindClose() { $("#drawerHost").querySelectorAll("[data-close]").forEach(el => el.onclick = closeDrawer); }

// ---------- saving ----------
function stamp(text) { const el = $("#stamp span"); if (el) el.textContent = text; }
function patch(s, changes) {
  Object.assign(s, changes); s.updated = new Date().toISOString();
  const st = $("#saveState"); if (st) st.textContent = "Saving…";
  const { id, ...body } = s;
  const write = "my" in changes ? db.doc("seeds/" + id).set(JSON.parse(JSON.stringify(body))) : db.doc("seeds/" + id).update(JSON.parse(JSON.stringify({ ...changes, updated: s.updated })));
  write.then(() => { const t = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); const st2 = $("#saveState"); if (st2 && openId === id) st2.textContent = "Saved"; stamp(`Saved in this browser at ${t}`); })
    .catch(e => { const st2 = $("#saveState"); if (st2) st2.textContent = "Couldn't save. " + (e.message || ""); stamp("Save failed"); render(); });
}
let toastT; function toast(m) { let t = $(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.append(t); } t.textContent = m; clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 2600); }

// ---------- dialogs ----------
function modal(html, onClick) {
  const host = $("#modalHost"); const prev = document.activeElement;
  host.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="mTitle"><div class="card"><svg class="deco" viewBox="0 0 84 84" aria-hidden="true">${Art.shape("Indica", 42, 42, 30, Art.C.pink, Art.C.ink, 3)}</svg>${html}</div></div>`;
  const close = () => { host.innerHTML = ""; prev?.focus?.(); };
  host.querySelector(".card").onclick = e => { const b = e.target.closest("[data-m]"); if (b) onClick(b.dataset.m, close); };
  host.querySelector(".modal").onkeydown = e => { if (e.key === "Escape" && !host.querySelector("[data-noesc]")) { e.stopPropagation(); close(); } };
  host.querySelector(".card button")?.focus();
  return close;
}
function ageGate() {
  if (store("sv-age") === true) return;
  modal(`<div data-noesc><h2 id="mTitle">Adults only</h2><p>Seed Vault is a record keeper for adults who grow where it is legal. Are you 21 or older, or of legal age where you live?</p><div class="row"><button class="btn primary" data-m="yes">Yes, I am</button><button class="btn" data-m="no">No</button></div><p class="dim" id="ageNo" style="margin-top:16px" hidden>Then Seed Vault isn't for you yet. Nothing has been saved.</p></div>`,
    (m, close) => { if (m === "yes") { store("sv-age", true); close(); } else $("#ageNo").hidden = false; });
}
async function importFile(file) {
  let records;
  try { records = await readFile(file); } catch (e) { toast(e.message); return; }
  const plan = db.plan(records);
  if (!plan.clean.length) { toast("No strains with a name were found in that file."); return; }
  modal(`<h2 id="mTitle">Import ${plural(plan.clean.length, "strain")}?</h2>
    <p>From <b>${esc(file.name)}</b>: ${plural(plan.added, "new strain")}${plan.replaced ? `, and ${plural(plan.replaced, "strain")} already in your vault will be replaced by the file's version` : ""}.${plan.skipped ? ` ${plural(plan.skipped, "row")} without a name or repeated will be skipped.` : ""}</p>
    <div class="row"><button class="btn primary" data-m="go">Import</button><button class="btn" data-m="cancel">Cancel</button></div>`,
    (m, close) => { if (m === "go") { try { db.commit(plan); toast(`Imported ${plural(plan.clean.length, "strain")}`); } catch (e) { toast(e.message); } } close(); });
}
function confirmErase() {
  modal(`<h2 id="mTitle">Erase the vault?</h2><p>This removes all ${plural(seeds.length, "strain")} from this browser. It can't be undone, so back up first if you might want them again.</p>
    <div class="row"><button class="btn" data-m="backup">Back up first</button><button class="btn danger" data-m="erase">Erase everything</button><button class="btn" data-m="cancel">Cancel</button></div>`,
    (m, close) => { if (m === "backup") { exportBackup(); return; } if (m === "erase") { db.clear(); openId = null; $("#drawerHost").innerHTML = ""; toast("Vault erased"); } close(); });
}
const stampDate = () => new Date().toISOString().slice(0, 10);
function exportBackup() { download(`seed-vault-backup-${stampDate()}.json`, JSON.stringify(db.backup(), null, 1), "application/json"); toast("Backup downloaded"); }
function loadSample() { const plan = db.plan(SAMPLE); db.commit(plan); toast(`Sample vault loaded: ${plural(plan.clean.length, "strain")}`); }
function act(a) {
  if (a === "add") { openId = "__new"; lastFocus = document.activeElement; renderDrawer(); }
  else if (a === "sample") loadSample();
  else if (a === "import") $("#fileIn").click();
}

// ---------- events ----------
let qT; $("#q").oninput = e => { clearTimeout(qT); qT = setTimeout(() => { ui.q = e.target.value.trim(); if (ui.view === "family") { setView("all"); render(); } else renderTable(); }, 120); };
document.addEventListener("keydown", e => {
  if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && !$("#modalHost").children.length) { e.preventDefault(); $("#q").focus(); }
  if (e.key === "Escape" && !$("#modalHost").children.length) { if (openId) closeDrawer(); else closeSide(); }
});
$("#sort").onchange = e => { ui.sort = e.target.value; ui.dir = ["qty", "growRating", "smokeRating", "thcMax", "yield"].includes(ui.sort) ? -1 : 1; store("sv-ui", { sort: ui.sort, dir: ui.dir }); render(); };
document.addEventListener("click", e => {
  const a = e.target.closest("[data-act]"); if (a) { act(a.dataset.act); return; }
  const v = e.target.closest("[data-view]"); if (v) { setView(v.dataset.view); ui.breeder = v.closest("#views") ? "" : ui.breeder; closeSide(); render(); if (ui.view === "family") window.scrollTo(0, 0); return; }
  const b = e.target.closest("[data-breeder]"); if (b) { ui.breeder = b.dataset.breeder; if (ui.view === "family") setView("all"); closeSide(); render(); return; }
  const pk = e.target.closest("[data-pick]"); if (pk) { ui.famPick = pk.dataset.pick; renderFamily(); $("#familyView").scrollIntoView({ block: "start" }); return; }
  const po = e.target.closest("#ped [data-open]"); if (po) { openDrawer(po.dataset.open); return; }
  const mo = e.target.closest("#map [data-open]"); if (mo) { openDrawer(mo.dataset.open); return; }
  const bo = e.target.closest("[data-bloodmore]"); if (bo) { const k = bo.dataset.bloodmore; ui.bloodOpen.has(k) ? ui.bloodOpen.delete(k) : ui.bloodOpen.add(k); renderFamily(); return; }
  const t = e.target.closest("[data-type]"); if (t) { ui.type = t.dataset.type; render(); return; }
  const l = e.target.closest("[data-lean]"); if (l) { ui.lean = l.dataset.lean; render(); return; }
  const f = e.target.closest("[data-facet]"); if (f) { const k = f.dataset.facet; ui.facet.has(k) ? ui.facet.delete(k) : ui.facet.add(k); render(); return; }
});
const DEF_CAP = "Every shape is a strain. Click one to open it.";
$("#map").addEventListener("pointerover", e => { const g = e.target.closest("[data-cap]"); if (g) $("#cap").innerHTML = g.dataset.cap; /* names inside are already escaped */ });
$("#map").addEventListener("pointerleave", () => { $("#cap").textContent = DEF_CAP; });
$("#facetBtn").onclick = () => { ui.facetsOpen = !ui.facetsOpen; renderFacets(); };
function closeSide() { $("#side").classList.remove("open"); $("#menuBtn").setAttribute("aria-expanded", "false"); }
$("#menuBtn").onclick = () => { $("#side").classList.add("open"); $("#menuBtn").setAttribute("aria-expanded", "true"); $("#closeSide").focus(); };
$("#closeSide").onclick = () => { closeSide(); $("#menuBtn").focus(); };
$("#table").onclick = e => {
  const h = e.target.closest("[data-sort]"); if (h) { const k = h.dataset.sort; if (ui.sort === k) ui.dir *= -1; else { ui.sort = k; ui.dir = ["qty", "growRating", "smokeRating", "thcMax", "yield"].includes(k) ? -1 : 1; } store("sv-ui", { sort: ui.sort, dir: ui.dir }); render(); return; }
  const r = e.target.closest(".tr.body[data-id]"); if (r) openDrawer(r.dataset.id);
};
$("#table").onkeydown = e => { const r = e.target.closest(".tr.body[data-id]"); if (r && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openDrawer(r.dataset.id); } };
$("#addBtn").onclick = () => act("add");
$("#exportBtn").onclick = () => { if (!seeds.length) { toast("The vault is empty. Nothing to back up yet."); return; } exportBackup(); };
$("#csvBtn").onclick = () => { if (!seeds.length) { toast("The vault is empty. Nothing to export yet."); return; } download(`seed-vault-${stampDate()}.csv`, toCsv(sorted(seeds)), "text/csv"); toast("Spreadsheet downloaded"); };
$("#importBtn").onclick = () => $("#fileIn").click();
$("#fileIn").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) { closeSide(); importFile(f); } };
$("#sampleBtn").onclick = () => { closeSide(); loadSample(); };
$("#eraseBtn").onclick = () => { closeSide(); confirmErase(); };

// ---------- family tree ----------
// Lineage text ("A x B", "Name (A x B) x C") is parsed into parents. A parent name resolves to the
// bundled reference lineages and to strains in the vault by a normalized key, so "Chem D",
// "Chemdog D" and "91 Chem" all reach the same Chemdog record.
let ancestors = {};
const GEN = 3;
const nkey = n => String(n || "").toLowerCase().replace(/\([^)]*\)/g, " ").split(/\s+-\s+/)[0]
  .replace(/preservation line|\b(cut|ibl|s1|f\d+|bx\d*|r\d+|het|auto|autoflower|fem|feminized)\b/g, " ").replace(/[^a-z0-9]+/g, "");
function splitTop(t) {
  const out = []; let depth = 0, cur = "";
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === "(") depth++;
    if (c === ")") depth = Math.max(0, depth - 1);
    if (!depth) { const m = t.slice(i).match(/^\s+[xX×]\s+/); if (m) { out.push(cur.trim()); cur = ""; i += m[0].length - 1; continue; } }
    cur += c;
  }
  out.push(cur.trim()); return out.filter(Boolean);
}
function parseLineage(text) {
  if (!text || !/\s[xX×]\s/.test(String(text))) return null;
  const raw = splitTop(String(text)).map(p => {
    const m = p.match(/^(.*?)\s*\((.*)\)\s*$/);
    const name = (m ? m[1] : p).trim();
    const inner = m && /\s[xX×]\s/.test(m[2]) ? splitTop(m[2]) : null;
    return { name, inner };
  }).filter(p => p.name);
  const seen = new Set();
  const parents = raw.filter(p => { const k = ekey(p.name); if (!k || seen.has(k)) return false; seen.add(k); return true; });
  return parents.length ? { parents, selfed: parents.length === 1 && raw.length > 1 } : null;
}
const lineageOf = s => { for (const v of [s.my?.lineage, s.web?.lineage]) { const p = parseLineage(v); if (p) return p; } return null; };
const ekey = n => String(n || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
let index = new Map(), exact = new Map(), idxFor = null;
function buildIndex() {
  const sig = seeds.map(s => s.id + "\u0001" + s.name).join("\u0002");
  if (idxFor && idxFor.anc === ancestors && idxFor.sig === sig) return;
  idxFor = { anc: ancestors, sig };
  index = new Map(); exact = new Map();
  const names = [];
  for (const [id, a] of Object.entries(ancestors)) {
    names.push({ id, a, n: a.name, own: 0 });
    for (const n of a.aka || []) names.push({ id, a, n, own: 1 });
  }
  for (const [map, keyOf] of [[exact, ekey], [index, nkey]]) {
    const ranked = names.map(x => ({ ...x, k: keyOf(x.n), tagged: ekey(x.n) !== nkey(x.n) ? 1 : 0 }))
      .sort((x, y) => x.own - y.own || x.tagged - y.tagged || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
    for (const x of ranked) if (x.k && !map.has(x.k)) map.set(x.k, { anc: { id: x.id, ...x.a }, seeds: [] });
    for (const s of seeds) { const k = keyOf(s.name); if (!k) continue; if (!map.has(k)) map.set(k, { anc: null, seeds: [] }); map.get(k).seeds.push(s); }
  }
}
function look(name) {
  const x = exact.get(ekey(name)), y = index.get(nkey(name));
  return { anc: x?.anc || y?.anc || null, seeds: x?.seeds.length ? x.seeds : y?.seeds || [] };
}
const keyFor = (e, name) => e.anc ? "a:" + e.anc.id : "n:" + nkey(name);
const hasLineage = s => !!(lineageOf(s) || look(s.name).anc?.parents?.length);
const toParents = names => (names || []).map(n => ({ name: n, inner: null }));
function nodeFor(name, inline, excludeId) {
  const e = look(name), k = keyFor(e, name);
  const seed = e.seeds.find(x => x.id !== excludeId) || null, anc = e.anc;
  let parents = [], selfed = false;
  if (inline) parents = toParents(inline);
  else if (anc) parents = toParents(anc.parents);
  else if (seed && lineageOf(seed)) { const l = lineageOf(seed); parents = l.parents; selfed = l.selfed; }
  return { key: k, shown: name, seed, anc, parents, selfed };
}
function subjectNode(s) {
  const l = lineageOf(s), e = look(s.name);
  return { key: "s:" + s.id, shown: s.name, seed: s, anc: e?.anc || null, parents: l ? l.parents : toParents(e?.anc?.parents), selfed: !!l?.selfed, subject: true };
}
function ancestryOf(s) {
  const out = new Map(), start = subjectNode(s), seen = new Set([start.key]);
  const q = start.parents.map(p => [p, 1]);
  while (q.length) {
    const [p, d] = q.shift(); const n = nodeFor(p.name, p.inner, s.id);
    if (!n.key || seen.has(n.key)) continue;
    seen.add(n.key); out.set(n.key, { name: n.anc?.name || n.seed?.name || p.name, note: n.anc?.note || "", depth: d, seedId: n.seed?.id || null });
    if (d < 12) for (const pp of n.parents) q.push([pp, d + 1]);
  }
  return out;
}
function pedTree(s) {
  const make = (n, depth, path) => {
    const node = { ...n, depth, kids: [], cycle: path.has(n.key) };
    if (depth < GEN && !node.cycle) { const p2 = new Set(path).add(n.key); node.kids = n.parents.map(p => make(nodeFor(p.name, p.inner, s.id), depth + 1, p2)); }
    node.leaves = node.kids.length ? node.kids.reduce((a, k) => a + k.leaves, 0) : 1;
    return node;
  };
  return make(subjectNode(s), 0, new Set());
}
function nodeNote(n) {
  if (n.subject) return [n.seed.breeder, num(n.seed.qty) != null ? plural(n.seed.qty, "seed") : null, n.selfed ? "selfed (S1)" : null].filter(Boolean).join(" · ");
  if (n.seed) return `In your vault · ${num(n.seed.qty) != null ? plural(n.seed.qty, "seed") : "count not set"}`;
  if (n.depth === GEN && n.parents.length) return "Older generations not shown";
  if (n.anc?.note) return n.anc.note;
  if (n.anc) return n.parents.length ? "" : "Parents not recorded";
  return "Parents not found";
}
function famData() {
  buildIndex();
  const withLin = seeds.filter(hasLineage);
  const anc = new Map(withLin.map(s => [s.id, ancestryOf(s)]));
  const blood = new Map();
  for (const [id, m] of anc) for (const [k, v] of m) { let b = blood.get(k); if (!b) { b = { key: k, name: v.name, note: v.note, kids: new Set() }; blood.set(k, b); } b.kids.add(id); }
  const lines = [...blood.values()].filter(b => b.kids.size >= 3).sort((a, b) => b.kids.size - a.kids.size || a.name.localeCompare(b.name)).slice(0, 14);
  return { withLin, anc, lines };
}
function familyBlock(s) {
  buildIndex();
  const n = subjectNode(s);
  if (!n.parents.length) return `<div class="dsec famsec"><h3>Family</h3><div class="line dim">No lineage recorded yet. Add one under Traits, written like "Parent x Parent".</div></div>`;
  const kids = n.parents.map(p => nodeFor(p.name, p.inner, s.id));
  const gp = kids.map(k => k.parents.length ? `${k.shown}: ${k.parents.map(x => x.name).join(" × ")}` : null).filter(Boolean);
  return `<div class="dsec famsec"><h3>Family</h3><div class="line">${n.selfed ? "Selfed from " : ""}${kids.map(k => esc(k.shown)).join(" × ")}</div>${gp.length ? `<div class="line">${gp.map(esc).join(" · ")}</div>` : ""}<button class="btn sm" style="margin-top:14px" data-famopen="${esc(s.id)}">Open in family tree</button></div>`;
}
function renderFamily() {
  if (!loaded) return;
  const { withLin, anc, lines } = famData();
  const noLin = seeds.length - withLin.length;
  const top = lines[0];
  $("#finding").innerHTML = top
    ? `<b>${esc(top.name)}</b> runs through ${plural(top.kids.size, "strain")}, the most of any bloodline among your ${withLin.length} strains with a known lineage. ${noLin ? `${plural(noLin, "strain")} ${noLin === 1 ? "has" : "have"} no lineage recorded.` : ""}`
    : withLin.length ? `${plural(withLin.length, "strain")} with a known lineage. Bloodlines show up once an ancestor sits behind three of your strains.` : `Add lineages to your strains, written like "Parent x Parent", to see how they're related.`;
  const sortedL = [...withLin].sort((a, b) => a.name.localeCompare(b.name));
  if (!ui.famPick || !withLin.some(s => s.id === ui.famPick)) ui.famPick = [...withLin].sort((a, b) => (anc.get(b.id)?.size || 0) - (anc.get(a.id)?.size || 0))[0]?.id || null;
  $("#famPick").innerHTML = sortedL.map(s => `<option value="${esc(s.id)}" ${s.id === ui.famPick ? "selected" : ""}>${esc(s.name)}${s.breeder ? ` · ${esc(s.breeder)}` : ""}</option>`).join("");
  const s = seedById(ui.famPick);
  if (s) renderPedigree(s); else { $("#ped").innerHTML = `<p class="dim">No strain with a lineage yet.</p>`; $("#relatives").innerHTML = ""; }
  if (s) {
    const mine = anc.get(s.id) || new Map();
    const rel = withLin.filter(x => x.id !== s.id).map(x => {
      const theirs = anc.get(x.id) || new Map();
      const shared = [...mine.keys()].filter(k => theirs.has(k));
      const direct = mine.has(keyFor(look(x.name), x.name)) ? "parent line" : theirs.has(keyFor(look(s.name), s.name)) ? "descends from it" : null;
      return { x, shared, direct, score: shared.length + (direct ? 5 : 0) };
    }).filter(r => r.score > 0).sort((a, b) => b.score - a.score || a.x.name.localeCompare(b.x.name)).slice(0, 10);
    const sharedName = k => mine.get(k)?.name || k;
    $("#relatives").innerHTML = `<h3>Relatives in your vault</h3>` + (rel.length
      ? `<div class="rel">${rel.map(r => `<button data-pick="${esc(r.x.id)}" title="Show ${esc(r.x.name)}'s pedigree"><b>${esc(r.x.name)}</b><span>${r.direct ? esc(r.direct) + (r.shared.length ? " · " : "") : ""}${r.shared.length ? "shares " + esc(r.shared.slice(0, 3).map(sharedName).join(", ")) + (r.shared.length > 3 ? ` +${r.shared.length - 3}` : "") : ""}</span></button>`).join("")}</div>`
      : `<div class="dim" style="font-size:13px">No other strain in the vault shares a known ancestor with this one.</div>`);
  }
  const max = top ? top.kids.size : 1;
  $("#blNote").textContent = "Ancestors behind three or more of your strains";
  $("#bloodlines").innerHTML = lines.length ? lines.map(b => {
    const ids = [...b.kids].map(seedById).filter(Boolean).sort((a, c) => a.name.localeCompare(c.name));
    const open = ui.bloodOpen.has(b.key), shown = open ? ids : ids.slice(0, 8);
    return `<div class="bl"><div class="bl-name"><b>${esc(b.name)}</b>${b.note ? `<span>${esc(b.note)}</span>` : ""}</div>
      <div class="bl-bar"><div class="track"><i style="width:${(b.kids.size / max * 100).toFixed(1)}%"></i></div><span class="num">${b.kids.size}</span></div>
      <div class="bl-kids">${shown.map(x => `<button data-pick="${esc(x.id)}">${esc(x.name)}</button>`).join("")}${ids.length > 8 ? `<button class="more" data-bloodmore="${esc(b.key)}">${open ? "Show fewer" : `+${ids.length - 8} more`}</button>` : ""}</div></div>`;
  }).join("") : `<div class="dim" style="padding:16px 20px;font-size:14px">No bloodline shows up in three or more strains yet.</div>`;
}
function renderPedigree(s) {
  const tree = pedTree(s);
  const cols = Math.max(2, Math.min(GEN + 1, (function depth(n) { return n.kids.length ? 1 + Math.max(...n.kids.map(depth)) : 1; })(tree)));
  const heads = ["Strain", "Parents", "Grandparents", "Great-grandparents"].slice(0, cols);
  const cells = [], links = []; let i = 0;
  (function place(n, row, parentIdx) {
    const idx = i++; n.idx = idx;
    if (parentIdx != null) links.push([parentIdx, idx]);
    const cls = n.subject ? "subject" : n.seed ? "vault" : "";
    const src = n.anc?.source && safeUrl(n.anc.source.url);
    const note = nodeNote(n);
    const tag = n.seed && !n.subject ? "button" : "div";
    const g = n.seed ? Art.glyph(look4(n.seed), 18) : "";
    cells.push(`<${tag} class="pnode ${cls}" data-i="${idx}" style="grid-column:${n.depth + 1};grid-row:${row + 2} / span ${n.leaves}" ${tag === "button" ? `data-open="${esc(n.seed.id)}" title="Open ${esc(n.seed.name)}"` : ""}><b>${g}${esc(n.shown)}</b>${note ? `<span>${esc(note)}</span>` : ""}${src && tag !== "button" ? `<span><a href="${esc(src)}" target="_blank" rel="noopener" title="${esc(n.anc.source.label)}">Source${EXT}</a></span>` : ""}</${tag}>`);
    let r = row; for (const k of n.kids) { place(k, r, idx); r += k.leaves; }
  })(tree, 0, null);
  const ped = $("#ped");
  ped.style.setProperty("--cols", cols);
  ped.innerHTML = heads.map((h, c) => `<div class="gen" style="grid-column:${c + 1};grid-row:1">${h}</div>`).join("") + cells.join("") + `<svg aria-hidden="true"></svg>`;
  drawLinks(ped, links);
  document.fonts?.ready.then(() => drawLinks(ped, links));
}
function drawLinks(ped, links) {
  const svg = ped.querySelector(":scope > svg"); if (!svg) return;
  const box = ped.getBoundingClientRect();
  const at = i => ped.querySelector(`[data-i="${i}"]`)?.getBoundingClientRect();
  svg.innerHTML = links.map(([p, c]) => {
    const a = at(p), b = at(c); if (!a || !b) return "";
    const x1 = a.right - box.left, y1 = a.top + a.height / 2 - box.top, x2 = b.left - box.left, y2 = b.top + b.height / 2 - box.top, xm = x1 + (x2 - x1) / 2;
    return `<path d="M${x1} ${y1}H${xm}V${y2}H${x2}"/>`;
  }).join("");
}
function setView(v) {
  ui.view = v;
  try {
    if (v === "family") { if (location.hash !== "#family") location.hash = "family"; }
    else if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  } catch {}
}
window.addEventListener("hashchange", () => { const v = location.hash === "#family" ? "family" : (ui.view === "family" ? "all" : ui.view); if (v !== ui.view) { ui.view = v; render(); } });
let rT; window.addEventListener("resize", () => { clearTimeout(rT); rT = setTimeout(() => {
  if (ui.view === "family" && ui.famPick) { const s = seedById(ui.famPick); if (s) renderPedigree(s); }
  else if (loaded && seeds.length && Math.abs((+$("#map").dataset.w || 0) - $("#map").getBoundingClientRect().width) > 8) renderMap(filtered());
}, 120); });
$("#famPick").onchange = e => { ui.famPick = e.target.value; renderFamily(); };

// ---------- theme ----------
const root = document.documentElement;
function applyTheme(pick) {
  if (pick === "light" || pick === "dark") root.dataset.theme = pick; else delete root.dataset.theme;
  document.querySelectorAll("[data-theme-pick]").forEach(b => b.setAttribute("aria-pressed", b.dataset.themePick === pick));
}
applyTheme(store("sv-theme") || "system");
$("#theme").onclick = e => { const b = e.target.closest("[data-theme-pick]"); if (!b) return; const pick = b.dataset.themePick; store("sv-theme", pick === "system" ? null : pick); applyTheme(pick); };

// ---------- start ----------
$("#brand").insertAdjacentHTML("afterbegin", Art.brandDeco());
$("#stage").insertAdjacentHTML("afterbegin", Art.squig());
renderLegend();
render();
db.collection("ancestors").onSnapshot(snap => { ancestors = Object.fromEntries(snap.docs.map(d => [d.id, d.data()])); if (loaded) render(); });
db.collection("seeds").onSnapshot(snap => {
  seeds = snap.docs.map(d => ({ id: d.id, ...JSON.parse(JSON.stringify(d.data())) }));
  const st = $("#stamp span")?.textContent || "";
  if (!loaded || /^(Nothing saved yet|Saved in this browser|Loading)$/.test(st)) stamp(seeds.length ? "Saved in this browser" : "Nothing saved yet");
  loaded = true;
  if (openId && openId !== "__new" && !seedById(openId)) { openId = null; $("#drawerHost").innerHTML = ""; }
  render();
});
ageGate();
})();
