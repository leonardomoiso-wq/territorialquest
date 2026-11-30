/**
 * Laboratorio della carta 3D: costruisce i soggetti di Territorial Quest come strati di carta
 * con spessore e bordo a inchiostro. Funzioni pure: ricevono three.js e un contesto che decide
 * i materiali (colori pieni, spenti o animati), così le stesse forme servono a miniature,
 * schede vive e isola della pagina iniziale.
 */
import type * as T3 from "three";
import type { SVGLoader as SVGLoaderType } from "three/examples/jsm/loaders/SVGLoader.js";
import { ENVIRONMENTS } from "@/domain/environment";
import { BASE, ENV_COLOR, FORM_COLOR, HUE, PLACE_COLOR } from "@/domain/palette";
import { PLACE_CATEGORIES } from "@/domain/types";
import { ICONS } from "@/ui/icons";
import { decodeAvatar, TONES } from "@/domain/avatar";

export type Subject =
  | { kind: "ambiente"; id: string }
  | { kind: "luogo"; id: string }
  | { kind: "forma"; id: string }
  | { kind: "figura"; id: string };

export const subjectKey = (s: Subject) => `${s.kind}-${s.id}`;
export const ENV_IDS = ENVIRONMENTS.map((e) => e.id);
export const PLACE_IDS = PLACE_CATEGORIES.map((c) => c.id);

/** Colore d'accento di un soggetto, dalla palette. */
export function accentOf(s: Subject): string {
  if (s.kind === "ambiente") return ENV_COLOR[s.id as keyof typeof ENV_COLOR]?.color ?? HUE.leaf;
  if (s.kind === "luogo") return PLACE_COLOR[s.id as keyof typeof PLACE_COLOR] ?? BASE.graphite;
  if (s.kind === "figura") return HUE.leaf;
  return FORM_COLOR[s.id as keyof typeof FORM_COLOR] ?? HUE.leaf;
}

export interface Ctx {
  T: typeof T3;
  SVG: typeof SVGLoaderType;
  /** Materiale opaco illuminato per un colore. */
  mat: (hex: string) => T3.Material;
  /** Materiale piatto (non illuminato) per i segni stampati. */
  flat: (hex: string) => T3.Material;
  line: T3.LineBasicMaterial;
  /** Geometrie da liberare alla fine. */
  keep: (g: { dispose: () => void }) => void;
}

/* ---------------------------------------------------------------- utensili */
const rand = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

function piece(c: Ctx, g: T3.BufferGeometry, hex: string, outline = true): T3.Mesh {
  c.keep(g);
  const m = new c.T.Mesh(g, c.mat(hex));
  m.castShadow = true; m.receiveShadow = true;
  if (outline) { const e = new c.T.EdgesGeometry(g, 35); c.keep(e); m.add(new c.T.LineSegments(e, c.line)); }
  return m;
}

function ring(c: Ctx, r: number, sides = 6, wobble = 0, seed = 1): T3.Shape {
  const s = new c.T.Shape(), n = sides === 6 ? 6 : 48;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (1 + wobble * Math.sin(a * 3 + seed) * Math.cos(a * 2 + seed * 0.7));
    const x = rr * Math.cos(a), y = rr * Math.sin(a);
    if (i) s.lineTo(x, y); else s.moveTo(x, y);
  }
  return s;
}

/** Strato orizzontale: forma estrusa verso l'alto, appoggiata a quota y. */
function slab(c: Ctx, shape: T3.Shape, depth: number, y: number, hex: string, outline = true): T3.Mesh {
  const g = new c.T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 16 });
  g.rotateX(-Math.PI / 2);
  const m = piece(c, g, hex, outline);
  m.position.y = y;
  return m;
}

/** Elemento che «cresce» nell'animazione d'apertura. */
const grows = <O extends T3.Object3D>(o: O, delay = 0): O => { o.userData.grow = delay; return o; };

/** Segno stampato: un'icona del set (tratto) resa come carta piatta sottile, nel piano XY. */
export function printed(c: Ctx, name: string, size: number, hex: string, width = 1.9): T3.Group {
  const g = new c.T.Group();
  const d = ICONS[name] ?? ICONS["luogo-altro"];
  const data = new c.SVG().parse(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${d}" fill="none" stroke="#000" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
  const style = c.SVG.getStrokeStyle(width, "#000", "round", "round");
  for (const p of data.paths) for (const sub of p.subPaths) {
    const geo = c.SVG.pointsToStroke(sub.getPoints(), style);
    if (!geo) continue;
    c.keep(geo);
    g.add(new c.T.Mesh(geo, c.flat(hex)));
  }
  const k = size / 24;
  g.scale.set(k, -k, k);
  g.position.set(-size / 2, size / 2, 0);
  const wrap = new c.T.Group(); wrap.add(g);
  return wrap;
}

/* ------------------------------------------------------------ tessere */
const TOP = 0.255;

function tileBase(c: Ctx, accent: string): T3.Group {
  const g = new c.T.Group();
  g.add(slab(c, ring(c, 1.0), 0.05, 0, BASE.ink, false));
  g.add(slab(c, ring(c, 0.975), 0.17, 0.05, accent));
  g.add(slab(c, ring(c, 0.96), 0.035, 0.22, BASE.card));
  return g;
}

/** Colore tra due esadecimali. */
export function mixHex(a: string, b: string, k: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, "0")).join("");
}

function contours(c: Ctx, g: T3.Group, accent: string, radii: number[], seed = 3) {
  radii.forEach((r, i) => {
    const s = ring(c, r, 48, 0.06, seed + i);
    s.holes.push(ring(c, r - 0.05, 48, 0.06, seed + i));
    g.add(slab(c, s, 0.01, TOP + i * 0.008, mixHex(BASE.card, accent, 0.3), false));
  });
}

function trail(c: Ctx, g: T3.Group, from = -0.6, span = 1.25, r = 0.86) {
  const dot = new c.T.CylinderGeometry(0.018, 0.018, 0.012, 10); c.keep(dot);
  for (let i = 0; i < 24; i++) {
    const a = from + (i / 23) * Math.PI * span;
    const m = new c.T.Mesh(dot, c.mat(BASE.ink)); m.position.set(r * Math.cos(a), TOP + 0.008, r * Math.sin(a)); g.add(m);
  }
}

function spots(r: () => number, n: number, radius: number, gap: number): [number, number][] {
  const out: [number, number][] = [];
  for (let t = 0; out.length < n && t < 500; t++) {
    const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * radius;
    const p: [number, number] = [rr * Math.cos(a), rr * Math.sin(a)];
    if (out.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > gap)) out.push(p);
  }
  return out.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
}

function house(c: Ctx, accent: string, w: number, d: number, h: number, tower = false): T3.Group {
  const g = new c.T.Group();
  const body = piece(c, new c.T.BoxGeometry(w, h, d), BASE.edge); body.position.y = h / 2; g.add(body);
  if (tower) {
    const top = piece(c, new c.T.BoxGeometry(w * 1.25, 0.05, d * 1.25), accent); top.position.y = h + 0.025; g.add(top);
  } else {
    const rs = new c.T.Shape(); rs.moveTo(-w / 2 - 0.012, 0); rs.lineTo(w / 2 + 0.012, 0); rs.lineTo(0, w * 0.55); rs.closePath();
    const rg = new c.T.ExtrudeGeometry(rs, { depth: d + 0.02, bevelEnabled: false }); rg.translate(0, 0, -(d + 0.02) / 2);
    const roof = piece(c, rg, accent); roof.position.y = h; g.add(roof);
  }
  const win = new c.T.BoxGeometry(0.026, 0.036, 0.006); c.keep(win);
  for (let row = 0; row < Math.max(1, Math.floor(h / 0.11)); row++) for (const sx of [-w / 4, w / 4]) {
    const m = new c.T.Mesh(win, c.mat(BASE.ink)); m.position.set(sx, 0.07 + row * 0.1, d / 2 + 0.003); g.add(m);
  }
  return g;
}

function pine(c: Ctx, hex: string, h: number): T3.Group {
  const g = new c.T.Group();
  const trunk = piece(c, new c.T.CylinderGeometry(0.018, 0.022, h * 0.3, 6), BASE.ink, false); trunk.position.y = h * 0.15; g.add(trunk);
  for (let i = 0; i < 3; i++) {
    const r = 0.11 * (1 - i * 0.22), ch = h * 0.42;
    const cone = piece(c, new c.T.ConeGeometry(r, ch, 7), i % 2 ? mixHex(hex, BASE.edge, 0.25) : hex);
    cone.position.y = h * 0.3 + i * h * 0.2 + ch / 2; g.add(cone);
  }
  return g;
}

function roundTree(c: Ctx, hex: string, h: number): T3.Group {
  const g = new c.T.Group();
  const trunk = piece(c, new c.T.CylinderGeometry(0.018, 0.024, h * 0.45, 6), BASE.ink, false); trunk.position.y = h * 0.22; g.add(trunk);
  const crown = piece(c, new c.T.IcosahedronGeometry(h * 0.32, 0), hex); crown.position.y = h * 0.62; g.add(crown);
  return g;
}

/** Decorazioni sopra la tessera, una per ambiente. */
const DECOR: Record<string, (c: Ctx, g: T3.Group, accent: string, r: () => number) => void> = {
  urbano(c, g, accent, r) {
    contours(c, g, accent, [0.9, 0.8]);
    trail(c, g);
    spots(r, 12, 0.56, 0.24).forEach(([x, z], i) => {
      const tower = i === 5;
      const h = house(c, accent, 0.13 + r() * 0.06, 0.13 + r() * 0.06, tower ? 0.62 : 0.14 + r() * 0.22, tower);
      h.position.set(x, TOP, z); h.rotation.y = Math.round(r() * 3) * (Math.PI / 2) + (r() - 0.5) * 0.25;
      g.add(grows(h, 0.3 + i * 0.06));
    });
  },
  verde(c, g, accent, r) {
    contours(c, g, accent, [0.88]);
    const lawn = ring(c, 0.42, 48, 0.12, 5);
    const l = slab(c, lawn, 0.02, TOP, mixHex(accent, BASE.edge, 0.55), false); l.position.x = 0.18; l.position.z = 0.2; g.add(l);
    trail(c, g, 0.4, 1.0, 0.7);
    spots(r, 11, 0.7, 0.22).forEach(([x, z], i) => {
      const t = i % 3 === 0 ? roundTree(c, mixHex(accent, BASE.ink, 0.15), 0.42 + r() * 0.15) : pine(c, accent, 0.38 + r() * 0.25);
      t.position.set(x, TOP, z); g.add(grows(t, 0.3 + i * 0.05));
    });
  },
  acqua(c, g, accent, r) {
    contours(c, g, accent, [0.9]);
    // fiume: nastro curvo che attraversa la tessera
    const s = new c.T.Shape(), pts: [number, number][] = [];
    for (let i = 0; i <= 30; i++) { const t = i / 30; pts.push([-0.95 + t * 1.9, 0.28 * Math.sin(t * Math.PI * 2)]); }
    pts.forEach(([x, y], i) => (i ? s.lineTo(x, y + 0.17) : s.moveTo(x, y + 0.17)));
    [...pts].reverse().forEach(([x, y]) => s.lineTo(x, y - 0.17));
    s.closePath();
    const river = slab(c, s, 0.03, TOP, accent); g.add(river);
    pts.filter((_, i) => i % 5 === 2).forEach(([x, y], i) => {
      const w = piece(c, new c.T.BoxGeometry(0.16, 0.012, 0.025), BASE.edge, false); w.position.set(x, TOP + 0.04, -(y + (i % 2 ? 0.05 : -0.05))); g.add(grows(w, 0.4 + i * 0.05));
    });
    spots(r, 6, 0.75, 0.3).filter(([x, z]) => Math.abs(-z - 0.28 * Math.sin(((x + 0.95) / 1.9) * Math.PI * 2)) > 0.3).forEach(([x, z], i) => {
      const t = pine(c, HUE.leaf, 0.3 + r() * 0.12); t.position.set(x, TOP, z); g.add(grows(t, 0.5 + i * 0.06));
    });
  },
  rilievo(c, g, accent, r) {
    // colline a strati: sagome sovrapposte sempre più piccole
    [0.78, 0.6, 0.44, 0.28, 0.14].forEach((rad, i) => {
      const m = slab(c, ring(c, rad, 48, 0.12, 2 + i), 0.075, TOP + i * 0.075, i % 2 ? mixHex(accent, BASE.edge, 0.45) : BASE.edge);
      m.position.x = -0.05 + i * 0.03; g.add(grows(m, 0.25 + i * 0.1));
    });
    void r;
  },
  rurale(c, g, accent, r) {
    contours(c, g, accent, [0.9]);
    for (let i = 0; i < 6; i++) {
      const strip = piece(c, new c.T.BoxGeometry(1.2, 0.03, 0.15), i % 2 ? mixHex(accent, BASE.edge, 0.5) : accent);
      strip.position.set(-0.05, TOP + 0.015, -0.45 + i * 0.17); strip.rotation.y = 0.35; g.add(grows(strip, 0.2 + i * 0.05));
    }
    const hay = new c.T.Group();
    const cyl = piece(c, new c.T.CylinderGeometry(0.1, 0.11, 0.12, 12), mixHex(accent, BASE.edge, 0.25)); cyl.position.y = 0.06; hay.add(cyl);
    const top = piece(c, new c.T.ConeGeometry(0.11, 0.12, 12), accent); top.position.y = 0.18; hay.add(top);
    hay.position.set(0.45, TOP + 0.03, 0.42); g.add(grows(hay, 0.6));
    void r;
  },
  costa(c, g, accent, r) {
    // metà sabbia, metà acqua
    const water = new c.T.Shape();
    water.moveTo(-0.95, -0.1);
    for (let i = 0; i <= 20; i++) { const t = i / 20; water.lineTo(-0.95 + t * 1.9, -0.1 + 0.08 * Math.sin(t * Math.PI * 3)); }
    water.lineTo(0.48, -0.83); water.lineTo(-0.48, -0.83); water.closePath();
    g.add(slab(c, water, 0.03, TOP, HUE.river));
    const sand = ring(c, 0.5, 48, 0.1, 4);
    const sd = slab(c, sand, 0.025, TOP, accent, false); sd.position.z = -0.35; g.add(sd);
    spots(r, 7, 0.55, 0.16).forEach(([x, z], i) => {
      if (-z < 0.15) return;
      const st = piece(c, new c.T.DodecahedronGeometry(0.05 + r() * 0.04, 0), mixHex(BASE.graphite, BASE.edge, 0.4)); st.scale.y = 0.6;
      st.position.set(x, TOP + 0.04, z); g.add(grows(st, 0.3 + i * 0.05));
    });
    const umb = new c.T.Group();
    const pole = piece(c, new c.T.CylinderGeometry(0.012, 0.012, 0.36, 6), BASE.ink, false); pole.position.y = 0.18; umb.add(pole);
    const top = piece(c, new c.T.ConeGeometry(0.2, 0.08, 10), HUE.brick); top.position.y = 0.38; umb.add(top);
    umb.position.set(-0.2, TOP, -0.35); g.add(grows(umb, 0.6));
  },
  industriale(c, g, accent, r) {
    contours(c, g, accent, [0.88]);
    // binari
    for (const dz of [-0.04, 0.04]) { const rail = piece(c, new c.T.BoxGeometry(1.5, 0.012, 0.012), BASE.ink, false); rail.position.set(0, TOP + 0.02, 0.5 + dz); rail.rotation.y = 0.1; g.add(rail); }
    for (let i = 0; i < 9; i++) { const sl = piece(c, new c.T.BoxGeometry(0.03, 0.01, 0.14), BASE.graphite, false); sl.position.set(-0.65 + i * 0.16, TOP + 0.01, 0.5 - (-0.65 + i * 0.16) * 0.1); g.add(sl); }
    // capannone con tetto a shed
    const shed = new c.T.Group();
    const body = piece(c, new c.T.BoxGeometry(0.75, 0.22, 0.42), BASE.edge); body.position.y = 0.11; shed.add(body);
    for (let i = 0; i < 4; i++) {
      const s = new c.T.Shape(); s.moveTo(0, 0); s.lineTo(0.18, 0); s.lineTo(0.18, 0.1); s.closePath();
      const rg = new c.T.ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: false }); rg.translate(-0.375 + i * 0.1875, 0.22, -0.21);
      shed.add(piece(c, rg, accent));
    }
    shed.position.set(-0.1, TOP, -0.08); g.add(grows(shed, 0.3));
    const chim = piece(c, new c.T.CylinderGeometry(0.045, 0.06, 0.7, 10), mixHex(accent, BASE.ink, 0.2)); chim.position.set(0.42, TOP + 0.35, -0.3); g.add(grows(chim, 0.5));
    const band = piece(c, new c.T.CylinderGeometry(0.048, 0.048, 0.05, 10), BASE.edge, false); band.position.set(0.42, TOP + 0.6, -0.3); g.add(grows(band, 0.55));
    void r;
  },
};

export function buildTile(c: Ctx, id: string, accent: string = ENV_COLOR[id as keyof typeof ENV_COLOR]?.color ?? HUE.leaf): T3.Group {
  const g = tileBase(c, accent);
  (DECOR[id] ?? DECOR.urbano)(c, g, accent, rand(7 + id.length * 13));
  return g;
}

/* ------------------------------------------------------------- paline */
function board(c: Ctx, w: number, h: number, right: boolean, hex: string): T3.Mesh {
  const s = new c.T.Shape(), tip = h * 0.55;
  s.moveTo(0, 0); s.lineTo(w - tip, 0); s.lineTo(w, h / 2); s.lineTo(w - tip, h); s.lineTo(0, h); s.closePath();
  const g = new c.T.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false });
  g.translate(-w * 0.32, -h / 2, -0.025);
  if (!right) { g.scale(-1, 1, 1); g.computeVertexNormals(); }
  return piece(c, g, hex);
}

export function buildSign(c: Ctx, id: string, accent: string = PLACE_COLOR[id as keyof typeof PLACE_COLOR] ?? BASE.graphite): T3.Group {
  const g = new c.T.Group();
  g.add(slab(c, ring(c, 0.5, 48), 0.03, 0, BASE.ink, false));
  g.add(slab(c, ring(c, 0.48, 48), 0.05, 0.03, BASE.card));
  const post = piece(c, new c.T.BoxGeometry(0.11, 1.2, 0.11), BASE.edge); post.position.y = 0.08 + 0.6; g.add(grows(post, 0.15));
  // tre tabelle: la grande al centro porta il simbolo del tipo di luogo
  const boards: [number, number, boolean, number][] = [[1.13, 0.78, true, 0.2], [0.85, 1.05, false, 0.34], [0.58, 0.7, true, 0.2]];
  boards.forEach(([y, w, right, h], i) => {
    const b = board(c, w, h, right, i === 1 ? accent : mixHex(accent, BASE.edge, 0.25));
    b.position.set(0, y, 0.075); g.add(grows(b, 0.35 + i * 0.1));
  });
  const ic = printed(c, `luogo-${id}`, 0.26, BASE.edge, 2.3);
  ic.position.set(-0.3, 0.85, 0.107); g.add(grows(ic, 0.6));
  // ciuffi d'erba di carta
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3, rr = 0.28 + (i % 2) * 0.1;
    const tuft = piece(c, new c.T.ConeGeometry(0.035, 0.14 + (i % 3) * 0.04, 4), mixHex(HUE.leaf, BASE.edge, i % 2 ? 0.45 : 0.1), false);
    tuft.position.set(rr * Math.cos(a), 0.08 + 0.07, rr * Math.sin(a)); g.add(grows(tuft, 0.2 + i * 0.03));
  }
  return g;
}

/* ------------------------------------------------------------ gettoni */
export function buildToken(c: Ctx, id: string, accent: string = FORM_COLOR[id as keyof typeof FORM_COLOR] ?? HUE.leaf): T3.Group {
  const g = new c.T.Group();
  const coin = new c.T.Group();
  coin.add(slab(c, ring(c, 0.66, 48), 0.05, 0, BASE.ink, false));
  coin.add(slab(c, ring(c, 0.64, 48), 0.16, 0.05, accent));
  coin.add(slab(c, ring(c, 0.58, 48), 0.03, 0.21, BASE.card));
  const ic = printed(c, `forma-${id}`, 0.66, BASE.ink, 1.7);
  // il simbolo è ruotato verso chi guarda (la camera sta a tre quarti, 45° a destra)
  ic.rotation.x = -Math.PI / 2;
  const face = new c.T.Group(); face.add(ic); face.rotation.y = VIEW_YAW; face.position.y = 0.245; coin.add(grows(face, 0.45));
  // l'orlo a puntini, come un sentiero intorno al gettone
  const dot = new c.T.CylinderGeometry(0.016, 0.016, 0.012, 8); c.keep(dot);
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; const m = new c.T.Mesh(dot, c.mat(accent)); m.position.set(0.52 * Math.cos(a), 0.246, 0.52 * Math.sin(a)); coin.add(m); }
  coin.rotation.x = 0.1;
  g.add(coin);
  return g;
}

export function buildSubject(c: Ctx, s: Subject, accent?: string): T3.Group {
  if (s.kind === "figura") return buildFigure(c, accent ?? HUE.leaf, s.id);
  if (s.kind === "ambiente") return buildTile(c, s.id, accent);
  if (s.kind === "luogo") return buildSign(c, s.id, accent);
  return buildToken(c, s.id, accent);
}

/* ------------------------------------------------------------- scena */
/** Direzione da cui le camere guardano i soggetti (radianti attorno all'asse verticale). */
export const VIEW_YAW = 0.78;
export function stage(T: typeof T3) {
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xffffff, 0xd9d9d4, 1.9));
  const sun = new T.DirectionalLight(0xffffff, 1.6);
  sun.position.set(2.5, 5, 1.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 20 });
  scene.add(sun);
  const ground = new T.Mesh(new T.PlaneGeometry(20, 20), new T.ShadowMaterial({ opacity: 0.16 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.002; ground.receiveShadow = true;
  scene.add(ground);
  return { scene, sun, ground };
}

/** Inquadra un oggetto: camera in prospettiva dall'alto di tre quarti. */
export function frame(T: typeof T3, camera: T3.PerspectiveCamera, obj: T3.Object3D, pad = 1.15, yaw = VIEW_YAW, pitch = 0.62) {
  const box = new T.Box3().setFromObject(obj), size = box.getSize(new T.Vector3()), center = box.getCenter(new T.Vector3());
  const r = size.length() / 2 * pad;
  const dist = r / Math.sin((camera.fov * Math.PI) / 360);
  camera.position.set(center.x + dist * Math.cos(pitch) * Math.sin(yaw), center.y + dist * Math.sin(pitch), center.z + dist * Math.cos(pitch) * Math.cos(yaw));
  camera.lookAt(center);
}

/** Grigio della stessa luminosità, schiarito: per i soggetti non ancora trovati o le zone spente. */
export function mutedHex(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const l = 0.299 * r + 0.587 * g + 0.114 * b;
  const v = Math.round(l * 0.35 + 215 * 0.65);
  return "#" + [v, v, v + 2].map((x) => Math.min(255, x).toString(16).padStart(2, "0")).join("");
}

/* ------------------------------------------------------------- figura */
/** Sagoma di carta nel piano verticale: forma 2D estrusa in profondità, alla quota z. */
function cut(c: Ctx, shape: T3.Shape, depth: number, z: number, hex: string, outline = true): T3.Mesh {
  const g = new c.T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 14 });
  g.translate(0, 0, z - depth / 2);
  return piece(c, g, hex, outline);
}
const rect = (c: Ctx, x0: number, y0: number, x1: number, y1: number, r = 0) => {
  const s = new c.T.Shape();
  if (!r) { s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.closePath(); return s; }
  s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s;
};
const disc = (c: Ctx, x: number, y: number, r: number, from = 0, to = Math.PI * 2) => {
  const s = new c.T.Shape(); s.absarc(x, y, r, from, to, false); if (to - from < Math.PI * 2) s.closePath(); return s;
};

/**
 * Personaggio in carta ritagliata: una sagoma in piedi, a strati con spessore e bordo a inchiostro,
 * come le tessere e le paline. Tre personaggi; maglia nel colore della squadra. Alto circa 1,15 unità.
 */
export function buildFigure(c: Ctx, color: string, code?: string | null): T3.Group {
  const av = decodeAvatar(code), tone = TONES[av.tone], dark = mixHex(color, BASE.ink, 0.25);
  const g = new c.T.Group();
  // basetta tonda di carta
  g.add(slab(c, ring(c, 0.36, 48), 0.03, 0, BASE.ink, false));
  g.add(slab(c, ring(c, 0.34, 48), 0.05, 0.03, mixHex(color, BASE.edge, 0.6)));
  const fig = new c.T.Group(); fig.position.y = 0.08; g.add(fig);
  const D = 0.09; // spessore della carta della sagoma

  // dietro: zaino (esploratrice)
  if (av.char === "esploratrice") {
    fig.add(cut(c, rect(c, -0.2, 0.38, 0.2, 0.74, 0.05), 0.1, -0.1, tone));
    fig.add(cut(c, rect(c, -0.2, 0.62, 0.2, 0.74, 0.05), 0.11, -0.1, mixHex(tone, BASE.edge, 0.3)));
  }
  // gambe e scarpe
  for (const x of [-0.11, 0.03]) {
    fig.add(cut(c, rect(c, x, 0.04, x + 0.08, 0.4), D, 0, av.char === "naturalista" ? mixHex(tone, BASE.ink, 0.2) : tone));
    fig.add(cut(c, rect(c, x - 0.01, 0, x + 0.11, 0.06, 0.02), D + 0.02, 0.01, BASE.ink, false));
  }
  // busto: trapezio con spalle tonde
  const torso = new c.T.Shape();
  torso.moveTo(-0.16, 0.36); torso.lineTo(0.16, 0.36); torso.lineTo(0.19, 0.7);
  torso.quadraticCurveTo(0.19, 0.8, 0.1, 0.8); torso.lineTo(-0.1, 0.8); torso.quadraticCurveTo(-0.19, 0.8, -0.19, 0.7); torso.closePath();
  fig.add(cut(c, torso, D, 0, color));
  // braccia
  fig.add(cut(c, rect(c, -0.26, 0.42, -0.18, 0.76, 0.035), D, 0.005, dark));
  fig.add(cut(c, rect(c, 0.18, 0.42, 0.26, 0.76, 0.035), D, 0.005, dark));
  // collo e testa
  fig.add(cut(c, rect(c, -0.04, 0.78, 0.04, 0.84), D * 0.8, 0, BASE.edge, false));
  fig.add(cut(c, disc(c, 0, 0.95, 0.13), D, 0, BASE.edge));
  // occhi e guance
  const eye = new c.T.CylinderGeometry(0.014, 0.014, 0.01, 8); eye.rotateX(Math.PI / 2); c.keep(eye);
  for (const x of [-0.045, 0.045]) { const e = new c.T.Mesh(eye, c.mat(BASE.ink)); e.position.set(x, 0.95, D / 2 + 0.006); fig.add(e); }
  const cheek = new c.T.CylinderGeometry(0.018, 0.018, 0.008, 8); cheek.rotateX(Math.PI / 2); c.keep(cheek);
  for (const x of [-0.075, 0.075]) { const e = new c.T.Mesh(cheek, c.mat(mixHex(HUE.brick, BASE.edge, 0.5))); e.position.set(x, 0.91, D / 2 + 0.005); fig.add(e); }

  if (av.char === "esploratrice") {
    // capelli: calotta e chignon; spallacci dello zaino
    fig.add(cut(c, disc(c, 0, 0.97, 0.145, 0, Math.PI), D + 0.03, -0.005, tone));
    fig.add(cut(c, disc(c, 0, 1.12, 0.06), D, -0.01, tone));
    for (const x of [-0.13, 0.09]) fig.add(cut(c, rect(c, x, 0.46, x + 0.04, 0.8), 0.012, D / 2 + 0.006, mixHex(tone, BASE.ink, 0.15), false));
  } else if (av.char === "cartografo") {
    // coppola con visiera, sciarpa, rotolo di mappa sotto il braccio
    fig.add(cut(c, disc(c, 0, 1.0, 0.15, 0, Math.PI), D + 0.04, 0, tone));
    fig.add(cut(c, rect(c, -0.02, 0.985, 0.24, 1.02, 0.015), D + 0.04, 0.01, mixHex(tone, BASE.ink, 0.2)));
    fig.add(cut(c, rect(c, -0.15, 0.74, 0.15, 0.82, 0.03), D + 0.03, 0.005, mixHex(tone, BASE.edge, 0.35)));
    const roll = piece(c, new c.T.CylinderGeometry(0.045, 0.045, 0.42, 14), BASE.edge);
    roll.rotation.z = 1.15; roll.position.set(0.08, 0.5, D / 2 + 0.05); fig.add(roll);
    const tie = piece(c, new c.T.CylinderGeometry(0.048, 0.048, 0.03, 14), HUE.brick, false);
    tie.rotation.z = 1.15; tie.position.set(0.08, 0.5, D / 2 + 0.05); fig.add(tie);
  } else {
    // cappello a tesa larga, binocolo al collo, bastone
    fig.add(cut(c, rect(c, -0.27, 1.02, 0.27, 1.06, 0.02), D + 0.08, 0, tone));
    fig.add(cut(c, rect(c, -0.13, 1.05, 0.13, 1.16, 0.04), D + 0.02, 0, mixHex(tone, BASE.ink, 0.15)));
    fig.add(cut(c, rect(c, -0.13, 1.05, 0.13, 1.08), D + 0.03, 0, mixHex(tone, BASE.edge, 0.4), false));
    for (const x of [-0.05, 0.05]) fig.add(cut(c, disc(c, x, 0.62, 0.042), 0.05, D / 2 + 0.03, BASE.ink));
    fig.add(cut(c, rect(c, 0.3, 0.0, 0.33, 0.92, 0.01), 0.04, 0.02, mixHex(HUE.rust, BASE.ink, 0.2)));
  }
  return g;
}

/* ----------------------------------------------------- segni della mappa */
/**
 * Gettone di un luogo per la mappa: esagono di carta piatto, leggibile dall'alto, largo 2 unità.
 * Stato: «da» faccia bianca e simbolo colorato; «ok» faccia colorata e simbolo bianco; «done» come «ok» con anello ocra.
 */
export function buildMarker(c: Ctx, id: string, state: "da" | "ok" | "done", accent: string = PLACE_COLOR[id as keyof typeof PLACE_COLOR] ?? BASE.graphite): T3.Group {
  const g = new c.T.Group();
  const lit = state !== "da";
  g.add(slab(c, ring(c, 1.0), 0.06, 0, BASE.ink, false));
  g.add(slab(c, ring(c, 0.97), 0.2, 0.06, accent));
  g.add(slab(c, ring(c, 0.86), 0.04, 0.26, lit ? accent : BASE.edge, false));
  const ic = printed(c, `luogo-${id}`, 1.25, lit ? BASE.edge : accent, 2.4);
  ic.rotation.x = -Math.PI / 2;
  const face = new c.T.Group(); face.add(ic); face.position.y = 0.305; g.add(face);
  if (state === "done") {
    const r = ring(c, 1.22, 48); r.holes.push(ring(c, 1.06, 48));
    g.add(slab(c, r, 0.08, 0.02, HUE.glow));
  }
  return g;
}

/** Pedina di chi gioca: corpo nel colore della squadra, testa con il colore del personaggio. Larga circa 0,7 unità. */
export function buildPawn(c: Ctx, color: string, code?: string | null): T3.Group {
  const tone = TONES[decodeAvatar(code).tone];
  const g = new c.T.Group();
  g.add(slab(c, ring(c, 0.34, 32), 0.06, 0, BASE.ink, false));
  g.add(slab(c, ring(c, 0.32, 32), 0.08, 0.06, color));
  const body = piece(c, new c.T.ConeGeometry(0.22, 0.55, 18), color); body.position.y = 0.14 + 0.27; g.add(body);
  const head = piece(c, new c.T.SphereGeometry(0.16, 16, 12), BASE.edge); head.position.y = 0.76; g.add(head);
  const cap = piece(c, new c.T.SphereGeometry(0.165, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.6), tone); cap.position.y = 0.77; g.add(cap);
  return g;
}
