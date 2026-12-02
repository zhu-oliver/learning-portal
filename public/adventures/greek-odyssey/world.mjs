// Three.js scene construction: terrain, architecture, characters and props.
import * as THREE from "/games/math-army/vendor/build/three.module.js";
import { NPCS, REGIONS } from "./content.mjs";
import {
  BEMA, BULL, CAMPFIRE, DUMMIES, ERECHTHEION, HOUSES, KNOSSOS, landMask, MEGARON, MYCENAE, mycenaeBoulders, ORTHIA, PARTHENON,
  PIERS, PROPYLAEA, SCHOOL, STADIUM, STALL, STOA, TENTS, THOLOS, heightAt, templeColumns, blocked, walkable,
} from "./layout.mjs";

// ---------- small helpers ----------
// Tileable fractal noise shared by every surface for grain, grime and micro-bump.
function makeDetailTexture(size = 256) {
  const lattice = (period, seed) => {
    const r = rng(seed), v = new Float32Array(period * period);
    for (let i = 0; i < v.length; i++) v[i] = r();
    return (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const at = (a, b) => v[((b % period + period) % period) * period + ((a % period + period) % period)];
      const top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx;
      const bot = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx;
      return top + (bot - top) * sy;
    };
  };
  const octaves = [4, 8, 16, 32].map((p, i) => ({ p, f: lattice(p, 11 + i * 7), a: 0.55 ** i }));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let n = 0, t = 0;
    for (const o of octaves) { n += o.f((x / size) * o.p, (y / size) * o.p) * o.a; t += o.a; }
    const coarse = octaves[0].f((x / size) * 4 + 0.5, (y / size) * 4 + 0.5);
    const fine = octaves[2].f((x / size) * 16 + 0.3, (y / size) * 16 + 0.7);
    const i = (y * size + x) * 4;
    img.data[i] = (n / t) * 255;
    img.data[i + 1] = coarse * 255;
    img.data[i + 2] = fine * 255;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}
let detailTex = null;
const DETAIL_VERT = `
  vec4 dWorld = vec4(transformed, 1.0);
  vec3 dNormal = objectNormal;
  #ifdef USE_INSTANCING
    dWorld = instanceMatrix * dWorld;
    dNormal = mat3(instanceMatrix) * dNormal;
  #endif
  dWorld = modelMatrix * dWorld;
  vDetailPos = dWorld.xyz;
  vDetailN = normalize(mat3(modelMatrix) * dNormal);`;
const DETAIL_FRAG_HEAD = `
  uniform sampler2D detailMap;
  uniform vec4 detailParams; // colour amount, bump strength, world scale, roughness swing
  varying vec3 vDetailPos;
  varying vec3 vDetailN;
  vec3 detailSample(float scale) {
    vec3 w = pow(abs(normalize(vDetailN)), vec3(4.0));
    w /= (w.x + w.y + w.z);
    vec3 p = vDetailPos * scale;
    return texture2D(detailMap, p.yz).rgb * w.x + texture2D(detailMap, p.xz).rgb * w.y + texture2D(detailMap, p.xy).rgb * w.z;
  }`;
const DETAIL_COLOR = `
  vec3 dA = detailSample(detailParams.z);
  vec3 dB = detailSample(detailParams.z * 0.17);
  float detailFade = 1.0 - smoothstep(6.0, 45.0, length(vViewPosition));
  float detailH = dA.r * 0.7 + dA.b * 0.3;
  float detailTone = (dA.r - 0.5) * 0.7 * (0.4 + 0.6 * detailFade) + (dB.g - 0.5) * 1.2;
  if (detailFade > 0.0) detailTone += (detailSample(detailParams.z * 3.7).r - 0.5) * 0.9 * detailFade;
  diffuseColor.rgb *= 1.0 + detailTone * detailParams.x;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.88, 0.85, 0.8), smoothstep(0.6, 0.9, dB.g) * detailParams.x * 1.6);`;
const DETAIL_ROUGH = `
  roughnessFactor = clamp(roughnessFactor + (detailH - 0.5) * detailParams.w, 0.04, 1.0);`;
export function addDetail(material, { amount = 0.09, bump = 0.5, scale = 0.6, rough = 0.2 } = {}) {
  detailTex ??= makeDetailTexture();
  const params = new THREE.Vector4(amount, bump, scale, rough);
  material.userData.detail = params;
  material.onBeforeCompile = shader => {
    shader.uniforms.detailMap = { value: detailTex };
    shader.uniforms.detailParams = { value: params };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vDetailPos;\nvarying vec3 vDetailN;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${DETAIL_VERT}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${DETAIL_FRAG_HEAD}`)
      .replace("#include <map_fragment>", `#include <map_fragment>\n${DETAIL_COLOR}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${DETAIL_ROUGH}`);
  };
  material.customProgramCacheKey = () => "detail-v2";
  return material;
}

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = `${color}|${JSON.stringify(opts)}`;
  if (!matCache.has(key)) {
    const { detail, ...rest } = opts;
    const metal = (rest.metalness ?? 0) >= 0.4;
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, ...rest });
    if (metal) { m.roughness = Math.min(m.roughness, 0.42); m.envMapIntensity = 1.3; }
    addDetail(m, detail ?? (metal ? { amount: 0.05, bump: 0.12, scale: 2.2, rough: 0.2 } : {}));
    matCache.set(key, m);
  }
  return matCache.get(key);
}
const geoCache = new Map();
const cached = (key, make) => { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); };
const BOX = () => cached("box", () => new THREE.BoxGeometry(1, 1, 1));
const SPH = (seg = 12) => cached(`sph${seg}`, () => new THREE.SphereGeometry(1, seg, Math.max(6, seg * 0.66 | 0)));
const CYL = (rt = 1, rb = 1, seg = 12) => cached(`cyl${rt}|${rb}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, 1, seg));
const CONE = (seg = 10) => cached(`cone${seg}`, () => new THREE.ConeGeometry(1, 1, seg));

function mesh(geo, material, p = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(p.x ?? 0, p.y ?? 0, p.z ?? 0);
  m.scale.set(p.sx ?? p.s ?? 1, p.sy ?? p.s ?? 1, p.sz ?? p.s ?? 1);
  m.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0);
  m.castShadow = p.cast !== false;
  m.receiveShadow = p.receive !== false;
  return m;
}
const box = (material, w, h, d, p = {}) => mesh(BOX(), material, { ...p, sx: w, sy: h, sz: d });
const cyl = (material, r, h, p = {}, seg = 12, taper = 1) => mesh(CYL(taper, 1, seg), material, { ...p, sx: r, sy: h, sz: r });
const ball = (material, r, p = {}, seg = 12) => mesh(SPH(seg), material, { sx: r, sy: r, sz: r, ...p });

export function canvasTexture(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function rng(seed) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

const C = {
  marble: "#ddd6c6", marbleWarm: "#d6c8ab", limestone: "#c9b894", terracotta: "#a9502f", bronze: "#b07a34", gold: "#e3b23c",
  wood: "#6e4a2e", darkWood: "#4a311e", plaster: "#e0d3b8", mud: "#bb9a6e", blue: "#34588a", red: "#9a3527", stone: "#958e82",
};

// ---------- terrain ----------
const PATHS = [
  [[0, 3], [0, -50]], [[0, 3], [-40, -40]], [[0, 3], [44, -38]], [[0, 3], [-30, 12]], [[-30, 10], [-74, -2]], [[-80, 6], [-66, 32]],
  [[0, 3], [8, 50]], [[8, 50], [22, 50]], [[0, 6], [38, 6]], [[40, 10], [57, 32]], [[0, 84], [0, 98]], [[-40, -40], [-46, -46]],
];
function distToSegment(x, z, [[ax, az], [bx, bz]]) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
export const pathDistance = (x, z) => Math.min(...PATHS.map(s => distToSegment(x, z, s)));

export function buildTerrain() {
  const geo = new THREE.PlaneGeometry(280, 300, 210, 225);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, 10);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color();
  const grassA = new THREE.Color("#7f9449"), grassB = new THREE.Color("#a9a05a"), dry = new THREE.Color("#b9a46a"), sand = new THREE.Color("#dcc794"), wet = new THREE.Color("#9c8a63");
  const rock = new THREE.Color("#b2a48c"), pale = new THREE.Color("#d2c6a8"), path = new THREE.Color("#d9c393"), plaza = new THREE.Color("#d6c49c");
  const mountain = new THREE.Color("#8f8a7c"), snow = new THREE.Color("#ece8df"), scree = new THREE.Color("#6c675b"), scrub = new THREE.Color("#5f6e3c");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const n = 0.5 + 0.5 * Math.sin(x * 0.21 + Math.cos(z * 0.17) * 2) * Math.cos(z * 0.13 - x * 0.05);
    const n2 = 0.5 + 0.5 * Math.sin(x * 0.63 - z * 0.41 + Math.sin(z * 0.37) * 1.7) * Math.sin(z * 0.52 + x * 0.29);
    col.copy(grassA).lerp(grassB, n * 0.8).lerp(dry, n2 * n2 * 0.45);
    const acro = 7 * (1 - Math.min(1, Math.max(0, (Math.hypot(x, (z + 72) * 1.15) - 21) / 15)));
    if (acro > 0.4 && acro < 6.6) col.copy(rock).lerp(grassA, 0.15);
    else if (acro >= 6.6) col.copy(pale);
    const m = landMask(x, z);
    if (h < 1.25 && m < 0.995) col.copy(sand);
    if (h < 0.15) col.copy(wet);
    for (const r of REGIONS) {
      const d = Math.hypot(x - r.x, z - r.z);
      if (["hub", "pnyx", "stoa", "sparta", "camp", "mycenae", "crete", "school"].includes(r.id) && d < r.r * 0.62) col.lerp(plaza, 0.55 * (1 - d / (r.r * 0.62)) + 0.25);
    }
    const pd = pathDistance(x, z);
    if (pd < 2.4 && h > 0.15) col.lerp(path, pd < 1.6 ? 0.9 : 0.45);
    const edge = Math.max(Math.abs(x) - 104, -z - 108, 0);
    if (edge > 0) {
      col.copy(mountain).lerp(scree, n2 * 0.7).lerp(scrub, Math.max(0, 1 - h / 12) * 0.6 * n);
      col.lerp(snow, Math.min(1, Math.max(0, (h - 30) / 12)));
    }
    colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, addDetail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0 }), { amount: 0.3, bump: 0, scale: 0.55, rough: 0.05 }));
  terrain.receiveShadow = true;
  terrain.name = "terrain";
  return terrain;
}

export function buildWater() {
  // Normal map from a tileable ripple height field; two scrolling layers are blended in the shader.
  const size = 256, hgt = new Float32Array(size * size), r = rng(9);
  const waves = Array.from({ length: 14 }, () => ({ kx: Math.round(1 + r() * 9) * (r() < 0.5 ? -1 : 1), ky: Math.round(1 + r() * 9) * (r() < 0.5 ? -1 : 1), p: r() * 6.28, a: 0.4 + r() }));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let h = 0;
    for (const w of waves) h += Math.sin((w.kx * x + w.ky * y) / size * Math.PI * 2 + w.p) * w.a / Math.hypot(w.kx, w.ky);
    hgt[y * size + x] = h;
  }
  const tex = canvasTexture(size, size, (g) => {
    const img = g.createImageData(size, size);
    const at = (x, y) => hgt[((y + size) % size) * size + ((x + size) % size)];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const nx = (at(x - 1, y) - at(x + 1, y)) * 2.2, ny = (at(x, y - 1) - at(x, y + 1)) * 2.2;
      const l = Math.hypot(nx, ny, 1), i = (y * size + x) * 4;
      img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(130, 130);
  const material = new THREE.MeshStandardMaterial({
    color: "#1d5f7c", roughness: 0.08, metalness: 0, normalMap: tex, normalScale: new THREE.Vector2(0.16, 0.16),
    transparent: true, opacity: 0.9, envMapIntensity: 1.15,
  });
  const time = { value: 0 };
  material.onBeforeCompile = shader => {
    shader.uniforms.waterTime = time;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float waterTime;")
      .replace("#include <normal_fragment_maps>", `
        vec3 n1 = texture2D(normalMap, vNormalMapUv + vec2(waterTime * 0.011, waterTime * 0.007)).xyz * 2.0 - 1.0;
        vec3 n2 = texture2D(normalMap, vNormalMapUv * 0.29 + vec2(-waterTime * 0.004, waterTime * 0.006)).xyz * 2.0 - 1.0;
        vec3 mapN = normalize(vec3((n1.xy + n2.xy) * normalScale, 1.0));
        normal = normalize(tbn * mapN);
        float facing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.42, 0.45), pow(facing, 3.0) * 0.6);
        diffuseColor.a = mix(0.98, 0.78, pow(facing, 2.0));`);
  };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), material);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.02;
  water.receiveShadow = true;
  water.userData.time = time;
  return water;
}

// ---------- architecture ----------
function instanced(geo, material, transforms) {
  const inst = new THREE.InstancedMesh(geo, material, transforms.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  transforms.forEach((t, i) => {
    e.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1));
    inst.setMatrixAt(i, m);
  });
  inst.instanceMatrix.needsUpdate = true;
  inst.castShadow = true;
  inst.receiveShadow = true;
  return inst;
}

const FLUTED = taper => cached(`flute${taper}`, () => {
  const geo = new THREE.CylinderGeometry(taper, 1, 1, 80, 6);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rad = Math.hypot(x, z);
    if (rad < 1e-4) continue;
    const k = (1 - 0.06 * Math.abs(Math.sin(Math.atan2(z, x) * 10))) * (1 + 0.025 * Math.cos(y * Math.PI));
    p.setXYZ(i, x * k, y, z * k);
  }
  geo.computeVertexNormals();
  return geo;
});
function columns(points, y, height, { r = 0.42, color = C.marble, capital = color, taper = 0.86, minoan = false } = {}) {
  const g = new THREE.Group();
  const shaft = minoan ? CYL(1.18, 0.82, 20) : FLUTED(taper);
  g.add(instanced(shaft, mat(minoan ? "#a3291f" : color), points.map(p => ({ x: p.x, y: y + height / 2, z: p.z, sx: r, sy: height, sz: r }))));
  if (!minoan) g.add(instanced(CYL(1.35, 0.9, 24), mat(capital), points.map(p => ({ x: p.x, y: y + height - 0.06, z: p.z, sx: r * taper, sy: 0.22, sz: r * taper }))));
  g.add(instanced(BOX(), mat(minoan ? "#1d1a17" : capital), points.map(p => ({ x: p.x, y: y + height + 0.14, z: p.z, sx: r * 2.5, sy: 0.28, sz: r * 2.5 }))));
  if (minoan) g.add(instanced(CYL(1, 1, 14), mat("#1d1a17"), points.map(p => ({ x: p.x, y: y + height - 0.05, z: p.z, sx: r * 1.5, sy: 0.25, sz: r * 1.5 }))));
  return g;
}

function triangleShape(w, h) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  return s;
}

export function buildTemple(t, { painted = true, roofColor = C.terracotta } = {}) {
  const g = new THREE.Group();
  const base = heightAt(t.x, t.z);
  const stone = mat(C.marble);
  for (let s = 0; s < t.steps; s++) {
    const grow = (t.steps - s) * 0.6;
    const extra = s === 0 ? 3 : 0;
    g.add(box(stone, t.w + grow * 2, 0.3 + extra, t.d + grow * 2, { x: t.x, y: base + 0.15 + 0.3 * s - extra / 2, z: t.z }));
  }
  const floor = base + 0.3 * t.steps;
  const colH = t.h - 1.6;
  g.add(columns(templeColumns(t), floor, colH));
  const top = floor + colH + 0.28;
  const beam = mat(C.marbleWarm);
  const frieze = mat(painted ? C.blue : C.marbleWarm);
  for (const [w, d, x, z] of [[t.w + 1, 1, t.x, t.z - t.d / 2], [t.w + 1, 1, t.x, t.z + t.d / 2], [1, t.d + 1, t.x - t.w / 2, t.z], [1, t.d + 1, t.x + t.w / 2, t.z]]) {
    g.add(box(beam, w, 0.6, d, { x, y: top + 0.3, z }));
    g.add(box(frieze, w + 0.04, 0.5, d + 0.04, { x, y: top + 0.85, z }));
    if (painted) g.add(box(mat(C.red), w + 0.08, 0.12, d + 0.08, { x, y: top + 1.14, z }));
  }
  const roof = new THREE.Group();
  const roofY = top + 1.2;
  const ridge = Math.min(2.4, t.d * 0.18);
  const slope = Math.atan2(ridge, t.d / 2 + 0.5);
  const half = Math.hypot(ridge, t.d / 2 + 0.5);
  for (const sgn of [-1, 1]) roof.add(box(mat(roofColor), t.w + 1.6, 0.25, half, { x: t.x, y: roofY + ridge / 2, z: t.z + sgn * (t.d / 2 + 0.5) / 2, rx: sgn * slope }));
  const ped = new THREE.ExtrudeGeometry(triangleShape(t.d + 1, ridge), { depth: 0.5, bevelEnabled: false });
  for (const sgn of [-1, 1]) {
    const p = mesh(ped, mat(painted ? "#d9cbb0" : C.marbleWarm), { x: t.x + sgn * (t.w / 2 + 0.5), y: roofY, z: t.z, ry: Math.PI / 2 });
    p.position.x -= sgn * 0.25;
    roof.add(p);
  }
  g.add(roof);
  return { group: g, roof, floor };
}

function house(h, { wall = C.plaster, roof = C.terracotta } = {}) {
  const g = new THREE.Group();
  const y = heightAt(h.x, h.z);
  g.add(box(mat(wall), h.w, 3.2, h.d, { x: h.x, y: y + 1.4, z: h.z }));
  g.add(box(mat("#8a5a3a"), h.w + 0.02, 0.5, h.d + 0.02, { x: h.x, y: y + 0.0, z: h.z }));
  const roofGeo = new THREE.ExtrudeGeometry(triangleShape(h.d + 0.6, 1.3), { depth: h.w + 0.6, bevelEnabled: false });
  g.add(mesh(roofGeo, mat(roof), { x: h.x - h.w / 2 - 0.3, y: y + 3, z: h.z, ry: Math.PI / 2 }));
  g.add(box(mat("#3b2a1c"), 1, 1.9, 0.08, { x: h.x, y: y + 0.95, z: h.z + h.d / 2 + 0.02 }));
  return g;
}

function tholos() {
  const g = new THREE.Group();
  const y = heightAt(THOLOS.x, THOLOS.z);
  g.add(cyl(mat(C.marble), 10, 0.8, { x: THOLOS.x, y: y - 0.15, z: THOLOS.z }, 40));
  g.add(cyl(mat("#c9bea5"), 10.4, 0.2, { x: THOLOS.x, y: y - 0.5, z: THOLOS.z }, 40));
  const pts = THOLOS.angles.map(a => ({ x: THOLOS.x + Math.sin(a) * THOLOS.r, z: THOLOS.z + Math.cos(a) * THOLOS.r }));
  g.add(columns(pts, y + 0.25, 5));
  const ring = mesh(new THREE.TorusGeometry(THOLOS.r, 0.4, 6, 48), mat(C.marbleWarm), { x: THOLOS.x, y: y + 5.8, z: THOLOS.z, rx: Math.PI / 2 });
  g.add(ring);
  const band = mesh(new THREE.TorusGeometry(THOLOS.r, 0.22, 6, 48), mat(C.blue), { x: THOLOS.x, y: y + 6.25, z: THOLOS.z, rx: Math.PI / 2 });
  g.add(band);
  return g;
}

export function buildLyreMonument() {
  const g = new THREE.Group();
  const y = heightAt(THOLOS.x, THOLOS.z) + 0.25;
  g.position.set(THOLOS.x, y, THOLOS.z);
  g.add(cyl(mat(C.marble), 1.3, 1.2, { y: 0.6 }, 16));
  g.add(cyl(mat(C.marbleWarm), 1.5, 0.25, { y: 0.12 }, 16));
  const lyre = new THREE.Group();
  lyre.position.y = 3.1;
  const gold = mat(C.gold, { metalness: 0.6, roughness: 0.35, emissive: "#6b4a10", emissiveIntensity: 0.4 });
  lyre.add(ball(gold, 0.75, { y: -1, sy: 0.55, sz: 0.35 }));
  for (const sgn of [-1, 1]) lyre.add(mesh(new THREE.TorusGeometry(1.0, 0.09, 8, 20, Math.PI * 0.55), gold, { x: sgn * 1.0, y: -0.5, rz: sgn > 0 ? Math.PI * 0.45 : Math.PI * 0.0, sx: sgn }));
  lyre.add(box(gold, 2.2, 0.14, 0.14, { y: 1.25 }));
  const strings = [];
  for (let i = 0; i < 8; i++) {
    const s = box(new THREE.MeshStandardMaterial({ color: "#fff4cf", emissive: "#000000", roughness: 0.4 }), 0.03, 2.2, 0.03, { x: -0.6 + i * 0.17, y: 0.15, cast: false });
    lyre.add(s);
    strings.push(s);
  }
  g.add(lyre);
  const light = new THREE.PointLight("#ffcf6e", 6, 16, 1.6);
  light.position.y = 3;
  g.add(light);
  return { group: g, lyre, strings, light };
}

function stoa() {
  const g = new THREE.Group();
  const y = heightAt(STOA.x, STOA.z);
  g.add(box(mat(C.limestone), STOA.w, 1.2, STOA.d, { x: STOA.x, y: y - 0.25, z: STOA.z }));
  const wallZ = STOA.z - STOA.d / 2 + 0.5;
  g.add(box(mat(C.plaster), STOA.w, 4.6, 1, { x: STOA.x, y: y + 2.65, z: wallZ }));
  g.add(box(mat("#a5442c"), STOA.w + 0.05, 1.2, 1.05, { x: STOA.x, y: y + 0.95, z: wallZ }));
  const pts = [];
  for (let i = 0; i < STOA.columns; i++) pts.push({ x: STOA.x - STOA.w / 2 + 1 + ((STOA.w - 2) * i) / (STOA.columns - 1), z: STOA.z + STOA.d / 2 - 0.5 });
  g.add(columns(pts, y + 0.35, 3.9));
  g.add(box(mat(C.marbleWarm), STOA.w + 0.6, 0.6, 0.9, { x: STOA.x, y: y + 4.65, z: STOA.z + STOA.d / 2 - 0.5 }));
  const ang = Math.atan2(0.8, STOA.d);
  g.add(box(mat(C.terracotta), STOA.w + 1.2, 0.25, STOA.d + 1, { x: STOA.x, y: y + 5.3, z: STOA.z, rx: -ang }));
  return g;
}

function bema() {
  const g = new THREE.Group();
  const y = heightAt(BEMA.x, BEMA.z);
  g.add(box(mat("#bdb29d"), BEMA.w, BEMA.h + 1, BEMA.d, { x: BEMA.x, y: y + (BEMA.h - 1) / 2, z: BEMA.z }));
  g.add(box(mat("#bdb29d"), 2, BEMA.h / 2 + 1, 1.2, { x: BEMA.x, y: y + (BEMA.h / 2 - 1) / 2, z: BEMA.z + BEMA.d / 2 + 0.6 }));
  const r = rng(4);
  for (let row = 0; row < 4; row++) for (let k = -5; k <= 5; k++) {
    const a = (k / 5) * 1.1, rad = 7 + row * 2.4;
    const x = BEMA.x + Math.sin(a) * rad, z = BEMA.z + Math.cos(a) * rad;
    if (blocked(x, z, true, 0.6)) continue;
    g.add(box(mat("#c7bba3"), 1.6, 0.35, 0.6, { x, y: heightAt(x, z) + 0.1 + r() * 0.05, z, ry: a }));
  }
  return g;
}

function school() {
  const g = house(SCHOOL);
  const y = heightAt(SCHOOL.x, SCHOOL.z);
  const board = canvasTexture(256, 128, (c, w, h) => {
    c.fillStyle = "#2f3b2a"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#f3ead2"; c.font = "bold 38px Georgia, serif"; c.textAlign = "center";
    c.fillText("Α Β Γ Δ Ε Ζ", w / 2, 54); c.font = "bold 30px Georgia, serif"; c.fillText("Η Θ Ι Κ Λ Μ", w / 2, 102);
  });
  g.add(mesh(new THREE.PlaneGeometry(2.8, 1.4), new THREE.MeshStandardMaterial({ map: board, roughness: 0.9 }), { x: SCHOOL.x + SCHOOL.w / 2 + 0.03, y: y + 1.9, z: SCHOOL.z - 1.2, ry: Math.PI / 2 }));
  g.add(box(mat(C.wood), 3, 0.5, 1, { x: -35.5, y: heightAt(-35.5, 16.5) + 0.25, z: 16.5 }));
  for (let i = 0; i < 3; i++) g.add(box(mat("#6b4a2a"), 0.5, 0.06, 0.7, { x: -36.4 + i * 0.9, y: heightAt(-35.5, 16.5) + 0.53, z: 16.5, ry: 0.2 * i }));
  return g;
}

function camp() {
  const g = new THREE.Group();
  for (const [x, z] of TENTS) {
    const y = heightAt(x, z);
    g.add(mesh(CYL(1, 1, 3), mat("#e9dcc0"), { x, y: y + 1.0, z, sx: 1.9, sy: 3.2, sz: 1.9, rz: Math.PI / 2, ry: x * 0.3 }));
    g.add(box(mat(C.red), 0.08, 0.5, 3.25, { x, y: y + 2.05, z, ry: x * 0.3 }));
  }
  const fy = heightAt(CAMPFIRE.x, CAMPFIRE.z);
  for (let i = 0; i < 4; i++) g.add(cyl(mat(C.darkWood), 0.12, 1.4, { x: CAMPFIRE.x, y: fy + 0.15, z: CAMPFIRE.z, rz: Math.PI / 2, ry: (i * Math.PI) / 4 }, 6));
  const fire = mesh(CONE(8), new THREE.MeshStandardMaterial({ color: "#ffb347", emissive: "#ff6a00", emissiveIntensity: 2.2, transparent: true, opacity: 0.9 }), { x: CAMPFIRE.x, y: fy + 0.7, z: CAMPFIRE.z, sx: 0.5, sy: 1.1, sz: 0.5, cast: false });
  g.add(fire);
  const light = new THREE.PointLight("#ff9a40", 8, 14, 1.8);
  light.position.set(CAMPFIRE.x, fy + 1.4, CAMPFIRE.z);
  g.add(light);
  for (const [x, z] of DUMMIES) {
    const y = heightAt(x, z);
    g.add(cyl(mat(C.wood), 0.1, 1.9, { x, y: y + 0.95, z }, 6));
    g.add(box(mat(C.wood), 1.2, 0.12, 0.12, { x, y: y + 1.5, z }));
    g.add(ball(mat("#d8c79e"), 0.28, { x, y: y + 1.95, z }));
    g.add(mesh(CYL(1, 1, 18), mat(C.bronze, { metalness: 0.5 }), { x, y: y + 1.2, z: z + 0.25, sx: 0.5, sy: 0.08, sz: 0.5, rx: Math.PI / 2 }));
  }
  const ry = heightAt(-86, 4.5);
  g.add(box(mat(C.wood), 3, 0.15, 0.3, { x: -86, y: ry + 1.6, z: 4.5 }));
  for (let i = 0; i < 5; i++) g.add(cyl(mat("#8a6a45"), 0.04, 2.6, { x: -87.2 + i * 0.6, y: ry + 1.3, z: 4.5, rx: 0.15 }, 5));
  return { group: g, fire, light };
}

function sparta() {
  const g = new THREE.Group();
  for (const h of HOUSES.slice(0, 2)) g.add(house(h, { wall: C.mud }));
  const ry = heightAt(-78, 46);
  g.add(cyl(mat("#dcc596"), 5.5, 0.06, { x: -78, y: ry + 0.04, z: 46, cast: false }, 32));
  const r = rng(11);
  const wheat = [];
  for (let i = 0; i < 260; i++) {
    const x = -54 + r() * 9, z = 20 + r() * 7;
    wheat.push({ x, y: heightAt(x, z) + 0.45, z, sx: 0.06, sy: 0.9 + r() * 0.2, sz: 0.06, rz: (r() - 0.5) * 0.2 });
  }
  g.add(instanced(BOX(), mat("#d9b64a"), wheat));
  return g;
}

function harborShip(x, z, { trireme = false } = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const len = trireme ? 13 : 8, beam = trireme ? 1.9 : 2.6;
  const hull = mat(trireme ? "#3a2a1e" : "#7a5233");
  g.add(box(hull, beam, 1.2, len, { y: 0.3 }));
  g.add(mesh(CONE(4), hull, { y: 0.3, z: len / 2 + 0.9, sx: beam * 0.72, sy: 1.8, sz: 1.2, rx: Math.PI / 2, ry: Math.PI / 4 }));
  g.add(mesh(CONE(4), hull, { y: 0.5, z: -len / 2 - 0.6, sx: beam * 0.72, sy: 1.2, sz: 1, rx: -Math.PI / 2 - 0.4, ry: Math.PI / 4 }));
  g.add(box(mat(trireme ? "#c8b38a" : "#a57a4e"), beam - 0.2, 0.1, len - 0.4, { y: 0.92 }));
  g.add(cyl(mat(C.wood), 0.12, 7, { y: 4.2 }, 6));
  if (trireme) {
    g.add(mesh(CONE(6), mat(C.bronze, { metalness: 0.6 }), { y: -0.05, z: len / 2 + 1.6, sx: 0.3, sy: 1.6, sz: 0.3, rx: Math.PI / 2 }));
    for (const s of [-1, 1]) {
      g.add(ball(mat("#f4f0e6"), 0.25, { x: s * (beam / 2 + 0.01), y: 0.6, z: len / 2 - 0.4, sx: 0.05 }));
      g.add(ball(mat("#111"), 0.12, { x: s * (beam / 2 + 0.03), y: 0.6, z: len / 2 - 0.4, sx: 0.05 }));
      const oars = [];
      for (let row = 0; row < 3; row++) for (let i = 0; i < 14; i++) oars.push({ x: s * (beam / 2 + 1.3), y: 0.15 + row * 0.25, z: -len / 2 + 1 + i * 0.8, sx: 2.8, sy: 0.05, sz: 0.08, rz: s * (0.35 + row * 0.08) });
      g.add(instanced(BOX(), mat("#c8a26a"), oars));
    }
    g.add(box(mat("#efe6cf"), 4, 0.6, 0.15, { y: 7.2 }));
  } else {
    const sail = canvasTexture(64, 64, (c, w, h) => { c.fillStyle = "#f1e7cc"; c.fillRect(0, 0, w, h); c.fillStyle = "#a33a2a"; for (let i = 0; i < 4; i++) c.fillRect(0, 8 + i * 16, w, 5); });
    g.add(mesh(new THREE.PlaneGeometry(5, 4.2), new THREE.MeshStandardMaterial({ map: sail, side: THREE.DoubleSide, roughness: 0.9 }), { y: 4.6, z: 0.2 }));
    g.add(box(mat(C.wood), 5.4, 0.12, 0.12, { y: 6.8, z: 0.2 }));
  }
  return g;
}

function harbor() {
  const g = new THREE.Group();
  for (const p of PIERS) {
    g.add(box(mat("#8a6440"), p.w, 0.3, p.d, { x: p.x, y: p.top ?? 0.55, z: p.z }));
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.add(cyl(mat(C.darkWood), 0.15, 3, { x: p.x + s * (p.w / 2 - 0.1), y: -0.8, z: p.z - p.d / 2 + (i * p.d) / 3 }, 6));
  }
  const ships = [harborShip(5.2, 66, {}), harborShip(27, 70, { trireme: true }), harborShip(-11, 78, {})];
  ships[2].rotation.y = 0.15;
  ships.forEach(s => g.add(s));
  const r = rng(21);
  for (let i = 0; i < 7; i++) {
    const x = 9 + r() * 4, z = 55 + r() * 3;
    if (blocked(x, z, true, 0.4)) continue;
    g.add(amphora(x, heightAt(x, z), z, r() > 0.5 ? "#b5643a" : "#a0522d"));
  }
  return { group: g, ships };
}

export function amphora(x, y, z, color = "#b5643a") {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.add(ball(mat(color), 0.3, { y: 0.45, sy: 0.42 / 0.3 }));
  g.add(cyl(mat(color), 0.11, 0.3, { y: 0.98 }, 8));
  g.add(mesh(CONE(8), mat(color), { y: 0.05, sx: 0.14, sy: 0.25, sz: 0.14, rx: Math.PI }));
  for (const s of [-1, 1]) g.add(mesh(new THREE.TorusGeometry(0.12, 0.03, 5, 8, Math.PI), mat(color), { x: s * 0.13, y: 0.9, rz: s * Math.PI / 2 }));
  return g;
}

function stadium() {
  const g = new THREE.Group();
  const mid = (STADIUM.x0 + STADIUM.x1) / 2;
  const y = heightAt(mid, STADIUM.z);
  g.add(box(mat("#e4cf9c"), STADIUM.x1 - STADIUM.x0 + 4, 0.08, 6.5, { x: mid + 1, y: y + 0.02, z: STADIUM.z, cast: false }));
  g.add(box(mat("#ffffff"), 0.25, 0.1, 6.5, { x: 40, y: y + 0.05, z: STADIUM.z, cast: false }));
  for (const zb of STADIUM.banks) g.add(box(mat("#9fae62"), STADIUM.x1 - STADIUM.x0 + 4, 1.4, 2, { x: mid + 2, y: y + 0.4, z: zb }));
  const post = cyl(mat(C.marble), 0.35, 2.6, { x: STADIUM.x1 - 0.5, y: y + 1.3, z: STADIUM.z }, 10);
  g.add(post);
  g.add(cyl(mat(C.gold, { metalness: 0.5 }), 0.4, 0.3, { x: STADIUM.x1 - 0.5, y: y + 2.7, z: STADIUM.z }, 10));
  return g;
}

function mycenae() {
  const g = new THREE.Group();
  const r = rng(31);
  const stones = [];
  for (const b of mycenaeBoulders()) {
    const y = heightAt(b.x, b.z);
    stones.push({ x: b.x, y: y + 0.7, z: b.z, s: 1.25 + r() * 0.2, ry: r() * 6, rx: r() });
    stones.push({ x: b.x + (r() - 0.5) * 0.4, y: y + 2.3, z: b.z + (r() - 0.5) * 0.4, s: 1.05 + r() * 0.2, ry: r() * 6, rz: r() });
  }
  g.add(instanced(new THREE.DodecahedronGeometry(1, 0), mat("#a39a8b"), stones));
  const gy = heightAt(MYCENAE.gate.x, MYCENAE.gate.z);
  const gx = MYCENAE.gate.x - 0.4;
  for (const dz of [-2.4, 2.4]) g.add(box(mat("#b6ab97"), 1.2, 4.2, 1, { x: gx, y: gy + 2.1, z: MYCENAE.gate.z + dz }));
  g.add(box(mat("#b6ab97"), 1.4, 0.9, 6, { x: gx, y: gy + 4.6, z: MYCENAE.gate.z }));
  const relief = mesh(new THREE.ExtrudeGeometry(triangleShape(4, 2.4), { depth: 0.5, bevelEnabled: false }), mat("#c2b6a0"), { x: gx - 0.2, y: gy + 5.05, z: MYCENAE.gate.z, ry: Math.PI / 2 });
  g.add(relief);
  for (const dz of [-0.9, 0.9]) {
    g.add(box(mat("#a89b84"), 0.3, 0.55, 0.9, { x: gx - 0.4, y: gy + 5.6, z: MYCENAE.gate.z + dz }));
    g.add(box(mat("#a89b84"), 0.3, 0.6, 0.25, { x: gx - 0.4, y: gy + 5.2, z: MYCENAE.gate.z + dz * 1.25 }));
  }
  g.add(cyl(mat("#a3291f"), 0.16, 1.3, { x: gx - 0.4, y: gy + 5.75, z: MYCENAE.gate.z }, 8, 1.3));
  const mist = mesh(new THREE.PlaneGeometry(5.4, 5), new THREE.MeshBasicMaterial({ color: "#b48cff", transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }), { x: gx + 0.2, y: gy + 2.4, z: MYCENAE.gate.z, ry: Math.PI / 2, cast: false });
  g.add(mist);
  const my = heightAt(MEGARON.x, MEGARON.z);
  g.add(box(mat("#c9b48e"), MEGARON.w, 3.6, MEGARON.d, { x: MEGARON.x, y: my + 1.5, z: MEGARON.z }));
  g.add(box(mat("#a3291f"), MEGARON.w + 0.05, 0.5, MEGARON.d + 0.05, { x: MEGARON.x, y: my + 3.1, z: MEGARON.z }));
  g.add(box(mat("#6b4a2a"), MEGARON.w + 0.6, 0.35, MEGARON.d + 0.6, { x: MEGARON.x, y: my + 3.5, z: MEGARON.z }));
  g.add(box(mat("#3b2a1c"), 0.1, 2.2, 1.6, { x: MEGARON.x - MEGARON.w / 2 - 0.02, y: my + 1.1, z: MEGARON.z }));
  g.add(columns([{ x: MEGARON.x - MEGARON.w / 2 - 1, z: MEGARON.z - 1.6 }, { x: MEGARON.x - MEGARON.w / 2 - 1, z: MEGARON.z + 1.6 }], my, 3, { minoan: true, r: 0.32 }));
  const slabs = [];
  for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; const x = 81 + Math.cos(a) * 3, z = 41 + Math.sin(a) * 3; slabs.push({ x, y: heightAt(x, z) + 0.45, z, sx: 0.7, sy: 0.9, sz: 0.15, ry: -a + Math.PI / 2 }); }
  g.add(instanced(BOX(), mat("#cbbfa8"), slabs));
  return { group: g, mist };
}

function frescoTexture() {
  return canvasTexture(512, 192, (c, w, h) => {
    c.fillStyle = "#e9d8b0"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#3b6fa5"; c.fillRect(0, 0, w, 18); c.fillRect(0, h - 18, w, 18);
    for (let x = 0; x < w; x += 24) { c.fillStyle = x % 48 ? "#c0392b" : "#f0c060"; c.fillRect(x, 18, 12, 8); c.fillRect(x + 12, h - 26, 12, 8); }
    c.fillStyle = "#8a4b2a";
    c.beginPath(); c.ellipse(260, 115, 120, 36, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(392, 92, 30, 20, -0.5, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "#e8e0c8"; c.lineWidth = 7;
    c.beginPath(); c.moveTo(400, 78); c.quadraticCurveTo(430, 40, 450, 60); c.moveTo(385, 75); c.quadraticCurveTo(400, 30, 425, 38); c.stroke();
    c.fillStyle = "#8a4b2a";
    for (const lx of [170, 210, 320, 350]) { c.save(); c.translate(lx, 140); c.rotate(lx < 300 ? -0.6 : 0.6); c.fillRect(-6, 0, 12, 46); c.restore(); }
    c.fillStyle = "#c07a4a";
    c.save(); c.translate(270, 62); c.rotate(-0.25);
    c.fillRect(-60, -9, 120, 18); c.beginPath(); c.arc(-70, 0, 13, 0, Math.PI * 2); c.fill(); c.restore();
    c.fillStyle = "#f2e8d8";
    c.save(); c.translate(110, 120); c.fillRect(-9, -45, 18, 60); c.beginPath(); c.arc(0, -55, 11, 0, Math.PI * 2); c.fill(); c.restore();
    c.fillStyle = "#1d1a17"; c.font = "bold 13px Georgia"; c.fillText("Bull-leaping fresco, Knossos (c. 1450 BCE)", 14, h - 30);
  });
}

function knossos() {
  const g = new THREE.Group();
  const wall = mat("#ead6aa"), band = mat("#a3291f");
  for (const part of [KNOSSOS.north, KNOSSOS.west]) {
    const y = heightAt(part.x, part.z);
    g.add(box(wall, part.w, 4, part.d, { x: part.x, y: y + 1.6, z: part.z }));
    g.add(box(band, part.w + 0.05, 0.5, part.d + 0.05, { x: part.x, y: y + 3.4, z: part.z }));
    g.add(box(mat("#1d1a17"), part.w + 0.05, 0.25, part.d + 0.05, { x: part.x, y: y + 0.5, z: part.z }));
    const n = Math.floor(Math.max(part.w, part.d) / 4);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n - 0.5;
      const hx = part.w > part.d ? part.x + t * part.w : part.x, hz = part.w > part.d ? part.z : part.z + t * part.d;
      for (const s of [-0.35, 0.35]) g.add(box(mat("#efe6d2"), 0.25, 0.7, 0.3, { x: hx + (part.w > part.d ? s : 0), y: y + 4.0, z: hz + (part.w > part.d ? 0 : s) }));
      g.add(box(mat("#efe6d2"), part.w > part.d ? 1 : 0.3, 0.2, part.w > part.d ? 0.3 : 1, { x: hx, y: y + 3.7, z: hz }));
    }
  }
  const cy = heightAt(0, 104);
  g.add(box(mat("#e0d2b2"), 16, 0.08, 14, { x: 1, y: cy + 0.03, z: 103, cast: false }));
  g.add(columns(KNOSSOS.eastZ.map(z => ({ x: KNOSSOS.eastColumnsX, z })), cy, 3.4, { minoan: true, r: 0.42 }));
  g.add(box(mat("#ead6aa"), 0.8, 0.5, 18, { x: KNOSSOS.eastColumnsX, y: cy + 3.85, z: 104 }));
  const fresco = mesh(new THREE.PlaneGeometry(7.5, 2.8), new THREE.MeshStandardMaterial({ map: frescoTexture(), roughness: 0.9 }), { x: KNOSSOS.west.x + KNOSSOS.west.w / 2 + 0.03, y: cy + 1.9, z: 104, ry: Math.PI / 2, cast: false });
  g.add(fresco);
  const labrysY = heightAt(-2, 92);
  g.add(cyl(mat(C.wood), 0.07, 3, { x: -2, y: labrysY + 1.5, z: 92 }, 6));
  for (const s of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 3, 1, false, 0, Math.PI * 2), mat(C.gold, { metalness: 0.6 }), { x: -2 + s * 0.4, y: labrysY + 2.8, z: 92, rx: Math.PI / 2, rz: s > 0 ? Math.PI / 2 : -Math.PI / 2 }));
  return g;
}

export function buildBull() {
  const g = new THREE.Group();
  const y = heightAt(BULL.x, BULL.z);
  g.position.set(BULL.x, y, BULL.z);
  g.rotation.y = -0.6;
  const hide = mat("#5a3420"), horn = mat("#efe6cf");
  g.add(ball(hide, 1, { y: 1.35, sx: 0.65, sy: 0.6, sz: 1.25 }));
  g.add(ball(hide, 0.42, { y: 1.55, z: 1.35, sy: 0.36 }));
  g.add(ball(mat("#2a1a10"), 0.22, { y: 1.35, z: 1.72 }));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.TorusGeometry(0.35, 0.06, 6, 10, Math.PI * 0.8), horn, { x: s * 0.3, y: 1.95, z: 1.3, rz: s > 0 ? 0 : Math.PI * 0.2, sx: s }));
    for (const fz of [-0.8, 0.8]) g.add(cyl(hide, 0.13, 1, { x: s * 0.35, y: 0.5, z: fz }, 6));
  }
  return g;
}

function tradingStall() {
  const g = new THREE.Group();
  const y = heightAt(STALL.x, STALL.z);
  g.add(box(mat(C.wood), STALL.w, 0.9, STALL.d, { x: STALL.x, y: y + 0.45, z: STALL.z }));
  g.add(box(mat("#c0392b"), STALL.w + 0.8, 0.08, STALL.d + 1.2, { x: STALL.x, y: y + 2.4, z: STALL.z, rx: 0.15 }));
  for (const [dx, dz] of [[-1.2, -0.7], [1.2, -0.7], [-1.2, 0.7], [1.2, 0.7]]) g.add(cyl(mat(C.wood), 0.06, 2.4, { x: STALL.x + dx, y: y + 1.2, z: STALL.z + dz }, 5));
  for (let i = 0; i < 3; i++) g.add(amphora(STALL.x - 0.8 + i * 0.8, y + 0.9, STALL.z, ["#b5643a", "#2c2c2c", "#a0522d"][i]));
  return g;
}

function propsFor(npc) {
  const g = new THREE.Group();
  const y = heightAt(npc.x, npc.z);
  if (npc.look.tub) {
    g.add(cyl(mat("#c9b18a"), 0.9, 0.7, { x: npc.x + 1.8, y: y + 0.35, z: npc.z + 0.2 }, 16));
    g.add(cyl(new THREE.MeshStandardMaterial({ color: "#6fc3e8", roughness: 0.2, transparent: true, opacity: 0.85 }), 0.8, 0.05, { x: npc.x + 1.8, y: y + 0.68, z: npc.z + 0.2, cast: false }, 16));
    g.add(ball(mat(C.gold, { metalness: 0.6 }), 0.18, { x: npc.x + 1.8, y: y + 0.78, z: npc.z + 0.2, sy: 0.6 }));
  }
  if (npc.look.gnomon) {
    g.add(cyl(mat(C.marble), 1.2, 0.2, { x: npc.x - 1.6, y: y + 0.1, z: npc.z + 1 }, 24));
    g.add(cyl(mat(C.bronze), 0.04, 1.4, { x: npc.x - 1.6, y: y + 0.8, z: npc.z + 1 }, 6));
    g.add(box(mat("#6d6355"), 0.08, 0.02, 0.9, { x: npc.x - 1.6, y: y + 0.22, z: npc.z + 1.45, cast: false }));
  }
  if (npc.id === "pythagoras") {
    g.add(box(mat("#e3cf9b"), 1.8, 0.12, 1.4, { x: npc.x - 1.8, y: y + 0.06, z: npc.z + 0.6 }));
    for (const [w, x, z, ry] of [[0.9, -1.8, 0.95, 0], [0.7, -2.2, 0.6, Math.PI / 2], [1.1, -1.8, 0.6, -0.66]]) g.add(box(mat("#6b4a2a"), w, 0.02, 0.03, { x: npc.x + x, y: y + 0.13, z: npc.z + z, ry, cast: false }));
  }
  return g;
}

// ---------- objects with dialogue ----------
export function buildObject(npc) {
  const g = new THREE.Group();
  const kind = npc.look.object;
  if (kind === "kleroterion") {
    const slots = canvasTexture(128, 256, (c, w, h) => { c.fillStyle = "#cfc4ad"; c.fillRect(0, 0, w, h); c.fillStyle = "#4a4136"; for (let r = 0; r < 11; r++) for (let k = 0; k < 5; k++) c.fillRect(14 + k * 22, 14 + r * 21, 12, 6); c.fillStyle = "#2b2a28"; c.fillRect(w - 14, 10, 6, h - 20); });
    g.add(box(new THREE.MeshStandardMaterial({ map: slots, roughness: 0.9 }), 1.2, 2.4, 0.35, { y: 1.2 }));
    g.add(box(mat("#a89d86"), 1.5, 0.3, 0.6, { y: 0.15 }));
  } else if (kind === "ostraka") {
    const r = rng(3);
    const shards = [];
    for (let i = 0; i < 40; i++) shards.push({ x: (r() - 0.5) * 1.4, y: 0.06 + r() * 0.3, z: (r() - 0.5) * 1.4, sx: 0.28, sy: 0.04, sz: 0.2, ry: r() * 6, rx: r() - 0.5 });
    g.add(instanced(BOX(), mat("#b8643c"), shards));
    g.add(instanced(BOX(), mat("#2a1d14"), shards.slice(0, 12).map(s => ({ ...s, y: s.y + 0.025, sx: 0.16, sy: 0.005, sz: 0.04 }))));
  } else if (kind === "boulder") {
    g.add(mesh(new THREE.DodecahedronGeometry(1.3, 0), mat("#a39a8b"), { y: 1.1, sx: 1.2 }));
  } else {
    g.add(box(mat(C.marble), 0.7, 1.4, 0.25, { y: 0.7 }));
    g.add(box(mat(C.gold, { metalness: 0.5, emissive: "#3a2a00" }), 0.5, 0.35, 0.05, { y: 1.05, z: 0.14 }));
  }
  return g;
}

// ---------- characters ----------
function addHeld(arm, item) { item.position.y += -0.64; arm.add(item); }

const PERSON_SURF = {
  skin: { roughness: 0.58, detail: { amount: 0.03, bump: 0.05, scale: 3, rough: 0.12 } },
  cloth: { roughness: 0.93, detail: { amount: 0.07, bump: 0.3, scale: 5, rough: 0.08 } },
  hair: { roughness: 0.7, detail: { amount: 0.16, bump: 0.6, scale: 9, rough: 0.2 } },
};
export function buildPerson(look = {}) {
  const statue = !!look.statue;
  const g = new THREE.Group();
  const marble = statue ? mat(look.color, { roughness: 0.55, emissive: "#262016", emissiveIntensity: 0.35 }) : null;
  const goldM = mat(C.gold, { metalness: 0.65, roughness: 0.35 });
  const M = (c, kind = "cloth") => marble ?? mat(c, PERSON_SURF[kind]);
  const skin = M(look.skin ?? "#d8a77f", "skin"), robe = M(look.robe ?? "#eeeeee"), trim = M(look.trim ?? "#888888"), hair = M(look.hair ?? "#3a2b1f", "hair");
  const longRobe = look.female || look.veil || (statue && !look.helmet && !look.wings) || look.modern === false;
  const parts = {};

  const legsColor = look.modern ? M("#3a3a3a") : skin;
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.13, 0.82, 0);
    pivot.add(mesh(CYL(0.85, 1, 14), legsColor, { y: -0.4, sx: 0.1, sy: 0.8, sz: 0.1 }));
    pivot.add(box(M(look.modern ? "#1f1a16" : "#6b4a2a"), 0.16, 0.08, 0.3, { y: -0.79, z: 0.06 }));
    g.add(pivot);
    parts[s < 0 ? "legL" : "legR"] = pivot;
  }
  const torso = new THREE.Group();
  g.add(torso);
  const wide = look.strong ? 1.25 : 1;
  if (look.minoan && look.robe && !look.athlete) {
    [[0.2, 0.35], [0.45, 0.4], [0.7, 0.44]].forEach(([y, r], i) => torso.add(mesh(CYL(0.72, 1, 12), i % 2 ? trim : robe, { y: 1.05 - y, sx: r, sy: 0.3, sz: r })));
    torso.add(mesh(CYL(0.85, 1, 12), robe, { y: 1.32, sx: 0.27, sy: 0.5, sz: 0.27 }));
  } else if (look.athlete) {
    torso.add(mesh(CYL(0.75, 1, 12), robe, { y: 0.82, sx: 0.3, sy: 0.25, sz: 0.3 }));
    torso.add(mesh(CYL(1.1, 1, 12), skin, { y: 1.23, sx: 0.25, sy: 0.6, sz: 0.24 }));
    torso.add(mesh(CYL(1, 1, 12), trim, { y: 0.95, sx: 0.28, sy: 0.06, sz: 0.28 }));
  } else if (look.modern) {
    torso.add(mesh(CYL(0.9, 1, 12), robe, { y: 1.15, sx: 0.28, sy: 0.85, sz: 0.25 }));
    torso.add(box(M("#f1ede4"), 0.14, 0.4, 0.05, { y: 1.35, z: 0.23 }));
  } else if (longRobe) {
    torso.add(mesh(CYL(0.6, 1, 14), robe, { y: 0.86, sx: 0.42 * wide, sy: 1.42, sz: 0.4 }));
    torso.add(mesh(CYL(1, 1, 14), trim, { y: 0.2, sx: 0.425 * wide, sy: 0.1, sz: 0.405 }));
  } else {
    torso.add(mesh(CYL(0.78, 1, 14), robe, { y: 1.15, sx: 0.36 * wide, sy: 0.8, sz: 0.33 }));
    torso.add(mesh(CYL(1, 1, 14), trim, { y: 0.79, sx: 0.365 * wide, sy: 0.08, sz: 0.335 }));
  }
  torso.add(mesh(CYL(1, 1, 12), trim, { y: 1.22, sx: 0.29 * wide, sy: 0.07, sz: 0.27 }));
  torso.add(ball(look.athlete ? skin : robe, 1, { y: 1.5, sx: 0.33 * wide, sy: 0.14, sz: 0.22 }));
  torso.add(mesh(CYL(1, 1, 14), skin, { y: 1.62, sx: 0.07, sy: 0.14, sz: 0.07 }));
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.33 * wide, 1.5, 0);
    arm.add(mesh(CYL(0.85, 1, 14), skin, { y: -0.31, sx: 0.07 * wide, sy: 0.62, sz: 0.07 * wide }));
    arm.add(mesh(CYL(1, 1, 14), look.athlete ? skin : robe, { y: -0.08, sx: 0.088 * wide, sy: 0.18, sz: 0.088 * wide }));
    arm.add(ball(skin, 0.07, { y: -0.66, sx: 0.06, sy: 0.085, sz: 0.045 }, 12));
    torso.add(arm);
    parts[s < 0 ? "armL" : "armR"] = arm;
  }
  const head = new THREE.Group();
  head.position.y = 1.79;
  torso.add(head);
  head.add(ball(skin, 0.19, { sy: 0.205 }, 20));
  const lipC = new THREE.Color(look.skin ?? "#d8a77f").multiplyScalar(0.78).getStyle();
  head.add(mesh(CONE(10), skin, { y: -0.01, z: 0.19, sx: 0.032, sy: 0.075, sz: 0.04, rx: 0.25, cast: false }));
  for (const s of [-1, 1]) head.add(ball(skin, 0.05, { x: s * 0.185, y: 0, z: 0, sx: 0.025, sy: 0.055, sz: 0.04, cast: false }, 10));
  if (!statue) {
    for (const s of [-1, 1]) {
      head.add(ball(mat("#f4efe6", { roughness: 0.3 }), 0.03, { x: s * 0.067, y: 0.03, z: 0.158, sz: 0.022, cast: false }, 10));
      head.add(ball(mat("#2a1c12", { roughness: 0.2 }), 0.017, { x: s * 0.067, y: 0.03, z: 0.176, sz: 0.01, cast: false }, 8));
      head.add(box(hair, 0.065, 0.014, 0.02, { x: s * 0.068, y: 0.075, z: 0.17, rz: s * -0.12, cast: false }));
    }
    head.add(box(mat(lipC, { roughness: 0.5 }), 0.06, 0.012, 0.02, { y: -0.085, z: 0.17, cast: false }));
  }
  if (look.bald) head.add(ball(hair, 0.2, { y: -0.04, z: -0.03, sy: 0.12 }));
  else head.add(ball(hair, 0.205, { y: 0.05, z: -0.025, sy: 0.17 }));
  if (look.female || look.minoan) {
    head.add(ball(hair, 0.11, { y: 0.06, z: -0.2 }));
    head.add(box(hair, 0.3, 0.42, 0.08, { y: -0.18, z: -0.15 }));
  }
  if (look.beard) head.add(ball(hair, 0.15, { y: -0.13, z: 0.08, sx: 0.135, sy: 0.135, sz: 0.105 }));
  if (look.wreath) head.add(mesh(new THREE.TorusGeometry(0.19, 0.035, 5, 16), M("#5e8f3a"), { y: 0.11, rx: Math.PI / 2 }));
  if (look.crown) head.add(cyl(statue ? marble : goldM, 0.2, 0.1, { y: 0.17 }, 12, 0.9));
  if (look.veil) { head.add(ball(robe, 0.23, { y: 0.03, z: -0.03, sy: 0.24 })); torso.add(box(robe, 0.5, 0.9, 0.06, { y: 1.3, z: -0.26 })); }
  if (look.helmet || look.hoplite || look.helmetUp) {
    const helm = new THREE.Group();
    helm.position.y = look.helmetUp ? 0.12 : 0.03;
    helm.rotation.x = look.helmetUp ? -0.35 : 0;
    const bronze = statue ? marble : mat("#c99a4b", { metalness: 0.3, roughness: 0.45 });
    helm.add(ball(bronze, 0.215, { sz: 0.23 }));
    if (!look.helmetUp) for (const s of [-1, 1]) helm.add(box(bronze, 0.05, 0.22, 0.14, { x: s * 0.16, y: -0.12, z: 0.1 }));
    helm.add(box(statue ? marble : mat(look.crest ?? "#a52a2a"), 0.07, 0.2, 0.46, { y: 0.27 }));
    head.add(helm);
  }
  if (look.modern && look.beard) head.add(cyl(M("#5a4a3a"), 0.24, 0.06, { y: 0.15 }, 14));
  if (look.wings) for (const s of [-1, 1]) head.add(box(M("#ffffff"), 0.04, 0.12, 0.24, { x: s * 0.2, y: 0.08, z: -0.05, rz: s * 0.4 }));

  const R = parts.armR, L = parts.armL;
  const hand = (item) => addHeld(R, item);
  if (look.spear || look.hoplite) { const s = new THREE.Group(); s.add(cyl(statue ? marble : mat(C.wood), 0.035, 2.5, { y: 0.6 }, 6)); s.add(mesh(CONE(6), statue ? marble : mat(C.bronze, { metalness: 0.6 }), { y: 1.95, sx: 0.07, sy: 0.25, sz: 0.07 })); s.position.z = 0.08; hand(s); }
  if (look.shield || look.hoplite) {
    const sh = new THREE.Group();
    sh.add(mesh(CYL(1, 1, 22), statue ? marble : mat(C.bronze, { metalness: 0.55, roughness: 0.4 }), { sx: 0.52, sy: 0.07, sz: 0.52, rz: Math.PI / 2 }));
    if (!statue) sh.add(mesh(CYL(1, 1, 16), mat(look.emblem ?? "#a52a2a"), { x: -0.04, sx: 0.22, sy: 0.02, sz: 0.22, rz: Math.PI / 2 }));
    sh.position.set(-0.14, -0.38, 0.06);
    L.add(sh);
  }
  if (look.trident) { const t = new THREE.Group(); t.add(cyl(marble ?? mat(C.bronze), 0.035, 2.4, { y: 0.6 }, 6)); for (const dx of [-0.13, 0, 0.13]) t.add(box(marble ?? mat(C.bronze), 0.04, 0.35, 0.04, { x: dx, y: 1.95 })); t.add(box(marble ?? mat(C.bronze), 0.32, 0.04, 0.04, { y: 1.78 })); hand(t); }
  if (look.bolt) { const b = new THREE.Group(); [[0, 0.2, 0.5], [0.08, 0.45, -0.5], [0, 0.7, 0.5]].forEach(([x, y, rz]) => b.add(box(statue ? goldM : goldM, 0.07, 0.3, 0.07, { x, y, rz }))); hand(b); }
  if (look.lyre) { const l = new THREE.Group(); l.add(ball(M("#c8a06a"), 0.12, { sy: 0.08 })); for (const s of [-1, 1]) l.add(box(M("#c8a06a"), 0.04, 0.4, 0.04, { x: s * 0.12, y: 0.2, rz: -s * 0.2 })); l.add(box(M("#c8a06a"), 0.32, 0.04, 0.04, { y: 0.4 })); l.position.set(0, 0.05, 0.12); hand(l); }
  if (look.bow) hand(mesh(new THREE.TorusGeometry(0.5, 0.03, 5, 14, Math.PI), M("#7a5233"), { x: 0.05, y: 0.1, z: 0.1, rz: Math.PI / 2 }));
  if (look.scroll) hand(cyl(M("#f1e7cc"), 0.06, 0.4, { z: 0.08, rz: Math.PI / 2 }, 8));
  if (look.tablet) hand(box(M("#6b4a2a"), 0.3, 0.38, 0.05, { y: 0.1, z: 0.12, rx: -0.4 }));
  if (look.staff) hand(cyl(M(C.wood), 0.035, 2, { y: 0.4 }, 6));
  if (look.hammer) { const h = new THREE.Group(); h.add(cyl(M(C.wood), 0.03, 0.6, { y: 0.1 }, 6)); h.add(box(M("#555"), 0.28, 0.12, 0.12, { y: 0.42 })); hand(h); }
  if (look.wheat) { const w = new THREE.Group(); for (let i = -2; i <= 2; i++) { w.add(cyl(M("#d9b64a"), 0.015, 0.7, { x: i * 0.03, y: 0.25, rz: i * 0.08 }, 4)); w.add(ball(M("#e8c35a"), 0.04, { x: i * 0.06, y: 0.62, sy: 0.09 })); } hand(w); }
  if (look.grapes) { const gr = new THREE.Group(); for (let i = 0; i < 8; i++) gr.add(ball(M("#5b2a6b"), 0.05, { x: (i % 3 - 1) * 0.06, y: -0.05 - Math.floor(i / 3) * 0.07, z: 0.08 })); hand(gr); }
  if (look.dove) hand(ball(M("#ffffff"), 0.09, { z: 0.1, sz: 0.14 }));
  if (look.compass) { const c = new THREE.Group(); for (const s of [-1, 1]) c.add(box(M("#b07a34"), 0.025, 0.4, 0.025, { x: s * 0.07, y: 0.15, rz: s * 0.25 })); hand(c); }
  if (look.pot) { const pot = amphora(0, -0.2, 0.15, "#c96f4a"); pot.scale.setScalar(0.5); hand(pot); }
  if (look.hoe) { const h = new THREE.Group(); h.add(cyl(M(C.wood), 0.03, 1.6, { y: 0.4 }, 6)); h.add(box(M("#555"), 0.08, 0.04, 0.3, { y: 1.2, z: 0.12 })); hand(h); }
  if (look.brush) hand(cyl(M(C.wood), 0.015, 0.35, { y: 0.1, z: 0.08, rx: 0.5 }, 5));
  if (look.mask) hand(ball(goldM, 0.12, { z: 0.12, sz: 0.04 }));
  if (look.owl) {
    const owl = buildOwl(statue ? marble : null);
    owl.position.set(-0.3, 1.62, 0);
    torso.add(owl);
  }
  if (look.glow) {
    const halo = mesh(new THREE.TorusGeometry(0.24, 0.02, 6, 24), new THREE.MeshBasicMaterial({ color: "#ffe39a" }), { y: 2.12, rx: Math.PI / 2, cast: false });
    torso.add(halo);
  }
  if (look.big) g.scale.setScalar(1.9);
  g.userData.parts = parts;
  g.userData.torso = torso;
  return g;
}

export function buildOwl(material = null) {
  const o = new THREE.Group();
  const body = material ?? mat("#8a6a4a"), face = material ?? mat("#e8d8b8");
  o.add(ball(body, 0.12, { sy: 0.15 }));
  o.add(ball(body, 0.1, { y: 0.17 }));
  for (const s of [-1, 1]) {
    o.add(ball(face, 0.045, { x: s * 0.045, y: 0.18, z: 0.08 }, 8));
    o.add(ball(material ?? mat("#1b1410"), 0.02, { x: s * 0.045, y: 0.18, z: 0.115, cast: false }, 6));
    o.add(box(body, 0.03, 0.06, 0.03, { x: s * 0.06, y: 0.28, rz: s * -0.3 }));
  }
  return o;
}

export function playerLook(items) {
  const wearing = new Set(items);
  return {
    robe: "#3c6ea8", trim: "#e8c36a", hair: "#2b1d12", skin: "#d8a47c",
    wreath: wearing.has("laurel"),
    hoplite: false,
    helmet: wearing.has("helmet"), shield: wearing.has("helmet"), crest: wearing.has("red_cloak") ? "#d4a017" : "#a52a2a",
    cloak: wearing.has("purple_cloak") ? "#6b2d7a" : wearing.has("red_cloak") ? "#a52020" : null,
    backLyre: wearing.has("lyre"), sandals: wearing.has("sandals"),
  };
}

export function buildPlayer(items) {
  const look = playerLook(items);
  const g = buildPerson(look);
  const torso = g.userData.torso;
  if (look.cloak) torso.add(box(mat(look.cloak), 0.62, 1.15, 0.05, { y: 1.0, z: -0.27, rx: 0.12 }));
  if (look.backLyre) { const l = new THREE.Group(); l.add(ball(mat("#c8a06a"), 0.15, { sy: 0.12, sz: 0.05 })); for (const s of [-1, 1]) l.add(box(mat("#c8a06a"), 0.04, 0.42, 0.04, { x: s * 0.12, y: 0.2, rz: -s * 0.2 })); l.add(box(mat("#c8a06a"), 0.34, 0.04, 0.04, { y: 0.4 })); l.position.set(0.12, 0.92, -0.38); l.rotation.set(0.12, 0, 0.55); torso.add(l); }
  if (look.sandals) for (const leg of [g.userData.parts.legL, g.userData.parts.legR]) for (const s of [-1, 1]) leg.add(box(mat("#ffffff"), 0.03, 0.08, 0.16, { x: s * 0.09, y: -0.7, z: -0.03, rz: s * 0.5 }));
  return g;
}

// ---------- pickups and markers ----------
const glyphTextures = new Map();
function glyphTexture(glyph) {
  if (!glyphTextures.has(glyph)) glyphTextures.set(glyph, canvasTexture(128, 128, (c, w, h) => {
    c.fillStyle = "#b9b2a3"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#8a8272"; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = "#1e5fa8"; c.font = "bold 86px Georgia, serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(glyph, w / 2, h / 2 + 4);
  }));
  return glyphTextures.get(glyph);
}

export function buildPickup(p) {
  const g = new THREE.Group();
  const spin = new THREE.Group();
  g.add(spin);
  if (p.kind === "coin") {
    spin.add(mesh(CYL(1, 1, 20), mat("#f1f1f6", { metalness: 0.25, roughness: 0.3, emissive: "#8a8a96", emissiveIntensity: 0.5 }), { sx: 0.34, sy: 0.07, sz: 0.34, rx: Math.PI / 2 }));
    spin.add(buildOwl(mat("#b8b8c4", { metalness: 0.2 })).translateZ(0.04).translateY(-0.12));
    spin.children[1].scale.setScalar(0.7);
  } else if (p.kind === "letter") {
    const stone = new THREE.MeshStandardMaterial({ map: glyphTexture(p.glyph), roughness: 0.8, emissive: "#1e5fa8", emissiveIntensity: 0.25 });
    spin.add(box(stone, 0.9, 1.1, 0.22));
  } else if (p.kind === "gear") {
    const bronze = mat(C.bronze, { metalness: 0.6, roughness: 0.35, emissive: "#3a2400" });
    if (p.gear === "helmet") { spin.add(ball(bronze, 0.32, { sz: 0.35 })); spin.add(box(mat("#a52a2a"), 0.1, 0.3, 0.6, { y: 0.38 })); }
    if (p.gear === "aspis") { spin.add(mesh(CYL(1, 1, 22), bronze, { sx: 0.6, sy: 0.08, sz: 0.6, rx: Math.PI / 2 })); spin.add(mesh(CYL(1, 1, 16), mat("#a52a2a"), { z: 0.05, sx: 0.25, sy: 0.02, sz: 0.25, rx: Math.PI / 2 })); }
    if (p.gear === "dory") { spin.add(cyl(mat(C.wood), 0.04, 2.4, { rz: 0.5 }, 6)); spin.add(mesh(CONE(6), bronze, { x: -0.58, y: 1.06, sx: 0.08, sy: 0.3, sz: 0.08, rz: 0.5 })); }
  } else if (p.kind === "fresco") {
    const piece = canvasTexture(64, 64, (c) => { c.fillStyle = "#e9d8b0"; c.fillRect(0, 0, 64, 64); c.fillStyle = p.id === "fresco_3" ? "#3b6fa5" : "#8a4b2a"; c.beginPath(); c.ellipse(32, 34, 22, 12, 0.4, 0, Math.PI * 2); c.fill(); c.fillStyle = "#c0392b"; c.fillRect(0, 0, 64, 8); });
    spin.add(box(new THREE.MeshStandardMaterial({ map: piece, roughness: 0.9, emissive: "#3a2410", emissiveIntensity: 0.3 }), 0.8, 0.8, 0.12, { rz: 0.3 }));
  }
  if (p.kind !== "coin") {
    const beam = mesh(CYL(1, 1, 12), new THREE.MeshBasicMaterial({ color: p.kind === "letter" ? "#7fc6ff" : "#ffe08a", transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending }), { y: 3, sx: 0.5, sy: 6, sz: 0.5, cast: false });
    g.add(beam);
  }
  g.userData.spin = spin;
  return g;
}

const markerMaterials = new Map();
export function markerMaterial(symbol) {
  if (!markerMaterials.has(symbol)) {
    const color = symbol === "•" ? "#61b8ff" : symbol === "?" ? "#ffb02e" : "#ffcc33";
    const tex = canvasTexture(128, 128, (c, w, h) => {
      c.fillStyle = "rgba(0,0,0,0.35)"; c.beginPath(); c.arc(w / 2, h / 2 + 3, 46, 0, Math.PI * 2); c.fill();
      c.fillStyle = color; c.beginPath(); c.arc(w / 2, h / 2, 44, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "#3a2200"; c.lineWidth = 5; c.stroke();
      c.fillStyle = symbol === "•" ? "#ffffff" : "#3a2200"; c.font = "bold 80px Georgia, serif"; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(symbol === "•" ? "…" : symbol, w / 2, h / 2 + (symbol === "•" ? -8 : 4));
    });
    markerMaterials.set(symbol, new THREE.SpriteMaterial({ map: tex, depthWrite: false }));
  }
  return markerMaterials.get(symbol);
}

export function buildBeacon() {
  const tex = canvasTexture(4, 128, (c, w, h) => { const gr = c.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, "rgba(255,196,70,0.5)"); gr.addColorStop(1, "rgba(255,196,70,0)"); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 50, 16, 1, true), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  m.position.y = 25;
  const g = new THREE.Group();
  g.add(m);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.6, 32), new THREE.MeshBasicMaterial({ color: "#ffe28c", transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.15;
  g.add(ring);
  g.userData.ring = ring;
  return g;
}

// ---------- vegetation ----------
export const WIND = { value: 0 };
function lumpy(seed, amp = 0.22, w = 16, h = 12, taper = 0) {
  const geo = new THREE.SphereGeometry(1, w, h);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 3.1 + seed) * Math.cos(v.y * 2.7 - seed * 0.7) + Math.sin(v.z * 3.7 + v.x * 1.3 + seed * 1.9) * 0.7 + Math.sin((v.x + v.y + v.z) * 6.3 + seed) * 0.3;
    v.multiplyScalar(1 + n * amp);
    if (taper) { const k = 1 - taper * Math.max(0, v.y) ** 1.5; v.x *= k; v.z *= k; }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}
function grassTuft() {
  const pos = [], r = rng(5);
  for (let b = 0; b < 7; b++) {
    const a = r() * Math.PI * 2, lean = 0.08 + r() * 0.18, h = 0.25 + r() * 0.3, w = 0.025 + r() * 0.015;
    const ox = (r() - 0.5) * 0.3, oz = (r() - 0.5) * 0.3, ca = Math.cos(a), sa = Math.sin(a);
    pos.push(ox - sa * w, 0, oz + ca * w, ox + sa * w, 0, oz - ca * w, ox + ca * lean, h, oz + sa * lean);
    pos.push(ox + sa * w, 0, oz - ca * w, ox - sa * w, 0, oz + ca * w, ox + ca * lean, h, oz + sa * lean);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  // Point normals up on both faces so blades are lit like the ground they grow from.
  const n = geo.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return geo;
}
function swaying(material, amount) {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    shader.uniforms.windTime = WIND;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float windTime;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec2 windSeed = vec2(instanceMatrix[3].x, instanceMatrix[3].z);
        #else
          vec2 windSeed = vec2(0.0);
        #endif
        float windBend = max(position.y, 0.0) * ${amount.toFixed(3)};
        transformed.x += sin(windTime * 1.6 + windSeed.x * 0.21 + windSeed.y * 0.13) * windBend;
        transformed.z += cos(windTime * 1.3 + windSeed.x * 0.17) * windBend * 0.6;`);
  };
  const key = material.customProgramCacheKey?.() ?? "";
  material.customProgramCacheKey = () => `${key}|sway${amount}`;
  return material;
}
function tinted(geo, material, transforms, colors, shadows = true) {
  const inst = instanced(geo, material, transforms);
  const c = new THREE.Color();
  transforms.forEach((t, i) => inst.setColorAt(i, c.set(colors[i % colors.length]).offsetHSL((t.hue ?? 0) * 0.02, 0, (t.light ?? 0) * 0.06)));
  inst.instanceColor.needsUpdate = true;
  inst.castShadow = shadows;
  return inst;
}
function vegetation() {
  const g = new THREE.Group();
  const r = rng(77);
  const olives = [], cypress = [], rocks = [], trunks = [], grass = [];
  const clear = (x, z) => {
    if (!walkable(x, z) || heightAt(x, z) < 0.6) return false;
    for (const reg of REGIONS) if (Math.hypot(x - reg.x, z - reg.z) < (reg.id === "crete" ? 17 : reg.r * 0.8 + 3)) return false;
    if (pathDistance(x, z) < 3.2) return false;
    if (Math.hypot(x, (z + 72) * 1.15) < 25) return false;
    if (Math.hypot(x - 60, z - 6) < 26 && Math.abs(z - 6) < 10) return false;
    return !blocked(x, z, true, 1.5);
  };
  const jitter = t => Object.assign(t, { hue: r() - 0.5, light: r() - 0.5 });
  const olive = (x, z, s) => {
    const y = heightAt(x, z), lean = (r() - 0.5) * 0.35, dir = r() * 6.28;
    trunks.push(jitter({ x, y: y + 0.75 * s, z, sx: 0.2 * s, sy: 1.5 * s, sz: 0.2 * s, rz: lean, ry: dir }));
    trunks.push(jitter({ x: x + Math.cos(dir) * 0.35 * s, y: y + 1.35 * s, z: z + Math.sin(dir) * 0.35 * s, sx: 0.12 * s, sy: 1.1 * s, sz: 0.12 * s, rz: -lean - 0.5, ry: dir }));
    const clumps = 5 + (r() * 3 | 0);
    for (let k = 0; k < clumps; k++) {
      const a = (k / clumps) * 6.28 + r() * 0.6, d = (0.4 + r() * 0.7) * s;
      olives.push(jitter({ x: x + Math.cos(a) * d, y: y + (1.85 + r() * 0.9) * s, z: z + Math.sin(a) * d, sx: (0.55 + r() * 0.35) * s, sy: (0.4 + r() * 0.2) * s, sz: (0.55 + r() * 0.35) * s, ry: r() * 6 }));
    }
  };
  let tries = 0;
  while ((trunks.length < 340 || cypress.length < 270) && tries++ < 8000) {
    const x = -100 + r() * 200, z = -104 + r() * 234;
    if (!clear(x, z)) continue;
    const y = heightAt(x, z);
    if (trunks.length < 340 && r() > 0.38) olive(x, z, 0.85 + r() * 0.5);
    else if (cypress.length < 270) {
      const s = 0.8 + r() * 0.6, ry = r() * 6;
      cypress.push(jitter({ x, y: y + 2.1 * s, z, sx: 0.78 * s, sy: 4.2 * s, sz: 0.78 * s, ry }));
      cypress.push(jitter({ x, y: y + 3.4 * s, z, sx: 0.62 * s, sy: 3.6 * s, sz: 0.62 * s, ry: ry + 1 }));
      cypress.push(jitter({ x, y: y + 4.9 * s, z, sx: 0.38 * s, sy: 2.4 * s, sz: 0.38 * s, ry: ry + 2 }));
      trunks.push(jitter({ x, y: y + 0.3 * s, z, sx: 0.14 * s, sy: 0.6 * s, sz: 0.14 * s }));
    }
  }
  for (let i = 0; i < 220; i++) {
    const x = -100 + r() * 200, z = -104 + r() * 234;
    if (!clear(x, z)) continue;
    const s = 0.25 + r() ** 2 * 0.9;
    rocks.push(jitter({ x, y: heightAt(x, z) + s * 0.15, z, sx: s * (1 + r() * 0.6), sy: s * (0.5 + r() * 0.4), sz: s, ry: r() * 6, rx: (r() - 0.5) * 0.3 }));
  }
  for (let i = 0; i < 70000 && grass.length < 26000; i++) {
    const x = -104 + r() * 208, z = -108 + r() * 240, h = heightAt(x, z);
    if (h < 1.4 || h > 24 || pathDistance(x, z) < 2.1 || Math.hypot(x, (z + 72) * 1.15) < 37) continue;
    if (REGIONS.some(reg => Math.hypot(x - reg.x, z - reg.z) < reg.r * 0.66) || blocked(x, z, true, 0.4)) continue;
    const s = 0.7 + r() * 0.8;
    grass.push(jitter({ x, y: h - 0.03, z, sx: s, sy: s * (0.7 + r() * 0.6), sz: s, ry: r() * 6.28 }));
  }
  const bark = mat("#ffffff", { roughness: 0.95, detail: { amount: 0.25, bump: 1.2, scale: 4, rough: 0.05 } });
  const leaf = mat("#ffffff", { roughness: 0.78, detail: { amount: 0.3, bump: 1.4, scale: 3.2, rough: 0.2 } });
  const needle = mat("#ffffff", { roughness: 0.85, detail: { amount: 0.3, bump: 1.6, scale: 5, rough: 0.1 } });
  const stone = mat("#ffffff", { roughness: 0.88, detail: { amount: 0.3, bump: 1.4, scale: 1.4, rough: 0.2 } });
  g.add(tinted(CYL(0.62, 1, 7), bark, trunks, ["#5f4c38", "#6b5640", "#54442f"]));
  g.add(tinted(lumpy(1.3, 0.24), swaying(leaf, 0.018), olives, ["#7a8a58", "#8c9a6a", "#6d7f4e", "#93a07a"]));
  g.add(tinted(lumpy(2.1, 0.1, 12, 14, 0.85).scale(1, 0.5, 1), swaying(needle, 0.012), cypress, ["#2f4a2b", "#38552f", "#2a4127"]));
  g.add(tinted(lumpy(4.7, 0.28, 10, 8), stone, rocks, ["#a8a092", "#9a9284", "#b5ad9c", "#8e8679"]));
  const grassMat = swaying(new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9 }), 0.16);
  const grassMesh = tinted(grassTuft(), grassMat, grass, ["#9aab55", "#a8a85e", "#b8ad6a", "#8c9f4e", "#c2b477"], false);
  grassMesh.receiveShadow = false;
  g.add(grassMesh);
  const sacred = { x: 4, z: -87 };
  const oy = heightAt(sacred.x, sacred.z);
  g.add(cyl(bark, 0.3, 2, { x: sacred.x, y: oy + 1, z: sacred.z }, 9, 0.7));
  const crown = swaying(mat("#7d8f5a", { roughness: 0.78, detail: { amount: 0.3, bump: 1.4, scale: 3.2, rough: 0.2 } }), 0.018);
  for (let k = 0; k < 7; k++) g.add(mesh(lumpy(k, 0.24), crown, { x: sacred.x + Math.cos(k * 0.9) * 0.9, y: oy + 2.3 + (k % 3) * 0.35, z: sacred.z + Math.sin(k * 0.9) * 0.9, sx: 0.9, sy: 0.6, sz: 0.9 }));
  return g;
}

// ---------- assemble ----------
export function buildWorld(scene) {
  const terrain = buildTerrain();
  scene.add(terrain);
  const water = buildWater();
  scene.add(water);
  const parthenon = buildTemple(PARTHENON);
  const erechtheion = buildTemple(ERECHTHEION, { painted: true });
  const orthia = buildTemple(ORTHIA, { painted: false });
  for (const t of [parthenon, erechtheion, orthia]) scene.add(t.group);
  const propY = heightAt(0, PROPYLAEA.z);
  const prop = columns(PROPYLAEA.xs.map(x => ({ x, z: PROPYLAEA.z })), propY, 4.2);
  scene.add(prop);
  scene.add(box(mat(C.marbleWarm), 12.4, 0.7, 1.2, { x: 0, y: propY + 4.8, z: PROPYLAEA.z }));
  scene.add(tholos());
  const lyre = buildLyreMonument();
  scene.add(lyre.group);
  scene.add(stoa());
  scene.add(bema());
  scene.add(school());
  const campParts = camp();
  scene.add(campParts.group);
  scene.add(sparta());
  for (const h of HOUSES.slice(2)) scene.add(house(h));
  const harborParts = harbor();
  scene.add(harborParts.group);
  scene.add(stadium());
  const myc = mycenae();
  scene.add(myc.group);
  scene.add(knossos());
  const bull = buildBull();
  scene.add(bull);
  scene.add(tradingStall());
  scene.add(vegetation());
  for (const npc of NPCS) { const p = propsFor(npc); if (p.children.length) scene.add(p); }
  // Statues stand on pedestals.
  for (const npc of NPCS.filter(n => n.kind === "statue")) {
    const y = groundY(npc.x, npc.z);
    const big = npc.look.big;
    scene.add(box(mat(C.marbleWarm), big ? 2.6 : 1.3, big ? 1.1 : 0.7, big ? 2.6 : 1.3, { x: npc.x, y: y + (big ? 0.55 : 0.35), z: npc.z }));
  }
  return { terrain, water, parthenon, lyre, fire: campParts, ships: harborParts.ships, mist: myc.mist, bull };
}

import { groundAt } from "./layout.mjs";
export const groundY = (x, z) => groundAt(x, z);
