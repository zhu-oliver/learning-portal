import * as THREE from "/games/math-army/vendor/build/three.module.js";
import { C, LIMITS, experiment, extinctionRPM, inferredSpeed, packetAt, validateSetup } from "./physics.mjs";

const $ = id => document.getElementById(id);
const format = (n, digits = 0) => n.toLocaleString("en-US", { maximumFractionDigits: digits });
const setup = { teeth: 720, distance: 8633, rpm: 400 };
const observations = [];
const duration = 4;
let replaySpeed = 1;
let lightMode = "packet", continuousRotation = 0;
let reading = experiment(setup), order = 1, assisted = false;
let progress = 0, playing = !matchMedia("(prefers-reduced-motion: reduce)").matches, hold = 0;
let guide = null, noticeTimer = 0;
let renderer, camera, scene, wheelRotor, teethMesh, mirrorRig, returnBeam, detectorGlow, packet, packetHalo;
let sourceBeam, outwardBeam, returnAfterWheel, receiverBeam, pulseLight, distanceLine, distanceTicks;
let detectorBack, detectorBackGlow, detectorBackLight;
let view = "overview", azimuth = -0.36, elevation = 0.39, zoom = 1;
const orbitTarget = new THREE.Vector3(1, 1.65, 0);
const target = orbitTarget.clone();
const cameraDesired = new THREE.Vector3();
const wheelX = -3.2, beamY = 3.04, wheelY = 1.65;
let mirrorX = 8, reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const material = {
  brass: new THREE.MeshStandardMaterial({ color: 0xbb8745, metalness: 0.76, roughness: 0.29 }),
  edge: new THREE.MeshStandardMaterial({ color: 0xe9b86c, metalness: 0.74, roughness: 0.27 }),
  black: new THREE.MeshStandardMaterial({ color: 0x15222e, metalness: 0.7, roughness: 0.34 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x070d13, roughness: 0.9 }),
  silver: new THREE.MeshStandardMaterial({ color: 0x8eabb7, metalness: 0.92, roughness: 0.18 }),
  mirror: new THREE.MeshStandardMaterial({ color: 0xbfe9ee, metalness: 0.92, roughness: 0.05, emissive: 0x153941, emissiveIntensity: 0.4 }),
  lens: new THREE.MeshStandardMaterial({ color: 0x78dedc, transparent: true, opacity: 0.36, metalness: 0.5, roughness: 0.15, side: THREE.DoubleSide }),
};

function notify(text) {
  $("notice").textContent = text;
  $("notice").hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { $("notice").hidden = true; }, 6500);
}

function fatal(error) {
  console.error("Physics Lab could not start:", error);
  $("fatalError").textContent = `The 3D lab could not start. Enable WebGL and reload using the local server. ${error instanceof Error ? error.message : "Unknown graphics error."}`;
  $("fatalError").hidden = false;
}

function object(geometry, mat, parent, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function box(parent, size, pos, mat = material.black) {
  return object(new THREE.BoxGeometry(...size), mat, parent, ...pos);
}
function cylinder(parent, radius, length, pos, mat = material.brass, axis = "y") {
  const mesh = object(new THREE.CylinderGeometry(radius, radius, length, 40), mat, parent, ...pos);
  if (axis === "x") mesh.rotation.z = Math.PI / 2;
  if (axis === "z") mesh.rotation.x = Math.PI / 2;
  return mesh;
}
function ring(parent, inner, outer, depth, pos, mat = material.brass, axis = "x") {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outer, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, inner, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 48 });
  geometry.translate(0, 0, -depth / 2);
  const mesh = object(geometry, mat, parent, ...pos);
  if (axis === "x") mesh.rotation.y = Math.PI / 2;
  return mesh;
}
function beam(a, b, color, radius = 0.018, opacity = 0.65) {
  const geometry = new THREE.CylinderGeometry(radius, radius, 1, 10);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  const mesh = new THREE.Mesh(geometry, mat);
  scene.add(mesh);
  placeBeam(mesh, a, b);
  return mesh;
}
function placeBeam(mesh, a, b) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), direction = end.clone().sub(start);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.scale.y = direction.length();
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
}

function glowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(0.12, "#ffffffd0");
  gradient.addColorStop(0.3, "#ffffff45");
  gradient.addColorStop(1, "#ffffff00");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function makeGlow(parent, texture, color, size, pos) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sprite.scale.set(size, size, 1);
  sprite.position.set(...pos);
  parent.add(sprite);
  return sprite;
}

function buildScene() {
  renderer = new THREE.WebGLRenderer({ canvas: $("scene"), antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setClearColor(0x0b151e);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0b151e, 0.022);
  camera = new THREE.PerspectiveCamera(36, 1, 0.1, 180);
  scene.add(new THREE.HemisphereLight(0xbed8e8, 0x1b1716, 1.5));
  const key = new THREE.DirectionalLight(0xffdeb2, 3.2);
  key.position.set(-5, 12, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -18, right: 18, top: 14, bottom: -14, near: 0.5, far: 45 });
  key.shadow.normalBias = 0.025;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x64ced7, 2.5);
  rim.position.set(6, 7, -9);
  scene.add(rim);
  const front = new THREE.PointLight(0xffbc66, 22, 16, 2);
  front.position.set(-7, 5, 4);
  scene.add(front);
  const floor = object(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x0b151d, roughness: 0.84, metalness: 0.1 }), scene);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.65;
  floor.castShadow = false;
  const grid = new THREE.GridHelper(100, 100, 0x2a4a59, 0x182a36);
  grid.position.y = -0.64;
  grid.material.transparent = true;
  grid.material.opacity = 0.44;
  scene.add(grid);

  const table = new THREE.Group();
  scene.add(table);
  box(table, [23, 0.32, 7.5], [2, -0.2, 0], material.black);
  box(table, [23.08, 0.045, 7.56], [2, -0.02, 0], material.silver);
  box(table, [23, 0.07, 7.5], [2, 0.035, 0], new THREE.MeshStandardMaterial({ color: 0x132331, metalness: 0.7, roughness: 0.48 }));
  for (const z of [-0.95, 0.95]) {
    box(table, [21.5, 0.1, 0.075], [2, 0.12, z], material.brass);
    box(table, [21.5, 0.012, 0.025], [2, 0.18, z], material.edge);
  }
  const screws = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.024, 0.024, 0.015, 8), material.silver, 190);
  const matrix = new THREE.Matrix4();
  let index = 0;
  for (let x = -8; x <= 10; x++) for (let z = -3; z <= 3; z += 0.65) {
    if (index >= 190) break;
    matrix.makeTranslation(x, 0.077, z);
    screws.setMatrixAt(index++, matrix);
  }
  screws.count = index;
  table.add(screws);
  for (const x of [-7, 11]) for (const z of [-2.7, 2.7]) cylinder(table, 0.15, 0.35, [x, -0.51, z], material.rubber);

  const wheelRig = new THREE.Group();
  scene.add(wheelRig);
  box(wheelRig, [1.35, 0.22, 2.3], [wheelX, 0.24, 0], material.black);
  for (const z of [-0.8, 0.8]) {
    box(wheelRig, [0.86, 0.1, 0.3], [wheelX, 0.4, z], material.brass);
    cylinder(wheelRig, 0.08, 0.2, [wheelX, 0.48, z], material.silver);
  }
  cylinder(wheelRig, 0.2, 1.3, [wheelX - 0.35, 1, 0], material.black);
  cylinder(wheelRig, 0.15, 1.4, [wheelX, wheelY, 0], material.silver, "x");
  cylinder(wheelRig, 0.43, 0.8, [wheelX - 0.63, wheelY, 0], material.black, "x");
  cylinder(wheelRig, 0.46, 0.09, [wheelX - 1.05, wheelY, 0], material.brass, "x");
  for (let i = 0; i < 10; i++) {
    const theta = i / 10 * Math.PI * 2;
    cylinder(wheelRig, 0.025, 0.08, [wheelX - 1.11, wheelY + Math.cos(theta) * 0.32, Math.sin(theta) * 0.32], material.silver, "x");
  }
  const rotorMount = new THREE.Group();
  rotorMount.position.set(wheelX, wheelY, 0);
  rotorMount.rotation.y = Math.PI / 2;
  wheelRig.add(rotorMount);
  wheelRotor = new THREE.Group();
  rotorMount.add(wheelRotor);
  ring(wheelRotor, 1.03, 1.16, 0.12, [0, 0, 0], material.brass, "z");
  cylinder(wheelRotor, 0.3, 0.2, [0, 0, 0], material.brass, "z");
  cylinder(wheelRotor, 0.12, 0.25, [0, 0, 0], material.silver, "z");
  for (let i = 0; i < 6; i++) {
    const spoke = box(wheelRotor, [0.85, 0.1, 0.09], [0, 0, 0], material.brass);
    const angle = i * Math.PI / 3;
    spoke.position.set(Math.cos(angle) * 0.65, Math.sin(angle) * 0.65, 0);
    spoke.rotation.z = angle;
  }
  rebuildTeeth();

  const source = new THREE.Group();
  scene.add(source);
  box(source, [1.6, 0.24, 1.55], [-7.2, 0.24, 0]);
  cylinder(source, 0.1, 2.1, [-7.2, 1.4, 0], material.silver);
  cylinder(source, 0.56, 1.55, [-7.2, beamY, 0], material.black, "x");
  cylinder(source, 0.58, 0.12, [-6.43, beamY, 0], material.brass, "x");
  cylinder(source, 0.41, 0.02, [-6.35, beamY, 0], new THREE.MeshBasicMaterial({ color: 0xffdf8f }), "x");
  cylinder(source, 0.6, 0.14, [-7.9, beamY, 0], material.brass, "x");
  cylinder(source, 0.11, 0.2, [-7.35, beamY + 0.6, 0], material.brass);

  const splitter = new THREE.Group();
  scene.add(splitter);
  box(splitter, [0.8, 0.2, 0.8], [-5.4, 0.22, 0]);
  cylinder(splitter, 0.07, 2.55, [-5.4, 1.5, 0], material.silver);
  const splitterGlass = box(splitter, [0.045, 0.8, 0.85], [-5.4, beamY, 0], material.lens);
  splitterGlass.rotation.y = -Math.PI / 4;
  const splitterTop = box(splitter, [0.07, 0.04, 0.95], [-5.4, beamY + 0.43, 0], material.brass);
  splitterTop.rotation.y = -Math.PI / 4;
  const receiver = new THREE.Group();
  scene.add(receiver);
  box(receiver, [1.3, 0.2, 1.1], [-5.4, 0.23, 2.55]);
  cylinder(receiver, 0.1, 2.3, [-5.4, 1.5, 2.55], material.silver);
  cylinder(receiver, 0.32, 0.75, [-5.4, beamY, 2.55], material.black, "z");
  cylinder(receiver, 0.35, 0.09, [-5.4, beamY, 2.15], material.brass, "z");
  cylinder(receiver, 0.24, 0.025, [-5.4, beamY, 2.09], material.lens, "z");
  ring(receiver, 0.255, 0.35, 0.07, [-5.4, beamY, 2.96], material.brass, "z");
  detectorBack = cylinder(receiver, 0.255, 0.025, [-5.4, beamY, 2.97], new THREE.MeshStandardMaterial({
    color: 0x07191d, emissive: 0x6ffff1, emissiveIntensity: 0, roughness: 0.65,
  }), "z");
  detectorBack.name = "detector-back-screen";
  detectorBackLight = new THREE.PointLight(0x6ffff1, 0, 2, 2);
  detectorBackLight.position.set(-5.4, beamY, 3.13);
  receiver.add(detectorBackLight);

  mirrorRig = new THREE.Group();
  scene.add(mirrorRig);
  box(mirrorRig, [1.65, 0.24, 2.8], [0, 0.24, 0]);
  for (const z of [-0.9, 0.9]) cylinder(mirrorRig, 0.06, 0.34, [0, 0.5, z], material.silver);
  cylinder(mirrorRig, 0.13, 2.35, [0, 1.55, 0], material.silver);
  cylinder(mirrorRig, 0.17, 0.17, [0, 1.8, 0], material.brass);
  ring(mirrorRig, 0.68, 0.81, 0.2, [0, beamY, 0], material.brass);
  cylinder(mirrorRig, 0.68, 0.035, [-0.02, beamY, 0], material.mirror, "x");
  for (const z of [-0.87, 0.87]) cylinder(mirrorRig, 0.075, 0.18, [0, beamY, z], material.brass, "z");
  box(mirrorRig, [0.3, 1.5, 0.11], [0, 2.25, -0.84], material.black);
  box(mirrorRig, [0.3, 1.5, 0.11], [0, 2.25, 0.84], material.black);

  const texture = glowTexture();
  makeGlow(source, texture, 0xffc45d, 1.25, [-6.25, beamY, 0]);
  detectorGlow = makeGlow(receiver, texture, 0x7afff4, 0.9, [-5.4, beamY, 2.09]);
  detectorBackGlow = makeGlow(receiver, texture, 0x6ffff1, 1.05, [-5.4, beamY, 3.015]);
  sourceBeam = beam([-6.3, beamY, 0], [wheelX, beamY, 0], 0xffc56a, 0.018, 0.6);
  outwardBeam = beam([wheelX, beamY, 0], [mirrorX, beamY, 0], 0xffc56a, 0.014, 0.55);
  returnBeam = beam([mirrorX, beamY, 0], [wheelX, beamY, 0], 0x76ffff, 0.035, 0.16);
  returnAfterWheel = beam([wheelX, beamY, 0], [-5.4, beamY, 0], 0x76ffff, 0.027, 0.3);
  receiverBeam = beam([-5.4, beamY, 0], [-5.4, beamY, 2.15], 0x76ffff, 0.026, 0.35);
  packet = object(new THREE.SphereGeometry(0.065, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffecc4 }), scene);
  packet.castShadow = false;
  packetHalo = makeGlow(scene, texture, 0xffd784, 0.8, [wheelX, beamY, 0]);
  pulseLight = new THREE.PointLight(0xffcb77, 1, 2.2, 2);
  scene.add(pulseLight);
  distanceLine = beam([wheelX, 0.25, -2.25], [mirrorX, 0.25, -2.25], 0x53b3c2, 0.009, 0.6);
  distanceTicks = [
    beam([wheelX, 0.25, -2.1], [wheelX, 0.25, -2.4], 0x53b3c2, 0.012),
    beam([mirrorX, 0.25, -2.1], [mirrorX, 0.25, -2.4], 0x53b3c2, 0.012),
  ];
  updateDistance();
  resize();
  updateCamera(true);
  $("scene").addEventListener("webglcontextlost", event => {
    event.preventDefault();
    playing = false;
    fatal(new Error("The graphics context was lost. Reload to restore the experiment."));
  });
}

function rebuildTeeth() {
  if (teethMesh) {
    wheelRotor.remove(teethMesh);
    teethMesh.geometry.dispose();
    teethMesh.dispose();
  }
  const pitch = Math.PI * 2 / setup.teeth;
  const shape = new THREE.Shape();
  const segments = Math.max(2, Math.ceil(24 / setup.teeth));
  const points = [];
  for (let i = 0; i <= segments; i++) {
    const angle = -pitch / 4 + pitch / 2 * i / segments;
    points.push(new THREE.Vector2(Math.cos(angle) * 1.59, Math.sin(angle) * 1.59));
  }
  for (let i = segments; i >= 0; i--) {
    const angle = -pitch / 4 + pitch / 2 * i / segments;
    points.push(new THREE.Vector2(Math.cos(angle) * 1.14, Math.sin(angle) * 1.14));
  }
  shape.setFromPoints(points);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false });
  geometry.translate(0, 0, -0.06);
  teethMesh = new THREE.InstancedMesh(geometry, material.edge, setup.teeth);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < setup.teeth; i++) {
    matrix.makeRotationZ(i * pitch);
    teethMesh.setMatrixAt(i, matrix);
  }
  teethMesh.instanceMatrix.needsUpdate = true;
  wheelRotor.add(teethMesh);
}

function updateDistance() {
  mirrorX = 4 + 6 * Math.log(setup.distance / 100) / Math.log(300);
  mirrorRig.position.x = mirrorX;
  placeBeam(outwardBeam, [wheelX, beamY, 0], [mirrorX, beamY, 0]);
  placeBeam(returnBeam, [mirrorX, beamY, 0], [wheelX, beamY, 0]);
  placeBeam(distanceLine, [wheelX, 0.25, -2.25], [mirrorX, 0.25, -2.25]);
  placeBeam(distanceTicks[1], [mirrorX, 0.25, -2.1], [mirrorX, 0.25, -2.4]);
  $("distanceLabel").textContent = `L = ${format(setup.distance, 3)} m (compressed)`;
}

function resize() {
  const { width, height } = $("lab").getBoundingClientRect();
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.setViewOffset(width, height, width > 950 ? 10 : 0, width > 950 ? 64 : 90, width, height);
  camera.updateProjectionMatrix();
  updateCamera();
  drawChart();
}

function updateCamera(immediate = false) {
  const width = innerWidth, height = innerHeight;
  const usableWidth = width > 950 ? Math.max(330, width - (width >= 1450 ? 730 : 640)) : width - 36;
  const horizontalDistance = 16.8 / (2 * Math.tan(THREE.MathUtils.degToRad(18)) * usableWidth / height);
  const overviewDistance = Math.max(18, horizontalDistance);
  let distance = overviewDistance;
  if (view === "overview") target.set((mirrorX - 8) / 2, 1.6, 0);
  if (view === "wheel") { target.set(wheelX, 2, 0); distance = width > 950 ? 13 : 11; }
  if (view === "beam") { target.set(-1.5, beamY - 0.25, 0); distance = width > 950 ? 15 : 17; }
  orbitTarget.lerp(target, immediate ? 1 : 0.08);
  distance *= zoom;
  cameraDesired.set(
    orbitTarget.x + Math.sin(azimuth) * Math.cos(elevation) * distance,
    orbitTarget.y + Math.sin(elevation) * distance,
    orbitTarget.z + Math.cos(azimuth) * Math.cos(elevation) * distance,
  );
  camera.position.lerp(cameraDesired, immediate ? 1 : 0.1);
  camera.lookAt(orbitTarget);
}

function setView(next) {
  view = next;
  zoom = 1;
  if (view === "overview") { azimuth = -0.36; elevation = 0.39; }
  if (view === "wheel") { azimuth = -1.03; elevation = 0.14; }
  if (view === "beam") { azimuth = -1.45; elevation = 0.16; }
  document.querySelectorAll("[data-view]").forEach(button => {
    const selected = button.dataset.view === view;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}

function updateLabels() {
  const positions = {
    sourceLabel: [-7.2, beamY + 0.95, 0],
    wheelLabel: [wheelX, wheelY + 1.9, 0],
    mirrorLabel: [mirrorX, beamY + 1.15, 0],
    receiverLabel: [-5.4, beamY - 0.4, 3.15],
    distanceLabel: [(wheelX + mirrorX) / 2, 0.3, -2.5],
  };
  for (const [id, position] of Object.entries(positions)) {
    const point = new THREE.Vector3(...position).project(camera);
    const el = $(id);
    const x = (point.x + 1) / 2 * innerWidth, y = (1 - point.y) / 2 * innerHeight;
    const behindPanel = innerWidth > 950 && (x < 302 || x > innerWidth - 322);
    el.hidden = point.z < -1 || point.z > 1 || x < 20 || x > innerWidth - 20 || y < 145 || y > innerHeight - 190 || behindPanel;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
  }
}

function prepareCanvas(id) {
  const canvas = $(id), ratio = Math.min(devicePixelRatio, 2);
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (width <= 0 || height <= 0) return null;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return { ctx, width, height };
}

function drawChart() {
  const data = prepareCanvas("responseChart");
  if (!data) return;
  const { ctx, width, height } = data;
  const first = extinctionRPM(setup.teeth, setup.distance);
  const minimum = setup.rpm > first * 3.2 ? Math.max(0, setup.rpm - first * 1.6) : 0;
  const maximum = Math.min(LIMITS.rpm[1], minimum + first * 3.2);
  const top = 7, bottom = height - 14;
  ctx.strokeStyle = "#34505e";
  ctx.lineWidth = 1;
  for (const y of [top, (top + bottom) / 2, bottom]) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
  }
  ctx.beginPath();
  for (let x = 0; x <= width; x++) {
    const y = bottom - experiment({ ...setup, rpm: minimum + x / width * (maximum - minimum) }).brightness * (bottom - top);
    if (!x) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = "#6fdfdf";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const x = (setup.rpm - minimum) / (maximum - minimum) * width;
  ctx.setLineDash([2, 3]);
  ctx.strokeStyle = "#ffcb7799";
  ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, bottom); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#ffcb77";
  ctx.beginPath(); ctx.arc(x, bottom - reading.brightness * (bottom - top), 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#91a7b8";
  ctx.font = "8px Segoe UI";
  ctx.textAlign = "left"; ctx.fillText(format(minimum), 0, height - 1);
  ctx.textAlign = "right"; ctx.fillText(`${format(maximum)} RPM`, width, height - 1);
}

function drawRim(fraction) {
  const data = prepareCanvas("rimCanvas");
  if (!data) return;
  const { ctx, width, height } = data;
  const continuous = lightMode === "continuous";
  const pitch = 76, shift = continuous ? continuousRotation * setup.teeth / (2 * Math.PI) : reading.pitchShift * fraction;
  const centre = width / 2;
  ctx.fillStyle = "#07121b";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#6b5334";
  ctx.fillRect(0, height - 5, width, 5);
  const offset = (shift % 1) * pitch;
  for (let i = -4; i <= 4; i++) {
    const x = centre + i * pitch + offset + pitch / 4;
    const gradient = ctx.createLinearGradient(x, 0, x + pitch / 2, 0);
    gradient.addColorStop(0, "#8d693f");
    gradient.addColorStop(0.5, "#deb170");
    gradient.addColorStop(1, "#a07843");
    ctx.fillStyle = gradient;
    ctx.fillRect(x, 8, pitch / 2, height - 8);
    ctx.fillStyle = "#e7c38a";
    ctx.fillRect(x, 8, pitch / 2, 2);
  }
  const phase = ((shift % 1) + 1) % 1;
  const gapOpen = Math.min(phase, 1 - phase) < 0.25;
  ctx.strokeStyle = !continuous && fraction < 0.5 ? "#ffcb77" : "#6fdfdf";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(centre, 0); ctx.lineTo(centre, height); ctx.stroke();
  ctx.fillStyle = ctx.strokeStyle;
  ctx.beginPath(); ctx.moveTo(centre - 4, 0); ctx.lineTo(centre + 4, 0); ctx.lineTo(centre, 5); ctx.fill();
  $("gateStatus").textContent = gapOpen ? "GAP AT BEAM" : "TOOTH AT BEAM";
  $("gateStatus").style.color = gapOpen ? "#6fdfdf" : "#ffcb77";
}

function readInputs(name, value) {
  const next = { ...setup, [name]: value };
  try { validateSetup(next); }
  catch (error) {
    $("inputError").textContent = `${error.message} The last valid setup remains active.`;
    $("inputError").hidden = false;
    $("recordButton").disabled = true;
    $(`${name}Number`).setAttribute("aria-invalid", "true");
    return false;
  }
  $("inputError").hidden = true;
  $(`${name}Number`).removeAttribute("aria-invalid");
  if (guide) { guide = null; $("guideButton").disabled = false; }
  assisted = false;
  applySetup(next);
  return true;
}

function applySetup(next, replay = true) {
  const changedTeeth = setup.teeth !== next.teeth;
  const changedDistance = setup.distance !== next.distance;
  Object.assign(setup, next);
  reading = experiment(setup);
  const first = extinctionRPM(setup.teeth, setup.distance);
  const sliderMax = Math.min(LIMITS.rpm[1], Math.ceil(Math.max(first * 3.2, setup.rpm) / 10) * 10);
  $("rpmRange").max = String(sliderMax);
  $("rpmMaxLabel").textContent = `${format(sliderMax)} RPM`;
  for (const key of ["teeth", "distance", "rpm"]) {
    if (document.activeElement !== $(`${key}Number`)) {
      $(`${key}Number`).value = String(key === "rpm" ? Math.round(setup[key] * 1000) / 1000 : setup[key]);
    }
    $(`${key}Range`).value = String(setup[key]);
    $(`${key}Number`).removeAttribute("aria-invalid");
  }
  $("inputError").hidden = true;
  $("recordButton").disabled = false;
  if (changedTeeth && wheelRotor) { rebuildTeeth(); continuousRotation = 0; }
  if (changedDistance && mirrorRig) updateDistance();
  if (replay) { progress = 0; hold = 0; }
  updateReadings();
}

function updateReadings() {
  for (const option of [...$("orderSelect").options]) {
    if (option.dataset.dynamic && Number(option.value) !== order) option.remove();
  }
  if (reading.order > 3 && ![...$("orderSelect").options].some(option => Number(option.value) === reading.order)) {
    const option = document.createElement("option");
    option.value = String(reading.order);
    option.textContent = `Minimum ${reading.order}`;
    option.dataset.dynamic = "true";
    $("orderSelect").append(option);
  }
  $("frequency").textContent = `${format(reading.frequency, 4)} rev/s`;
  $("brightness").replaceChildren(document.createTextNode(format(reading.brightness * 100, 1)));
  const percent = document.createElement("span");
  percent.textContent = "%";
  $("brightness").append(percent);
  $("brightnessFill").style.width = `${reading.brightness * 100}%`;
  $("brightnessMeter").setAttribute("aria-valuenow", (reading.brightness * 100).toFixed(2));
  $("detectorOrb").firstElementChild.style.opacity = String(reading.brightness);
  $("lightState").textContent = reading.nearMinimum ? "DARK POINT" : reading.brightness > 0.98 ? "BRIGHT" : "PARTIAL";
  $("lightState").classList.toggle("dark", reading.nearMinimum);
  $("roundTrip").textContent = `${format(reading.roundTrip * 1e6, 3)} us`;
  $("pitchShift").textContent = `${format(reading.pitchShift, 3)} pitches`;
  const divisor = 2 * order - 1, result = inferredSpeed(setup, order);
  $("formula").textContent = divisor === 1 ? "c = N L R / 15" : `c = N L R / (15 \u00d7 ${divisor})`;
  $("substitution").textContent = `${format(setup.teeth)} \u00d7 ${format(setup.distance, 3)} \u00d7 ${format(setup.rpm, 3)} / ${15 * divisor}`;
  $("timingStep").textContent = setup.rpm > 0
    ? `Timing: 30 \u00d7 ${divisor} / (N R) = ${format(30 * divisor / (setup.teeth * setup.rpm) * 1e6, 3)} us. Then c = 2L / time.`
    : "R = 0: no gap-to-tooth timing interval.";
  $("speedResult").replaceChildren(document.createTextNode(format(result)));
  const unit = document.createElement("small");
  unit.textContent = " m/s";
  $("speedResult").append(unit);
  const valid = reading.nearMinimum && order === reading.order && setup.rpm > 0;
  const error = (result / C - 1) * 100;
  let note;
  if (setup.rpm === 0) note = "No measurement at rest. Increase RPM until the return goes dark.";
  else if (!reading.nearMinimum) note = "Candidate only. Tune to a dark point before treating this as a measurement.";
  else if (order !== reading.order) note = `Wrong order: this is dark point ${reading.order}. Select its order to calculate correctly.`;
  else note = `${assisted ? "Assisted minimum. " : ""}${format(Math.abs(error), 6)}% from the reference. ${divisor > 1 ? `This minimum needs the factor ${divisor}.` : "Light took one gap-to-tooth interval."}`;
  $("calculationNote").textContent = note;
  $("calculationNote").classList.toggle("good", valid);
  $("recordButton").textContent = valid ? "Record this measurement +" : "Record candidate +";
  updateReplayNote();
  drawChart();
}

function updateReplayNote() {
  const seconds = duration / replaySpeed;
  $("slowMotionNote").textContent = lightMode === "continuous"
    ? `Continuous source; chopped beams shown time-averaged. Wheel slowed ${format(seconds / reading.roundTrip)}\u00d7. Distances compressed; not to scale.`
    : `${format(seconds, 2)} s per round trip. Light & wheel slowed ${format(seconds / reading.roundTrip)}\u00d7 together. Distances compressed; not to scale.`;
}

function record() {
  if (observations.length >= 30) { notify("The notebook holds 30 observations. Clear it to start a new set."); return; }
  const valid = reading.nearMinimum && order === reading.order && setup.rpm > 0;
  const value = inferredSpeed(setup, order);
  observations.push({ ...setup, order, value, brightness: reading.brightness, assisted, valid });
  renderNotebook();
  notify(valid ? `Measurement ${observations.length} recorded${assisted ? " (assisted)" : ""}. Try a new distance to compare.` : "Candidate recorded, not a valid speed measurement. Find a matching dark point and try again.");
}

function renderNotebook() {
  $("recordCount").textContent = observations.length;
  const list = $("observations");
  list.replaceChildren();
  if (!observations.length) {
    const li = document.createElement("li");
    li.className = "empty-note";
    li.textContent = "No measurements yet. Find a dark point, then record it.";
    list.append(li);
  }
  for (const [i, row] of observations.entries()) {
    const li = document.createElement("li");
    const top = document.createElement("div");
    top.className = "observation-top";
    top.textContent = `OBSERVATION ${String(i + 1).padStart(2, "0")} / ${row.valid ? row.assisted ? "ASSISTED" : "DARK POINT" : "CANDIDATE"}`;
    const value = document.createElement("div");
    value.className = "observation-value";
    value.textContent = `${format(row.value)} m/s`;
    const detail = document.createElement("div");
    detail.className = "observation-detail";
    detail.textContent = `${format(row.teeth)} teeth \u00b7 ${format(row.distance, 3)} m \u00b7 ${format(row.rpm, 3)} RPM. Minimum ${row.order}; return ${format(row.brightness * 100, 2)}%.`;
    li.append(top, value, detail);
    list.prepend(li);
  }
}

function showTab(next, focus = false) {
  for (const name of ["readings", "notebook"]) {
    const selected = name === next;
    $(`${name}Tab`).setAttribute("aria-selected", String(selected));
    $(`${name}Tab`).tabIndex = selected ? 0 : -1;
    $(`${name}Panel`).hidden = !selected;
  }
  if (focus) $(`${next}Tab`).focus();
  drawChart();
}

function setPlaying(value) {
  playing = value;
  $("playButton").textContent = playing ? "\u275a\u275a" : "\u25b6";
  $("playButton").setAttribute("aria-label", playing ? "Pause animation" : "Play animation");
  $("playButton").setAttribute("aria-pressed", String(playing));
}

function toggleHelp(open) {
  $("helpPanel").hidden = !open;
  $("helpButton").setAttribute("aria-expanded", String(open));
  if (open) $("closeHelp").focus(); else $("helpButton").focus();
}

function mobilePanel(name) {
  for (const id of ["controls", "results"]) $(id === "controls" ? "controlsPanel" : "resultsPanel").classList.toggle("mobile-open", id === name);
  $("mobileControls").setAttribute("aria-expanded", String(name === "controls"));
  $("mobileReadings").setAttribute("aria-expanded", String(name === "results"));
  $("mobileClose").hidden = !name;
  drawChart();
}

function bindControls() {
  for (const name of ["teeth", "distance", "rpm"]) {
    $(`${name}Range`).addEventListener("input", event => readInputs(name, Number(event.target.value)));
    $(`${name}Number`).addEventListener("input", event => readInputs(name, event.target.value.trim() ? Number(event.target.value) : NaN));
  }
  $("rpmDown").onclick = () => readInputs("rpm", Math.max(0, Math.round((setup.rpm - 0.1) * 1000) / 1000));
  $("rpmUp").onclick = () => readInputs("rpm", Math.min(LIMITS.rpm[1], Math.round((setup.rpm + 0.1) * 1000) / 1000));
  $("restButton").onclick = () => readInputs("rpm", 0);
  $("historicalButton").onclick = () => {
    guide = null; assisted = false; $("guideButton").disabled = false;
    order = 1; $("orderSelect").value = "1";
    applySetup({ teeth: 720, distance: 8633, rpm: 756 });
    notify("1849 dimensions and reported RPM. The historical estimate was 313,274,304 m/s; this ideal model's first dark point is lower.");
  };
  $("resetButton").onclick = () => {
    guide = null; assisted = false; $("guideButton").disabled = false;
    continuousRotation = 0;
    order = 1; $("orderSelect").value = "1";
    applySetup({ teeth: 720, distance: 8633, rpm: 400 });
    setView("overview"); setPlaying(!reducedMotion);
    notify("Apparatus reset. Your notebook observations are kept.");
  };
  $("guideButton").onclick = () => {
    guide = { elapsed: 0, end: Math.round(extinctionRPM(setup.teeth, setup.distance) * 1000) / 1000 };
    order = 1; $("orderSelect").value = "1";
    assisted = true; $("guideButton").disabled = true;
    progress = 0; hold = 0; setPlaying(true);
    notify("Assisted sweep: finding the first minimum using the model's known light speed. Watch the detector fade.");
  };
  $("orderSelect").onchange = event => { order = Number(event.target.value); updateReadings(); };
  $("recordButton").onclick = record;
  $("readingsTab").onclick = () => showTab("readings");
  $("notebookTab").onclick = () => showTab("notebook");
  for (const name of ["readings", "notebook"]) {
    $(`${name}Tab`).onkeydown = event => {
      if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
        event.preventDefault();
        showTab(event.key === "Home" ? "readings" : event.key === "End" ? "notebook" : name === "readings" ? "notebook" : "readings", true);
      }
    };
  }
  $("clearNotebook").onclick = () => { observations.length = 0; renderNotebook(); notify("Notebook cleared."); };
  $("playButton").onclick = () => {
    if (progress === 1 && !playing) { progress = 0; hold = 0; }
    setPlaying(!playing);
  };
  $("replayButton").onclick = () => { progress = 0; hold = 0; setPlaying(true); };
  $("timeRange").oninput = event => { progress = Number(event.target.value); hold = 0; setPlaying(false); };
  $("replaySpeed").onchange = event => { replaySpeed = Number(event.target.value); updateReplayNote(); };
  $("lightMode").onchange = event => {
    lightMode = event.target.value;
    const continuous = lightMode === "continuous";
    $("timeRange").closest(".timeline").hidden = continuous;
    $("loopCheckbox").closest(".loop").hidden = continuous;
    $("replayButton").hidden = continuous;
    $("timeRange").disabled = continuous;
    $("replaySpeed").setAttribute("aria-label", continuous ? "Animation speed" : "Replay speed");
    updateReplayNote();
    animatePacket();
  };
  $("helpButton").onclick = () => toggleHelp($("helpPanel").hidden);
  $("closeHelp").onclick = () => toggleHelp(false);
  $("fullscreenButton").onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if ($("lab").requestFullscreen) await $("lab").requestFullscreen();
      else notify("Fullscreen is unavailable in this browser. You can still use the lab here.");
    } catch (error) { console.error("Fullscreen failed:", error); notify("Fullscreen could not open. You can still use the lab here."); }
  };
  $("mobileControls").onclick = () => mobilePanel($("controlsPanel").classList.contains("mobile-open") ? null : "controls");
  $("mobileReadings").onclick = () => mobilePanel($("resultsPanel").classList.contains("mobile-open") ? null : "results");
  $("mobileClose").onclick = () => mobilePanel(null);
  document.querySelectorAll("[data-view]").forEach(button => { button.onclick = () => setView(button.dataset.view); });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") { if (!$("helpPanel").hidden) toggleHelp(false); mobilePanel(null); }
    if (event.code === "Space" && !["INPUT", "SELECT", "BUTTON", "TEXTAREA"].includes(event.target.tagName)) {
      event.preventDefault(); setPlaying(!playing);
    }
  });
  $("helpPanel").addEventListener("keydown", event => {
    if (event.key !== "Tab") return;
    const focusable = [...$("helpPanel").querySelectorAll("button,a")];
    if (event.shiftKey && document.activeElement === focusable[0]) { event.preventDefault(); focusable.at(-1).focus(); }
    else if (!event.shiftKey && document.activeElement === focusable.at(-1)) { event.preventDefault(); focusable[0].focus(); }
  });
  const pointers = new Map();
  let previousPinch = 0;
  $("scene").addEventListener("pointerdown", event => {
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    $("scene").setPointerCapture(event.pointerId);
    previousPinch = 0;
  });
  $("scene").addEventListener("pointermove", event => {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    if (pointers.size === 1) {
      azimuth -= (event.clientX - previous.x) * 0.006;
      elevation = THREE.MathUtils.clamp(elevation + (event.clientY - previous.y) * 0.004, 0.05, 1.15);
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (previousPinch > 0 && distance > 0) zoom = THREE.MathUtils.clamp(zoom * previousPinch / distance, 0.4, 2.3);
      previousPinch = distance;
    }
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) $("scene").addEventListener(type, event => { pointers.delete(event.pointerId); previousPinch = 0; });
  $("scene").addEventListener("wheel", event => {
    event.preventDefault();
    zoom = THREE.MathUtils.clamp(zoom * Math.exp(event.deltaY * 0.001), 0.4, 2.3);
  }, { passive: false });
  addEventListener("resize", resize);
  setPlaying(playing);
}

function animatePacket() {
  const continuous = lightMode === "continuous";
  const sample = packetAt(setup, progress);
  wheelRotor.rotation.z = Math.PI / 2 - Math.PI / setup.teeth + (continuous ? continuousRotation : sample.rotation);
  packet.visible = packetHalo.visible = pulseLight.visible = !continuous;
  const x = wheelX + sample.position * (mirrorX - wheelX);
  packet.position.set(x, beamY, 0);
  packetHalo.position.copy(packet.position);
  pulseLight.position.copy(packet.position);
  const returning = progress >= 0.5, finished = progress >= 1;
  const color = returning ? 0x83fffb : 0xffd282;
  packet.material.color.setHex(color);
  packetHalo.material.color.setHex(color);
  pulseLight.color.setHex(color);
  packetHalo.scale.setScalar(0.65);
  if (finished && !sample.returnPassed) {
    packet.material.color.setHex(0xff9671);
    packetHalo.material.color.setHex(0xff7048);
  }
  sourceBeam.material.opacity = 0.6;
  outwardBeam.material.opacity = continuous ? 0.45 : 0.23 + (returning ? 0 : 0.16);
  returnBeam.material.opacity = continuous ? 0.32 : returning ? 0.25 : 0.05;
  returnAfterWheel.material.opacity = 0.38 * reading.brightness;
  receiverBeam.material.opacity = 0.4 * reading.brightness;
  detectorGlow.material.opacity = 0.75 * reading.brightness;
  detectorBack.material.emissiveIntensity = 2.5 * reading.brightness;
  detectorBackGlow.material.opacity = 0.8 * reading.brightness;
  detectorBackLight.intensity = 1.5 * reading.brightness;
  $("timeRange").value = progress;
  $("packetState").textContent = continuous ? "Continuous beam" : finished
    ? sample.returnPassed ? "Returned through a gap" : "Return blocked by a tooth"
    : progress < 0.02 ? "Leaving the wheel" : returning ? "Reflected, returning" : "Travelling to the mirror";
  drawRim(progress);
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = document.hidden ? 0 : Math.min((now - last) / 1000, 0.06);
  last = now;
  if (document.hidden || !$("fatalError").hidden) return;
  if (guide) {
    guide.elapsed += playing ? dt : 0;
    const t = Math.min(1, guide.elapsed / (reducedMotion ? 0.05 : 2.4));
    applySetup({ ...setup, rpm: guide.end * t }, false);
    if (t === 1) {
      guide = null; $("guideButton").disabled = false;
      progress = 0; hold = 0;
      notify("First dark point found. Replay the packet: a tooth blocks its return. Record the assisted measurement or tune RPM yourself.");
    }
  } else if (playing && lightMode === "packet") {
    if (progress < 1) progress = Math.min(1, progress + dt * replaySpeed / duration);
    else if ($("loopCheckbox").checked) { hold += dt * replaySpeed; if (hold > 1.3) { progress = 0; hold = 0; } }
    else setPlaying(false);
  }
  if (playing && lightMode === "continuous") {
    continuousRotation = (continuousRotation + reading.angle * dt * replaySpeed / duration) % (2 * Math.PI);
  }
  animatePacket();
  updateCamera();
  updateLabels();
  renderer.render(scene, camera);
}

try {
  buildScene();
  bindControls();
  applySetup(setup);
  document.documentElement.dataset.experimentReady = "true";
  requestAnimationFrame(frame);
} catch (error) { fatal(error); }
