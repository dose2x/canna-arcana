// Canna Arcana storage (the key keeps its first name, so old vaults still open): the vault lives in this browser's localStorage. Nothing is uploaded.
// The API mirrors a small document database (collection().onSnapshot, doc().set/update/delete)
// so the app code does not care where the data lives.
(() => {
"use strict";
const KEY = "seed-vault:v1";
const TRAIT_KEYS = ["type", "dominance", "flower", "lineage", "thc", "cbd", "yield", "height", "stretch", "difficulty", "terpenes", "flavors", "effects", "resistance", "tips", "description", "photo"];
const LIST_KEYS = new Set(["terpenes", "flavors", "effects"]);
const MAX_TEXT = 4000, MAX_STRAINS = 5000;

const safeUrl = u => { try { const x = new URL(String(u)); return x.protocol === "https:" || x.protocol === "http:" ? x.href : null; } catch { return null; } };
// Half of an emoji (a cut-off pair) breaks web links, so stray halves are dropped.
const wellFormed = t => String(t).replace(/\p{Surrogate}/gu, "");
const str = (v, max = MAX_TEXT) => typeof v === "string" ? (wellFormed(v.trim().slice(0, max)).trim() || null) : (typeof v === "number" && Number.isFinite(v) ? String(v) : null);
const numOrNull = v => { if (v === null || v === undefined || v === "") return null; const n = typeof v === "number" ? v : Number(String(v).trim()); return Number.isFinite(n) ? n : null; };
// Seed types: Fem (feminized photoperiod), Reg (regular photoperiod), Auto (autoflower).
// "Photo" on its own reads as Fem, since most photoperiod packs sold are feminized.
const normType = v => { const t = String(v ?? "").toLowerCase(); if (!t.trim()) return null; if (/auto/.test(t)) return "Auto"; if (/\breg/.test(t)) return "Reg"; if (/fem|photo/.test(t)) return "Fem"; return null; };
const slug = t => String(t).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "strain";

// Every record that enters the vault passes through here, from the form, a backup or a spreadsheet.
function cleanTraits(o) {
  const out = {};
  if (!o || typeof o !== "object") return out;
  for (const k of TRAIT_KEYS) {
    const v = o[k];
    if (LIST_KEYS.has(k)) {
      const arr = (Array.isArray(v) ? v : typeof v === "string" ? v.slice(0, MAX_TEXT).split(/[,;]/) : []).map(x => str(x, 80)).filter(Boolean).slice(0, 30);
      if (arr.length) out[k] = arr;
    } else if (k === "photo") { const u = safeUrl(v); if (u) out[k] = u; }
    else if (k === "type") { const s = str(v, 80); if (s) out[k] = normType(s) || s; }
    else { const s = str(v); if (s) out[k] = s; }
  }
  return out;
}
function cleanSeed(raw) {
  if (!raw || typeof raw !== "object") return null;
  const name = str(raw.name, 200); if (!name) return null;
  const qty = numOrNull(raw.qty), g = numOrNull(raw.growRating), sm = numOrNull(raw.smokeRating);
  const sources = (Array.isArray(raw.sources) ? raw.sources : []).slice(0, 20).map(x => x && typeof x === "object" ? { label: str(x.label, 200), url: safeUrl(x.url), tier: x.tier === "breeder" ? "breeder" : "web" } : null).filter(Boolean);
  const webSrc = {};
  if (raw.webSrc && typeof raw.webSrc === "object") for (const k of TRAIT_KEYS) { const i = raw.webSrc[k]; if (Number.isInteger(i) && i >= 0 && i < sources.length) webSrc[k] = i; }
  const regrow = ["Yes", "Maybe", "No"].includes(raw.regrow) ? raw.regrow : null;
  return {
    name, breeder: str(raw.breeder, 200),
    qty: qty === null ? null : Math.max(0, Math.min(100000, Math.round(qty))),
    growRating: g === null ? null : Math.max(1, Math.min(5, Math.round(g))),
    smokeRating: sm === null ? null : Math.max(1, Math.min(5, Math.round(sm))),
    starts: str(raw.starts), regrow, notes: str(raw.notes),
    my: cleanTraits(raw.my), web: cleanTraits(raw.web), webSrc, sources,
    added: str(raw.added, 40), updated: str(raw.updated, 40),
  };
}

function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.seeds && typeof d.seeds === "object") return d; } catch {}
  return { version: 1, seeds: {} };
}
let state = load();
const listeners = new Set();
// Backup bookkeeping, kept beside the vault: when it last changed, when it was last backed up,
// and how many changes have been made since. The app uses it to remind people to back up.
const META = "seed-vault:meta";
const loadMeta = () => { try { const m = JSON.parse(localStorage.getItem(META)); if (m && typeof m === "object") return { changes: +m.changes || 0, changedAt: str(m.changedAt, 40), backedUpAt: str(m.backedUpAt, 40) }; } catch {} return { changes: 0, changedAt: null, backedUpAt: null }; };
let meta = loadMeta();
const saveMeta = () => { try { localStorage.setItem(META, JSON.stringify(meta)); } catch {} };
const touch = () => { meta = loadMeta(); meta.changes += 1; meta.changedAt = new Date().toISOString(); saveMeta(); };
function emit() { const snap = { metadata: { fromCache: false }, docs: Object.entries(state.seeds).map(([id, v]) => ({ id, data: () => v })) }; for (const fn of listeners) fn(snap); }
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { const err = new Error("This browser is out of storage space for the vault. Export a backup, then remove some strains."); err.code = "quota"; throw err; }
  touch();
  queueMicrotask(emit);
}
// Another tab changed the vault: pick it up.
window.addEventListener("storage", e => { if (e.key === KEY) { state = load(); emit(); } if (e.key === META) meta = loadMeta(); });

const path = p => { const m = /^seeds\/([^/]+)$/.exec(p); if (!m) throw new Error("Unknown path " + p); return m[1]; };
const db = {
  collection(name) {
    return {
      onSnapshot(cb, onErr) {
        if (name === "ancestors") {
          const a = window.SV_ANCESTORS || {};
          queueMicrotask(() => cb({ metadata: { fromCache: false }, docs: Object.entries(a).map(([id, v]) => ({ id, data: () => v })) }));
          return () => {};
        }
        if (name !== "seeds") { queueMicrotask(() => onErr?.({ code: "not_found" })); return () => {}; }
        listeners.add(cb); queueMicrotask(emit);
        return () => listeners.delete(cb);
      },
    };
  },
  doc(p) {
    const id = path(p);
    return {
      async set(v) { const c = cleanSeed(v); if (!c) throw new Error("A strain needs a name."); state.seeds[id] = c; save(); },
      async update(ch) { const cur = state.seeds[id]; if (!cur) throw new Error("That strain is gone."); const c = cleanSeed({ ...cur, ...ch }); if (!c) throw new Error("A strain needs a name."); state.seeds[id] = c; save(); },
      async delete() { delete state.seeds[id]; save(); },
    };
  },
  // ---- bulk tools for backups ----
  count: () => Object.keys(state.seeds).length,
  idFor(name, breeder) { return slug(name + "-" + (breeder || "")); },
  plan(records) {
    // What an import would do, before it does it.
    const clean = [], seen = new Set(); let replaced = 0, skipped = 0;
    for (const r of records.slice(0, MAX_STRAINS)) {
      const c = cleanSeed(r); if (!c) { skipped++; continue; }
      const id = typeof r.id === "string" && /^[a-z0-9-]{1,90}$/.test(r.id) ? r.id : db.idFor(c.name, c.breeder);
      if (seen.has(id)) { skipped++; continue; }
      seen.add(id); if (state.seeds[id]) replaced++;
      clean.push([id, c]);
    }
    skipped += Math.max(0, records.length - MAX_STRAINS);
    return { clean, replaced, added: clean.length - replaced, skipped };
  },
  commit(plan) { const prev = state; state = { ...state, seeds: { ...state.seeds } }; for (const [id, c] of plan.clean) state.seeds[id] = c; try { save(); } catch (e) { state = prev; throw e; } },
  clear() { state = { version: 1, seeds: {} }; save(); meta = { changes: 0, changedAt: null, backedUpAt: meta.backedUpAt }; saveMeta(); },
  // ---- backup bookkeeping ----
  meta: () => ({ ...loadMeta() }),
  markBackedUp() { meta = { ...loadMeta(), changes: 0, backedUpAt: new Date().toISOString() }; saveMeta(); },
  backup() { return { app: "seed-vault", version: 1, exported: new Date().toISOString(), seeds: Object.entries(state.seeds).map(([id, v]) => ({ id, ...v })) }; },
};

// ---------- files ----------
const CSV_COLS = ["name", "breeder", "qty", "type", "dominance", "flower", "lineage", "thc", "cbd", "yield", "height", "stretch", "difficulty", "terpenes", "flavors", "effects", "resistance", "tips", "description", "growRating", "smokeRating", "regrow", "starts", "notes", "added"];
const TOP = new Set(["name", "breeder", "qty", "growRating", "smokeRating", "regrow", "starts", "notes", "added"]);
const ALIAS = { strain: "name", "strain name": "name", seeds: "qty", count: "qty", quantity: "qty", "seed count": "qty", "seeds in stock": "qty", "seed type": "type", lean: "dominance", "indica / sativa": "dominance", "flower time": "flower", flowering: "flower", genetics: "lineage", parents: "lineage", "smell & taste": "flavors", flavours: "flavors", "grow rating": "growRating", "smoke rating": "smokeRating", growrating: "growRating", smokerating: "smokeRating", "grow tips": "tips", "starts and grows": "starts" };

function toCsv(seeds) {
  // Cells that start with = + - @ are prefixed so a spreadsheet never runs them as formulas.
  const cell = v => { let s = Array.isArray(v) ? v.join(", ") : v == null ? "" : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const rows = seeds.map(s => CSV_COLS.map(k => cell(TOP.has(k) ? s[k] : (s.my?.[k] ?? s.web?.[k]))));
  return "﻿" + [CSV_COLS.join(","), ...rows.map(r => r.join(","))].join("\r\n");
}
function parseCsv(text) {
  const rows = []; let row = [], cur = "", q = false;
  text = text.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const clean = rows.filter(r => r.some(x => x.trim()));
  if (clean.length < 2) return [];
  const head = clean[0].map(h => { const k = h.trim().toLowerCase(); return ALIAS[k] || CSV_COLS.find(c => c.toLowerCase() === k) || null; });
  if (!head.includes("name")) throw new Error("The spreadsheet needs a column named name or strain.");
  return clean.slice(1).map(r => {
    const o = { my: {} };
    head.forEach((k, i) => { if (!k) return; let v = (r[i] ?? "").trim(); if (v.startsWith("'") && /^'[=+\-@]/.test(v)) v = v.slice(1); if (!v) return; if (TOP.has(k)) o[k] = v; else o.my[k] = v; });
    return o;
  });
}
async function readFile(file) {
  if (file.size > 5 * 1024 * 1024) throw new Error("That file is over 5 MB, which is larger than any vault backup.");
  const text = await file.text();
  if (/\.csv$/i.test(file.name) || /^[^{[]/.test(text.trim())) return parseCsv(text);
  let data; try { data = JSON.parse(text); } catch { throw new Error("That file isn't a Canna Arcana backup or a CSV spreadsheet."); }
  const list = Array.isArray(data) ? data : Array.isArray(data?.seeds) ? data.seeds : null;
  if (!list) throw new Error("No strains found in that file.");
  return list;
}
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- the sample vault ----------
// Made-up packs from made-up seed companies, built on well-known strains so the family tree has
// something to show. Traits are typical published values, rounded; replace them with your own.
const S = (name, breeder, qty, my, extra = {}) => ({ name, breeder, qty, my, notes: "Sample pack. Delete it or make it yours.", ...extra });
const SAMPLE = [
  S("Wedding Cake", "Sample Seed Co.", 4, { type: "Fem", dominance: "Indica-dominant hybrid", flower: "56-63 days", lineage: "Triangle Kush x Animal Mints", thc: "22-25%", flavors: ["vanilla", "pepper", "earthy"], effects: ["relaxed", "happy"], terpenes: ["limonene", "caryophyllene"], difficulty: "Medium", yield: "High" }, { growRating: 4, smokeRating: 5, regrow: "Yes" }),
  S("Gelato 41", "Sample Seed Co.", 1, { type: "Fem", dominance: "Hybrid", flower: "56-63 days", lineage: "Sunset Sherbet x Thin Mint Cookies", thc: "21-25%", flavors: ["sweet", "berry", "citrus"], effects: ["euphoric", "relaxed"], difficulty: "Medium" }, { growRating: 4, smokeRating: 4 }),
  S("Ice Cream Cake", "Demo Genetics", 6, { type: "Fem", dominance: "Indica-dominant hybrid", flower: "56-63 days", lineage: "Wedding Cake x Gelato 33", thc: "20-25%", flavors: ["vanilla", "sweet", "creamy"], effects: ["sleepy", "relaxed"], yield: "Medium" }),
  S("Gorilla Glue #4", "Demo Genetics", 3, { type: "Fem", dominance: "Hybrid", flower: "56-63 days", lineage: "Chem's Sister x Sour Dubb x Chocolate Diesel", thc: "25-28%", flavors: ["diesel", "pine", "earthy"], effects: ["relaxed", "euphoric"], terpenes: ["caryophyllene", "myrcene"], difficulty: "Easy", yield: "High" }, { growRating: 5, smokeRating: 4, regrow: "Yes" }),
  S("Sour Diesel", "Example Farms", 2, { type: "Reg", dominance: "Sativa-dominant hybrid", flower: "70-77 days", lineage: "Chemdog x Super Skunk", thc: "19-22%", flavors: ["diesel", "citrus"], effects: ["energetic", "creative"], stretch: "High", difficulty: "Medium" }),
  S("Durban Poison Auto", "Example Farms", 5, { type: "Auto", dominance: "Sativa", flower: "10-11 weeks seed to harvest", thc: "15-18%", flavors: ["anise", "sweet", "pine"], effects: ["energetic", "focused"], height: "Medium, 60-90 cm" }),
  S("Northern Lights Auto", "Example Farms", 0, { type: "Auto", dominance: "Indica", flower: "10 weeks seed to harvest", thc: "14-18%", flavors: ["earthy", "pine"], effects: ["sleepy", "relaxed"], difficulty: "Easy" }, { growRating: 3, smokeRating: 3 }),
  S("Purple Punch", "Sample Seed Co.", 7, { type: "Fem", dominance: "Indica-dominant hybrid", flower: "49-56 days", lineage: "Larry OG x Granddaddy Purple", thc: "18-20%", flavors: ["grape", "blueberry", "sweet"], effects: ["sleepy", "happy"] }),
  S("Slurricane", "Demo Genetics", 1, { type: "Fem", dominance: "Indica-dominant hybrid", flower: "56-63 days", lineage: "Do-Si-Dos x Purple Punch", thc: "22-26%", flavors: ["berry", "grape"], effects: ["relaxed"] }, { regrow: "Maybe" }),
  S("Tropicana Cookies", "Sample Seed Co.", 9, { type: "Reg", dominance: "Sativa-dominant hybrid", flower: "63-70 days", lineage: "Girl Scout Cookies x Tangie", thc: "20-24%", flavors: ["orange", "citrus", "sweet"], effects: ["uplifted", "creative"] }),
  S("GMO", "Example Farms", 4, { type: "Fem", dominance: "Indica-dominant hybrid", flower: "70-77 days", lineage: "Chemdog x Girl Scout Cookies", thc: "24-28%", flavors: ["garlic", "diesel", "savory"], effects: ["relaxed", "sleepy"], stretch: "High" }),
  S("Permanent Marker", "Demo Genetics", 2, { type: "Fem", dominance: "Hybrid", flower: "56-63 days", thc: "24-30%", flavors: ["floral", "candy", "gas"], effects: ["euphoric", "relaxed"] }),
  S("Super Silver Haze", "Example Farms", 3, { type: "Fem", dominance: "Sativa-dominant hybrid", flower: "70-84 days", lineage: "Skunk #1 x Haze x Northern Lights", thc: "18-23%", flavors: ["citrus", "spicy"], effects: ["energetic", "uplifted"], stretch: "High", difficulty: "Hard" }),
  S("Skunk #1", "Sample Seed Co.", 10, { type: "Reg", dominance: "Hybrid", flower: "49-56 days", thc: "15-19%", flavors: ["skunky", "sweet"], effects: ["happy"], difficulty: "Easy", yield: "High" }),
  S("White Widow Auto", "Demo Genetics", 1, { type: "Auto", dominance: "Hybrid", flower: "10-11 weeks seed to harvest", lineage: "White Widow x Ruderalis", thc: "16-19%", flavors: ["earthy", "woody"], effects: ["euphoric"] }),
  S("Granddaddy Purple", "Example Farms", 5, { type: "Reg", dominance: "Indica", flower: "56-70 days", lineage: "Purple Urkle x Big Bud", thc: "17-23%", flavors: ["grape", "berry"], effects: ["sleepy", "relaxed"], yield: "High" }),
  S("Mystery Freebie", "", null, {}),
];

window.SVStore = { db, toCsv, readFile, download, SAMPLE, safeUrl, normType, wellFormed };
})();
