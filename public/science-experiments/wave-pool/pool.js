import * as THREE from "/games/math-army/vendor/build/three.module.js";
import { WaveTank, barrierSegments } from "./waves.mjs";

const $ = id => document.getElementById(id);
const sim = new WaveTank();
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const presets = {
  ripples: { tag: "01 / MAKE SOME WAVES", title: "One source. Endless ripples.", text: "Watch circular wavefronts spread. Increase frequency: what happens to their spacing?", b: false, barrier: "none", frequency: 1.1 },
  interference: { tag: "02 / SUPERPOSITION", title: "When two waves meet.", text: "Bright ridges add together. Quiet lines cancel. Try B's phase at 180 degrees, then move the probe.", b: true, barrier: "none", frequency: 1.1 },
  reflection: { tag: "03 / REFLECTION", title: "A wall sends waves back.", text: "Watch incoming and reflected ripples overlap. Nothing passes through the solid wall. Look for standing patterns.", b: false, barrier: "solid", frequency: 1 },
  single: { tag: "04 / DIFFRACTION", title: "A little gap. A spreading wave.", text: "Waves spread beyond the slit. Compare a narrow and a wide opening, then change the wavelength.", b: false, barrier: "single", frequency: 1.1 },
  double: { tag: "05 / TWO OPENINGS", title: "One source becomes two.", text: "The openings act like two new wave sources. Look for alternating strong and quiet regions beyond them.", b: false, barrier: "double", frequency: 1.4 },
  quiet: { tag: "06 / THE QUIET-SPOT CHALLENGE", title: "Make the target stand still.", text: "Both sources are equally far from the target. Change B's phase to quiet the centre while nearby water keeps moving.", b: true, barrier: "none", frequency: 1.1 },
  playground: { tag: "07 / YOUR OWN EXPERIMENT", title: "Follow your curiosity.", text: "Move the sources, build a barrier, drop ripples and measure the result. There is no wrong question.", b: true, barrier: "none", frequency: 1.1 },
};
const state = {
  preset: "ripples", tool: "orbit", barrier: "none", slitWidth: 1.2,
  frequency: 1.1, amplitude: 0.35, phase: 0, b: false,
  a: { x: -5, z: 0 }, sourceB: { x: -5, z: 2.4 }, probe: { x: 5, z: 0 },
  playing: !reducedMotion, speed: 1, azimuth: -0.42, elevation: 0.8, zoom: 1,
  top: false, challengeHold: 0, won: false,
};
const history = new Float32Array(240), referenceHistory = new Float32Array(240);
let cursor = 0, samples = 0, squareSum = 0, referenceSum = 0;
let renderer, scene, camera, water, wire, barrierGroup, barrierLabel, sourceA, sourceB, probe, targetRing;
let waterGeometry, normalsTick = 0, surfaceDirty = true, last = performance.now(), accumulator = 0, lastUi = -1;
let noticeTimer, lastWarning = 0, previousFocus;
const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
const waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const cameraGoal = new THREE.Vector3(), lookAt = new THREE.Vector3(0, -0.2, 0);
const colours = { teal: 0x7decdc, orange: 0xffc487, probe: 0xffe6a1 };
const materials = {
  rim: new THREE.MeshStandardMaterial({ color: 0x8caaa9, roughness: 0.36, metalness: 0.6 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x142c39, roughness: 0.45, metalness: 0.5 }),
  floor: new THREE.MeshStandardMaterial({ color: 0x3c7885, roughness: 0.5, metalness: 0.2 }),
  wall: new THREE.MeshStandardMaterial({ color: 0x2d4556, roughness: 0.3, metalness: 0.6 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xc49b67, roughness: 0.3, metalness: 0.75 }),
  led: new THREE.MeshBasicMaterial({ color: 0x63d7cd }),
  amber: new THREE.MeshBasicMaterial({ color: 0xffc487 }),
};

function notify(message) {
  $("notice").textContent = message;
  $("notice").hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { $("notice").hidden = true; }, 5000);
}

function fail(error) {
  console.error("Wave Pool failed:", error);
  state.playing = false;
  $("fatal").textContent = `The wave lab could not run. ${error instanceof Error ? error.message : "Unknown graphics error."} Check WebGL support and reload using the local server.`;
  $("fatal").hidden = false;
}

function box(parent, size, position, material = materials.dark) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position); mesh.castShadow = true; mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function cylinder(parent, radius, height, position, material) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 32), material);
  mesh.position.set(...position); mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function label(text, colour = "#d4eee9", scale = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0a1d2bea"; ctx.fillRect(5, 6, 246, 50);
  ctx.strokeStyle = `${colour}88`; ctx.strokeRect(5.5, 6.5, 245, 49);
  ctx.fillStyle = colour; ctx.font = `600 ${text.length > 12 ? 20 : 30}px Segoe UI`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(text, 128, 32);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true, sizeAttenuation: false, fog: false }));
  sprite.scale.set(0.075 * scale, 0.01875 * scale, 1);
  sprite.renderOrder = 5;
  return sprite;
}

function makeSource(name, colour) {
  const group = new THREE.Group();
  group.name = `source-${name.toLowerCase()}`;
  const body = new THREE.MeshStandardMaterial({ color: colour, metalness: 0.55, roughness: 0.25, emissive: colour, emissiveIntensity: 0.12 });
  cylinder(group, 0.34, 0.14, [0, 0.13, 0], materials.dark);
  cylinder(group, 0.25, 0.08, [0, 0.23, 0], body);
  cylinder(group, 0.035, 0.55, [0, 0.49, 0], materials.brass);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 12), new THREE.MeshBasicMaterial({ color: colour }));
  head.position.y = 0.8; group.add(head);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.022, 8, 48), new THREE.MeshBasicMaterial({ color: colour }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.08; group.add(ring);
  const tag = label(`SOURCE ${name}`, `#${colour.toString(16).padStart(6, "0")}`, 0.85);
  tag.position.y = 1.6; group.add(tag);
  scene.add(group);
  return group;
}

function makeProbe() {
  const group = new THREE.Group();
  group.name = "floating-probe";
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.04, 10, 40), materials.brass);
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.1; group.add(ring);
  cylinder(group, 0.025, 0.7, [0, 0.37, 0], materials.brass);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 10), new THREE.MeshBasicMaterial({ color: colours.probe }));
  head.position.y = 0.76; group.add(head);
  const tag = label("PROBE", "#ffe6a1", 0.7);
  tag.position.y = 1.6; group.add(tag);
  scene.add(group);
  targetRing = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.025, 8, 72), new THREE.MeshBasicMaterial({ color: colours.probe, transparent: true, opacity: 0.65, depthTest: false }));
  targetRing.rotation.x = Math.PI / 2; targetRing.renderOrder = 3; scene.add(targetRing);
  return group;
}

function buildWater() {
  const { nx, nz, width, depth } = sim;
  const positions = new Float32Array(nx * nz * 3), colors = new Float32Array(nx * nz * 3);
  const indices = [];
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    const i = (z * nx + x) * 3;
    positions[i] = x * sim.dx - width / 2;
    positions[i + 2] = z * sim.dz - depth / 2;
    if (x < nx - 1 && z < nz - 1) {
      const a = z * nx + x, b = a + 1, c = a + nx, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  waterGeometry = new THREE.BufferGeometry();
  waterGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  waterGeometry.setAttribute("color", new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
  waterGeometry.setIndex(indices); waterGeometry.computeVertexNormals();
  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true, metalness: 0.15, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.2,
    transparent: true, opacity: 0.94, side: THREE.DoubleSide,
  });
  water = new THREE.Mesh(waterGeometry, material);
  water.name = "wave-surface";
  water.frustumCulled = false;
  scene.add(water);
  wire = new THREE.Mesh(waterGeometry, new THREE.MeshBasicMaterial({ color: 0x9fe5d6, wireframe: true, transparent: true, opacity: 0.09, depthWrite: false }));
  wire.name = "wave-grid";
  wire.visible = false; wire.position.y = 0.006; scene.add(wire);
}

function buildRuler() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048; canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#172f3b"; ctx.fillRect(0, 0, 2048, 64);
  ctx.strokeStyle = "#b4d1cb"; ctx.fillStyle = "#c7e0d9"; ctx.font = "20px Segoe UI"; ctx.textAlign = "center";
  for (let n = 0; n <= 24; n++) {
    const x = 16 + n / 24 * 2016;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, n % 2 ? 15 : 25); ctx.stroke();
    if (n % 2 === 0) ctx.fillText(String(n), x, 52);
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(24, 0.45), new THREE.MeshBasicMaterial({ map: texture }));
  mesh.rotation.x = -Math.PI / 2; mesh.position.set(0, 0.225, 8.32); scene.add(mesh);
}

function buildScene() {
  renderer = new THREE.WebGLRenderer({ canvas: $("scene"), antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.35;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x07151e); scene.fog = new THREE.FogExp2(0x07151e, 0.006);
  camera = new THREE.PerspectiveCamera(38, 1, 0.1, 250);
  scene.add(new THREE.HemisphereLight(0xbde9ef, 0x14202c, 2.4));
  const key = new THREE.DirectionalLight(0xe4f6e8, 3.2);
  key.position.set(-7, 18, 8); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -19, right: 19, top: 16, bottom: -16, near: 1, far: 55 });
  key.shadow.normalBias = 0.04; scene.add(key);
  const blue = new THREE.DirectionalLight(0x79baff, 2); blue.position.set(10, 6, -8); scene.add(blue);
  const warm = new THREE.PointLight(0xffc688, 18, 30, 2); warm.position.set(-10, 5, 7); scene.add(warm);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), new THREE.MeshStandardMaterial({ color: 0x0b1c25, roughness: 0.85 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -2.05; ground.receiveShadow = true; scene.add(ground);
  const grid = new THREE.GridHelper(120, 60, 0x24414b, 0x16323e);
  grid.position.y = -2.04; grid.material.transparent = true; grid.material.opacity = 0.35; scene.add(grid);
  box(scene, [25.1, 0.32, 17.1], [0, -0.93, 0], materials.dark);
  box(scene, [24.2, 0.12, 16.2], [0, -0.7, 0], materials.floor);
  for (const z of [-8.3, 8.3]) {
    box(scene, [25.1, 0.92, 0.55], [0, -0.27, z], materials.rim);
    box(scene, [24.1, 0.045, 0.045], [0, 0.14, Math.sign(z) * 8.01], materials.led);
  }
  for (const x of [-12.3, 12.3]) {
    box(scene, [0.55, 0.92, 16.1], [x, -0.27, 0], materials.rim);
    box(scene, [0.045, 0.045, 16.05], [Math.sign(x) * 12.01, 0.14, 0], materials.led);
    for (const z of [-7, 7]) box(scene, [0.9, 1, 0.9], [x * 0.84, -1.53, z], materials.dark);
  }
  for (const x of [-12.3, 12.3]) for (const z of [-8.3, 8.3]) box(scene, [0.7, 0.08, 0.7], [x, 0.23, z], materials.brass);
  const tiles = new THREE.GridHelper(24, 24, 0x8ec9c8, 0x8ec9c8);
  tiles.scale.z = 16 / 24; tiles.position.y = -0.63; tiles.material.transparent = true; tiles.material.opacity = 0.2; scene.add(tiles);
  buildRuler(); buildWater();
  barrierGroup = new THREE.Group(); barrierGroup.name = "wave-barriers"; scene.add(barrierGroup);
  barrierLabel = label("REFLECTING BARRIER", "#ffc487", 0.95);
  barrierLabel.position.set(0, 1.35, 6.7); scene.add(barrierLabel);
  sourceA = makeSource("A", colours.teal); sourceB = makeSource("B", colours.orange); probe = makeProbe();
  $("scene").addEventListener("webglcontextlost", event => { event.preventDefault(); fail(new Error("Graphics context lost. Reload to restore the pool.")); });
  resize();
}

function rebuildBarrier() {
  for (const mesh of [...barrierGroup.children]) { mesh.geometry.dispose(); barrierGroup.remove(mesh); }
  for (const [a, b] of barrierSegments(state.barrier, state.slitWidth)) {
    box(barrierGroup, [0.27, 1.25, b - a], [0, 0.06, (a + b) / 2], materials.wall);
    box(barrierGroup, [0.31, 0.035, b - a], [0, 0.7, (a + b) / 2], materials.amber);
    for (const z of [a + 0.06, b - 0.06]) box(barrierGroup, [0.3, 1.28, 0.07], [0, 0.06, z], materials.brass);
  }
  barrierLabel.visible = state.barrier !== "none";
}

function resetHistory() {
  history.fill(0); referenceHistory.fill(0);
  cursor = samples = squareSum = referenceSum = 0;
  state.challengeHold = 0; lastUi = -1;
}

function clearWaves() {
  sim.clear(); accumulator = 0; resetHistory(); surfaceDirty = true;
}

function configureSources() {
  sim.setDrive(state.frequency, state.amplitude);
  sim.setSources([
    { ...state.a, phase: 0 },
    { ...state.sourceB, phase: state.phase * Math.PI / 180, enabled: state.b },
  ]);
}

function updateBarrier() {
  if (state.barrier !== "none") {
    for (const point of [state.a, state.sourceB]) if (Math.abs(point.x) < 0.65) point.x = -0.8;
    if (Math.abs(state.probe.x) < 0.4) state.probe.x = 0.65;
  }
  sim.setBarrier(state.barrier, state.slitWidth);
  configureSources(); rebuildBarrier(); clearWaves();
}

function setPlaying(playing) {
  state.playing = playing;
  $("playButton").textContent = playing ? "Pause" : "Play";
  $("playButton").setAttribute("aria-label", playing ? "Pause simulation" : "Play simulation");
  $("playButton").setAttribute("aria-pressed", String(playing));
}

function updateControls() {
  $("frequency").value = state.frequency; $("amplitude").value = state.amplitude; $("phase").value = state.phase;
  $("frequencyValue").textContent = `${state.frequency.toFixed(2)} Hz`;
  $("amplitudeValue").textContent = `${state.amplitude.toFixed(2)} m`;
  $("phaseValue").textContent = `${state.phase}\u00b0`;
  $("sourceBEnabled").checked = state.b; $("phaseField").hidden = !state.b;
  $("barrier").value = state.barrier; $("slitWidth").value = state.slitWidth;
  $("slitWidthValue").textContent = `${state.slitWidth.toFixed(2)} m`;
  $("slitField").hidden = !["single", "double"].includes(state.barrier);
  const challenge = state.preset === "quiet";
  $("sourceBEnabled").disabled = challenge; $("barrier").disabled = challenge;
  $("probeHint").textContent = challenge
    ? "Target quietness must stay below 20% of nearby RMS for 2 simulated seconds. Initial still water does not count."
    : "Move the probe to compare the motion at different points in the water.";
  document.querySelectorAll("[data-tool]").forEach(button => {
    button.disabled = challenge && button.dataset.tool !== "orbit" || button.dataset.tool === "b" && !state.b;
  });
  if (state.tool === "b" && !state.b) setTool("orbit");
  $("wavelength").replaceChildren(document.createTextNode(`${(sim.speed / state.frequency).toFixed(2)} `));
  const unit = document.createElement("small"); unit.textContent = "m"; $("wavelength").append(unit);
  $("waveEquation").textContent = `= ${sim.speed.toFixed(1)} / ${state.frequency.toFixed(2)}`;
  $("period").textContent = `${(1 / state.frequency).toFixed(2)} s`;
}

function loadPreset(name) {
  const preset = presets[name];
  state.preset = name; state.b = preset.b; state.barrier = preset.barrier; state.frequency = preset.frequency;
  state.amplitude = 0.35; state.phase = 0; state.slitWidth = 1.2; state.won = false;
  state.a = { x: name === "double" ? -6 : -5, z: preset.b ? -2.4 : 0 };
  state.sourceB = { x: -5, z: 2.4 }; state.probe = name === "reflection" ? { x: -2, z: 3 } : { x: 5, z: 0 };
  $("experimentSelect").value = name;
  $("experimentTag").textContent = preset.tag; $("missionTitle").textContent = preset.title; $("missionText").textContent = preset.text;
  $("missionBadge").textContent = name === "quiet" ? "CHALLENGE" : "EXPLORE";
  $("missionBadge").style.color = "";
  $("challengeProgress").hidden = $("challengeStatus").hidden = name !== "quiet";
  targetRing.material.color.setHex(colours.probe);
  updateBarrier(); setTool("orbit"); updateControls(); updateSurface(); updateReadings();
}

function setTool(tool) {
  state.tool = tool;
  const hints = {
    orbit: "Drag to orbit. Scroll or pinch to zoom.",
    a: "Click or drag on the water to move source A.",
    b: "Click or drag on the water to move source B.",
    probe: "Click or drag to measure a different point.",
    ripple: "Tap the water to drop a ripple.",
  };
  $("toolHint").textContent = hints[tool];
  $("scene").style.cursor = tool === "orbit" ? "grab" : "crosshair";
  document.querySelectorAll("[data-tool]").forEach(button => {
    button.classList.toggle("selected", button.dataset.tool === tool);
    button.setAttribute("aria-pressed", String(button.dataset.tool === tool));
  });
}

function collectProbe() {
  const value = sim.sample(state.probe.x, state.probe.z);
  const z = state.probe.z;
  const reference = (sim.sample(state.probe.x, Math.min(7.2, z + 1.8)) ** 2 +
    sim.sample(state.probe.x, Math.max(-7.2, z - 1.8)) ** 2) / 2;
  squareSum += value * value - history[cursor] ** 2;
  referenceSum += reference - referenceHistory[cursor];
  history[cursor] = value; referenceHistory[cursor] = reference;
  cursor = (cursor + 1) % history.length; samples = Math.min(history.length, samples + 1);
  if (state.preset !== "quiet" || state.won) return;
  const nearby = Math.sqrt(Math.max(0, referenceSum) / samples);
  const rms = Math.sqrt(Math.max(0, squareSum) / samples);
  const quiet = sim.time > 6 && samples === history.length && nearby > state.amplitude * 0.025 && rms < nearby * 0.2;
  state.challengeHold = quiet ? state.challengeHold + sim.dt : 0;
  if (state.challengeHold >= 2) {
    state.won = true;
    targetRing.material.color.setHex(0x8affba);
    $("missionBadge").textContent = "SOLVED";
    $("missionBadge").style.color = "#8affba";
    notify("Quiet spot created! The two waves cancel at the target, but nearby water is still moving.");
  }
}

function updateSurface() {
  const positions = waterGeometry.attributes.position.array, colors = waterGeometry.attributes.color.array;
  const scale = 1 / (state.amplitude * 0.48);
  for (let i = 0; i < sim.current.length; i++) {
    const v = sim.current[i], p = i * 3, strength = Math.min(1, Math.abs(v) * scale);
    positions[p + 1] = v * 2;
    if (v >= 0) {
      colors[p] = 0.035 + strength * 0.58;
      colors[p + 1] = 0.22 + strength * 0.65;
      colors[p + 2] = 0.28 + strength * 0.53;
    } else {
      colors[p] = 0.035 + strength * 0.16;
      colors[p + 1] = 0.22 - strength * 0.1;
      colors[p + 2] = 0.28 + strength * 0.32;
    }
  }
  waterGeometry.attributes.position.needsUpdate = waterGeometry.attributes.color.needsUpdate = true;
  if (normalsTick++ % 2 === 0 || !state.playing) waterGeometry.computeVertexNormals();
  for (const [object, position] of [[sourceA, state.a], [sourceB, state.sourceB], [probe, state.probe]]) {
    object.position.set(position.x, sim.sample(position.x, position.z) * 2, position.z);
  }
  sourceB.visible = state.b;
  targetRing.position.set(state.probe.x, 0.035, state.probe.z);
  targetRing.scale.setScalar(state.preset === "quiet" ? 1.1 : 0.65);
  surfaceDirty = false;
}

function drawTrace() {
  const canvas = $("trace"), width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height) return;
  const ratio = Math.min(devicePixelRatio, 2);
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = "#badedb16"; ctx.lineWidth = 1;
  for (const y of [height * 0.2, height * 0.5, height * 0.8]) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
  }
  ctx.strokeStyle = "#7decdc"; ctx.lineWidth = 1.5; ctx.beginPath();
  const range = Math.max(0.04, state.amplitude * 0.38);
  for (let i = 0; i < history.length; i++) {
    const value = history[(cursor + i) % history.length];
    const y = height / 2 - Math.max(-1, Math.min(1, value / range)) * (height / 2 - 9);
    if (i === 0) ctx.moveTo(0, y); else ctx.lineTo(i / (history.length - 1) * width, y);
  }
  ctx.stroke();
  ctx.fillStyle = "#819eaa"; ctx.font = "8px Segoe UI";
  ctx.textAlign = "left"; ctx.fillText("-2 s", 0, height - 1);
  ctx.textAlign = "right"; ctx.fillText("now", width, height - 1);
}

function updateReadings() {
  $("clock").textContent = sim.time.toFixed(1);
  $("probePosition").textContent = `x ${state.probe.x.toFixed(1)} / z ${state.probe.z.toFixed(1)} m`;
  $("probeRms").textContent = `${Math.sqrt(Math.max(0, squareSum) / Math.max(1, samples)).toFixed(3)} m`;
  const distanceA = Math.hypot(state.probe.x - state.a.x, state.probe.z - state.a.z);
  const distanceB = Math.hypot(state.probe.x - state.sourceB.x, state.probe.z - state.sourceB.z);
  $("pathDifference").textContent = state.b ? `${Math.abs(distanceA - distanceB).toFixed(2)} m` : "\u2014";
  if (state.preset === "quiet") {
    const percent = state.won ? 100 : Math.min(100, state.challengeHold * 50);
    $("challengeFill").style.width = `${percent}%`;
    $("challengeProgress").setAttribute("aria-valuenow", String(Math.round(percent)));
    const nearby = Math.sqrt(Math.max(0, referenceSum) / Math.max(1, samples));
    $("challengeStatus").textContent = state.won ? "Solved! A quiet node, with active waves on either side."
      : state.challengeHold > 0 ? "Target quiet: keep it steady for two seconds..."
      : sim.time < 6 || nearby < state.amplitude * 0.025 ? "Waiting for waves to reach the target..."
      : "Waves have arrived. Can you make them cancel here?";
  }
  drawTrace();
}

function updateCamera(immediate = false) {
  const usableWidth = innerWidth > 950 ? Math.max(330, innerWidth - 650) : innerWidth - 32;
  const distance = Math.max(31, 28 / (2 * Math.tan(THREE.MathUtils.degToRad(19)) * usableWidth / innerHeight)) * state.zoom;
  cameraGoal.set(
    Math.sin(state.azimuth) * Math.cos(state.elevation) * distance,
    Math.sin(state.elevation) * distance,
    Math.cos(state.azimuth) * Math.cos(state.elevation) * distance,
  );
  camera.position.lerp(cameraGoal, immediate ? 1 : 0.12); camera.lookAt(lookAt);
}

function resize() {
  const { width, height } = $("lab").getBoundingClientRect();
  renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix();
  updateCamera(true); drawTrace();
}

function setView(top) {
  state.top = top; state.elevation = top ? 1.53 : 0.8; state.azimuth = top ? 0 : -0.42; state.zoom = 1;
  for (const [id, selected] of [["topView", top], ["angledView", !top]]) {
    $(id).classList.toggle("selected", selected); $(id).setAttribute("aria-pressed", String(selected));
  }
}

function mobilePanel(name) {
  for (const id of ["controls", "readings"]) {
    $(`${id}Panel`).classList.toggle("mobile-open", id === name);
    $(id === "controls" ? "mobileControls" : "mobileReadings").setAttribute("aria-expanded", String(id === name));
  }
  drawTrace();
}

function toggleHelp(open) {
  $("helpPanel").hidden = !open; $("helpButton").setAttribute("aria-expanded", String(open));
  if (open) { previousFocus = document.activeElement; $("closeHelp").focus(); }
  else previousFocus?.focus();
}

function warnPlacement(message) {
  if (performance.now() - lastWarning > 1200) { notify(message); lastWarning = performance.now(); }
}

function interact(event) {
  const rect = $("scene").getBoundingClientRect();
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.ray.intersectPlane(waterPlane, new THREE.Vector3());
  if (!hit || Math.abs(hit.x) > 11.2 || Math.abs(hit.z) > 7.2) {
    warnPlacement("Choose a point inside the pool, away from the absorbing edges."); return;
  }
  const [gx, gz] = sim.point(hit.x, hit.z);
  if (sim.mask[Math.round(gz) * sim.nx + Math.round(gx)]) {
    warnPlacement("That is a solid barrier. Choose a point in the water."); return;
  }
  if (state.tool === "ripple") {
    sim.impulse(hit.x, hit.z); surfaceDirty = true;
    if (!state.playing) notify("Ripple placed. Press Play to watch it spread.");
  } else if (state.tool === "probe") {
    state.probe = { x: hit.x, z: hit.z }; resetHistory(); surfaceDirty = true;
  } else if (state.tool === "a" || state.tool === "b") {
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      if (i * i + j * j <= 4 && sim.mask[(Math.round(gz) + j) * sim.nx + Math.round(gx) + i]) {
        warnPlacement("Keep the whole source paddle clear of the barrier."); return;
      }
    }
    const other = state.tool === "a" ? state.sourceB : state.a;
    if ((state.b || state.tool === "b") && Math.hypot(hit.x - other.x, hit.z - other.z) < 0.8) {
      warnPlacement("Keep the two source paddles at least 0.8 m apart."); return;
    }
    state[state.tool === "a" ? "a" : "sourceB"] = { x: hit.x, z: hit.z };
    configureSources(); resetHistory(); surfaceDirty = true;
  }
  updateReadings();
}

function bindControls() {
  $("experimentSelect").onchange = event => loadPreset(event.target.value);
  $("restartButton").onclick = () => { loadPreset(state.preset); notify("Experiment restarted. Let the new wavefronts spread."); };
  for (const key of ["frequency", "amplitude", "phase"]) $(key).oninput = event => {
    state[key] = Number(event.target.value); configureSources(); state.challengeHold = 0; updateControls();
  };
  $("oppositeButton").onclick = () => { state.phase = 180; configureSources(); state.challengeHold = 0; updateControls(); };
  $("sourceBEnabled").onchange = event => {
    if (event.target.checked && Math.hypot(state.a.x - state.sourceB.x, state.a.z - state.sourceB.z) < 0.8) {
      state.sourceB = { x: -5, z: state.a.z > 0 ? -2.4 : 2.4 };
    }
    state.b = event.target.checked; configureSources(); updateControls(); clearWaves();
  };
  $("barrier").onchange = event => { state.barrier = event.target.value; updateBarrier(); updateControls(); };
  $("slitWidth").oninput = event => { state.slitWidth = Number(event.target.value); updateBarrier(); updateControls(); };
  $("showGrid").onchange = event => { wire.visible = event.target.checked; };
  $("playButton").onclick = () => setPlaying(!state.playing);
  $("speed").onchange = event => { state.speed = Number(event.target.value); };
  $("clearButton").onclick = () => { clearWaves(); updateSurface(); updateReadings(); notify("Water cleared. Enabled sources keep generating new waves."); };
  $("topView").onclick = () => setView(true);
  $("angledView").onclick = () => setView(false);
  document.querySelectorAll("[data-tool]").forEach(button => { button.onclick = () => setTool(button.dataset.tool); });
  $("mobileControls").onclick = () => mobilePanel($("controlsPanel").classList.contains("mobile-open") ? null : "controls");
  $("mobileReadings").onclick = () => mobilePanel($("readingsPanel").classList.contains("mobile-open") ? null : "readings");
  document.querySelectorAll("[data-close]").forEach(button => { button.onclick = () => mobilePanel(null); });
  $("helpButton").onclick = () => toggleHelp(true);
  $("closeHelp").onclick = () => toggleHelp(false);
  $("helpPanel").onkeydown = event => {
    if (event.key === "Tab") { event.preventDefault(); $("closeHelp").focus(); }
  };
  $("fullscreenButton").onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if ($("lab").requestFullscreen) await $("lab").requestFullscreen();
      else notify("Fullscreen is unavailable in this browser.");
    } catch (error) { console.error("Fullscreen failed:", error); notify("Fullscreen could not open. You can still use the lab here."); }
  };
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") { if (!$("helpPanel").hidden) toggleHelp(false); mobilePanel(null); }
    if (event.code === "Space" && $("helpPanel").hidden && !["INPUT", "SELECT", "BUTTON", "TEXTAREA"].includes(event.target.tagName)) {
      event.preventDefault(); setPlaying(!state.playing);
    }
  });
  const pointers = new Map();
  let pinchDistance = 0;
  $("scene").onpointerdown = event => {
    if (!$("helpPanel").hidden || document.querySelector(".mobile-open")) return;
    $("scene").setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY }); pinchDistance = 0;
    if (state.tool !== "orbit" && pointers.size === 1) interact(event);
  };
  $("scene").onpointermove = event => {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    if (pointers.size === 1) {
      if (state.tool === "orbit") {
        state.azimuth -= (event.clientX - previous.x) * 0.006;
        state.elevation = THREE.MathUtils.clamp(state.elevation + (event.clientY - previous.y) * 0.005, 0.22, 1.53);
      } else if (state.tool !== "ripple") interact(event);
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDistance > 0 && distance > 0) state.zoom = THREE.MathUtils.clamp(state.zoom * pinchDistance / distance, 0.5, 1.7);
      pinchDistance = distance;
    }
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) $("scene").addEventListener(type, event => {
    pointers.delete(event.pointerId); pinchDistance = 0;
  });
  $("scene").addEventListener("wheel", event => {
    if (!$("helpPanel").hidden) return;
    event.preventDefault(); state.zoom = THREE.MathUtils.clamp(state.zoom * Math.exp(event.deltaY * 0.001), 0.5, 1.7);
  }, { passive: false });
  addEventListener("resize", resize);
  document.addEventListener("visibilitychange", () => { last = performance.now(); accumulator = 0; });
  setPlaying(state.playing);
}

function frame(now) {
  const elapsed = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  if (!document.hidden && $("fatal").hidden) {
    try {
      let steps = 0;
      if (state.playing) {
        accumulator += elapsed * state.speed;
        while (accumulator >= sim.dt && steps < 24) {
          sim.step(); collectProbe(); accumulator -= sim.dt; steps++;
        }
        if (steps === 24) accumulator = Math.min(accumulator, sim.dt);
      }
      if (steps || surfaceDirty) updateSurface();
      updateCamera();
      if (Math.abs(sim.time - lastUi) >= 0.1 || lastUi < 0) { updateReadings(); lastUi = sim.time; }
      renderer.render(scene, camera);
    } catch (error) { fail(error); }
  }
  requestAnimationFrame(frame);
}

try {
  buildScene(); bindControls(); loadPreset("ripples");
  renderer.render(scene, camera);
  if (reducedMotion) notify("Reduced motion: the pool starts paused. Press Play when you are ready.");
  document.documentElement.dataset.experimentReady = "true";
  requestAnimationFrame(frame);
} catch (error) { fail(error); }
