import * as THREE from "/games/math-army/vendor/build/three.module.js";
import { TYPES, EXPERIMENTS, DT, MAX_BODIES, KM_S, createExperiment, orbitGuide, forecast, subtract, cross } from "./gravity.mjs";

const $ = id => document.getElementById(id), clamp = THREE.MathUtils.clamp;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const state = {
  experiment: "orbit", selected: "planet", playing: !reducedMotion, speed: 1, tool: "select", resumeAfterAim: false,
  view: "perspective", follow: false, azimuth: -0.5, elevation: 0.65, zoom: 1, span: 4.6,
  type: "rocky", distance: 1.6, launchSpeed: 1, heading: 90, tilt: 0, offset: null, velocity: null,
  trails: true, labels: true, vectors: false, grid: true, merges: 0,
};
let universe = createExperiment("orbit"), baseline = universe.diagnostics(), serial = 0;
let renderer, scene, camera, starfield, reference, comMarker, comLabel, sunLight, launchArrow, ghost, ghostBody;
let last = performance.now(), accumulator = 0, lastUi = -1, trailStep = 0, previewDirty = true, lastPreview = -Infinity;
let noticeTimer, previousFocus;
const entries = new Map(), raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
const launchPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const cameraTarget = new THREE.Vector3(), targetGoal = new THREE.Vector3(), cameraGoal = new THREE.Vector3();
const TRAIL_LENGTH = 1200;

function notify(message) {
  $("notice").textContent = message; $("notice").hidden = false;
  clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { $("notice").hidden = true; }, 5000);
}

function fail(error) {
  console.error("Gravity playground failed:", error);
  state.playing = false;
  $("fatal").textContent = `The playground could not run. ${error instanceof Error ? error.message : "Unknown graphics error."} Check WebGL support and reload using the local server.`;
  $("fatal").hidden = false;
}

function selected() {
  const found = universe.bodies.find(b => b.id === state.selected);
  if (!found) throw new Error("The selected body no longer exists.");
  return found;
}
function primary() { return universe.bodies.reduce((a, b) => a.mass >= b.mass ? a : b); }
function partner(body) {
  return universe.bodies.filter(b => b.id !== body.id).reduce((a, b) => !a || b.mass > a.mass ? b : a, null);
}
function massText(mass) { return `${mass >= 0.1 ? mass.toFixed(2) : mass >= 0.0001 ? mass.toFixed(4) : mass.toExponential(2)} M\u2609`; }
function scientific(value) { return value === 0 ? "0" : value.toExponential(3); }

function makeLabel(text, colour = "#c5e0ee") {
  const canvas = document.createElement("canvas"); canvas.width = 256; canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.font = "500 28px Segoe UI"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.shadowColor = "#080f21"; ctx.shadowBlur = 8; ctx.fillStyle = colour; ctx.fillText(text, 128, 32);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, fog: false, sizeAttenuation: false }));
  sprite.scale.set(0.073, 0.01825, 1); sprite.renderOrder = 8;
  return sprite;
}

function glowTexture() {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d"), gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "#ffffffff"); gradient.addColorStop(0.12, "#ffffffc0"); gradient.addColorStop(0.3, "#ffffff38"); gradient.addColorStop(1, "#ffffff00");
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
const glowMap = glowTexture();

function surfaceTexture(body) {
  const canvas = document.createElement("canvas"); canvas.width = 256; canvas.height = 128;
  const ctx = canvas.getContext("2d"), image = ctx.createImageData(256, 128), base = new THREE.Color(body.color);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) {
    const lon = x / 256 * Math.PI * 2, lat = (y / 128 - 0.5) * Math.PI;
    const noise = Math.sin(lon * 3 + Math.cos(lat * 5)) + 0.5 * Math.sin(lon * 7 - lat * 9) + 0.2 * Math.cos(lon * 17 + lat * 19);
    let colour;
    if (body.kind === "planet") {
      colour = Math.abs(lat) > 1.2 ? [0.8, 0.91, 0.95] : noise > 0.3 ? [0.2 + noise * 0.06, 0.46, 0.34] : [0.07, 0.26 + noise * 0.025, 0.42];
      const cloud = Math.max(0, Math.sin(lon * 9 + lat * 13 + noise) - 0.78) * 1.8;
      colour = colour.map(c => Math.min(1, c + cloud));
    } else {
      const brightness = body.kind === "star" ? 0.72 + noise * 0.1 : 0.72 + Math.sin(lat * 32 + noise * 0.6) * 0.18;
      colour = [base.r, base.g, base.b].map(c => Math.min(1, Math.max(0, c * brightness)));
    }
    const i = (y * 256 + x) * 4;
    image.data[i] = colour[0] * 255; image.data[i + 1] = colour[1] * 255; image.data[i + 2] = colour[2] * 255; image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function addVisual(body) {
  const group = new THREE.Group(); group.name = `body-group-${body.id}`;
  const surface = surfaceTexture(body);
  const material = body.kind === "star" ? new THREE.MeshBasicMaterial({ map: surface })
    : new THREE.MeshStandardMaterial({ map: surface, roughness: body.kind === "giant" ? 0.7 : 0.8, metalness: 0.05 });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), material);
  sphere.name = `body-${body.id}`; sphere.userData.bodyId = body.id; group.add(sphere);
  const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(1.09, 24, 16), new THREE.MeshBasicMaterial({ color: body.color, side: THREE.BackSide, transparent: true, opacity: 0.16, depthWrite: false }));
  group.add(atmosphere);
  let glow;
  if (body.kind === "star") {
    glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: body.color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    group.add(glow);
  }
  let rings;
  if (body.kind === "giant") {
    rings = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.3, 64), new THREE.MeshStandardMaterial({ color: body.color, transparent: true, opacity: 0.5, side: THREE.DoubleSide, roughness: 0.9 }));
    rings.rotation.x = Math.PI / 2.3; group.add(rings);
  }
  const label = makeLabel(body.name); group.add(label);
  const selection = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.035, 6, 64), new THREE.MeshBasicMaterial({ color: 0xa2e9f4, transparent: true, opacity: 0.85 }));
  selection.rotation.x = Math.PI / 2; group.add(selection); scene.add(group);
  const positions = new Float32Array(TRAIL_LENGTH * 3), colors = new Float32Array(TRAIL_LENGTH * 3), colour = new THREE.Color(body.color);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3)); geometry.setDrawRange(0, 0);
  const trail = new THREE.Line(geometry, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85 }));
  trail.name = `trail-${body.id}`; trail.frustumCulled = false; scene.add(trail);
  const arrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(), 1, body.color, 0.08, 0.04);
  scene.add(arrow);
  const entry = { group, sphere, atmosphere, glow, rings, label, selection, trail, arrow, colour, points: new Float64Array(TRAIL_LENGTH * 3), count: 0, cursor: 0 };
  entries.set(body.id, entry); appendTrail(body, entry);
}

function disposeVisual(entry) {
  for (const root of [entry.group, entry.trail, entry.arrow]) {
    root.traverse(object => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        if (object.material.map && object.material.map !== glowMap) object.material.map.dispose();
        object.material.dispose();
      }
    });
    scene.remove(root);
  }
}

function syncBodies() {
  const ids = new Set(universe.bodies.map(b => b.id));
  for (const [id, entry] of entries) if (!ids.has(id)) { disposeVisual(entry); entries.delete(id); }
  for (const b of universe.bodies) if (!entries.has(b.id)) addVisual(b);
  const select = $("selectedBody"); select.replaceChildren();
  for (const b of universe.bodies) { const option = document.createElement("option"); option.value = b.id; option.textContent = b.name; select.append(option); }
  select.value = state.selected;
  $("launchButton").disabled = universe.bodies.length >= MAX_BODIES;
  $("removeButton").disabled = universe.bodies.length === 1;
}

function appendTrail(body, entry) {
  entry.points.set(body.position, entry.cursor * 3);
  entry.cursor = (entry.cursor + 1) % TRAIL_LENGTH; entry.count = Math.min(TRAIL_LENGTH, entry.count + 1);
}
function clearTrails() {
  for (const b of universe.bodies) { const entry = entries.get(b.id); entry.count = entry.cursor = 0; appendTrail(b, entry); }
}
function rebase() { baseline = universe.diagnostics(); lastUi = -1; previewDirty = true; }

function buildScene() {
  renderer = new THREE.WebGLRenderer({ canvas: $("scene"), antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.5;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x080f21);
  camera = new THREE.PerspectiveCamera(40, 1, 0.003, 100000);
  scene.add(new THREE.HemisphereLight(0xc7e4ff, 0x14203e, 1.2));
  const fill = new THREE.DirectionalLight(0xa6c7f5, 1.5); fill.position.set(-3, 4, 5); scene.add(fill);
  sunLight = new THREE.PointLight(0xffe6c3, 3, 0, 0); scene.add(sunLight);
  let seed = 13477;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const stars = new Float32Array(1700 * 3), colours = new Float32Array(1700 * 3);
  for (let i = 0; i < 1700; i++) {
    const y = random() * 2 - 1, phi = random() * Math.PI * 2, radius = 85 + random() * 30;
    stars.set([Math.sqrt(1 - y * y) * Math.cos(phi) * radius, y * radius, Math.sqrt(1 - y * y) * Math.sin(phi) * radius], i * 3);
    const brightness = 0.3 + random() * 0.7; colours.set([brightness * 0.8, brightness * 0.9, brightness], i * 3);
  }
  const starGeometry = new THREE.BufferGeometry(); starGeometry.setAttribute("position", new THREE.BufferAttribute(stars, 3)); starGeometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  starfield = new THREE.Points(starGeometry, new THREE.PointsMaterial({ size: 0.1, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false })); scene.add(starfield);
  reference = new THREE.Group(); reference.name = "reference-plane";
  const grid = new THREE.GridHelper(16, 32, 0x3a6d8d, 0x294663); grid.material.transparent = true; grid.material.opacity = 0.2; reference.add(grid);
  for (const radius of [1, 2, 3, 4]) {
    const points = Array.from({ length: 160 }, (_, i) => new THREE.Vector3(Math.cos(i / 160 * Math.PI * 2) * radius, -0.002, Math.sin(i / 160 * Math.PI * 2) * radius));
    reference.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: 0x5287a4, transparent: true, opacity: 0.14 })));
  }
  const x = makeLabel("+X", "#7499b0"), z = makeLabel("+Z", "#7499b0"); x.position.set(4.5, 0, 0); z.position.set(0, 0, 4.5); reference.add(x, z); scene.add(reference);
  comMarker = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.06, 0, 0), new THREE.Vector3(0.06, 0, 0), new THREE.Vector3(0, 0, -0.06), new THREE.Vector3(0, 0, 0.06)]), new THREE.LineBasicMaterial({ color: 0xc3deef }));
  comMarker.name = "centre-of-mass"; scene.add(comMarker);
  comLabel = makeLabel("centre of mass", "#8babbf"); scene.add(comLabel);
  launchArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(), 1, 0xffd296, 0.12, 0.06); scene.add(launchArrow);
  ghost = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: 0xffd296, dashSize: 0.06, gapSize: 0.04, transparent: true, opacity: 0.7 }));
  ghost.name = "launch-forecast"; ghost.frustumCulled = false; scene.add(ghost);
  ghostBody = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffd296, transparent: true, opacity: 0.35, wireframe: true }));
  ghostBody.name = "launch-ghost-body"; scene.add(ghostBody);
  $("scene").addEventListener("webglcontextlost", event => { event.preventDefault(); fail(new Error("Graphics context lost. Reload to restore space.")); });
  resize();
}

function proposal() {
  const anchor = primary(), type = TYPES[state.type];
  const offset = state.offset || [state.distance, 0, 0];
  const position = anchor.position.map((x, i) => x + offset[i]);
  const draft = { ...type, id: `launch-${serial + 1}`, name: `${type.name} ${serial + 1}`, position, velocity: [...anchor.velocity] };
  const speed = orbitGuide(anchor, draft, universe.strength).circular * state.launchSpeed;
  const heading = state.heading * Math.PI / 180, tilt = state.tilt * Math.PI / 180;
  const velocity = state.velocity || [Math.cos(heading) * Math.cos(tilt) * speed, Math.sin(tilt) * speed, Math.sin(heading) * Math.cos(tilt) * speed];
  draft.velocity = anchor.velocity.map((x, i) => x + velocity[i]);
  return draft;
}

function updatePreview(now) {
  const visible = state.tool === "launch" && universe.bodies.length < MAX_BODIES;
  ghost.visible = ghostBody.visible = launchArrow.visible = visible;
  if (!visible) return;
  const next = proposal(), velocity = new THREE.Vector3(...subtract(next.velocity, primary().velocity));
  ghostBody.position.fromArray(next.position); ghostBody.scale.setScalar(next.radius);
  launchArrow.position.copy(ghostBody.position);
  launchArrow.visible = velocity.length() > 0.001;
  if (launchArrow.visible) { launchArrow.setDirection(velocity.clone().normalize()); launchArrow.setLength(Math.min(2.4, velocity.length() * 0.12), 0.12, 0.06); }
  if (!previewDirty || now - lastPreview < 100) return;
  const result = forecast(universe, next);
  ghost.geometry.dispose(); ghost.geometry = new THREE.BufferGeometry().setFromPoints(result.points.map(p => new THREE.Vector3(...p)));
  ghost.computeLineDistances(); ghost.material.color.setHex(result.collision ? 0xff8e86 : 0xffd296);
  $("launchHint").textContent = result.collision ? "Contact is predicted somewhere in the system within 0.6 yr. The red forecast stops at the first merge."
    : "Dashed path: 0.6-year numerical forecast. Drag an arrow, or press Launch body. The camera can still zoom.";
  previewDirty = false; lastPreview = now;
}

function setPlaying(playing) {
  state.playing = playing; accumulator = 0;
  $("playButton").textContent = playing ? "Pause" : "Play";
  $("playButton").setAttribute("aria-label", playing ? "Pause simulation" : "Play simulation");
  $("playButton").setAttribute("aria-pressed", String(playing));
}

function setTool(tool) {
  if (state.tool === "launch" && tool !== "launch") {
    const resume = state.resumeAfterAim; state.resumeAfterAim = false;
    if (resume) setPlaying(true);
  }
  if (tool === "launch" && state.tool !== "launch") { state.resumeAfterAim = state.playing; setPlaying(false); previewDirty = true; }
  state.tool = tool;
  for (const id of ["select", "launch", "orbit"]) {
    $(`${id}Tool`).classList.toggle("selected", id === tool);
    $(`${id}Tool`).setAttribute("aria-pressed", String(id === tool));
  }
  $("scene").style.cursor = tool === "launch" ? "crosshair" : tool === "orbit" ? "grab" : "pointer";
  $("toolHint").textContent = tool === "launch" ? "Paused to aim. Drag an arrow to launch; a tap sets a position. Buttons and sliders also work."
    : tool === "orbit" ? "Drag to orbit. Scroll or pinch to zoom. Use Fit system if a body leaves the view."
    : "Click a body to inspect it. Use Orbit view to rotate, or scroll/pinch to zoom.";
  if (tool !== "launch") $("launchHint").textContent = "Use the settings or choose Aim a launch and drag an arrow in space. Aiming pauses the universe.";
}

function loadExperiment(name) {
  setTool("select");
  universe = createExperiment(name); state.experiment = name; state.merges = 0;
  state.selected = name === "assist" ? "probe" : universe.bodies.at(-1).id;
  state.offset = state.velocity = null; state.follow = false; state.zoom = 1; state.span = EXPERIMENTS[name].span;
  state.view = "perspective"; state.azimuth = -0.5; state.elevation = 0.65;
  for (const entry of entries.values()) disposeVisual(entry); entries.clear();
  accumulator = trailStep = 0;
  $("experimentSelect").value = name; $("experimentTag").textContent = EXPERIMENTS[name].tag;
  $("missionTitle").textContent = EXPERIMENTS[name].title; $("missionText").textContent = EXPERIMENTS[name].text;
  $("gravity").value = "1"; syncBodies(); rebase(); updateControls(); updateReadings(); updateCamera(true);
}

function launch() {
  if (universe.bodies.length >= MAX_BODIES) { notify("All 16 places are filled. Remove a body before launching another."); return; }
  const next = proposal(); serial++;
  universe.add(next); state.selected = next.id; syncBodies(); rebase(); setTool("select");
  notify(`${next.name} launched. The conservation comparison starts from this new state.`);
  updateReadings();
}

function burn(escape) {
  const body = selected(), anchor = partner(body);
  if (!anchor) { notify("Add another body before using an orbital burn."); return; }
  const guide = orbitGuide(anchor, body, universe.strength), speed = escape ? guide.escape * 1.1 : guide.circular;
  body.velocity = anchor.velocity.map((v, i) => v + guide.tangent[i] * speed);
  rebase(); updateReadings();
  notify(escape ? "Escape burn applied: 10% above the pair's escape-speed guide. Other bodies can still deflect it." : "A sideways circular-speed burn was applied. Other bodies can still perturb this orbit.");
}

function updateControls() {
  $("distanceValue").textContent = `${state.distance.toFixed(1)} AU`;
  $("launchSpeedValue").textContent = `${state.launchSpeed.toFixed(2)}\u00d7 circular`;
  $("headingValue").textContent = `${state.heading}\u00b0`; $("tiltValue").textContent = `${state.tilt > 0 ? "+" : ""}${state.tilt}\u00b0`;
  $("newMass").textContent = `New mass: ${massText(TYPES[state.type].mass)}. Display/contact radius is enlarged.`;
  $("gravityValue").textContent = `${universe.strength.toFixed(2)}\u00d7`;
  $("perspectiveView").classList.toggle("selected", state.view === "perspective");
  $("perspectiveView").setAttribute("aria-pressed", String(state.view === "perspective"));
  $("topView").classList.toggle("selected", state.view === "top"); $("topView").setAttribute("aria-pressed", String(state.view === "top"));
  $("followView").classList.toggle("selected", state.follow); $("followView").setAttribute("aria-pressed", String(state.follow));
}

function updateReadings() {
  const body = selected(), anchor = partner(body), d = universe.diagnostics();
  const speed = Math.hypot(...body.velocity.map((v, i) => v - d.momentum[i] / d.mass));
  $("speedValue").replaceChildren(document.createTextNode(`${(speed * KM_S).toFixed(2)} `));
  const unit = document.createElement("small"); unit.textContent = "km/s"; $("speedValue").append(unit);
  $("massValue").textContent = massText(body.mass);
  if (anchor) {
    const guide = orbitGuide(anchor, body, universe.strength);
    $("radiusValue").textContent = `${guide.distance.toFixed(2)} AU`;
    $("partnerName").textContent = `Partner: ${anchor.name}. Two-body guide, not a many-body guarantee.`;
    $("relativeSpeed").textContent = `${(guide.speed * KM_S).toFixed(2)} km/s`;
    $("circularSpeed").textContent = `${(guide.circular * KM_S).toFixed(2)} km/s`; $("escapeSpeed").textContent = `${(guide.escape * KM_S).toFixed(2)} km/s`;
    $("orbitState").textContent = `${guide.specificEnergy < 0 ? "Bound" : "Unbound"} in the isolated-pair estimate${universe.bodies.length > 2 ? "; other bodies matter." : "."}`;
  } else {
    for (const id of ["radiusValue", "relativeSpeed", "circularSpeed", "escapeSpeed"]) $(id).textContent = "\u2014";
    $("partnerName").textContent = "Launch a second body to explore an orbit."; $("orbitState").textContent = "A solitary body has no gravitational partner.";
  }
  $("circularizeButton").disabled = $("escapeButton").disabled = !anchor;
  $("bodyCount").textContent = `${universe.bodies.length} / ${MAX_BODIES}`; $("totalMass").textContent = massText(d.mass);
  $("energyValue").textContent = scientific(d.energy);
  const drift = (d.energy - baseline.energy) / Math.max(baseline.kinetic + Math.abs(baseline.potential), 1e-20) * 100;
  $("energyDrift").textContent = `${drift > 0 ? "+" : ""}${drift.toFixed(4)}%`; $("energyDrift").style.color = Math.abs(drift) > 0.1 ? "#ffac98" : "#92dfeb";
  $("angularMomentum").textContent = scientific(Math.hypot(...subtract(d.angular, cross(d.center, d.momentum))));
  $("mergeCount").textContent = state.merges; $("clock").textContent = universe.time.toFixed(2);
  $("status").textContent = state.tool === "launch" ? "Paused for your launch" : `${universe.bodies.length} ${universe.bodies.length === 1 ? "body" : "bodies"} / ${state.playing ? `${(0.18 * state.speed).toFixed(2)} yr/s` : "paused"}`;
  $("selectedBody").value = state.selected;
}

function step() {
  const events = universe.step(DT);
  if (events.length) {
    state.merges += events.length;
    for (const event of events) if (state.selected === event.removed) state.selected = event.survivor;
    syncBodies(); rebase();
    notify(`Contact merge: mass and momentum conserved. ${universe.bodies.length} ${universe.bodies.length === 1 ? "body remains" : "bodies remain"}. Energy comparison restarted.`);
  }
  trailStep++;
  if (trailStep % 20 === 0) for (const body of universe.bodies) appendTrail(body, entries.get(body.id));
}

function updateScene(now) {
  const d = universe.diagnostics();
  const lightSource = universe.bodies.filter(b => b.kind === "star").sort((a, b) => b.mass - a.mass)[0];
  sunLight.visible = !!lightSource;
  if (lightSource) { sunLight.position.fromArray(lightSource.position); sunLight.color.setHex(lightSource.color); }
  for (const body of universe.bodies) {
    const entry = entries.get(body.id);
    entry.group.position.fromArray(body.position);
    entry.sphere.scale.setScalar(body.radius); entry.sphere.rotation.y = universe.time * 4;
    entry.atmosphere.scale.setScalar(body.radius);
    if (entry.glow) entry.glow.scale.setScalar(body.radius * 12);
    if (entry.rings) entry.rings.scale.setScalar(body.radius);
    entry.label.position.set(0, body.radius + 0.12, 0); entry.label.visible = state.labels;
    entry.selection.visible = body.id === state.selected; entry.selection.scale.setScalar(body.radius);
    entry.trail.visible = state.trails;
    const positions = entry.trail.geometry.attributes.position.array;
    const colors = entry.trail.geometry.attributes.color.array;
    for (let i = 0; i < entry.count; i++) {
      const index = (entry.cursor - entry.count + i + TRAIL_LENGTH) % TRAIL_LENGTH;
      positions.set(entry.points.subarray(index * 3, index * 3 + 3), i * 3);
      const fade = 0.1 + i / Math.max(1, entry.count - 1) * 0.9;
      colors.set([entry.colour.r * fade, entry.colour.g * fade, entry.colour.b * fade], i * 3);
    }
    entry.trail.geometry.attributes.position.needsUpdate = entry.trail.geometry.attributes.color.needsUpdate = true;
    entry.trail.geometry.setDrawRange(0, entry.count);
    const velocity = new THREE.Vector3(...body.velocity.map((v, i) => v - d.momentum[i] / d.mass));
    entry.arrow.visible = state.vectors && velocity.length() > 0.001;
    if (entry.arrow.visible) { entry.arrow.position.fromArray(body.position); entry.arrow.setDirection(velocity.clone().normalize()); entry.arrow.setLength(Math.min(1.5, velocity.length() * 0.1), 0.08, 0.04); }
  }
  reference.visible = state.grid; comMarker.visible = state.grid;
  comMarker.position.fromArray(d.center); comLabel.position.set(d.center[0], d.center[1] + 0.16, d.center[2]);
  comLabel.visible = state.labels && state.grid && universe.bodies.every(b => Math.hypot(...subtract(b.position, d.center)) > 0.25);
  updatePreview(now);
}

function updateCamera(immediate = false) {
  const d = universe.diagnostics();
  targetGoal.fromArray(state.follow ? selected().position : d.center);
  cameraTarget.lerp(targetGoal, immediate ? 1 : 0.12);
  const usableWidth = innerWidth > 950 ? Math.max(330, innerWidth - 640) : innerWidth - 32;
  const distance = Math.max(4, state.span / (2 * Math.tan(THREE.MathUtils.degToRad(20)) * usableWidth / innerHeight), state.span * 1.3) * state.zoom;
  const elevation = state.view === "top" ? Math.PI / 2 - 0.0001 : state.elevation, azimuth = state.view === "top" ? 0 : state.azimuth;
  cameraGoal.set(cameraTarget.x + Math.sin(azimuth) * Math.cos(elevation) * distance, cameraTarget.y + Math.sin(elevation) * distance, cameraTarget.z + Math.cos(azimuth) * Math.cos(elevation) * distance);
  camera.position.lerp(cameraGoal, immediate ? 1 : 0.12);
  camera.up.set(0, state.view === "top" ? 0 : 1, state.view === "top" ? -1 : 0); camera.lookAt(cameraTarget);
  starfield.position.copy(camera.position);
}

function fitSystem() {
  state.follow = false; state.zoom = 1;
  const center = universe.diagnostics().center;
  state.span = Math.max(2.8, ...universe.bodies.map(b => (Math.hypot(...subtract(b.position, center)) + b.radius) * 2.6));
  updateControls(); updateCamera(true);
}
function resize() {
  const rect = $("lab").getBoundingClientRect();
  renderer.setSize(rect.width, rect.height, false); camera.aspect = rect.width / rect.height; camera.updateProjectionMatrix(); updateCamera(true);
}
function setPointer(event) {
  const rect = $("scene").getBoundingClientRect();
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2); raycaster.setFromCamera(pointer, camera);
}
function planePoint(event) {
  setPointer(event);
  return raycaster.ray.intersectPlane(launchPlane, new THREE.Vector3());
}
function setLaunchPosition(point) {
  const anchor = primary(), offset = subtract(point.toArray(), anchor.position);
  offset[1] = -anchor.position[1];
  const distance = Math.hypot(...offset);
  if (distance < 0.2 || distance > 8) { notify("Choose a launch position between 0.2 and 8 AU from the largest body, or use the distance slider."); return false; }
  state.offset = offset; state.velocity = null; previewDirty = true; return true;
}
function pickBody(event) {
  setPointer(event);
  let nearest = Infinity, id = null;
  for (const body of universe.bodies) {
    const hit = raycaster.ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(...body.position), Math.max(body.radius, 0.11)), new THREE.Vector3());
    if (hit && hit.distanceTo(camera.position) < nearest) { nearest = hit.distanceTo(camera.position); id = body.id; }
  }
  if (id) { state.selected = id; updateReadings(); }
}

function mobilePanel(name) {
  for (const id of ["controls", "readings"]) {
    $(`${id}Panel`).classList.toggle("mobile-open", id === name);
    $(id === "controls" ? "mobileControls" : "mobileReadings").setAttribute("aria-expanded", String(name === id));
  }
}
function toggleHelp(open) {
  $("helpPanel").hidden = !open; $("helpButton").setAttribute("aria-expanded", String(open));
  if (open) { previousFocus = document.activeElement; $("closeHelp").focus(); } else previousFocus?.focus();
}

function bindControls() {
  $("experimentSelect").onchange = event => loadExperiment(event.target.value);
  $("bodyType").onchange = event => { state.type = event.target.value; state.velocity = null; previewDirty = true; updateControls(); };
  for (const key of ["distance", "launchSpeed", "heading", "tilt"]) $(key).oninput = event => {
    state[key] = Number(event.target.value); state.velocity = null;
    if (key === "distance") state.offset = null;
    previewDirty = true; updateControls();
  };
  $("gravity").oninput = event => { universe.setGravity(Number(event.target.value)); rebase(); updateControls(); updateReadings(); };
  for (const key of ["trails", "labels", "vectors", "grid"]) $(key).onchange = event => { state[key] = event.target.checked; };
  $("selectedBody").onchange = event => { state.selected = event.target.value; updateReadings(); };
  $("launchButton").onclick = launch;
  $("circularizeButton").onclick = () => burn(false); $("escapeButton").onclick = () => burn(true);
  $("removeButton").onclick = () => {
    universe.remove(state.selected); state.selected = primary().id; syncBodies(); rebase(); updateReadings();
    notify("Body removed. The conservation comparison starts from the new system.");
  };
  $("restartButton").onclick = () => { loadExperiment(state.experiment); notify("Experiment restarted. Fresh initial conditions."); };
  $("clearTrails").onclick = clearTrails;
  for (const tool of ["select", "launch", "orbit"]) $(`${tool}Tool`).onclick = () => { setTool(tool); updateReadings(); };
  $("playButton").onclick = () => {
    const playing = !state.playing;
    if (state.tool === "launch") { state.resumeAfterAim = false; setTool("select"); }
    setPlaying(playing); updateReadings();
  };
  $("speed").onchange = event => { state.speed = Number(event.target.value); updateReadings(); };
  for (const view of ["perspective", "top"]) $(`${view}View`).onclick = () => { state.view = view; updateControls(); };
  $("followView").onclick = () => { state.follow = !state.follow; updateControls(); };
  $("fitView").onclick = fitSystem;
  $("mobileControls").onclick = () => mobilePanel($("controlsPanel").classList.contains("mobile-open") ? null : "controls");
  $("mobileReadings").onclick = () => mobilePanel($("readingsPanel").classList.contains("mobile-open") ? null : "readings");
  document.querySelectorAll("[data-close]").forEach(button => { button.onclick = () => mobilePanel(null); });
  $("helpButton").onclick = () => toggleHelp(true); $("closeHelp").onclick = () => toggleHelp(false);
  $("helpPanel").onkeydown = event => { if (event.key === "Tab") { event.preventDefault(); $("closeHelp").focus(); } };
  $("fullscreenButton").onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if ($("lab").requestFullscreen) await $("lab").requestFullscreen();
      else notify("Fullscreen is unavailable in this browser.");
    } catch (error) { console.error("Fullscreen failed:", error); notify("Fullscreen could not open. You can still use the playground here."); }
  };
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") { if (!$("helpPanel").hidden) toggleHelp(false); mobilePanel(null); }
    if (event.code === "Space" && $("helpPanel").hidden && !["INPUT", "SELECT", "BUTTON", "TEXTAREA"].includes(event.target.tagName)) { event.preventDefault(); $("playButton").click(); }
  });
  const pointers = new Map(); let gesture = null, pinchDistance = 0;
  $("scene").onpointerdown = event => {
    if (!$("helpPanel").hidden || document.querySelector(".mobile-open")) return;
    $("scene").setPointerCapture(event.pointerId); pointers.set(event.pointerId, { x: event.clientX, y: event.clientY }); pinchDistance = 0;
    if (pointers.size > 1) { gesture = null; return; }
    if (state.tool === "select") pickBody(event);
    if (state.tool === "launch") {
      const point = planePoint(event);
      if (point && setLaunchPosition(point)) gesture = { start: point, x: event.clientX, y: event.clientY, dragged: false };
      else if (!point) notify("Use Top down or the launch sliders from this camera angle.");
    }
  };
  $("scene").onpointermove = event => {
    const previous = pointers.get(event.pointerId); if (!previous) return;
    if (pointers.size === 1) {
      if (state.tool === "orbit") {
        state.view = "perspective"; state.azimuth -= (event.clientX - previous.x) * 0.006;
        state.elevation = clamp(state.elevation + (event.clientY - previous.y) * 0.005, 0.12, 1.5); updateControls();
      } else if (state.tool === "launch" && gesture) {
        const point = planePoint(event);
        if (point) {
          const delta = point.sub(gesture.start); delta.y = 0;
          if (delta.length() > 0.001) {
            const draft = proposal(), limit = orbitGuide(primary(), draft, universe.strength).escape * 2;
            const speed = Math.min(limit, delta.length() * 6), tilt = state.tilt * Math.PI / 180;
            delta.normalize(); state.velocity = [delta.x * speed * Math.cos(tilt), speed * Math.sin(tilt), delta.z * speed * Math.cos(tilt)]; previewDirty = true;
          }
          gesture.dragged = Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 8;
        }
      }
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDistance > 0 && distance > 0) state.zoom = clamp(state.zoom * pinchDistance / distance, 0.15, 20);
      pinchDistance = distance;
    }
  };
  $("scene").onpointerup = event => {
    if (pointers.size === 1 && state.tool === "launch" && gesture?.dragged) launch();
    pointers.delete(event.pointerId); gesture = null; pinchDistance = 0;
  };
  for (const name of ["pointercancel", "lostpointercapture"]) $("scene").addEventListener(name, event => { pointers.delete(event.pointerId); gesture = null; pinchDistance = 0; });
  $("scene").addEventListener("wheel", event => {
    if (!$("helpPanel").hidden) return;
    event.preventDefault(); state.zoom = clamp(state.zoom * Math.exp(event.deltaY * 0.001), 0.15, 20);
  }, { passive: false });
  document.addEventListener("visibilitychange", () => { last = performance.now(); accumulator = 0; });
  addEventListener("resize", resize); setPlaying(state.playing);
}

function frame(now) {
  const elapsed = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  if (!document.hidden && $("fatal").hidden) {
    try {
      if (state.playing) {
        accumulator += elapsed * 0.18 * state.speed;
        let count = 0;
        while (accumulator >= DT && count < 64) { step(); accumulator -= DT; count++; }
        if (count === 64) accumulator = Math.min(accumulator, DT);
      }
      updateScene(now); updateCamera();
      if (universe.time - lastUi >= 0.018 || lastUi < 0) { updateReadings(); lastUi = universe.time; }
      renderer.render(scene, camera);
    } catch (error) { fail(error); }
  }
  requestAnimationFrame(frame);
}

try {
  buildScene(); bindControls(); loadExperiment("orbit"); renderer.render(scene, camera);
  if (reducedMotion) notify("Reduced motion: the universe starts paused. Press Play when you are ready.");
  document.documentElement.dataset.experimentReady = "true";
  requestAnimationFrame(frame);
} catch (error) { fail(error); }
