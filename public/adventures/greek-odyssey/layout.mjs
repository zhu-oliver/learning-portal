// Pure map geometry: terrain height, platforms and colliders shared by the renderer and the tests.
import { NPCS, REGIONS } from "./content.mjs";

export const BOUNDS = { minX: -102, maxX: 102, minZ: -106, maxZ: 132 };
export const PLAYER_RADIUS = 0.45;
export const SPAWN = { x: 0, z: 16 };
export const CRETE_DOCK = { x: 0, z: 88 };

const clamp01 = v => Math.min(1, Math.max(0, v));
export const smooth = (e0, e1, x) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };

export const coastZ = x => 62 + Math.sin(x * 0.045) * 4 + Math.sin(x * 0.13 + 1) * 1.5;
export function landMask(x, z) {
  const coast = coastZ(x);
  const mainland = smooth(coast + 5, coast - 3, z);
  const island = smooth(30, 22, Math.hypot(x / 1.25, z - 104));
  return Math.max(mainland, island);
}

const acropolisRise = (x, z) => 7 * smooth(36, 21, Math.hypot(x, (z + 72) * 1.15));

function flatFactor(x, z) {
  let f = 1;
  for (const r of REGIONS) f = Math.min(f, smooth(r.r * 0.8, r.r + 10, Math.hypot(x - r.x, z - r.z)));
  return f;
}

export function heightAt(x, z) {
  const m = landMask(x, z);
  let h = -4 + 5 * m;
  h += m * flatFactor(x, z) * (0.4 + 0.7 * Math.sin(x * 0.07) * Math.cos(z * 0.05) + 0.35 * Math.sin(x * 0.19 + z * 0.11));
  h += acropolisRise(x, z);
  const edge = Math.max(Math.abs(x) - 104, -z - 108, 0);
  if (edge > 0) {
    // Ridged peaks and gullies so the boundary range reads as mountains rather than a smooth wall.
    const ridge = 1 - Math.abs(Math.sin(x * 0.083 + Math.cos(z * 0.061) * 2.1) * Math.cos(z * 0.074 - x * 0.032));
    const gully = Math.abs(Math.sin(x * 0.29 - z * 0.23 + Math.sin(x * 0.11) * 1.5));
    h += edge * edge * 0.035 + edge * 0.4 + Math.min(1, edge / 10) * (ridge * ridge * 16 + gully * 3.5 - 4);
  }
  return h;
}

// ---- Structures (positions are shared with the renderer) ----
export const PARTHENON = { x: 0, z: -72, w: 34, d: 16, nx: 17, nz: 8, h: 6.4, steps: 3 };
export const ERECHTHEION = { x: -6, z: -87, w: 8, d: 5, nx: 5, nz: 3, h: 4.2, steps: 2 };
export const ORTHIA = { x: -70, z: 50, w: 9, d: 5.5, nx: 6, nz: 4, h: 4, steps: 2 };
export const TEMPLES = [PARTHENON, ERECHTHEION, ORTHIA];
export const PROPYLAEA = { z: -54, xs: [-5.4, -3.6, -1.8, 1.8, 3.6, 5.4] };
export const THOLOS = { x: 0, z: 3, r: 9, angles: [1, 2, 3, 4, 6, 7, 8, 9].map(k => (k * Math.PI) / 5) };
export const STOA = { x: 49, z: -52.5, w: 32, d: 7, columns: 15 };
export const BEMA = { x: -41, z: -56, w: 5, d: 3, h: 1.2 };
export const SCHOOL = { x: -40.5, z: 14, w: 7, d: 6 };
export const TENTS = [[-88, -2], [-86, -11], [-78, -13], [-73, 3], [-91, 3]];
export const DUMMIES = [[-74, -8], [-71, -5], [-76, -2.5]];
export const CAMPFIRE = { x: -83, z: -5 };
export const HOUSES = [{ x: -72, z: 32, w: 5, d: 4 }, { x: -60, z: 41, w: 4, d: 4 }, { x: -46, z: -30, w: 5, d: 4 }, { x: 30, z: -28, w: 4, d: 4 }, { x: -18, z: -22, w: 5, d: 4 }];
export const STALL = { x: 12.5, z: 10, w: 2.6, d: 1.6 };
export const STADIUM = { x0: 38, x1: 82, z: 6, banks: [-1.5, 13.5] };
export const MYCENAE = { x: 74, z: 32, r: 15, gateAngle: Math.PI, gateHalf: 0.16, gate: { x: 59, z: 32, r: 2.3 } };
export const MEGARON = { x: 78, z: 29, w: 8, d: 6 };
export const KNOSSOS = { north: { x: 0, z: 114, w: 18, d: 4 }, west: { x: -13, z: 104, w: 4, d: 14 }, eastColumnsX: 12, eastZ: [96, 100, 104, 108, 112] };
export const BULL = { x: 10, z: 90 };
export const PIERS = [{ x: 0, z: 63.5, w: 3, d: 13 }, { x: -6, z: 80, w: 3, d: 8 }];

export function mycenaeBoulders() {
  const list = [];
  const n = 48;
  for (let k = 0; k < n; k++) {
    const angle = (k / n) * Math.PI * 2;
    const diff = Math.abs(Math.atan2(Math.sin(angle - MYCENAE.gateAngle), Math.cos(angle - MYCENAE.gateAngle)));
    if (diff < MYCENAE.gateHalf) continue;
    list.push({ x: MYCENAE.x + Math.cos(angle) * MYCENAE.r, z: MYCENAE.z + Math.sin(angle) * MYCENAE.r, angle });
  }
  return list;
}

export function templeColumns(t) {
  const cols = [];
  for (let i = 0; i < t.nx; i++) {
    const x = t.x - t.w / 2 + (t.w * i) / (t.nx - 1);
    cols.push({ x, z: t.z - t.d / 2 }, { x, z: t.z + t.d / 2 });
  }
  for (let j = 1; j < t.nz - 1; j++) {
    const z = t.z - t.d / 2 + (t.d * j) / (t.nz - 1);
    cols.push({ x: t.x - t.w / 2, z }, { x: t.x + t.w / 2, z });
  }
  return cols;
}

function buildStatic() {
  const circles = [];
  const boxes = [];
  const platforms = [];
  const circle = (x, z, r) => circles.push({ x, z, r });
  const box = (x, z, w, d) => boxes.push({ x, z, w, d });

  for (const t of TEMPLES) {
    const base = heightAt(t.x, t.z);
    for (let s = 0; s < t.steps; s++) {
      const grow = (t.steps - s) * 0.6;
      platforms.push({ x: t.x, z: t.z, w: t.w + grow * 2, d: t.d + grow * 2, top: base + 0.3 * (s + 1) });
    }
    for (const c of templeColumns(t)) circle(c.x, c.z, 0.45);
  }
  for (const x of PROPYLAEA.xs) circle(x, PROPYLAEA.z, 0.5);
  platforms.push({ circle: true, x: THOLOS.x, z: THOLOS.z, r: 10, top: heightAt(THOLOS.x, THOLOS.z) + 0.25 });
  for (const a of THOLOS.angles) circle(THOLOS.x + Math.sin(a) * THOLOS.r, THOLOS.z + Math.cos(a) * THOLOS.r, 0.55);
  circle(THOLOS.x, THOLOS.z, 1.5);
  const stoaBase = heightAt(STOA.x, STOA.z);
  platforms.push({ x: STOA.x, z: STOA.z, w: STOA.w, d: STOA.d, top: stoaBase + 0.35 });
  box(STOA.x, STOA.z - STOA.d / 2 + 0.5, STOA.w, 1);
  for (let i = 0; i < STOA.columns; i++) circle(STOA.x - STOA.w / 2 + 1 + ((STOA.w - 2) * i) / (STOA.columns - 1), STOA.z + STOA.d / 2 - 0.5, 0.42);
  platforms.push({ x: BEMA.x, z: BEMA.z, w: BEMA.w, d: BEMA.d, top: heightAt(BEMA.x, BEMA.z) + BEMA.h });
  platforms.push({ x: BEMA.x, z: BEMA.z + BEMA.d / 2 + 0.6, w: 2, d: 1.2, top: heightAt(BEMA.x, BEMA.z) + BEMA.h / 2 });
  box(SCHOOL.x, SCHOOL.z, SCHOOL.w, SCHOOL.d);
  box(-35.5, 16.5, 3, 1);
  for (const [x, z] of TENTS) box(x, z, 3.2, 3.2);
  for (const [x, z] of DUMMIES) circle(x, z, 0.5);
  circle(CAMPFIRE.x, CAMPFIRE.z, 1);
  box(-86, 4.5, 3, 0.6);
  for (const h of HOUSES) box(h.x, h.z, h.w, h.d);
  box(STALL.x, STALL.z, STALL.w, STALL.d);
  for (const zb of STADIUM.banks) box((STADIUM.x0 + STADIUM.x1) / 2 + 2, zb, STADIUM.x1 - STADIUM.x0 + 4, 2);
  circle(STADIUM.x1 - 0.5, STADIUM.z, 0.35);
  for (const b of mycenaeBoulders()) circle(b.x, b.z, 1.25);
  box(MEGARON.x, MEGARON.z, MEGARON.w, MEGARON.d);
  box(KNOSSOS.north.x, KNOSSOS.north.z, KNOSSOS.north.w, KNOSSOS.north.d);
  box(KNOSSOS.west.x, KNOSSOS.west.z, KNOSSOS.west.w, KNOSSOS.west.d);
  for (const z of KNOSSOS.eastZ) circle(KNOSSOS.eastColumnsX, z, 0.45);
  circle(BULL.x, BULL.z, 1.4);
  for (const p of PIERS) platforms.push({ x: p.x, z: p.z, w: p.w, d: p.d, top: 0.7, pier: true });
  for (const npc of NPCS) circle(npc.x, npc.z, npc.kind === "statue" ? (npc.look.big ? 1.6 : 0.9) : npc.kind === "object" ? 1.1 : 0.4);
  return { circles, boxes, platforms };
}

export const STATIC = buildStatic();
const GATE = { ...MYCENAE.gate };

const inBox = (p, x, z, pad = 0) => Math.abs(x - p.x) <= p.w / 2 + pad && Math.abs(z - p.z) <= p.d / 2 + pad;
const inPlatform = (p, x, z) => (p.circle ? Math.hypot(x - p.x, z - p.z) <= p.r : inBox(p, x, z));

export function groundAt(x, z) {
  let h = heightAt(x, z);
  for (const p of STATIC.platforms) if (p.top > h && inPlatform(p, x, z)) h = p.top;
  return h;
}

export function walkable(x, z) {
  if (x < BOUNDS.minX || x > BOUNDS.maxX || z < BOUNDS.minZ || z > BOUNDS.maxZ) return false;
  if (STATIC.platforms.some(p => p.pier && inBox(p, x, z))) return true;
  return heightAt(x, z) > 0.15;
}

function circlesFor(gateOpen) {
  return gateOpen ? STATIC.circles : [...STATIC.circles, GATE];
}

export function blocked(x, z, gateOpen, radius = PLAYER_RADIUS) {
  for (const c of circlesFor(gateOpen)) if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + radius) ** 2) return true;
  for (const b of STATIC.boxes) if (inBox(b, x, z, radius)) return true;
  return false;
}

/** Pushes a position out of every collider it overlaps. */
export function resolve(x, z, gateOpen, radius = PLAYER_RADIUS) {
  for (let pass = 0; pass < 3; pass++) {
    for (const c of circlesFor(gateOpen)) {
      const dx = x - c.x, dz = z - c.z;
      const d = Math.hypot(dx, dz);
      const min = c.r + radius;
      if (d < min) {
        if (d < 1e-6) { x += min; continue; }
        x = c.x + (dx / d) * min;
        z = c.z + (dz / d) * min;
      }
    }
    for (const b of STATIC.boxes) {
      const hx = b.w / 2 + radius, hz = b.d / 2 + radius;
      const dx = x - b.x, dz = z - b.z;
      if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
        const px = hx - Math.abs(dx), pz = hz - Math.abs(dz);
        if (px < pz) x = b.x + Math.sign(dx || 1) * hx;
        else z = b.z + Math.sign(dz || 1) * hz;
      }
    }
  }
  return { x, z };
}

/** Moves from (x,z) by (dx,dz), sliding along walls and refusing water. */
export function moveWithCollisions(x, z, dx, dz, gateOpen) {
  const tryMove = (nx, nz) => {
    const r = resolve(nx, nz, gateOpen);
    return walkable(r.x, r.z) && !blocked(r.x, r.z, gateOpen, PLAYER_RADIUS - 0.02) ? r : null;
  };
  return tryMove(x + dx, z + dz) ?? tryMove(x + dx, z) ?? tryMove(x, z + dz) ?? { x, z };
}

export function regionAt(x, z) {
  let best = null;
  for (const r of REGIONS) {
    const d = Math.hypot(x - r.x, z - r.z);
    if (d < r.r + 4 && (!best || d - r.r < best.d - best.region.r)) best = { region: r, d };
  }
  return best?.region ?? null;
}

export const onCrete = (x, z) => z > 74;
