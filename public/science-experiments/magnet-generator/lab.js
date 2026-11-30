import * as THREE from "/games/math-army/vendor/build/three.module.js";
import { induction, PowerWindow, LOADS, TAU } from "./induction.mjs";
import { HydroTurbine } from "./hydro.mjs";

const $ = id => document.getElementById(id);
const clamp = THREE.MathUtils.clamp;
const dt = 1 / 120, hubY = 2.3, positionScale = 1.6, loadZ = -2.25;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const presets = {
  spark: { tag: "01 / THE FIRST SPARK", title: "Motion makes the difference.", text: "A moving magnet changes the flux through the coil. Watch the needle reverse as the magnet enters and leaves.", mode: "linear", auto: true, closed: true, turns: 100, load: "lamp" },
  still: { tag: "02 / NO CHANGE, NO CURRENT", title: "A magnet is not a battery.", text: "The magnet is still. There is magnetic flux, but no induced voltage. Drag it: the lamp only lights while the flux changes.", mode: "linear", auto: false, closed: true, turns: 100, load: "lamp" },
  turns: { tag: "03 / WIND IT UP", title: "Every turn adds voltage.", text: "Keep the motion the same and add windings. Voltage rises, but the longer copper wire adds resistance too.", mode: "linear", auto: true, closed: true, turns: 40, load: "lamp" },
  open: { tag: "04 / A BROKEN LOOP", title: "Voltage without current.", text: "The magnet keeps moving, but the open switch stops current. Close the circuit and watch energy reach the lamp.", mode: "linear", auto: true, closed: false, turns: 100, load: "lamp" },
  generator: { tag: "05 / THE AC GENERATOR", title: "Keep turning. Keep generating.", text: "Rotation changes the angle between the magnet and coil. Current reverses every half-turn: alternating current.", mode: "generator", auto: true, closed: true, turns: 100, load: "lamp" },
  town: { tag: "06 / POWER THE TOWN", title: "Bring the neighbourhood to life.", text: "Supply at least 12 W on the two-second average for three seconds. Adjust RPM, winding count and magnet strength.", mode: "generator", auto: true, closed: true, turns: 60, load: "town" },
  free: { tag: "07 / YOUR OWN DISCOVERY", title: "Build a question. Test it.", text: "Try both machines, reverse the poles, open the switch, and compare the lamp with the miniature town.", mode: "linear", auto: true, closed: true, turns: 100, load: "lamp" },
  hydro: { tag: "08 / FROM WATER TO WATTS", title: "Open the gates. Turn the magnet.", text: "Water drives the turbine, its shaft turns the generator, and electricity lights the town. Close the gates and watch the rotor coast down.", mode: "hydro", auto: false, closed: true, turns: 120, load: "town" },
};
const state = {
  preset: "spark", mode: "linear", auto: true, closed: true, turns: 100, field: 0.06, polarity: 1, load: "lamp",
  strokeRate: 0.25, rpm: 45, x: -2.2, targetX: -2.2, angle: 0, targetAngle: 0,
  velocity: 0, omega: 0, drivePhase: -Math.PI / 2, time: 0,
  playing: !reducedMotion, speed: 1, tool: "drive", view: "overview",
  azimuth: -0.57, elevation: 0.56, zoom: 1, fields: true, won: false,
  gate: 0,
};
const power = new PowerWindow();
const hydro = new HydroTurbine();
const history = new Float32Array(480);
let cursor = 0, reading = sample(), dotPhase = 0, accumulator = 0, last = performance.now(), lastUi = -1;
let renderer, scene, camera, magnet, northHalf, southHalf, northLabel, southLabel, fields;
let coil, coilLabel, rotor, switchLever, needle, lamp, bulb, filament, lampGlow, lampLight, town;
let fluxDisc, inducedArrow, positiveFieldLabel, negativeFieldLabel, circuitCurve;
let railsGroup, hydroGroup, hydroGate, hydroRotor, hydroJet, hydroDrops, hydroWheel, hydroJetCurve;
const waterDrops = [], channelRipples = [];
let noticeTimer, previousFocus;
const fieldArrows = [], dots = [], windows = [], streetLights = [];
const cameraGoal = new THREE.Vector3(), cameraTarget = new THREE.Vector3(0, 1.6, 0), desiredTarget = cameraTarget.clone();
const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
const slidePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -hubY);
const materials = {
  dark: new THREE.MeshStandardMaterial({ color: 0x253a48, metalness: 0.55, roughness: 0.32 }),
  edge: new THREE.MeshStandardMaterial({ color: 0x91a7ad, metalness: 0.75, roughness: 0.3 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xc49961, metalness: 0.75, roughness: 0.3 }),
  copper: new THREE.MeshStandardMaterial({ color: 0xe7a16b, metalness: 0.72, roughness: 0.27 }),
  board: new THREE.MeshStandardMaterial({ color: 0x394554, metalness: 0.25, roughness: 0.5 }),
  red: new THREE.MeshStandardMaterial({ color: 0xde6d62, metalness: 0.35, roughness: 0.32 }),
  blue: new THREE.MeshStandardMaterial({ color: 0x62a9cf, metalness: 0.35, roughness: 0.32 }),
  wire: new THREE.MeshStandardMaterial({ color: 0x384d59, roughness: 0.5, metalness: 0.15 }),
  insulator: new THREE.MeshStandardMaterial({ color: 0x10232e, roughness: 0.7 }),
  amber: new THREE.MeshBasicMaterial({ color: 0xffc58f }),
};

function sample() {
  return induction({
    turns: state.turns, field: state.field, polarity: state.polarity, load: state.load, closed: state.closed,
    x: state.mode === "linear" ? state.x : 0, velocity: state.mode === "linear" ? state.velocity : 0,
    angle: state.mode !== "linear" ? state.angle : 0, omega: state.mode !== "linear" ? state.omega : 0,
  });
}

function notify(message) {
  $("notice").textContent = message; $("notice").hidden = false;
  clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { $("notice").hidden = true; }, 5000);
}

function fail(error) {
  console.error("Magnet & Generator Lab failed:", error);
  state.playing = false;
  $("fatal").textContent = `The induction lab could not run. ${error instanceof Error ? error.message : "Unknown graphics error."} Check WebGL support and reload using the local server.`;
  $("fatal").hidden = false;
}

function box(parent, size, position, material = materials.dark) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh);
  return mesh;
}

function cylinder(parent, radius, height, position, material = materials.brass, axis = "y") {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 40), material);
  mesh.position.set(...position);
  if (axis === "x") mesh.rotation.z = Math.PI / 2;
  if (axis === "z") mesh.rotation.x = Math.PI / 2;
  mesh.castShadow = true; parent.add(mesh);
  return mesh;
}

function label(text, colour = "#f4dcc0", size = 1) {
  const pole = text.length === 1;
  const canvas = document.createElement("canvas"); canvas.width = pole ? 64 : 256; canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#101f2bf2"; ctx.fillRect(4, 5, canvas.width - 8, 54);
  ctx.strokeStyle = `${colour}88`; ctx.strokeRect(4.5, 5.5, canvas.width - 9, 53);
  ctx.fillStyle = colour; ctx.font = `600 ${pole ? 44 : text.length > 14 ? 18 : text.length > 9 ? 23 : 30}px Segoe UI`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, canvas.width / 2, 33);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, fog: false, sizeAttenuation: false }));
  sprite.scale.set((pole ? 0.025 : 0.078) * size, (pole ? 0.025 : 0.0195) * size, 1); sprite.renderOrder = 5;
  return sprite;
}

function makeGlowTexture() {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d"), gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "#fff5d8ff"); gradient.addColorStop(0.18, "#ffda8b88"); gradient.addColorStop(1, "#ffcc6600");
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function buildMagnet() {
  magnet = new THREE.Group(); magnet.name = "bar-magnet";
  southHalf = box(magnet, [1.25, 0.48, 0.52], [-0.625, 0, 0], materials.blue);
  northHalf = box(magnet, [1.25, 0.48, 0.52], [0.625, 0, 0], materials.red);
  box(magnet, [0.07, 0.5, 0.55], [0, 0, 0], materials.edge);
  northLabel = label("N", "#ffbaab", 0.7); northLabel.position.set(0.86, 0.7, 0); magnet.add(northLabel);
  southLabel = label("S", "#a9e3ff", 0.7); southLabel.position.set(-0.86, 0.7, 0); magnet.add(southLabel);
  fields = new THREE.Group(); fields.name = "magnet-field-lines";
  const fieldMat = new THREE.LineBasicMaterial({ color: 0xa2d5e0, transparent: true, opacity: 0.27 });
  for (let ring = 0; ring < 2; ring++) for (let n = 0; n < 6; n++) {
    const phi = n / 6 * TAU + ring * Math.PI / 6, radius = 1.15 + ring * 0.7;
    const points = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48;
      points.push(new THREE.Vector3(1.25 * Math.cos(Math.PI * t), Math.sin(Math.PI * t) * radius * Math.cos(phi), Math.sin(Math.PI * t) * radius * Math.sin(phi)));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    fields.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(80)), fieldMat));
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.19, 7), new THREE.MeshBasicMaterial({ color: 0xb9e8ed, transparent: true, opacity: 0.7 }));
    arrow.position.copy(curve.getPoint(0.5)); fields.add(arrow);
    fieldArrows.push({ arrow, tangent: curve.getTangent(0.5) });
  }
  magnet.add(fields); scene.add(magnet);
}

function rebuildCoil() {
  if (coil) { scene.remove(coil); coil.geometry.dispose(); }
  if (coilLabel) {
    scene.remove(coilLabel); coilLabel.material.map.dispose(); coilLabel.material.dispose();
  }
  const count = Math.max(6, Math.min(30, Math.round(state.turns / 8)));
  const points = [];
  for (let i = 0; i <= count * 40; i++) {
    const t = i / (count * 40), angle = t * TAU * count;
    points.push(new THREE.Vector3((t - 0.5) * 1.35, hubY + Math.cos(angle) * 1.45, Math.sin(angle) * 1.45));
  }
  coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), count * 36, 0.022, 6, false), materials.copper);
  coil.name = "copper-winding"; coil.castShadow = true; scene.add(coil);
  coilLabel = label(`${state.turns} TURNS`, "#ffc58f", 0.85);
  coilLabel.position.set(0, 0.7, -1.7); scene.add(coilLabel);
}

function buildGauge() {
  const group = new THREE.Group(); group.name = "galvanometer"; group.position.set(-4.6, 1.45, 2.4); group.rotation.y = -0.3;
  cylinder(group, 0.72, 0.25, [0, 0, 0], materials.brass, "z");
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ebdfc3"; ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = "#334552"; ctx.lineWidth = 3;
  for (let i = -5; i <= 5; i++) {
    const a = i / 5 * Math.PI / 3;
    ctx.beginPath(); ctx.moveTo(256 + Math.sin(a) * 155, 280 - Math.cos(a) * 155);
    ctx.lineTo(256 + Math.sin(a) * 185, 280 - Math.cos(a) * 185); ctx.stroke();
  }
  ctx.textAlign = "center"; ctx.fillStyle = "#344957"; ctx.font = "600 30px Segoe UI"; ctx.fillText("CURRENT", 256, 68);
  ctx.font = "24px Segoe UI"; ctx.fillText("0", 256, 120);
  ctx.fillStyle = "#3e91b6"; ctx.fillText("-", 85, 235); ctx.fillStyle = "#a76b31"; ctx.fillText("+", 427, 235);
  ctx.fillStyle = "#5a6668"; ctx.font = "19px Segoe UI"; ctx.fillText("DIRECTION INDICATOR", 256, 378);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.65, 64), new THREE.MeshBasicMaterial({ map: texture }));
  face.position.z = 0.132; group.add(face);
  needle = new THREE.Group(); needle.position.set(0, -0.06, 0.16);
  box(needle, [0.025, 0.49, 0.018], [0, 0.215, 0], new THREE.MeshBasicMaterial({ color: 0x263e50 }));
  cylinder(needle, 0.055, 0.025, [0, 0, 0.01], materials.brass, "z"); group.add(needle);
  cylinder(group, 0.08, 0.85, [0, -0.9, 0], materials.brass);
  box(group, [1.2, 0.12, 0.8], [0, -1.03, 0], materials.dark);
  scene.add(group);
}

function buildLamp() {
  lamp = new THREE.Group(); lamp.name = "lamp-load"; lamp.position.set(5.2, 0.43, loadZ);
  box(lamp, [2.4, 0.18, 2.4], [0, 0.1, 0], materials.dark);
  cylinder(lamp, 0.45, 0.22, [0, 0.3, 0], materials.edge);
  cylinder(lamp, 0.24, 0.68, [0, 0.72, 0], materials.brass);
  for (let i = 0; i < 6; i++) cylinder(lamp, 0.255, 0.035, [0, 0.48 + i * 0.09, 0], materials.edge);
  bulb = new THREE.Mesh(new THREE.SphereGeometry(0.72, 40, 28), new THREE.MeshPhysicalMaterial({
    color: 0xf6e8be, transparent: true, opacity: 0.2, roughness: 0.12, metalness: 0.05, clearcoat: 1,
    emissive: 0xffc76f, emissiveIntensity: 0,
  }));
  bulb.name = "lamp-glass"; bulb.position.y = 1.6; bulb.scale.y = 1.2; lamp.add(bulb);
  for (const x of [-0.16, 0.16]) cylinder(lamp, 0.012, 0.9, [x, 1.25, 0], materials.edge);
  const filamentPoints = [];
  for (let i = 0; i <= 80; i++) filamentPoints.push(new THREE.Vector3(-0.16 + 0.32 * i / 80, 1.68 + Math.sin(i / 80 * TAU * 8) * 0.045, Math.cos(i / 80 * TAU * 8) * 0.045));
  filament = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(filamentPoints), 100, 0.012, 5, false), new THREE.MeshBasicMaterial({ color: 0x5e4932 }));
  lamp.add(filament);
  lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeGlowTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  lampGlow.position.y = 1.6; lampGlow.scale.setScalar(3.2); lamp.add(lampGlow);
  lampLight = new THREE.PointLight(0xffcd83, 0, 9, 2); lampLight.position.y = 1.9; lamp.add(lampLight);
  const tag = label("6 W LAMP", "#ffc58f", 0.85); tag.position.set(0, 0.3, 1.5); lamp.add(tag);
  scene.add(lamp);
}

function buildTown() {
  town = new THREE.Group(); town.name = "town-load"; town.position.set(5.2, 0.43, loadZ);
  box(town, [4.1, 0.16, 4.1], [0, 0.1, 0], materials.dark);
  box(town, [0.65, 0.02, 3.9], [0, 0.195, 0], new THREE.MeshStandardMaterial({ color: 0x45535b, roughness: 0.9 }));
  for (let n = -3; n <= 3; n++) box(town, [0.035, 0.025, 0.2], [0, 0.21, n * 0.48], materials.amber);
  for (let i = 0; i < 8; i++) {
    const x = i < 4 ? -1.08 : 1.08, z = (i % 4 - 1.5) * 0.88, height = 0.65 + (i % 3) * 0.28;
    const wall = new THREE.MeshStandardMaterial({ color: [0x718c9c, 0xa59884, 0x668b8c][i % 3], roughness: 0.6, metalness: 0.1 });
    box(town, [0.95, height, 0.65], [x, 0.2 + height / 2, z], wall);
    box(town, [1.02, 0.1, 0.72], [x, 0.25 + height, z], materials.dark);
    const windowMaterial = new THREE.MeshStandardMaterial({ color: 0x1d3b49, emissive: 0xffc96d, emissiveIntensity: 0, roughness: 0.25 });
    for (let j = 0; j < 3; j++) for (const side of [-1, 1]) {
      box(town, [0.17, 0.22, 0.014], [x + (j - 1) * 0.25, 0.35 + height * 0.45, z + side * 0.333], windowMaterial);
    }
    windows.push(windowMaterial);
    cylinder(town, 0.018, 0.7, [Math.sign(x) * 0.44, 0.55, z], materials.edge);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshBasicMaterial({ color: 0x334955 }));
    globe.position.set(Math.sign(x) * 0.44, 0.93, z); town.add(globe); streetLights.push(globe);
  }
  const tag = label("TOWN / 12 W", "#ffc58f", 0.95); tag.position.set(0, 0.3, 2.3); town.add(tag);
  scene.add(town);
}

function tube(points, colour, radius = 0.04) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal");
  const material = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.5, metalness: 0.15 });
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 100, radius, 8, false), material);
  mesh.castShadow = true; scene.add(mesh);
  return curve;
}

function buildCircuit() {
  const outward = [[0.68, 3.75, 0], [1.1, 3.8, 0.3], [1.6, 1, 2.1], [2.3, 0.65, 2.7], [4.4, 0.65, 2.7], [5.1, 0.65, loadZ + 1.2]];
  const back = [[5.6, 0.65, loadZ + 1.2], [6.3, 0.65, 3.25], [2, 0.65, 3.25], [-1.6, 0.65, 3.25]];
  const finish = [[-2.7, 0.65, 3.25], [-3.4, 0.65, 2.9], [-3.7, 0.75, 2.4], [-2.7, 1.9, 1.6], [-0.68, 3.75, 0]];
  tube(outward, 0xa76942); tube(back, 0x466678); tube(finish, 0x466678);
  circuitCurve = new THREE.CatmullRomCurve3([...outward, ...back, ...finish].map(p => new THREE.Vector3(...p)), false, "centripetal");
  box(scene, [1.65, 0.12, 0.7], [-2.15, 0.55, 3.25], materials.insulator);
  for (const x of [-2.7, -1.6]) cylinder(scene, 0.1, 0.24, [x, 0.73, 3.25], materials.brass);
  switchLever = new THREE.Group(); switchLever.name = "circuit-switch"; switchLever.position.set(-2.7, 0.85, 3.25);
  box(switchLever, [1.1, 0.07, 0.12], [0.55, 0, 0], materials.brass);
  cylinder(switchLever, 0.08, 0.3, [0.9, 0.13, 0], materials.dark); scene.add(switchLever);
  const switchTag = label("CIRCUIT SWITCH", "#a9dce6", 0.72); switchTag.position.set(-2.15, 0.55, 3.9); scene.add(switchTag);
  const geometry = new THREE.SphereGeometry(0.055, 10, 8);
  const material = new THREE.MeshBasicMaterial({ color: 0xffd294 });
  for (let i = 0; i < 26; i++) {
    const dot = new THREE.Mesh(geometry, material); dot.name = "conventional-current"; scene.add(dot); dots.push(dot);
  }
}

function buildHydro() {
  hydroGroup = new THREE.Group(); hydroGroup.name = "hydro-dam";
  const concrete = new THREE.MeshStandardMaterial({ color: 0x82999e, roughness: 0.85 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x397d89, metalness: 0.7, roughness: 0.3 });
  const water = new THREE.MeshStandardMaterial({ color: 0x238ca7, metalness: 0.25, roughness: 0.15, transparent: true, opacity: 0.8 });
  const stream = new THREE.MeshBasicMaterial({ color: 0x80e8ff, transparent: true, opacity: 0.48, depthWrite: false });
  box(hydroGroup, [3.8, 1.65, 2.8], [-4.8, 1.25, -2.6], concrete);
  box(hydroGroup, [3.45, 0.08, 2.5], [-4.8, 3.18, -2.6], water);
  for (const x of [-6.6, -3]) box(hydroGroup, [0.2, 1.5, 2.8], [x, 2.7, -2.6], concrete);
  box(hydroGroup, [3.8, 1.5, 0.2], [-4.8, 2.7, -3.9], concrete);
  for (const x of [-6.15, -3.45]) box(hydroGroup, [1.1, 2.3, 0.65], [x, 2.35, -1.2], concrete);
  box(hydroGroup, [3.8, 0.45, 0.65], [-4.8, 1.4, -1.2], concrete);
  box(hydroGroup, [3.8, 0.3, 0.65], [-4.8, 3.65, -1.2], concrete);
  for (const x of [-5.7, -3.9]) box(hydroGroup, [0.1, 3.9, 0.14], [x, 3.65, -0.83], materials.dark);
  box(hydroGroup, [2.05, 0.18, 0.25], [-4.8, 5.6, -0.83], materials.brass);
  hydroGate = new THREE.Group(); hydroGate.name = "hydro-gate";
  box(hydroGate, [1.65, 1.8, 0.15], [0, 0, 0], steel);
  for (let i = 0; i < 5; i++) box(hydroGate, [1.7, 0.08, 0.12], [0, -0.7 + i * 0.35, 0.12], materials.brass);
  cylinder(hydroGate, 0.035, 1.7, [0, 1.7, 0], materials.edge);
  hydroGroup.add(hydroGate);
  hydroWheel = new THREE.Group(); hydroWheel.position.set(-3.65, 3.85, -0.7);
  const handRing = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.045, 8, 32), materials.brass);
  hydroWheel.add(handRing);
  box(hydroWheel, [0.5, 0.045, 0.06], [0, 0, 0], materials.brass);
  box(hydroWheel, [0.045, 0.5, 0.06], [0, 0, 0], materials.brass); hydroGroup.add(hydroWheel);
  box(hydroGroup, [2.15, 0.07, 3.3], [-4.8, 0.43, 0.7], water);
  for (const x of [-5.95, -3.65]) box(hydroGroup, [0.2, 0.25, 3.6], [x, 0.48, 0.7], concrete);
  hydroRotor = new THREE.Group(); hydroRotor.name = "hydro-turbine"; hydroRotor.position.set(-4.8, 1.4, 0);
  for (const x of [-0.28, 0.28]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.065, 10, 64), materials.brass);
    rim.rotation.y = Math.PI / 2; rim.position.x = x; hydroRotor.add(rim);
  }
  cylinder(hydroRotor, 0.17, 0.85, [0, 0, 0], materials.dark, "x");
  for (let i = 0; i < 12; i++) {
    const angle = i / 12 * TAU;
    const blade = box(hydroRotor, [0.64, 0.17, 0.3], [0, Math.cos(angle) * 0.73, Math.sin(angle) * 0.73], steel);
    blade.rotation.x = angle;
    const spoke = box(hydroRotor, [0.08, 0.72, 0.07], [0, Math.cos(angle) * 0.38, Math.sin(angle) * 0.38], materials.brass);
    spoke.rotation.x = angle;
  }
  hydroGroup.add(hydroRotor);
  cylinder(hydroGroup, 0.085, 4.8, [-2.4, 1.4, 0], materials.brass, "x");
  for (const x of [-3.1, -1.6]) {
    cylinder(hydroGroup, 0.18, 0.2, [x, 1.4, 0], materials.dark, "x");
    box(hydroGroup, [0.16, 0.9, 0.35], [x, 0.9, 0], materials.dark);
  }
  const coupling = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.32, 16), materials.brass);
  coupling.rotation.z = -Math.PI / 2; coupling.position.set(-0.2, 1.4, 0); hydroGroup.add(coupling);
  cylinder(hydroGroup, 0.27, 0.12, [0, 1.2, 0], materials.brass);
  hydroJetCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.8, 2.35, -0.67), new THREE.Vector3(-4.8, 2.2, -0.58), new THREE.Vector3(-4.8, 1.92, -0.5),
  ]);
  hydroJet = new THREE.Mesh(new THREE.TubeGeometry(hydroJetCurve, 24, 0.13, 8, false), stream);
  hydroJet.name = "hydro-water-jet"; hydroGroup.add(hydroJet);
  hydroDrops = new THREE.Group();
  const dropGeometry = new THREE.SphereGeometry(0.045, 6, 4);
  const dropMaterial = new THREE.MeshBasicMaterial({ color: 0xb5f2ff });
  for (let i = 0; i < 40; i++) {
    const drop = new THREE.Mesh(dropGeometry, dropMaterial);
    waterDrops.push(drop); hydroDrops.add(drop);
  }
  hydroGroup.add(hydroDrops);
  for (let i = 0; i < 8; i++) channelRipples.push(box(hydroGroup, [1.8, 0.01, 0.025], [-4.8, 0.48, 0], stream));
  const damLabel = label("HYDRO DAM", "#a9eaff", 0.85); damLabel.position.set(-4.8, 5.95, -1); hydroGroup.add(damLabel);
  const gateLabel = label("CLICK GATE", "#ffc58f", 0.65); gateLabel.position.set(0, 0.05, 0.2); hydroGate.add(gateLabel);
  const turbineLabel = label("WATER TURBINE", "#a9eaff", 0.65); turbineLabel.position.set(-4.8, 0.8, 1.7); hydroGroup.add(turbineLabel);
  const shaftLabel = label("SHAFT 1:1", "#ffc58f", 0.6); shaftLabel.position.set(-2.2, 1.85, 0.2); hydroGroup.add(shaftLabel);
  scene.add(hydroGroup); hydroGroup.visible = false;
}

function updateHydro() {
  hydroGate.position.set(-4.8, 2.5 + state.gate * 1.8, -0.83);
  hydroWheel.rotation.z = state.gate * TAU * 2;
  hydroRotor.rotation.x = state.angle % TAU;
  hydroJet.visible = hydroDrops.visible = state.gate > 0;
  hydroJet.material.opacity = 0.2 + state.gate * 0.4;
  for (let i = 0; i < waterDrops.length; i++) {
    const t = (i / waterDrops.length + state.time * 2.3) % 1;
    if (i < 28) waterDrops[i].position.copy(hydroJetCurve.getPointAt(t));
    else waterDrops[i].position.set(-4.8 + Math.sin(i * 4.7) * t * 0.5, 1.95 - 1.45 * t * t, -0.5 + t * 1.8);
    waterDrops[i].scale.setScalar(0.4 + state.gate * 0.8);
  }
  for (let i = 0; i < channelRipples.length; i++) {
    channelRipples[i].visible = state.gate > 0;
    channelRipples[i].position.z = -0.7 + ((i / channelRipples.length + state.time * 0.4) % 1) * 3;
  }
}

function buildScene() {
  renderer = new THREE.WebGLRenderer({ canvas: $("scene"), antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x101b25); scene.fog = new THREE.FogExp2(0x101b25, 0.005);
  camera = new THREE.PerspectiveCamera(38, 1, 0.1, 250);
  scene.add(new THREE.HemisphereLight(0xe4eeed, 0x273446, 2.3));
  const key = new THREE.DirectionalLight(0xffe6c6, 3.3); key.position.set(-7, 16, 9); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -13, right: 13, top: 11, bottom: -11, near: 1, far: 45 }); key.shadow.normalBias = 0.035; scene.add(key);
  const rim = new THREE.DirectionalLight(0x8bc4ef, 2); rim.position.set(8, 7, -7); scene.add(rim);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.MeshStandardMaterial({ color: 0x152330, roughness: 0.85 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -1.75; ground.receiveShadow = true; scene.add(ground);
  const grid = new THREE.GridHelper(100, 50, 0x40525c, 0x283d4c); grid.position.y = -1.74; grid.material.transparent = true; grid.material.opacity = 0.3; scene.add(grid);
  box(scene, [15.8, 0.38, 9.2], [0, 0.15, 0], materials.board);
  box(scene, [16, 0.12, 9.4], [0, -0.09, 0], materials.dark);
  for (const x of [-6.7, 6.7]) for (const z of [-3.5, 3.5]) box(scene, [0.55, 1.5, 0.55], [x, -0.95, z], materials.dark);
  for (const z of [-4.6, 4.6]) box(scene, [15.7, 0.045, 0.035], [0, 0.32, z], materials.brass);
  railsGroup = new THREE.Group(); scene.add(railsGroup);
  for (const z of [-0.45, 0.45]) cylinder(railsGroup, 0.035, 12, [0, 1.92, z], materials.edge, "x");
  for (const x of [-5.7, 5.7]) for (const z of [-0.45, 0.45]) {
    cylinder(railsGroup, 0.055, 1.45, [x, 1.1, z], materials.brass);
    cylinder(railsGroup, 0.13, 0.08, [x, 0.41, z], materials.dark);
  }
  for (const x of [-0.73, 0.73]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.065, 10, 100), materials.dark);
    ring.position.set(x, hubY, 0); ring.rotation.y = Math.PI / 2; scene.add(ring);
    box(scene, [0.24, 0.48, 0.65], [x, 0.6, 0], materials.dark);
  }
  rotor = new THREE.Group(); rotor.name = "generator-crank";
  cylinder(rotor, 0.08, 1.75, [0, 1.34, 0], materials.brass);
  cylinder(rotor, 0.95, 0.12, [0, 0.55, 0], materials.dark);
  box(rotor, [1.6, 0.08, 0.12], [0, 0.65, 0], materials.brass);
  cylinder(rotor, 0.09, 0.4, [0.8, 0.82, 0], materials.dark); scene.add(rotor);
  fluxDisc = new THREE.Mesh(new THREE.CircleGeometry(1.32, 64), new THREE.MeshBasicMaterial({ color: 0xffc58f, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false }));
  fluxDisc.rotation.y = Math.PI / 2; fluxDisc.position.y = hubY; scene.add(fluxDisc);
  inducedArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(-0.8, 4.65, 0), 1.6, 0x83deec, 0.3, 0.16);
  inducedArrow.name = "induced-coil-field"; scene.add(inducedArrow);
  positiveFieldLabel = label("COIL FIELD +x", "#a5e9f4", 0.8); positiveFieldLabel.position.set(0, 5.1, 0); scene.add(positiveFieldLabel);
  negativeFieldLabel = label("COIL FIELD -x", "#a5e9f4", 0.8); negativeFieldLabel.position.copy(positiveFieldLabel.position); scene.add(negativeFieldLabel);
  buildMagnet(); rebuildCoil(); buildGauge(); buildLamp(); buildTown(); buildCircuit(); buildHydro();
  $("scene").addEventListener("webglcontextlost", event => { event.preventDefault(); fail(new Error("Graphics context lost. Reload to restore the bench.")); });
  resize();
}

function resetMeasurements() {
  power.clear(); history.fill(0); cursor = 0; lastUi = -1;
  reading = sample();
}

function updatePoles() {
  northHalf.material = state.polarity === 1 ? materials.red : materials.blue;
  southHalf.material = state.polarity === 1 ? materials.blue : materials.red;
  northLabel.position.x = state.polarity * 0.86; southLabel.position.x = -state.polarity * 0.86;
  const up = new THREE.Vector3(0, 1, 0);
  for (const { arrow, tangent } of fieldArrows) arrow.quaternion.setFromUnitVectors(up, tangent.clone().multiplyScalar(state.polarity));
}

function setAuto(enabled) {
  state.auto = enabled;
  state.targetX = state.x; state.targetAngle = state.angle;
  if (enabled && state.mode === "linear") state.drivePhase = Math.asin(clamp(state.x / 2.2, -1, 1));
  $("autoDrive").checked = enabled;
}

function takeOver() { if (state.auto) setAuto(false); }

function stopDrive() {
  if (state.mode === "hydro") { setGate(0); notify("Gates closed. Water input is zero; stored rotor energy runs down as the magnet coasts."); return; }
  setAuto(false); state.velocity = state.omega = 0;
  resetMeasurements(); updateControls(); updateScene(); updateReadings();
}

function setGate(opening) {
  hydro.setGate(opening);
  state.gate = opening;
  updateControls(); updateScene(); updateReadings();
}

function setTool(tool) {
  state.tool = tool;
  $("driveTool").classList.toggle("selected", tool === "drive");
  $("driveTool").setAttribute("aria-pressed", String(tool === "drive"));
  $("orbitTool").classList.toggle("selected", tool === "orbit");
  $("orbitTool").setAttribute("aria-pressed", String(tool === "orbit"));
  $("scene").style.cursor = tool === "drive" ? state.mode === "hydro" ? "pointer" : "ew-resize" : "grab";
  $("toolHint").textContent = tool === "orbit" ? "Drag to orbit. Scroll or pinch to zoom."
    : state.mode === "hydro" ? "Click the gate to open or close it. Use the gate slider for partial flow."
    : state.mode === "linear" ? "Drag left or right along the rail. Use Orbit view to look around."
    : "Drag horizontally to turn the crank. The automatic drive maintains the selected RPM.";
}

function updateControls() {
  const generator = state.mode !== "linear", isHydro = state.mode === "hydro";
  $("gateField").hidden = $("hydroReadings").hidden = $("damView").hidden = !isHydro;
  $("gate").value = state.gate * 100; $("gateValue").textContent = `${Math.round(state.gate * 100)}%`;
  for (const id of ["driveRate", "position"]) { $(id).closest(".field").hidden = isHydro; $(id).disabled = isHydro; }
  $("autoDrive").closest(".check").hidden = isHydro; $("autoDrive").disabled = isHydro;
  $("stopButton").textContent = isHydro ? "Close gates" : "Stop drive";
  $("driveCaption").textContent = isHydro ? "WATER IS THE ENGINE" : "YOUR HAND IS THE ENGINE";
  $("inputPowerLabel").textContent = isHydro ? "Generator input" : "Mechanical input";
  $("modelNote").textContent = isHydro
    ? "Ideal resistive circuit; coil inductance omitted. Water supplies shaft energy. Inertia, friction and electrical loading determine rotor speed. Schematic fixed-head model, not a construction guide."
    : "Ideal resistive circuit; coil inductance omitted. Motion is externally driven and requires mechanical work. This is a virtual lab, not a construction guide.";
  $("mode").value = state.mode; $("load").value = state.load;
  $("turns").value = state.turns; $("field").value = state.field;
  $("turnsValue").textContent = state.turns;
  $("fieldValue").textContent = `${Math.round(state.field * 1000)} mT`;
  $("driveRateLabel").firstChild.textContent = generator ? "Rotor speed " : "Stroke rate ";
  $("driveRate").min = generator ? "10" : "0.15"; $("driveRate").max = generator ? "120" : "0.75"; $("driveRate").step = generator ? "5" : "0.05";
  $("driveRate").value = generator ? state.rpm : state.strokeRate;
  $("driveRateValue").textContent = generator ? `${state.rpm} RPM` : `${state.strokeRate.toFixed(2)} Hz`;
  $("positionLabel").firstChild.textContent = generator ? "Rotor angle " : "Magnet position ";
  $("positionHint").textContent = generator ? "Drag horizontally to crank, or set the angle here to take over by hand."
    : "Drag the magnet or use this slider to take over by hand.";
  $("position").min = generator ? "0" : "-2.7"; $("position").max = generator ? "360" : "2.7"; $("position").step = generator ? "5" : "0.05";
  $("autoDrive").checked = state.auto; $("closed").checked = state.closed;
  $("switchStatus").textContent = state.closed ? "CLOSED" : "OPEN";
  $("switchStatus").style.color = state.closed ? "" : "#ffc58f";
  $("driveTool").textContent = isHydro ? "Open gates" : generator ? "Turn crank" : "Move magnet";
  $("reactionLabel").textContent = generator ? "Lenz reaction torque" : "Lenz reaction force";
  $("mode").disabled = $("load").disabled = state.preset === "town";
  $("loadNote").textContent = state.load === "town" ? "Eight buildings / 1.5 W each / 12 ohm aggregate." : "6 W lamp / 24 ohm ideal load.";
  setTool(state.tool);
}

function loadPreset(name) {
  const preset = presets[name];
  Object.assign(state, {
    preset: name, mode: preset.mode, auto: preset.auto, closed: preset.closed, turns: preset.turns,
    load: preset.load, field: 0.06, polarity: 1, rpm: name === "town" ? 30 : 45, strokeRate: 0.25,
    x: name === "still" ? 0.4 : preset.mode === "linear" ? -2.2 : 0,
    angle: 0, targetAngle: 0, velocity: 0, omega: 0, drivePhase: -Math.PI / 2, time: 0, won: false, gate: 0,
  });
  hydro.reset();
  if (state.view === "dam" && state.mode !== "hydro") setView("overview");
  state.targetX = state.x; accumulator = 0; dotPhase = 0;
  $("experimentSelect").value = name; $("experimentTag").textContent = preset.tag;
  $("missionTitle").textContent = preset.title; $("missionText").textContent = preset.text;
  $("badge").textContent = name === "town" ? "CHALLENGE" : "EXPLORE";
  $("badge").style.color = "";
  $("challengeProgress").hidden = $("challengeStatus").hidden = name !== "town";
  rebuildCoil(); updatePoles(); resetMeasurements(); updateControls(); updateScene(); updateReadings();
}

function setMode(mode) {
  state.mode = mode; state.x = mode === "linear" ? -2.2 : 0; state.targetX = state.x;
  state.angle = state.targetAngle = state.velocity = state.omega = 0; state.drivePhase = -Math.PI / 2;
  state.gate = 0; hydro.reset();
  if (mode === "hydro") state.auto = false;
  if (state.view === "dam" && mode !== "hydro") setView("overview");
  resetMeasurements(); updateControls(); updateScene(); updateReadings();
}

function step() {
  if (state.mode === "linear") {
    if (state.auto) { state.drivePhase += TAU * state.strokeRate * dt; state.targetX = 2.2 * Math.sin(state.drivePhase); }
    const change = clamp(state.targetX - state.x, -6 * dt, 6 * dt);
    state.x += change; state.velocity = change / dt; state.omega = 0;
  } else if (state.mode === "hydro") {
    hydro.step(state.gate, dt, { turns: state.turns, field: state.field, polarity: state.polarity, closed: state.closed, load: state.load });
    state.angle = hydro.angle; state.omega = hydro.omega; state.x = state.velocity = 0;
  } else {
    if (state.auto) {
      state.omega = state.rpm / 60 * TAU; state.angle += state.omega * dt; state.targetAngle = state.angle;
    } else {
      const change = clamp(state.targetAngle - state.angle, -10 * Math.PI * dt, 10 * Math.PI * dt);
      state.angle += change; state.omega = change / dt;
    }
    state.x = state.velocity = 0;
  }
  state.time += dt; reading = sample();
  const moving = Math.abs(state.velocity) + Math.abs(state.omega) > 0.001;
  power.push(reading.loadPower, dt, state.preset === "town" && state.closed && moving);
  history[cursor] = reading.current; cursor = (cursor + 1) % history.length;
  dotPhase += Math.tanh(reading.current) * dt * 0.35;
  if (power.won && !state.won) {
    state.won = true; $("badge").textContent = "POWERED"; $("badge").style.color = "#a7edba";
    notify("Town powered! Your mechanical work is becoming electrical energy. Try opening the circuit to compare.");
  }
}

function updateScene() {
  magnet.position.set(state.mode === "linear" ? state.x * positionScale : 0, hubY, 0);
  magnet.rotation.y = state.mode !== "linear" ? state.angle % TAU : 0;
  rotor.visible = state.mode !== "linear"; rotor.rotation.y = state.angle % TAU;
  hydroGroup.visible = state.mode === "hydro"; railsGroup.visible = !hydroGroup.visible;
  if (hydroGroup.visible) updateHydro();
  fields.visible = state.fields; fluxDisc.visible = state.fields;
  switchLever.rotation.z = state.closed ? 0 : 0.8;
  needle.rotation.z = -Math.tanh(reading.current) * Math.PI / 3;
  const brightness = clamp((state.closed ? power.average : 0) / LOADS[state.load].ratedPower, 0, 1);
  lamp.visible = state.load === "lamp"; town.visible = state.load === "town";
  bulb.material.emissiveIntensity = brightness * 2;
  filament.material.color.setRGB(0.15 + brightness * 0.85, 0.1 + brightness * 0.65, 0.05 + brightness * 0.3);
  lampGlow.material.opacity = brightness * 0.65; lampLight.intensity = brightness * 14;
  for (let i = 0; i < windows.length; i++) {
    const level = clamp(brightness * 8 - i, 0, 1);
    windows[i].emissiveIntensity = level * 2.5;
    streetLights[i].material.color.setRGB(0.1 + level * 0.9, 0.16 + level * 0.65, 0.2 + level * 0.18);
  }
  const currentOn = Math.abs(reading.current) > 0.0005 && state.closed;
  inducedArrow.visible = state.fields && currentOn;
  const positive = reading.current >= 0;
  inducedArrow.position.x = positive ? -0.8 : 0.8;
  inducedArrow.setDirection(new THREE.Vector3(positive ? 1 : -1, 0, 0));
  positiveFieldLabel.visible = inducedArrow.visible && positive;
  negativeFieldLabel.visible = inducedArrow.visible && !positive;
  for (let i = 0; i < dots.length; i++) {
    const phase = ((i / dots.length + dotPhase) % 1 + 1) % 1;
    dots[i].visible = currentOn;
    dots[i].position.copy(circuitCurve.getPointAt(phase));
  }
  dots[0].material.color.setHex(positive ? 0xffd294 : 0x83deec);
}

function drawTrace() {
  const canvas = $("trace"), width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height) return;
  const ratio = Math.min(devicePixelRatio, 2);
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) { canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio); }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, width, height);
  let max = 0.1;
  for (const value of history) max = Math.max(max, Math.abs(value));
  const scale = 10 ** Math.floor(Math.log10(max));
  max = Math.ceil(max / scale) * scale;
  $("traceScale").textContent = `\u00b1${max < 1 ? max.toFixed(2) : max.toFixed(1)} A`;
  ctx.strokeStyle = "#e4ece51a"; ctx.lineWidth = 1;
  for (const y of [height * 0.2, height / 2, height * 0.8]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }
  ctx.strokeStyle = "#83deec"; ctx.lineWidth = 1.5; ctx.beginPath();
  for (let i = 0; i < history.length; i++) {
    const value = history[(cursor + i) % history.length], y = height / 2 - value / max * (height / 2 - 7);
    if (i === 0) ctx.moveTo(0, y); else ctx.lineTo(i / (history.length - 1) * width, y);
  }
  ctx.stroke(); ctx.fillStyle = "#91a5b1"; ctx.font = "8px Segoe UI";
  ctx.fillText("-4 s", 0, height - 1); ctx.textAlign = "right"; ctx.fillText("now", width, height - 1);
}

function signed(value, places = 2) { return `${value > 0.0005 ? "+" : ""}${Math.abs(value) < 0.0005 ? (0).toFixed(places) : value.toFixed(places)}`; }

function updateReadings() {
  $("voltage").replaceChildren(document.createTextNode(`${signed(reading.emf)} `));
  const unit = document.createElement("small"); unit.textContent = "V"; $("voltage").append(unit);
  $("current").textContent = `${signed(reading.current, 3)} A`;
  $("flux").textContent = `${signed(reading.linkage, 3)} Wb`;
  $("direction").textContent = !state.closed ? "Open circuit: voltage is possible, but no current flows."
    : Math.abs(reading.current) < 0.0005 ? "No current: magnetic flux is not changing."
    : reading.current > 0 ? "+ current / winding field points along +x." : "- current / winding field points along -x.";
  $("power").textContent = `${power.average.toFixed(2)} W`;
  const percent = clamp(power.average / LOADS[state.load].ratedPower * 100, 0, 100);
  $("powerFill").style.width = `${percent}%`; $("loadMeter").setAttribute("aria-valuenow", String(Math.round(percent)));
  $("inputPower").textContent = `${reading.mechanicalPower.toFixed(2)} W`;
  $("instantPower").textContent = `${reading.loadPower.toFixed(2)} W`; $("loss").textContent = `${reading.copperLoss.toFixed(2)} W`;
  $("reaction").textContent = state.mode !== "linear" ? `${signed(reading.torque)} N\u00b7m` : `${signed(reading.force)} N`;
  $("waterFlow").textContent = `${(hydro.flow * 1000).toFixed(2)} L/s`;
  $("waterPower").textContent = `${hydro.waterPower.toFixed(2)} W`;
  $("shaftPower").textContent = `${hydro.shaftPower.toFixed(2)} W`;
  $("rotorEnergy").textContent = `${hydro.kinetic.toFixed(2)} J`;
  const degrees = ((state.angle / TAU * 360) % 360 + 360) % 360;
  $("positionValue").textContent = state.mode !== "linear" ? `${degrees.toFixed(0)}\u00b0` : `${state.x.toFixed(2)} m`;
  if (document.activeElement !== $("position")) $("position").value = state.mode !== "linear" ? degrees : state.x;
  $("motionState").textContent = !state.playing ? "Paused snapshot"
    : state.mode !== "linear" ? `${(state.omega / TAU * 60).toFixed(0)} RPM / ${state.mode === "hydro" ? state.gate > 0 ? "water" : state.omega > 0 ? "coasting" : "gates closed" : state.auto ? "drive" : "hand"}`
    : `${signed(state.velocity)} m/s / ${state.auto ? "drive" : "hand"}`;
  $("clock").textContent = state.time.toFixed(1);
  if (state.preset === "town") {
    const progress = state.won ? 100 : Math.min(100, power.hold / 3 * 100);
    $("challengeFill").style.width = `${progress}%`; $("challengeProgress").setAttribute("aria-valuenow", String(Math.round(progress)));
    $("challengeStatus").textContent = state.won ? "Powered! Eight buildings, 12 W of model demand."
      : !state.closed ? "Close the circuit so energy can reach the town."
      : power.count < power.values.length ? "Measuring two seconds of generated power..."
      : power.hold > 0 ? "Enough power! Keep the generator turning for three seconds."
      : "Not enough average power yet. Try more RPM or more turns.";
  }
  drawTrace();
}

function setPlaying(playing) {
  state.playing = playing;
  $("playButton").textContent = playing ? "Pause" : "Play";
  $("playButton").setAttribute("aria-label", playing ? "Pause simulation" : "Play simulation");
  $("playButton").setAttribute("aria-pressed", String(playing)); updateReadings();
}

function setView(view) {
  state.view = view; state.zoom = 1;
  state.azimuth = view === "coil" ? -1.4 : view === "load" ? Math.PI - 0.25 : -0.57;
  state.elevation = view === "coil" ? 0.22 : view === "load" ? 0.6 : 0.56;
  for (const name of ["overview", "dam", "coil", "load"]) {
    $(`${name}View`).classList.toggle("selected", view === name);
    $(`${name}View`).setAttribute("aria-pressed", String(view === name));
  }
}

function updateCamera(immediate = false) {
  const usableWidth = innerWidth > 950 ? Math.max(330, innerWidth - 650) : innerWidth - 32;
  const span = state.view === "overview" ? 20 : state.view === "dam" ? 8 : state.view === "coil" ? 7 : 6;
  const distance = Math.max(state.view === "overview" ? 22 : 8, span / (2 * Math.tan(THREE.MathUtils.degToRad(19)) * usableWidth / innerHeight)) * state.zoom;
  const damTargetY = innerWidth <= 950 && innerHeight > 600 ? 2 : 2.7;
  desiredTarget.set(state.view === "dam" ? -4.8 : state.view === "load" ? 5.2 : 0, state.view === "dam" ? damTargetY : state.view === "coil" ? hubY : 1.4, state.view === "dam" ? -1 : state.view === "load" ? loadZ : 0);
  cameraTarget.lerp(desiredTarget, immediate ? 1 : 0.1);
  cameraGoal.set(
    cameraTarget.x + Math.sin(state.azimuth) * Math.cos(state.elevation) * distance,
    cameraTarget.y + Math.sin(state.elevation) * distance,
    cameraTarget.z + Math.cos(state.azimuth) * Math.cos(state.elevation) * distance,
  );
  camera.position.lerp(cameraGoal, immediate ? 1 : 0.12); camera.lookAt(cameraTarget);
}

function resize() {
  const { width, height } = $("lab").getBoundingClientRect();
  renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix(); updateCamera(true); drawTrace();
}

function mobilePanel(name) {
  for (const id of ["controls", "readings"]) {
    $(`${id}Panel`).classList.toggle("mobile-open", id === name);
    $(id === "controls" ? "mobileControls" : "mobileReadings").setAttribute("aria-expanded", String(name === id));
  }
  drawTrace();
}

function toggleHelp(open) {
  $("helpPanel").hidden = !open; $("helpButton").setAttribute("aria-expanded", String(open));
  if (open) { previousFocus = document.activeElement; $("closeHelp").focus(); } else previousFocus?.focus();
}

function slideTo(event) {
  const rect = $("scene").getBoundingClientRect();
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.ray.intersectPlane(slidePlane, new THREE.Vector3());
  if (!hit) { notify("Use the position slider from this camera angle."); return; }
  state.targetX = clamp(hit.x / positionScale, -2.7, 2.7);
}

function bindControls() {
  $("gate").oninput = event => setGate(Number(event.target.value) / 100);
  $("experimentSelect").onchange = event => loadPreset(event.target.value);
  $("mode").onchange = event => setMode(event.target.value);
  $("load").onchange = event => { state.load = event.target.value; resetMeasurements(); updateControls(); updateScene(); updateReadings(); };
  for (const key of ["turns", "field"]) $(key).oninput = event => {
    state[key] = Number(event.target.value); if (key === "turns") rebuildCoil();
    resetMeasurements(); updateControls(); updateScene(); updateReadings();
  };
  $("driveRate").oninput = event => {
    state[state.mode === "generator" ? "rpm" : "strokeRate"] = Number(event.target.value);
    resetMeasurements(); updateControls(); updateReadings();
  };
  $("autoDrive").onchange = event => { setAuto(event.target.checked); resetMeasurements(); updateControls(); };
  $("position").oninput = event => {
    takeOver();
    if (state.mode === "linear") state.targetX = Number(event.target.value);
    else {
      const desired = Number(event.target.value) / 360 * TAU;
      const difference = Math.atan2(Math.sin(desired - state.angle), Math.cos(desired - state.angle));
      state.targetAngle = state.angle + difference;
    }
  };
  $("closed").onchange = event => { state.closed = event.target.checked; resetMeasurements(); updateControls(); updateScene(); updateReadings(); };
  $("flipButton").onclick = () => { state.polarity *= -1; updatePoles(); resetMeasurements(); updateScene(); updateReadings(); };
  $("fieldLines").onchange = event => { state.fields = event.target.checked; updateScene(); };
  $("restartButton").onclick = () => { loadPreset(state.preset); notify("Experiment restarted. Measurements are fresh."); };
  $("driveTool").onclick = () => { setTool("drive"); if (state.mode === "hydro") setGate(1); }; $("orbitTool").onclick = () => setTool("orbit");
  $("stopButton").onclick = stopDrive; $("playButton").onclick = () => setPlaying(!state.playing);
  $("speed").onchange = event => { state.speed = Number(event.target.value); };
  for (const name of ["overview", "dam", "coil", "load"]) $(`${name}View`).onclick = () => setView(name);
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
    } catch (error) { console.error("Fullscreen failed:", error); notify("Fullscreen could not open. You can still use the lab here."); }
  };
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") { if (!$("helpPanel").hidden) toggleHelp(false); mobilePanel(null); }
    if (event.code === "Space" && $("helpPanel").hidden && !["INPUT", "SELECT", "BUTTON", "TEXTAREA"].includes(event.target.tagName)) {
      event.preventDefault(); setPlaying(!state.playing);
    }
  });
  const pointers = new Map(); let pinchDistance = 0;
  $("scene").onpointerdown = event => {
    if (!$("helpPanel").hidden || document.querySelector(".mobile-open")) return;
    $("scene").setPointerCapture(event.pointerId); pointers.set(event.pointerId, { x: event.clientX, y: event.clientY }); pinchDistance = 0;
    if (state.tool === "drive" && pointers.size === 1) {
      if (state.mode === "hydro") {
        const rect = $("scene").getBoundingClientRect();
        pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
        raycaster.setFromCamera(pointer, camera);
        if (raycaster.intersectObjects([hydroGate, hydroWheel], true).length) setGate(state.gate > 0 ? 0 : 1);
      } else { takeOver(); if (state.mode === "linear") slideTo(event); }
      if (!state.playing) notify("Paused snapshot. Press Play to move the apparatus.");
    }
  };
  $("scene").onpointermove = event => {
    const previous = pointers.get(event.pointerId); if (!previous) return;
    if (pointers.size === 1) {
      if (state.tool === "orbit") {
        state.azimuth -= (event.clientX - previous.x) * 0.006;
        state.elevation = clamp(state.elevation + (event.clientY - previous.y) * 0.005, 0.12, 1.45);
      } else if (state.mode === "linear") slideTo(event);
      else if (state.mode === "generator") state.targetAngle += (event.clientX - previous.x) * 0.025;
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDistance > 0 && distance > 0) state.zoom = clamp(state.zoom * pinchDistance / distance, 0.5, 1.8);
      pinchDistance = distance;
    }
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) $("scene").addEventListener(type, event => { pointers.delete(event.pointerId); pinchDistance = 0; });
  $("scene").addEventListener("wheel", event => {
    if (!$("helpPanel").hidden) return;
    event.preventDefault(); state.zoom = clamp(state.zoom * Math.exp(event.deltaY * 0.001), 0.5, 1.8);
  }, { passive: false });
  document.addEventListener("visibilitychange", () => { last = performance.now(); accumulator = 0; });
  addEventListener("resize", resize); setPlaying(state.playing);
}

function frame(now) {
  const elapsed = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  if (!document.hidden && $("fatal").hidden) {
    try {
      if (state.playing) {
        accumulator += elapsed * state.speed;
        let steps = 0;
        while (accumulator >= dt && steps < 24) { step(); accumulator -= dt; steps++; }
        if (steps === 24) accumulator = Math.min(accumulator, dt);
      }
      updateScene(); updateCamera();
      if (state.time - lastUi >= 0.1 || lastUi < 0) { updateReadings(); lastUi = state.time; }
      renderer.render(scene, camera);
    } catch (error) { fail(error); }
  }
  requestAnimationFrame(frame);
}

try {
  buildScene(); bindControls(); loadPreset("spark"); renderer.render(scene, camera);
  if (reducedMotion) notify("Reduced motion: the lab starts paused. Press Play when you are ready.");
  document.documentElement.dataset.experimentReady = "true";
  requestAnimationFrame(frame);
} catch (error) { fail(error); }
