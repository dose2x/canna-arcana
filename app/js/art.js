// Canna Arcana art. Every drawing is generated from a strain's traits:
//   lean        -> fan leaf (Indica broad, Sativa thin, Hybrid in between; a seed when unknown)
//   flower time -> moons on its card, lineage -> stars, seeds left -> tiger-striped seeds
// The same strain always gets the same drawing: the random choices are seeded by its id.
(() => {
"use strict";
// Palette. ink/paper/night are the base colours; leaf is every known lean; mint is the "mystery"
// (lean unknown) gold; pink is the copper leaf on the confirm dialogs; stripe marks a last seed.
const C = { ink: "#151a2c", paper: "#f3ecda", pink: "#a5603c", mint: "#b8924a", stripe: "#151a2c", leaf: "#55683f",
            night: "#151a2c", gold: "#c9a45a", sage: "#9fb083" };
const LEANS = ["Indica", "Sativa", "Hybrid"];
const leanColour = lean => LEANS.includes(lean) ? C.leaf : C.mint;

function hash(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// The shape library: each entry draws a shape centred on (x, y) with half-size r.
const f = n => +n.toFixed(2);
const P = (x, y, r, pts) => "M" + pts.map(([u, v]) => `${f(x + u * r)} ${f(y + v * r)}`).join("L") + "Z";
const LIB = {
  seed:     (x, y, r, a, fill, stroke, sw) => `<path d="M${f(x)} ${f(y - r * 1.12)}C${f(x + r * .5)} ${f(y - r * .7)} ${f(x + r * .86)} ${f(y - r * .02)} ${f(x + r * .8)} ${f(y + r * .42)}C${f(x + r * .72)} ${f(y + r * .92)} ${f(x + r * .3)} ${f(y + r * 1.1)} ${f(x)} ${f(y + r * 1.1)}C${f(x - r * .3)} ${f(y + r * 1.1)} ${f(x - r * .72)} ${f(y + r * .92)} ${f(x - r * .8)} ${f(y + r * .42)}C${f(x - r * .86)} ${f(y - r * .02)} ${f(x - r * .5)} ${f(y - r * .7)} ${f(x)} ${f(y - r * 1.12)}Z" ${a}/>`,
  cross:    (x, y, r, a) => { const w = .42, l = 1.05; return `<path d="${P(x, y, r, [[-l, -l + w], [-l + w, -l], [0, -w], [l - w, -l], [l, -l + w], [w, 0], [l, l - w], [l - w, l], [0, w], [-l + w, l], [-l, l - w], [-w, 0]])}" ${a}/>`; },
};
// Cannabis fan leaves. Each leaflet is [angle from straight up in degrees, length, half-width], in units of r.
// Every leaflet leaves and returns to one base point. The outline is drawn as a thick under-stroke
// with the fill on top, so overlapping leaflets read as one silhouette with no seams.
const FAN = {
  indica: [[-128, .5, .11], [-88, .96, .19], [-45, 1.3, .24], [0, 1.56, .25], [45, 1.3, .24], [88, .96, .19], [128, .5, .11]],
  sativa: [[-108, .6, .06], [-81, .98, .085], [-54, 1.28, .1], [-27, 1.5, .11], [0, 1.62, .115], [27, 1.5, .11], [54, 1.28, .1], [81, .98, .085], [108, .6, .06]],
};
// Hybrid sits in between: the same on both sides, leaflets halfway between indica-broad and sativa-thin.
FAN.hybrid = [[-120, .55, .085], [-84, .97, .14], [-44, 1.3, .17], [0, 1.6, .18], [44, 1.3, .17], [84, .97, .14], [120, .55, .085]];
function fan(x, y, r, blades, fill, stroke, sw) {
  const bx = x, by = y + r * .55, teeth = r >= 18, N = teeth ? 22 : 12;
  // leaflet half-width along its length k (0 = base, 1 = tip): thin stalk, widest just past halfway, pointed tip
  const prof = k => Math.pow(k, 1.5) * (1 - k) / .2;
  const pts = [[0, 0]];
  for (const [deg, L, W] of [...blades, [180, .42, .05]]) {
    const t = deg * Math.PI / 180, dx = Math.sin(t), dy = -Math.cos(t), px = -dy, py = dx;
    const at = (k, side) => {
      let w = W * prof(k);
      if (teeth && W > .07 && k > .22 && k < .96) w *= (Math.round(k * N) % 2 ? 1.16 : .9);
      return [(dx * L * k + px * w * side) * r, (dy * L * k + py * w * side) * r];
    };
    for (let n = 1; n <= N; n++) pts.push(at(n / N, -1));
    for (let n = N - 1; n >= 0; n--) pts.push(at(n / N, 1));
  }
  const d = "M" + pts.map(([u, v]) => `${f(bx + u)} ${f(by + v)}`).join("L") + "Z";
  // No fill colour (small lean tags): a plain silhouette in the stroke colour, with only a hairline edge.
  if (fill === "none") return `<path d="${d}" fill="${stroke}" stroke="${stroke}" stroke-width="${f(Math.min(+sw || 0, r * .12))}" stroke-linejoin="round"/>`;
  const under = stroke !== "none" && +sw ? `<path d="${d}" fill="${stroke}" stroke="${stroke}" stroke-width="${f(sw * 2)}" stroke-linejoin="round"/>` : "";
  return under + `<path d="${d}" fill="${fill}"/>`;
}
LIB.indicaLeaf = (x, y, r, a, fill, stroke, sw) => fan(x, y, r, FAN.indica, fill, stroke, sw);
LIB.sativaLeaf = (x, y, r, a, fill, stroke, sw) => fan(x, y, r, FAN.sativa, fill, stroke, sw);
LIB.hybridLeaf = (x, y, r, a, fill, stroke, sw) => fan(x, y, r, FAN.hybrid, fill, stroke, sw);
// Which drawing stands for each lean.
const SET = { Indica: "indicaLeaf", Sativa: "sativaLeaf", Hybrid: "hybridLeaf", unknown: "seed" };
function shape(lean, x, y, r, fill, stroke, sw, extra = "") {
  const a = `fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" ${extra}`;
  return (LIB[SET[lean] || SET.unknown])(x, y, r, a, fill, stroke, sw);
}
const stripeDef = id => `<pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="none"/><rect width="3" height="7" fill="${C.stripe}"/></pattern>`;

// A small glyph for rows, legends and pedigree nodes.
let gid = 0;
function glyph({ lean, type, last }, size = 30, stroke = "currentColor") {
  const id = "sv-st" + (gid++), r = size * 0.36, c = size / 2;
  const base = shape(lean, c, c, r, type === "none" ? "none" : leanColour(lean), stroke, Math.max(1.6, size / 14));
  const stripes = last ? shape(lean, c, c, r, `url(#${id})`, "none", 0) : "";
  // From 40px up, a thin vein runs down each leaflet in the page colour, so the leaflets read apart.
  const blades = size >= 40 && BLADES[lean];
  const veins = blades ? `<path d="${blades.map(([deg, L]) => { const t = deg * Math.PI / 180, by = c + r * .55; return `M${f(c)} ${f(by)}L${f(c + Math.sin(t) * L * r * .86)} ${f(by - Math.cos(t) * L * r * .86)}`; }).join("")}" fill="none" stroke-linecap="round" stroke-width="${f(Math.max(.8, r * .028))}" style="stroke: var(--card, #fdfcf8)" opacity=".85"/>` : "";
  return `<svg class="g" viewBox="0 0 ${size} ${size}" aria-hidden="true">${last ? `<defs>${stripeDef(id)}</defs>` : ""}${base}${veins}${stripes}</svg>`;
}

// ---------- Canna Arcana ----------
const ROMAN = n => n === 0 ? "0" : [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]].reduce((o, [v, l]) => { while (n >= v) { o += l; n -= v; } return o; }, "");
const star = (x, y, r, fill) => `<path d="M${f(x)} ${f(y - r)}Q${f(x)} ${f(y)} ${f(x + r * .7)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y + r)}Q${f(x)} ${f(y)} ${f(x - r * .7)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y - r)}Z" fill="${fill}"/>`;
// A seed drawn like an engraving: filled body, a gold rim and the ridge down its middle.
const seedArt = (x, y, r, fill, rim, rot = 0, sw = 1.4) => `<g transform="rotate(${rot} ${f(x)} ${f(y)})">${LIB.seed(x, y, r, `fill="${fill}" stroke="${rim}" stroke-width="${sw}" stroke-linejoin="round"`)}<path d="M${f(x)} ${f(y - r * .72)}Q${f(x + r * .14)} ${f(y + r * .2)} ${f(x)} ${f(y + r * .92)}" fill="none" stroke="${rim}" stroke-width="${f(sw * .8)}" stroke-linecap="round"/></g>`;
// A real-looking cannabis seed: an egg with a slight point, tan shell, broken dark "tiger stripes"
// running across it from the seam, a few speckles, a raised seam, and light from the upper left.
// key makes each seed's markings different but the same every time it is drawn.
let sid = 0;
const SHELLS = [["#c7a06b", "#a37a49", "#6f4e2c"], ["#b89466", "#8f6a40", "#5e4226"], ["#cfae7d", "#a98454", "#73522f"], ["#a88459", "#7f5e3a", "#4f3820"]];
function tigerSeed(x, y, r, rot = 0, key = "", rim = "#2b1f14") {
  const R = rng(hash("seed:" + key)), id = "ts" + (sid++), [hi, base, dark] = SHELLS[Math.floor(R() * SHELLS.length)];
  const pt = (u, v) => `${f(x + u * r)} ${f(y + v * r)}`;
  const body = `M${pt(0, -1.06)}C${pt(.46, -.96)} ${pt(.82, -.46)} ${pt(.8, .12)}C${pt(.78, .72)} ${pt(.42, 1.02)} ${pt(0, 1.02)}C${pt(-.42, 1.02)} ${pt(-.78, .72)} ${pt(-.8, .12)}C${pt(-.82, -.46)} ${pt(-.46, -.96)} ${pt(0, -1.06)}Z`;
  const out = [`<defs><clipPath id="${id}c"><path d="${body}"/></clipPath><radialGradient id="${id}g" cx="${f(x - r * .3)}" cy="${f(y - r * .35)}" r="${f(r * 1.5)}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${hi}"/><stop offset=".55" stop-color="${base}"/><stop offset="1" stop-color="${dark}"/></radialGradient></defs>`];
  out.push(`<path d="${body}" fill="url(#${id}g)"/>`);
  const marks = [];
  if (r >= 4) {
    const ink = "#3a2817", small = r < 8;
    // mottling: soft darker patches under the stripes
    for (let i = 0; i < (small ? 3 : 7); i++) marks.push(`<ellipse cx="${f(x + (R() - .5) * 1.2 * r)}" cy="${f(y + (R() - .5) * 1.6 * r)}" rx="${f(r * (.18 + R() * .25))}" ry="${f(r * (.1 + R() * .16))}" transform="rotate(${Math.round(R() * 180)} ${f(x)} ${f(y)})" fill="${dark}" opacity="${f(.25 + R() * .25)}"/>`);
    // tiger stripes: wavy, tapered, broken bands running across the shell, bending with its curve;
    // each one starts and stops at random, so no two seeds (or sides) match
    const n = small ? 6 : 13;
    for (let k = 0; k < n; k++) {
      const v0 = -.95 + 1.85 * (k + .1 + R() * .8) / n, phase = R() * 6, amp = .03 + R() * .07, tilt = (R() - .5) * .3;
      let a0 = -.9 + R() * .7, a1 = a0 + .5 + R() * 1.1;
      if (a1 > .9) a1 = .9;
      const steps = 9, w0 = r * (small ? .13 : .085) * (.5 + R() * .9), L = [], Rt = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, u = a0 + (a1 - a0) * t, v = v0 + tilt * u + .2 * u * u + amp * Math.sin(phase + t * 7);
        const w = w0 * Math.sin(Math.PI * (.08 + t * .84)) * (.6 + R() * .7) / r;
        L.push(pt(u, v - w)); Rt.unshift(pt(u, v + w));
      }
      marks.push(`<path d="M${L.join("L")}L${Rt.join("L")}Z" fill="${ink}" opacity="${f(.45 + R() * .45)}"/>`);
      // a broken fleck or two beside some stripes
      if (!small && R() < .6) { const u = -.7 + R() * 1.4, v = v0 + .2 * u * u + (R() < .5 ? -.07 : .07); marks.push(`<ellipse cx="${f(x + u * r)}" cy="${f(y + v * r)}" rx="${f(r * (.04 + R() * .06))}" ry="${f(r * .025)}" fill="${ink}" opacity=".5"/>`); }
    }
    // the seam is the shell's edge: a light ridge just inside the right side
    marks.push(`<path d="M${pt(.08, -.98)}C${pt(.5, -.8)} ${pt(.74, -.3)} ${pt(.72, .2)}" fill="none" stroke="${hi}" stroke-width="${f(r * .05)}" stroke-linecap="round" opacity=".7"/>`);
    // a soft sheen on the upper left
    marks.push(`<ellipse cx="${f(x - r * .36)}" cy="${f(y - r * .38)}" rx="${f(r * .12)}" ry="${f(r * .26)}" transform="rotate(22 ${f(x - r * .36)} ${f(y - r * .38)})" fill="#fff4dc" opacity=".22"/>`);
  }
  out.push(`<g clip-path="url(#${id}c)">${marks.join("")}</g>`);
  out.push(`<path d="${body}" fill="none" stroke="${rim}" stroke-width="${f(Math.max(.5, r * .045))}" opacity=".65"/>`);
  return `<g transform="rotate(${rot} ${f(x)} ${f(y)})">${out.join("")}</g>`;
}
// A fan leaf with gold veins running from the stem to each leaflet tip.
function veinedLeaf(x, y, r, blades, fill, vein, sw = 1.2) {
  const bx = x, by = y + r * .55;
  const veins = blades.map(([deg, L]) => { const t = deg * Math.PI / 180; return `M${f(bx)} ${f(by)}L${f(bx + Math.sin(t) * L * r * .9)} ${f(by - Math.cos(t) * L * r * .9)}`; }).join("");
  return fan(x, y, r, blades, fill, fill, .6) + `<path d="${veins}M${f(bx)} ${f(by)}L${f(bx)} ${f(by + r * .38)}" fill="none" stroke="${vein}" stroke-width="${sw}" stroke-linecap="round" opacity=".9"/>`;
}
const BLADES = { Indica: FAN.indica, Sativa: FAN.sativa, Hybrid: FAN.hybrid };
// A bud: stacked calyxes narrowing to a point, with a few pistils.
function cola(x, y, h, fill, rim, pistil) {
  const rows = 6, out = [];
  for (let i = 0; i < rows; i++) {
    const k = i / (rows - 1), cy = y + h * .42 - k * h * .78, w = h * (.24 - k * .15);
    for (const side of [-1, 1]) out.push(LIB.seed(x + side * w * .55, cy, w * .62, `fill="${fill}" stroke="${rim}" stroke-width="1.1" transform="rotate(${side * 28} ${f(x + side * w * .55)} ${f(cy)})"`));
    out.push(LIB.seed(x, cy - w * .2, w * .66, `fill="${fill}" stroke="${rim}" stroke-width="1.1"`));
  }
  for (let i = 0; i < 5; i++) { const py = y - h * .3 + i * h * .14, s = i % 2 ? 1 : -1; out.push(`<path d="M${f(x + s * 2)} ${f(py)}q${f(s * h * .08)} ${f(-h * .04)} ${f(s * h * .13)} ${f(-h * .1)}" fill="none" stroke="${pistil}" stroke-width="1.3" stroke-linecap="round"/>`); }
  out.push(`<path d="M${f(x)} ${f(y + h * .42)}V${f(y + h * .56)}" stroke="${rim}" stroke-width="1.6" stroke-linecap="round"/>`);
  // two sugar leaves at the foot of the bud
  const sugar = FAN.sativa.filter((_, i) => i % 2 === 0);
  out.unshift(`<g transform="rotate(-38 ${f(x)} ${f(y + h * .4)})">${fan(x, y + h * .18, h * .2, sugar, fill, rim, .5)}</g><g transform="rotate(38 ${f(x)} ${f(y + h * .4)})">${fan(x, y + h * .18, h * .2, sugar, fill, rim, .5)}</g>`);
  return out.join("");
}
// The four emblems on the count cards: I leaf, II seeds, III seedling, IV the last seed.
function emblem(n, size = 72) {
  const c = size / 2, g = C.gold, k = [];
  if (n === 1) k.push(veinedLeaf(c, c - 4, size * .3, FAN.hybrid, C.leaf, g, 1));
  if (n === 2) { k.push(tigerSeed(c - 13, c + 7, 10, -28, "e2a"), tigerSeed(c + 13, c + 7, 10, 30, "e2b"), tigerSeed(c, c - 9, 11, 4, "e2c")); }
  if (n === 3) {
    // a cutting, mirrored: a pale stem with an angled cut and a node, two branches each ending in a
    // fan leaf, a pair of small leaves, and the growing tip on top
    const L = C.leaf, S = C.sage, leaf = (x, y, r, rot, blades) => `<g transform="rotate(${rot} ${f(x)} ${f(y)})">${fan(x, y - r * .55, r, blades, L, L, .35)}</g>`;
    const small = FAN.sativa.filter((_, i) => i % 2 === 0);
    for (const side of [-1, 1]) {
      k.push(`<path d="M${c} ${c + 10}Q${c + side * 5} ${c + 6} ${c + side * 15} ${c + 1}" fill="none" stroke="${S}" stroke-width="2" stroke-linecap="round"/>`);
      k.push(leaf(c + side * 15, c + 1, 14.5, side * 62, FAN.sativa));
      k.push(leaf(c + side * 1.5, c - 5, 6, side * 58, small));
    }
    k.push(`<path d="M${c - 2} ${c + 12}V${c + 31}L${c + 2} ${c + 28.5}V${c + 12}Z" fill="${S}"/>`);
    k.push(`<path d="M${c} ${c + 14}V${c - 14}" stroke="${S}" stroke-width="3" stroke-linecap="round"/>`);
    k.push(`<ellipse cx="${c}" cy="${c + 20}" rx="2.8" ry="1.7" fill="${S}"/>`);
    k.push(leaf(c, c - 12, 12, 0, FAN.sativa));
  }
  if (n === 4) {
    k.push(Array.from({ length: 12 }, (_, i) => { const t = i / 12 * Math.PI * 2, r1 = 17, r2 = i % 2 ? 22 : 27; return `M${f(c + Math.cos(t) * r1)} ${f(c + 2 + Math.sin(t) * r1)}L${f(c + Math.cos(t) * r2)} ${f(c + 2 + Math.sin(t) * r2)}`; }).reduce((d, s) => d + s, `<path d="`) + `" stroke="${g}" stroke-width="1.3" stroke-linecap="round"/>`);
    k.push(tigerSeed(c, c + 2, 12, 0, "e4"));
  }
  return `<svg class="emb" viewBox="0 0 ${size} ${size}" aria-hidden="true">${k.join("")}</svg>`;
}
// A strain's card: drawn from its traits, the same every time.
function card(s, w = 560, h = 300) {
  const r = rng(hash(s.id + ":" + s.name)), g = C.gold, night = C.night, p = [];
  const num = ROMAN(hash(s.name || s.id) % 22);
  p.push(`<rect width="${w}" height="${h}" fill="${night}"/>`);
  // a faint field of stars
  for (let i = 0; i < 34; i++) p.push(`<circle cx="${f(r() * w)}" cy="${f(r() * h)}" r="${f(.5 + r() * .9)}" fill="${g}" opacity="${f(.18 + r() * .3)}"/>`);
  // double frame with corner stars
  p.push(`<rect x="12" y="12" width="${w - 24}" height="${h - 24}" rx="10" fill="none" stroke="${g}" stroke-width="1.4"/><rect x="19" y="19" width="${w - 38}" height="${h - 38}" rx="6" fill="none" stroke="${g}" stroke-width=".6" opacity=".55"/>`);
  for (const [x, y] of [[19, 19], [w - 19, 19], [19, h - 19], [w - 19, h - 19]]) p.push(star(x, y, 7, g));
  // numeral
  p.push(`<text x="${w / 2}" y="44" text-anchor="middle" fill="${g}" font-family="Fraunces, Georgia, serif" font-size="15" letter-spacing="4">${num}</text>`);
  // halo and the moons of the flower window: one moon per week, waxing to full
  const cx = w / 2, cy = h * .5, hr = h * .3;
  p.push(`<circle cx="${cx}" cy="${cy}" r="${f(hr)}" fill="none" stroke="${g}" stroke-width=".8" opacity=".6"/><circle cx="${cx}" cy="${cy}" r="${f(hr + 6)}" fill="none" stroke="${g}" stroke-width=".5" stroke-dasharray="1 5" opacity=".7"/>`);
  const weeks = Math.max(0, Math.min(16, Math.round((s.flowerDays || 0) / 7)));
  for (let i = 0; i < weeks; i++) {
    const t = Math.PI * (1.08 + .84 * (weeks === 1 ? .5 : i / (weeks - 1))), mx = cx + Math.cos(t) * (hr + 26), my = cy + Math.sin(t) * (hr + 26) + hr * .55;
    const k = (i + 1) / weeks, mr = 4.2;
    p.push(`<circle cx="${f(mx)}" cy="${f(my)}" r="${mr}" fill="none" stroke="${g}" stroke-width=".9"/>`);
    // a time counted from seed to harvest (most autos) is not flower time: those moons stay hollow
    if (s.s2h) continue;
    if (k >= .99) p.push(`<circle cx="${f(mx)}" cy="${f(my)}" r="${mr}" fill="${g}"/>`);
    else p.push(`<path d="M${f(mx)} ${f(my - mr)}A${mr} ${mr} 0 0 1 ${f(mx)} ${f(my + mr)}A${f(mr * Math.abs(1 - 2 * k))} ${mr} 0 0 ${k < .5 ? 1 : 0} ${f(mx)} ${f(my - mr)}Z" fill="${g}"/>`);
  }
  // the lean: a veined fan leaf, or a glowing seed when the lean is a mystery
  const blades = BLADES[s.lean];
  if (blades) p.push(veinedLeaf(cx, cy - 8, hr * .72, blades, C.sage, g, 1.1));
  else p.push(`<circle cx="${cx}" cy="${cy}" r="${f(hr * .74)}" fill="${g}" opacity=".12"/>` + tigerSeed(cx, cy, hr * .6, Math.round((r() - .5) * 30), s.id));
  // left: the seeds left in the pack, up to 24, in rows of four
  const n = Math.min(24, Math.max(0, s.qty || 0));
  for (let i = 0; i < n; i++) {
    const col = i % 4, row = Math.floor(i / 4), sx = 46 + col * 17, sy = h * .3 + row * 24;
    if (s.last) p.push(`<circle cx="${sx}" cy="${sy}" r="12" fill="none" stroke="${g}" stroke-width="1" stroke-dasharray="1.5 3"/>`);
    p.push(tigerSeed(sx, sy, 7, Math.round((r() - .5) * 40), s.id + ":" + i));
  }
  // right: one star for each parent in the lineage, and a cola
  for (let i = 0; i < Math.min(4, s.parents || 0); i++) p.push(star(w - 52 - (i % 2) * 22, h * .3 + Math.floor(i / 2) * 26, 6, g));
  p.push(cola(w - 64, h * .62, 64, C.sage, night, g));
  // the name on a banner
  const name = String(s.name || "").toUpperCase(), short = name.length > 26 ? name.slice(0, 25) + "…" : name;
  const esc = t => t.replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  p.push(`<path d="M${w * .24} ${h - 42}H${w * .76}" stroke="${g}" stroke-width=".6" opacity=".6"/>`);
  p.push(`<text x="${w / 2}" y="${h - 26}" text-anchor="middle" fill="${C.paper}" font-family="Fraunces, Georgia, serif" font-size="17" font-weight="600" letter-spacing="3.5">${esc(short)}</text>`);
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(String(s.label || ""))}">${p.join("")}</svg>`;
}
// The empty vault: a single card waiting to be dealt.
function arcanaPoster(w = 600, h = 460) {
  const r = rng(7), g = C.gold, p = [];
  for (let i = 0; i < 60; i++) p.push(`<circle cx="${f(r() * w)}" cy="${f(r() * h)}" r="${f(.5 + r())}" fill="${g}" opacity="${f(.15 + r() * .35)}"/>`);
  const cx = w / 2, cy = h * .5;
  p.push(`<circle cx="${cx}" cy="${cy}" r="150" fill="none" stroke="${g}" stroke-width=".8" opacity=".5"/><circle cx="${cx}" cy="${cy}" r="160" fill="none" stroke="${g}" stroke-width=".6" stroke-dasharray="1 6" opacity=".7"/>`);
  p.push(`<path d="M${cx + 96} ${cy - 150}a34 34 0 1 0 30 52a28 28 0 1 1 -30 -52Z" fill="${g}" opacity=".9"/>`);
  p.push(veinedLeaf(cx, cy - 18, 108, FAN.sativa, C.sage, g, 1.4));
  for (const [x, y, rot] of [[cx - 150, cy + 130, -30], [cx - 120, cy + 152, 12], [cx + 136, cy + 140, 26]]) p.push(tigerSeed(x, y, 13, rot, "poster" + x));
  for (const [x, y, s] of [[70, 70, 9], [w - 60, h - 60, 7], [90, h - 110, 6], [w - 110, 120, 5]]) p.push(star(x, y, s, g));
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${p.join("")}</svg>`;
}
// The brand seal: one seed, sage and gold, in a soft glow.
const seal = (size = 64) => `<svg class="deco seal" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><defs><radialGradient id="sealGlow"><stop offset="0" stop-color="${C.gold}" stop-opacity=".45"/><stop offset="1" stop-color="${C.gold}" stop-opacity="0"/></radialGradient></defs><circle cx="32" cy="33" r="30" fill="url(#sealGlow)"/>${seedArt(32, 33, 15, C.sage, C.gold, 0, 1.6)}</svg>`;

const brandDeco = () => seal(56);
window.SVArt = { glyph, pack: card, poster: arcanaPoster, emblem, seal, brandDeco, shape, C, LIB, SET };
})();
