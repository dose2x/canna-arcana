// Seed Vault art: every strain is drawn as a Memphis shape.
//   lean       -> shape   (Indica circle, Sativa triangle, Hybrid half-moon, unknown cross)
//   seed type  -> colour  (Photo blue, Auto pink, Regular yellow, unknown mint)
//   seeds left -> size, and the last seed of a pack is striped
// The same strain always gets the same drawing: the random choices are seeded by its id.
(() => {
"use strict";
const C = { ink: "#141414", paper: "#ffffff", pink: "#ff8cc6", yellow: "#ffd21f", mint: "#6fe0c0", blue: "#2a62ff", red: "#ff4632" };
const TYPE_COLOUR = { Photo: C.blue, Auto: C.pink, Regular: C.yellow };
const typeColour = t => TYPE_COLOUR[t] || C.mint;

function hash(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// A shape centred on (x, y) with half-size r. Returns SVG markup.
function shape(lean, x, y, r, fill, stroke, sw, extra = "") {
  const a = `fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" ${extra}`;
  if (lean === "Indica") return `<circle cx="${x}" cy="${y}" r="${r}" ${a}/>`;
  if (lean === "Sativa") return `<path d="M${x} ${y - r * 1.08}L${x + r * 0.98} ${y + r * 0.82}L${x - r * 0.98} ${y + r * 0.82}Z" ${a}/>`;
  if (lean === "Hybrid") return `<path d="M${x - r} ${y + r * 0.5}A${r} ${r} 0 0 1 ${x + r} ${y + r * 0.5}Z" ${a}/>`;
  const w = r * 0.42, l = r * 1.05; // a cross for an unknown lean
  return `<path d="M${x - l} ${y - l + w}L${x - l + w} ${y - l}L${x} ${y - w}L${x + l - w} ${y - l}L${x + l} ${y - l + w}L${x + w} ${y}L${x + l} ${y + l - w}L${x + l - w} ${y + l}L${x} ${y + w}L${x - l + w} ${y + l}L${x - l} ${y + l - w}L${x - w} ${y}Z" ${a}/>`;
}
const stripeDef = id => `<pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="none"/><rect width="3" height="7" fill="${C.ink}"/></pattern>`;

// A small glyph for rows, legends and pedigree nodes.
let gid = 0;
function glyph({ lean, type, last }, size = 30, stroke = "currentColor") {
  const id = "sv-st" + (gid++), r = size * 0.36, c = size / 2;
  const base = shape(lean, c, c, r, type === "none" ? "none" : typeColour(type), stroke, Math.max(1.6, size / 14));
  const stripes = last ? shape(lean, c, c, r, `url(#${id})`, "none", 0) : "";
  return `<svg class="g" viewBox="0 0 ${size} ${size}" aria-hidden="true">${last ? `<defs>${stripeDef(id)}</defs>` : ""}${base}${stripes}</svg>`;
}

// The vault map: one shape per strain, packed into a jittered grid in the given order.
function map(items, width, opts = {}) {
  // Cells shrink as the vault grows, so a small vault still fills the stage.
  const floor = width < 520 ? 34 : width < 900 ? 42 : 48;
  const cell = Math.round(Math.max(floor, Math.min(width < 520 ? 64 : 104, Math.sqrt(width * (width < 520 ? 220 : 210) / Math.max(1, items.length)))));
  const pad = 14, cols = Math.max(4, Math.floor((width - pad * 2) / cell));
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const h = rows * cell + pad * 2, offX = (width - cols * cell) / 2;
  const maxQ = Math.max(1, ...items.map(d => d.qty || 0));
  const out = [];
  items.forEach((d, i) => {
    const r0 = rng(hash(d.id)), col = i % cols, row = Math.floor(i / cols);
    const x = offX + col * cell + cell / 2 + (r0() - 0.5) * cell * 0.22;
    const y = pad + row * cell + cell / 2 + (r0() - 0.5) * cell * 0.22;
    const q = typeof d.qty === "number" ? d.qty : 0;
    const r = cell * (0.2 + 0.2 * Math.sqrt(Math.min(q, maxQ) / maxQ));
    const rot = Math.round((r0() - 0.5) * 50);
    const sid = "m" + i;
    const body = shape(d.lean, 0, 0, r, typeColour(d.type), C.paper, 2.2);
    const stripes = d.last ? shape(d.lean, 0, 0, r, `url(#mst)`, "none", 0) : "";
    out.push(`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot})"><g class="sh${d.off ? " off" : ""}" data-open="${d.idAttr}" data-cap="${d.capAttr}" style="--i:${i}" id="${sid}">${body}${stripes}</g></g>`);
  });
  return { h, svg: `<svg class="map${opts.pop ? " pop" : ""}" viewBox="0 0 ${width} ${h}" height="${h}" role="img" aria-label="${opts.label || ""}"><defs>${stripeDef("mst")}</defs>${out.join("")}</svg>` };
}

// Pack art for one strain: a seed-pack cover generated from its traits.
function squiggle(r, x, y, len, amp, n) {
  let d = `M${x} ${y}`; const step = len / n;
  for (let i = 0; i < n; i++) d += ` q${step / 2} ${i % 2 ? amp : -amp} ${step} 0`;
  return d;
}
function pack(s, w = 560, h = 260) {
  const r = rng(hash(s.id + ":" + s.name));
  const bg = typeColour(s.type);
  const pool = [C.pink, C.yellow, C.mint, C.blue, C.red].filter(c => c !== bg);
  const pick = () => pool[Math.floor(r() * pool.length)];
  const parts = [];
  const lightBg = bg !== C.blue;
  const ink = C.ink, alt = lightBg ? C.ink : C.paper;
  parts.push(`<rect width="${w}" height="${h}" fill="${bg}"/>`);
  // a field of pattern in one corner: dots, zigzag or checks
  const pat = Math.floor(r() * 3), px = r() < 0.5 ? 0 : w * 0.55, py = r() < 0.5 ? 0 : h * 0.4;
  parts.push(`<defs>
    <pattern id="pd" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2.4" fill="${alt}"/></pattern>
    <pattern id="pz" width="26" height="14" patternUnits="userSpaceOnUse"><path d="M0 11 6.5 3l6.5 8 6.5-8 6.5 8" fill="none" stroke="${alt}" stroke-width="3"/></pattern>
    <pattern id="pc" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="${alt}"/><rect x="10" y="10" width="10" height="10" fill="${alt}"/></pattern>
    <pattern id="pzi" width="26" height="22" patternUnits="userSpaceOnUse"><path d="M0 17 6.5 6l6.5 11 6.5-11 6.5 11" fill="none" stroke="${C.ink}" stroke-width="3"/></pattern>
    ${stripeDef("pst")}</defs>`);
  parts.push(`<rect x="${px}" y="${py}" width="${w * 0.45}" height="${h * 0.6}" fill="url(#${["pd", "pz", "pc"][pat]})" opacity="${pat === 2 ? 0.9 : 1}"/>`);
  // a big block of a second colour behind everything
  const bx = w * (0.08 + r() * 0.5), by = h * (0.1 + r() * 0.3);
  parts.push(`<rect x="${bx}" y="${by}" width="${w * 0.26}" height="${h * 0.46}" fill="${pick()}" stroke="${ink}" stroke-width="4" transform="rotate(${Math.round((r() - 0.5) * 30)} ${bx + w * 0.13} ${by + h * 0.23})"/>`);
  // the lean shape, large, with a hard black shadow
  const sx = w * (0.6 + r() * 0.14), sy = h * 0.47, sr = h * 0.29;
  const fillMain = pick();
  parts.push(`<g transform="rotate(${Math.round((r() - 0.5) * 24)} ${sx} ${sy})">${shape(s.lean, sx + 10, sy + 10, sr, ink, ink, 4)}${shape(s.lean, sx, sy, sr, fillMain, ink, 4)}${s.last ? shape(s.lean, sx, sy, sr, "url(#pst)", "none", 0) : ""}</g>`);
  // pistil squiggles: one per four weeks of flower, at least one
  const sq = Math.max(1, Math.min(3, Math.round((s.flowerDays || 56) / 28)));
  for (let i = 0; i < sq; i++) {
    const qx = w * (0.04 + r() * 0.36), qy = h * (0.12 + r() * 0.26) + i * 26;
    parts.push(`<path d="${squiggle(r, qx, qy, w * 0.22, 14 + r() * 8, 5)}" fill="none" stroke="${i % 2 ? alt : ink}" stroke-width="6" stroke-linecap="round" transform="rotate(${Math.round((r() - 0.5) * 50)} ${qx} ${qy})"/>`);
  }
  // one cross per parent in the lineage
  for (let i = 0; i < Math.min(4, s.parents || 0); i++) {
    const cx = w * (0.06 + r() * 0.88), cy = h * (0.08 + r() * 0.84);
    parts.push(`<g transform="translate(${cx} ${cy}) rotate(${Math.round(r() * 90)})">${shape("", 0, 0, 11, ink, "none", 0)}</g>`);
  }
  // the seeds left in the pack, one drawn seed each (up to 24)
  const n = Math.min(24, Math.max(0, s.qty || 0));
  const cx0 = w * (0.2 + r() * 0.08), cy0 = h * 0.68;
  if (n) parts.push(`<circle cx="${cx0}" cy="${cy0}" r="${16 + 9.5 * Math.sqrt(n)}" fill="${C.paper}" stroke="${ink}" stroke-width="4"/>`);
  for (let i = 0; i < n; i++) {
    const ang = i * 2.399, rad = 9.5 * Math.sqrt(i + 0.5);
    const x = cx0 + Math.cos(ang) * rad, y = cy0 + Math.sin(ang) * rad;
    parts.push(`<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="5.5" ry="8" fill="${pick()}" stroke="${ink}" stroke-width="2.2" transform="rotate(${Math.round(r() * 180)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`);
  }
  // a printed strip along the bottom edge, like the foot of a seed pack
  parts.push(`<rect y="${h - 22}" width="${w}" height="22" fill="${C.paper}"/><rect y="${h - 22}" width="${w}" height="22" fill="url(#pzi)"/><rect y="${h - 24}" width="${w}" height="3" fill="${ink}"/>`);
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${s.label}">${parts.join("")}</svg>`;
}

// A still composition for the empty vault.
function poster(w = 600, h = 460) {
  const p = [];
  p.push(`<defs><pattern id="fd" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2.4" fill="${C.paper}"/></pattern>${stripeDef("fst")}</defs>`);
  p.push(`<rect x="${w * 0.52}" y="0" width="${w * 0.48}" height="${h * 0.42}" fill="url(#fd)"/>`);
  p.push(`<rect x="${w * 0.1}" y="${h * 0.16}" width="${w * 0.3}" height="${h * 0.5}" fill="${C.yellow}" stroke="${C.paper}" stroke-width="4" transform="rotate(-8 ${w * 0.25} ${h * 0.41})"/>`);
  p.push(shape("Indica", w * 0.62 + 10, h * 0.56 + 10, h * 0.2, C.paper, C.paper, 4) + shape("Indica", w * 0.62, h * 0.56, h * 0.2, C.pink, C.ink, 4));
  p.push(`<g transform="rotate(12 ${w * 0.3} ${h * 0.72})">${shape("Sativa", w * 0.3, h * 0.72, h * 0.14, C.blue, C.paper, 4)}</g>`);
  p.push(shape("Hybrid", w * 0.82, h * 0.22, h * 0.1, C.mint, C.paper, 4));
  p.push(shape("Hybrid", w * 0.82, h * 0.22, h * 0.1, "url(#fst)", "none", 0));
  p.push(`<path d="${squiggle(null, w * 0.06, h * 0.9, w * 0.42, 18, 6)}" fill="none" stroke="${C.mint}" stroke-width="7" stroke-linecap="round"/>`);
  p.push(`<path d="${squiggle(null, w * 0.5, h * 0.12, w * 0.24, 12, 4)}" fill="none" stroke="${C.yellow}" stroke-width="6" stroke-linecap="round" transform="rotate(-18 ${w * 0.5} ${h * 0.12})"/>`);
  for (const [x, y, rot] of [[0.78, 0.82, 20], [0.86, 0.66, 70], [0.12, 0.08, 40], [0.46, 0.34, 10]]) p.push(`<g transform="translate(${w * x} ${h * y}) rotate(${rot})">${shape("", 0, 0, 10, C.paper, "none", 0)}</g>`);
  for (let i = 0; i < 9; i++) { const a = i * 2.399, rad = 10 * Math.sqrt(i + 0.5), x = w * 0.62 + Math.cos(a) * rad * 1.4, y = h * 0.56 + Math.sin(a) * rad; p.push(`<ellipse cx="${x}" cy="${y}" rx="6" ry="9" fill="${C.paper}" stroke="${C.ink}" stroke-width="2.4" transform="rotate(${i * 37} ${x} ${y})"/>`); }
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${p.join("")}</svg>`;
}

const squig = () => `<svg class="squig" viewBox="0 0 132 56" aria-hidden="true"><path d="${squiggle(null, 6, 30, 120, 20, 6)}" fill="none" stroke="${C.yellow}" stroke-width="8" stroke-linecap="round"/><path d="${squiggle(null, 6, 30, 120, 20, 6)}" fill="none" stroke="${C.ink}" stroke-width="2.5" stroke-linecap="round" transform="translate(4 4)" opacity="0"/></svg>`;
const brandDeco = () => `<svg class="deco" viewBox="0 0 120 150" aria-hidden="true">
  <circle cx="78" cy="40" r="30" fill="${C.pink}" stroke="${C.ink}" stroke-width="3"/>
  <path d="M40 130 70 78l30 52Z" fill="${C.blue}" stroke="${C.ink}" stroke-width="3" stroke-linejoin="round"/>
  <path d="${squiggle(null, 14, 92, 60, 9, 4)}" fill="none" stroke="${C.ink}" stroke-width="4" stroke-linecap="round"/>
  <g transform="translate(30 30) rotate(20)">${shape("", 0, 0, 8, C.ink, "none", 0)}</g></svg>`;

window.SVArt = { glyph, map, pack, poster, squig, brandDeco, shape, typeColour, C };
})();
