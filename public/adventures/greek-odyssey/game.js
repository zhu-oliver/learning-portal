import * as THREE from "/games/math-army/vendor/build/three.module.js";
import { CODEX, ITEMS, NPCS, PICKUPS, QUESTS, RACE, REGIONS, SCROLL_QUESTS, TRAVEL } from "./content.mjs";
import * as S from "./state.mjs";
import { BOUNDS, groundAt, heightAt, moveWithCollisions, PARTHENON, regionAt, SPAWN, STATIC, THOLOS, walkable } from "./layout.mjs";
import * as W from "./world.mjs";
import { GameAudio } from "./audio.mjs";
import { setupGraphics } from "./graphics.mjs";

const $ = id => document.getElementById(id);
const REGION_SUB = {
  hub: "A Muse's grove · start here", acropolis: "Athens · temples of the gods", pnyx: "Athens · c. 508–322 BCE", stoa: "Philosophy and mathematics",
  school: "The Greek alphabet", camp: "Hoplites and the phalanx", sparta: "Laconia · warrior city-state", harbor: "Athens' port · ships and trade",
  stadium: "Athletics and the Olympic Games", mycenae: "Mycenaean Greece · c. 1600–1100 BCE", crete: "Minoan civilisation · c. 2000–1450 BCE",
};
const npcById = id => NPCS.find(n => n.id === id);
const questById = id => QUESTS.find(q => q.id === id);
const codexById = id => CODEX.find(c => c.id === id);
const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

let state = S.createState();
let started = false;
let reduceMotion = prefersReduced;
const audio = new GameAudio();
const freshCodex = new Set();

// ---------- renderer ----------
const canvas = $("scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 1200);
scene.add(new THREE.HemisphereLight("#cfe2f5", "#8a7a55", 0.55));
const sun = new THREE.DirectionalLight("#fff1d6", 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 180 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.035;
scene.add(sun, sun.target);
const gfx = setupGraphics(renderer, scene, camera, sun);
const QUALITY_KEY = "greek-odyssey-quality";
const savedQuality = localStorage.getItem(QUALITY_KEY);
gfx.setQuality(savedQuality ? savedQuality === "high" : !window.matchMedia?.("(pointer: coarse)").matches);

const world = W.buildWorld(scene);
const beacon = W.buildBeacon();
scene.add(beacon);

// ---------- NPCs ----------
const labelsRoot = $("labels");
const npcViews = NPCS.map(npc => {
  const group = npc.kind === "object" ? W.buildObject(npc) : W.buildPerson(npc.look);
  const pedestal = npc.kind === "statue" ? (npc.look.big ? 1.1 : 0.7) : 0;
  group.position.set(npc.x, groundAt(npc.x, npc.z) + pedestal, npc.z);
  if (npc.kind === "statue") group.rotation.y = npc.look.big ? Math.PI / 2 : npc.z < PARTHENON.z ? 0 : Math.PI;
  else {
    const region = REGIONS.find(r => r.id === npc.region);
    group.rotation.y = Math.atan2(region.x - npc.x, region.z - npc.z + 0.01);
  }
  group.traverse(o => { o.userData.npcId = npc.id; });
  scene.add(group);
  const height = (npc.kind === "object" ? 2.4 : 2.45) * (npc.look.big ? 1.9 : 1) + pedestal;
  const marker = new THREE.Sprite(W.markerMaterial("!"));
  marker.scale.set(0.9, 0.9, 1);
  marker.position.set(npc.x, group.position.y + height + 0.55, npc.z);
  marker.visible = false;
  scene.add(marker);
  const label = document.createElement("div");
  label.className = `npc-label ${npc.kind === "statue" ? "statue" : npc.kind === "object" ? "object" : ""}`;
  label.innerHTML = "<b></b><small></small>";
  label.querySelector("b").textContent = npc.name;
  label.querySelector("small").textContent = npc.title;
  label.hidden = true;
  labelsRoot.append(label);
  return { npc, group, marker, label, height, baseYaw: group.rotation.y, phase: Math.random() * 6 };
});
const viewById = id => npcViews.find(v => v.npc.id === id);

// ---------- pickups ----------
const pickupViews = PICKUPS.map(p => {
  const g = W.buildPickup(p);
  g.position.set(p.x, groundAt(p.x, p.z) + (p.kind === "coin" ? 0.75 : 1.05), p.z);
  g.traverse(o => { o.userData.pickupId = p.id; });
  scene.add(g);
  return { pickup: p, group: g, phase: Math.random() * 6 };
});

// ---------- player ----------
const player = { x: SPAWN.x, z: SPAWN.z, y: groundAt(SPAWN.x, SPAWN.z), vy: 0, yaw: Math.PI, grounded: true, walk: 0, speed: 0 };
let playerMesh = null;
let owl = null;
function rebuildPlayer() {
  if (playerMesh) scene.remove(playerMesh);
  playerMesh = W.buildPlayer(state.items);
  scene.add(playerMesh);
  if (state.items.includes("owl") && !owl) {
    owl = W.buildOwl();
    owl.scale.setScalar(1.6);
    owl.position.set(player.x, player.y + 2.3, player.z);
    scene.add(owl);
  }
  if (!state.items.includes("owl") && owl) { scene.remove(owl); owl = null; }
}

// ---------- input ----------
const keys = new Set();
const cam = { yaw: Math.PI * 0.0, pitch: 0.42, dist: 11, targetDist: 11, clip: 11, x: 0, y: 0, z: 0, focus: new THREE.Vector3() };
// Bulky colliders (buildings, monuments, statues) that the camera must not pass into.
const tholosBase = heightAt(THOLOS.x, THOLOS.z);
const camBlockers = [
  ...STATIC.boxes.map(b => ({ ...b, base: heightAt(b.x, b.z), top: 4.5 })),
  ...STATIC.circles.filter(c => c.r >= 1 && !NPCS.some(n => n.x === c.x && n.z === c.z)).map(c => ({ ...c, base: heightAt(c.x, c.z), top: c.r >= 1.5 ? 6 : 4 })),
];
function cameraBlocked(x, y, z) {
  const ringR = Math.hypot(x - THOLOS.x, z - THOLOS.z);
  if (Math.abs(ringR - THOLOS.r) < 0.8 && Math.abs(y - tholosBase - 6) < 1) return true;
  for (const b of camBlockers) {
    if (y > b.base + b.top) continue;
    if (b.w ? Math.abs(x - b.x) < b.w / 2 + 0.3 && Math.abs(z - b.z) < b.d / 2 + 0.3 : (x - b.x) ** 2 + (z - b.z) ** 2 < (b.r + 0.3) ** 2) return true;
  }
  return false;
}
let moveTarget = null;
let touch = { x: 0, z: 0, sprint: false };
let dialogue = null;
let race = null;
let busy = false;
let pendingVictory = false;

const anyPanelOpen = () => ["questPanel", "codexPanel", "mapPanel", "helpPanel", "menuPanel"].some(id => !$(id).hidden);

window.addEventListener("keydown", e => {
  if (!started) return;
  const k = e.key.toLowerCase();
  if (e.target instanceof HTMLInputElement) return;
  if (k === "escape") { e.preventDefault(); if (anyPanelOpen()) closePanels(); else if (dialogue) closeDialogue(); else openPanel("menuPanel"); return; }
  if (dialogue) {
    if (/^[1-9]$/.test(k)) { const b = $("dlgChoices").querySelectorAll("button")[Number(k) - 1]; if (b) { e.preventDefault(); b.click(); } }
    else if ((k === "enter" || k === "e" || k === " ") && dialogue.typing) { e.preventDefault(); finishTyping(); }
    else if ((k === "enter" || k === "e") && $("dlgChoices").children.length === 1) { e.preventDefault(); $("dlgChoices").children[0].click(); }
    return;
  }
  if (anyPanelOpen()) {
    if (k === "j" && !$("questPanel").hidden) closePanels();
    else if (k === "c" && !$("codexPanel").hidden) closePanels();
    else if (k === "m" && !$("mapPanel").hidden) closePanels();
    else if (k === "h" && !$("helpPanel").hidden) closePanels();
    return;
  }
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  keys.add(k);
  if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) moveTarget = null;
  if (k === " " && !e.repeat) jump();
  if ((k === "e" || k === "enter") && !e.repeat) interact();
  if (k === "j") openPanel("questPanel");
  if (k === "c") openPanel("codexPanel");
  if (k === "m") openPanel("mapPanel");
  if (k === "h") openPanel("helpPanel");
  if (k === "n") toggleSound();
});
window.addEventListener("keyup", e => keys.delete(e.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());

let drag = null;
canvas.addEventListener("pointerdown", e => {
  if (!started) return;
  canvas.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0 };
});
canvas.addEventListener("pointermove", e => {
  if (!drag || drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  drag.x = e.clientX; drag.y = e.clientY;
  if (drag.moved > 6) {
    cam.yaw -= dx * 0.006;
    cam.pitch = Math.min(1.25, Math.max(0.12, cam.pitch + dy * 0.004));
  }
});
canvas.addEventListener("pointerup", e => {
  if (!drag || drag.id !== e.pointerId) return;
  const click = drag.moved <= 6;
  drag = null;
  if (click && !dialogue && !race?.countdown) clickWorld(e.clientX, e.clientY);
});
canvas.addEventListener("pointercancel", () => { drag = null; });
canvas.addEventListener("wheel", e => { e.preventDefault(); cam.targetDist = Math.min(24, Math.max(4.5, cam.targetDist * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });

const raycaster = new THREE.Raycaster();
function clickWorld(cx, cy) {
  const rect = canvas.getBoundingClientRect();
  const ndc = new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const targets = [...npcViews.filter(v => v.group.visible).map(v => v.group), world.terrain];
  const hit = raycaster.intersectObjects(targets, true)[0];
  if (!hit) return;
  const npcId = hit.object.userData.npcId;
  if (npcId) {
    const npc = npcById(npcId);
    moveTarget = { x: npc.x, z: npc.z, npc: npc.id, stuck: 0, last: Infinity };
  } else if (hit.object === world.terrain) {
    moveTarget = { x: hit.point.x, z: hit.point.z, stuck: 0, last: Infinity };
    spawnClickRing(hit.point);
  }
}
const clickRing = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.55, 24), new THREE.MeshBasicMaterial({ color: "#fff1b8", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
clickRing.rotation.x = -Math.PI / 2;
scene.add(clickRing);
function spawnClickRing(p) { clickRing.position.set(p.x, groundAt(p.x, p.z) + 0.08, p.z); clickRing.material.opacity = 0.9; clickRing.scale.setScalar(1); }

// touch joystick
const stick = $("stick"), knob = $("stickKnob");
let stickId = null;
stick.addEventListener("pointerdown", e => { stickId = e.pointerId; stick.setPointerCapture(e.pointerId); updateStick(e); e.preventDefault(); });
stick.addEventListener("pointermove", e => { if (e.pointerId === stickId) updateStick(e); });
const endStick = e => { if (e.pointerId !== stickId) return; stickId = null; touch.x = touch.z = 0; knob.style.transform = ""; };
stick.addEventListener("pointerup", endStick);
stick.addEventListener("pointercancel", endStick);
function updateStick(e) {
  const r = stick.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const max = r.width / 2 - 18, len = Math.hypot(dx, dy);
  if (len > max) { dx *= max / len; dy *= max / len; }
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
  touch.x = dx / max; touch.z = dy / max;
  if (Math.hypot(touch.x, touch.z) > 0.2) moveTarget = null;
}
$("touchJump").addEventListener("pointerdown", e => { e.preventDefault(); jump(); });
$("touchSprint").addEventListener("click", () => { touch.sprint = !touch.sprint; $("touchSprint").setAttribute("aria-pressed", String(touch.sprint)); });
$("touchTalk").addEventListener("click", () => { if (dialogue) { const b = $("dlgChoices").children; if (dialogue.typing) finishTyping(); else if (b.length === 1) b[0].click(); } else interact(); });

function jump() {
  if (!player.grounded || dialogue || race?.countdown) return;
  player.vy = 8.5;
  player.grounded = false;
  audio.play("jump");
}

// ---------- interaction ----------
function talkRange(npc) { return npc.kind === "statue" ? (npc.look.big ? 3.6 : 2.6) : npc.kind === "object" ? 3 : 2.6; }
function nearestNpc() {
  let best = null;
  for (const v of npcViews) {
    if (!v.group.visible) continue;
    const d = Math.hypot(v.npc.x - player.x, v.npc.z - player.z);
    if (d <= talkRange(v.npc) && (!best || d < best.d)) best = { npc: v.npc, d };
  }
  return best?.npc ?? null;
}
function interact() {
  if (dialogue || busy || race) return;
  const npc = nearestNpc();
  if (npc) openDialogue(npc);
}

// ---------- dialogue ----------
const eraClass = era => { const e = era.toLowerCase(); return e.startsWith("myth") ? "myth" : e.includes("fiction") ? "fiction" : e.includes("real") ? "real" : ""; };
function portraitFor(npc) {
  const el = $("dlgPortrait");
  const look = npc.look;
  const color = look.statue ? look.color : look.object ? "#6f7d8c" : look.robe ?? "#8a7a5a";
  el.style.background = `radial-gradient(circle at 35% 30%, ${look.skin ?? "#f3e6cf"} 0 24%, ${color} 25%)`;
  const symbols = { kleroterion: "⚖", ostraka: "✎", boulder: "⛰" };
  el.textContent = look.object ? (symbols[look.object] ?? "✦") : npc.name.replace(/^(Statue of |Captain |Sir |Herald )/, "")[0];
}

function openDialogue(npc) {
  moveTarget = null;
  dialogue = { npc, node: null, typing: false, timer: 0 };
  $("dlgName").textContent = npc.name;
  $("dlgTitle").textContent = npc.title;
  const era = $("dlgEra");
  era.textContent = npc.era;
  era.className = `era-chip ${eraClass(npc.era)}`;
  portraitFor(npc);
  $("dialogue").hidden = false;
  $("prompt").hidden = true;
  audio.play("talk");
  const v = viewById(npc.id);
  if (npc.kind === "person") v.talking = true;
  player.yaw = Math.atan2(npc.x - player.x, npc.z - player.z);
  showNode(S.entryNode(state, npc));
}

function showNode(key) {
  const { npc } = dialogue;
  const node = npc.nodes[key];
  if (!node) { closeDialogue(); return; }
  dialogue.node = key;
  if (node.effects?.length) run(S.applyEffects(state, node.effects));
  if (!dialogue) return;
  typeText(node.text);
  const list = $("dlgChoices");
  list.replaceChildren();
  const choices = S.visibleChoices(state, node);
  const all = choices.length ? choices : [{ label: "Farewell.", next: "end" }];
  all.forEach((choice, i) => {
    const b = document.createElement("button");
    b.type = "button";
    if (choice.next === "end" && !choice.effects?.length) b.classList.add("end");
    const n = document.createElement("span"); n.className = "num"; n.textContent = String(i + 1);
    const t = document.createElement("span"); t.textContent = choice.label;
    b.append(n, t);
    b.addEventListener("click", () => choose(choice, b));
    list.append(b);
  });
  list.hidden = dialogue.typing;
}

function choose(choice, button) {
  if (!dialogue) return;
  if (dialogue.typing) { finishTyping(); return; }
  if (choice.correct === true) audio.play("correct");
  else if (choice.correct === false) { audio.play("wrong"); button.classList.add("wrong"); }
  else audio.play("select");
  if (choice.effects?.length) run(S.applyEffects(state, choice.effects));
  if (!dialogue) return;
  if (!choice.next || choice.next === "end") closeDialogue();
  else showNode(choice.next);
}

function typeText(text) {
  const el = $("dlgText");
  clearInterval(dialogue.timer);
  if (reduceMotion) { el.textContent = text; dialogue.typing = false; return; }
  el.textContent = "";
  dialogue.typing = true;
  dialogue.full = text;
  let i = 0;
  dialogue.timer = setInterval(() => {
    i = Math.min(text.length, i + 2);
    el.textContent = text.slice(0, i);
    if (i >= text.length) finishTyping();
  }, 16);
}
function finishTyping() {
  if (!dialogue) return;
  clearInterval(dialogue.timer);
  if (dialogue.typing) $("dlgText").textContent = dialogue.full;
  dialogue.typing = false;
  $("dlgChoices").hidden = false;
  $("dlgChoices").querySelector("button")?.focus({ preventScroll: true });
}
$("dlgText").addEventListener("click", finishTyping);

function closeDialogue() {
  if (!dialogue) return;
  clearInterval(dialogue.timer);
  const v = viewById(dialogue.npc.id);
  if (v) v.talking = false;
  dialogue = null;
  $("dialogue").hidden = true;
  canvas.focus?.();
  if (pendingVictory) { pendingVictory = false; setTimeout(showVictory, 600); }
}
$("dlgClose").addEventListener("click", closeDialogue);

// ---------- effects and events ----------
const toastsEl = $("toasts");
function toast(html, cls = "") {
  const t = document.createElement("div");
  t.className = `toast ${cls}`;
  t.innerHTML = html;
  toastsEl.prepend(t);
  while (toastsEl.children.length > 5) toastsEl.lastChild.remove();
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 450); }, 4200);
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const bannerQueue = [];
let bannerBusy = false;
function banner(kicker, title, sub = "", sound = null) {
  bannerQueue.push({ kicker, title, sub, sound });
  if (!bannerBusy) nextBanner();
}
function nextBanner() {
  const b = bannerQueue.shift();
  const el = $("banner");
  if (!b) { bannerBusy = false; el.hidden = true; return; }
  bannerBusy = true;
  el.querySelector(".banner-kicker").textContent = b.kicker;
  el.querySelector("strong").textContent = b.title;
  el.querySelector(".banner-sub").textContent = b.sub;
  el.hidden = true; void el.offsetWidth; el.hidden = false;
  if (b.sound) audio.play(b.sound);
  setTimeout(nextBanner, 3000);
}

function run(result) {
  state = result.state;
  handleEvents(result.events);
  refreshAll();
  scheduleSave();
}

function handleEvents(events) {
  const coin = events.some(e => e.type === "pickup" && e.kind === "coin");
  for (const e of events) {
    switch (e.type) {
      case "pickup": {
        const p = PICKUPS.find(x => x.id === e.id);
        audio.play(e.kind === "coin" ? "coin" : "pickup");
        if (e.kind === "coin") toast(`<b>+2 drachmae</b> · an owl coin of Athens`);
        else toast(`<b>Found:</b> ${esc(p.label)}`, "quest");
        break;
      }
      case "learn": freshCodex.add(e.id); toast(`<b>Codex:</b> ${esc(codexById(e.id).title)}`, "learn"); if (!coin) audio.play("learn"); break;
      case "questStart": toast(`<b>New quest:</b> ${esc(questById(e.id).title)}`, "quest"); audio.play("quest"); break;
      case "progress": {
        const q = questById(e.quest), o = q.objectives.find(x => x.id === e.objective);
        toast(`<b>${esc(q.title)}</b> · ${esc(o.text)} (${e.value}/${e.count})`, "quest");
        break;
      }
      case "questReady": { const q = questById(e.id); toast(`<b>Ready!</b> Return to ${esc(npcById(q.giver).name)} to finish “${esc(q.title)}”.`, "quest"); break; }
      case "questComplete": { const q = questById(e.id); if (!q.reward?.scroll) banner("Quest complete", q.title, `+${q.reward?.kleos ?? 0} kleos`, "quest"); break; }
      case "scroll": banner(`Scroll ${e.count} of ${SCROLL_QUESTS.length} recovered`, questById(e.quest).title, "A string of Clio's lyre glows again.", "scroll"); break;
      case "item": toast(`<b>Received:</b> ${esc(ITEMS[e.id].name)}`, "quest"); if (ITEMS[e.id].wear) rebuildPlayer(); break;
      case "drachmae": if (e.amount < 0) toast(`<b>Spent</b> ${-e.amount} drachmae`); else if (!coin) toast(`<b>+${e.amount}</b> drachmae`); break;
      case "rank": banner("New rank", e.title, "Your kleos (glory) grows.", "victory"); break;
      case "bronzeAge": banner("The Bronze Age awakens", "Crete and Mycenae open", "Captain Lykon at the harbor can now sail to Crete, and the Lion Gate is open.", "scroll"); break;
      case "travel": travel(e.to); break;
      case "race": startRace(); break;
      case "victory": pendingVictory = true; break;
    }
  }
}

// ---------- travel ----------
function travel(to) {
  const dest = TRAVEL[to];
  if (!dest || busy) return;
  busy = true;
  closeDialogue();
  audio.play("travel");
  $("fade").classList.add("on");
  setTimeout(() => {
    placePlayer(dest.x, dest.z);
    player.yaw = to === "crete" ? 0 : Math.PI;
    cam.yaw = player.yaw + Math.PI;
    $("fade").classList.remove("on");
    showRegionBanner(dest.label.split(" · ")[0], dest.label.split(" · ")[1] ?? "");
    lastRegion = regionAt(dest.x, dest.z)?.id ?? null;
    if (lastRegion) audio.setMood(lastRegion);
    busy = false;
    scheduleSave();
  }, reduceMotion ? 150 : 900);
}
function placePlayer(x, z) {
  player.x = x; player.z = z; player.y = groundAt(x, z); player.vy = 0; moveTarget = null;
}

// ---------- race ----------
function startRace() {
  closeDialogue();
  placePlayer(RACE.start.x, RACE.start.z);
  player.yaw = Math.PI / 2;
  cam.yaw = -Math.PI / 2;
  race = { countdown: 3, time: 0, phase: "out" };
  $("raceHud").hidden = false;
  $("raceHud").classList.remove("late");
  $("raceLabel").textContent = "Get ready…";
  $("raceTime").textContent = "3";
  audio.play("countdown");
  toast("Hold <b>Shift</b> (or the » button) to sprint! Touch the turning post and run back.");
}
function updateRace(dt) {
  if (!race) return;
  if (race.countdown > 0) {
    const before = Math.ceil(race.countdown);
    race.countdown -= dt;
    const after = Math.ceil(race.countdown);
    if (race.countdown <= 0) { $("raceLabel").textContent = "Run to the post!"; audio.play("go"); }
    else { $("raceTime").textContent = String(after); if (after !== before) audio.play("countdown"); }
    return;
  }
  race.time += dt;
  $("raceTime").textContent = race.time.toFixed(1);
  $("raceHud").classList.toggle("late", race.time > RACE.limit);
  if (race.phase === "out" && Math.hypot(player.x - RACE.turn.x, player.z - RACE.turn.z) < 2.6) {
    race.phase = "back";
    $("raceLabel").textContent = "Back to the start!";
    audio.play("select");
  } else if (race.phase === "back" && player.x <= RACE.start.x + 2) {
    finishRace();
  } else if (race.time > 25) {
    toast("The race was abandoned. Talk to Milo to try again.");
    endRace();
  }
}
function finishRace() {
  const t = Math.round(race.time * 10) / 10;
  endRace();
  const result = S.recordRace(state, t);
  if (t <= RACE.limit) banner("Stadion run", `${t.toFixed(1)} seconds!`, "Fast enough to impress Milo.", "victory");
  else toast(`<b>${t.toFixed(1)} s</b> — not under ${RACE.limit} s. Sprint the whole way and talk to Milo to retry!`);
  run(result);
}
function endRace() { race = null; $("raceHud").hidden = true; }

// ---------- panels ----------
function openPanel(id) {
  if (!started) return;
  closePanels(false);
  if (dialogue) closeDialogue();
  if (id === "questPanel") renderQuestLog();
  if (id === "codexPanel") renderCodex();
  if (id === "mapPanel") drawWorldMap();
  if (id === "menuPanel") syncMenu();
  $(id).hidden = false;
  audio.play("select");
  $(id).querySelector("button")?.focus({ preventScroll: true });
}
function closePanels(clearFresh = true) {
  if (clearFresh && !$("codexPanel").hidden) freshCodex.clear();
  for (const id of ["questPanel", "codexPanel", "mapPanel", "helpPanel", "menuPanel"]) $(id).hidden = true;
}
document.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => closePanels()));
$("questButton").addEventListener("click", () => openPanel("questPanel"));
$("codexButton").addEventListener("click", () => openPanel("codexPanel"));
$("mapButton").addEventListener("click", () => openPanel("mapPanel"));
$("helpButton").addEventListener("click", () => openPanel("helpPanel"));
$("menuButton").addEventListener("click", () => openPanel("menuPanel"));
$("resumeButton").addEventListener("click", () => closePanels());
$("soundButton").addEventListener("click", toggleSound);

function objectiveList(q) {
  const ul = document.createElement("ul");
  for (const o of q.objectives) {
    const li = document.createElement("li");
    const v = S.objectiveProgress(state, q.id, o.id);
    li.textContent = `${o.text} (${Math.min(v, o.count)}/${o.count})`;
    if (v >= o.count) li.className = "done";
    ul.append(li);
  }
  return ul;
}
function renderQuestLog() {
  const root = $("questList");
  root.replaceChildren();
  const groups = { ready: [], active: [], available: [], done: [] };
  for (const q of QUESTS) {
    const status = S.questStatus(state, q.id);
    const locked = REGIONS.find(r => r.id === q.region)?.bronzeAge && !S.bronzeAgeOpen(state);
    if (status === "available" && locked) continue;
    groups[status].push(q);
  }
  const names = { ready: "Ready to hand in", active: "In progress", available: "Rumours · people who need help", done: "Completed" };
  for (const [status, list] of Object.entries(groups)) {
    if (!list.length) continue;
    const h = document.createElement("div"); h.className = "quest-section"; h.textContent = names[status]; root.append(h);
    for (const q of list) {
      const card = document.createElement("article");
      card.className = `quest ${status}`;
      const h3 = document.createElement("h3");
      h3.append(document.createTextNode(q.title + (q.optional ? " (optional)" : "")));
      const badge = document.createElement("span"); badge.className = "status"; badge.textContent = status === "available" ? "new" : status; h3.append(badge);
      const p = document.createElement("p");
      const giver = npcById(q.giver);
      p.textContent = `${q.summary} — ${status === "available" ? "Talk to" : "From"} ${giver.name}, ${REGIONS.find(r => r.id === giver.region).name}.`;
      card.append(h3, p);
      if (status !== "available") card.append(objectiveList(q));
      root.append(card);
    }
  }
  if (!S.bronzeAgeOpen(state)) {
    const p = document.createElement("p"); p.className = "quest-section";
    p.textContent = `Recover ${3 - S.scrollCount(state)} more scroll(s) to unlock the Bronze Age: Crete and Mycenae.`;
    root.append(p);
  }
}

const CODEX_TABS = ["All", "Myth", "History", "Archaeology", "Game note"];
let codexTab = "All";
function renderCodex() {
  $("codexCount").textContent = `${state.codex.length}/${CODEX.length} discovered`;
  const tabs = $("codexTabs");
  tabs.replaceChildren();
  for (const t of CODEX_TABS) {
    const b = document.createElement("button");
    b.role = "tab"; b.textContent = t; b.setAttribute("aria-selected", String(t === codexTab));
    b.addEventListener("click", () => { codexTab = t; renderCodex(); });
    tabs.append(b);
  }
  const list = $("codexList");
  list.replaceChildren();
  const known = new Set(state.codex);
  const entries = CODEX.filter(c => codexTab === "All" || c.tag.startsWith(codexTab) || (codexTab === "Myth" && c.tag.includes("myth")));
  entries.sort((a, b) => Number(known.has(b.id)) - Number(known.has(a.id)));
  for (const c of entries) {
    const card = document.createElement("article");
    const isKnown = known.has(c.id);
    card.className = `codex-card${isKnown ? "" : " locked"}${freshCodex.has(c.id) ? " fresh" : ""}`;
    const h3 = document.createElement("h3"); h3.textContent = isKnown ? c.title : "Undiscovered";
    const meta = document.createElement("div"); meta.className = "meta";
    const tag = document.createElement("span"); tag.className = `tag ${c.tag.split(" ")[0]}`; tag.textContent = c.tag;
    const era = document.createElement("span"); era.className = "era"; era.textContent = c.era;
    meta.append(tag, era);
    const p = document.createElement("p"); p.textContent = isKnown ? c.text : "Talk to people around Hellas to learn this entry.";
    card.append(h3, meta, p);
    list.append(card);
  }
}

function syncMenu() {
  $("soundToggle").checked = state.settings.sound;
  $("musicToggle").checked = state.settings.music;
  $("motionToggle").checked = reduceMotion;
  $("qualityToggle").checked = gfx.high;
}
$("qualityToggle").addEventListener("change", e => { gfx.setQuality(e.target.checked); localStorage.setItem(QUALITY_KEY, e.target.checked ? "high" : "low"); });
$("soundToggle").addEventListener("change", e => setSound(e.target.checked));
$("musicToggle").addEventListener("change", e => { state.settings.music = e.target.checked; audio.setMusic(state.settings.music); scheduleSave(); });
$("motionToggle").addEventListener("change", e => { reduceMotion = e.target.checked; document.body.classList.toggle("reduce-motion", reduceMotion); localStorage.setItem("greek-odyssey-motion", reduceMotion ? "1" : "0"); });
$("resetButton").addEventListener("click", () => {
  if (!confirm("Start a new journey? Your current progress will be erased.")) return;
  localStorage.removeItem(S.SAVE_KEY);
  closePanels();
  beginGame(S.createState(), true);
});

function setSound(on) {
  state.settings.sound = on;
  audio.setEnabled(on);
  $("soundButton").setAttribute("aria-pressed", String(on));
  $("soundIcon").textContent = on ? "🔊" : "🔇";
  $("soundLabel").textContent = on ? "Sound on" : "Sound off";
  $("soundToggle").checked = on;
  scheduleSave();
}
function toggleSound() { setSound(!state.settings.sound); if (state.settings.sound) audio.play("select"); }

// ---------- HUD ----------
function refreshHud() {
  const rank = S.rankFor(state.kleos);
  $("rankTitle").textContent = rank.title;
  $("kleosValue").textContent = String(state.kleos);
  $("drachmaeValue").textContent = String(state.drachmae);
  const pct = rank.next ? ((state.kleos - rank.kleos) / (rank.next.kleos - rank.kleos)) * 100 : 100;
  $("kleosFill").style.width = `${Math.max(0, Math.min(100, pct))}%`;
  $("kleosBar").setAttribute("aria-valuenow", String(Math.round(pct)));
  $("kleosBar").title = rank.next ? `${rank.next.kleos - state.kleos} kleos to ${rank.next.title}` : "Highest rank reached";
  const scrolls = $("scrolls");
  const count = S.scrollCount(state);
  scrolls.setAttribute("aria-label", `${count} of ${SCROLL_QUESTS.length} scrolls recovered`);
  scrolls.replaceChildren(...SCROLL_QUESTS.map((id, i) => { const el = document.createElement("i"); if (i < count) el.className = "got"; el.title = questById(id).title; return el; }));
}

function refreshTracker() {
  const el = $("tracker");
  el.replaceChildren();
  const target = S.trackedTarget(state);
  const h = document.createElement("h3");
  if (!target) { h.textContent = S.questStatus(state, "q_main") === "done" ? "History restored!" : "Explore Hellas"; el.append(h); return; }
  const q = questById(target.quest);
  h.textContent = q.title;
  el.append(h);
  const status = S.questStatus(state, q.id);
  if (status === "available") {
    const p = document.createElement("div"); p.textContent = `Talk to ${npcById(q.giver).name}.`; el.append(p);
  } else if (status === "ready") {
    const p = document.createElement("div"); p.className = "ready"; p.textContent = `Return to ${npcById(q.giver).name}!`; el.append(p);
  } else {
    const ul = objectiveList(q); el.append(ul);
  }
  const where = document.createElement("div");
  where.className = "where";
  where.textContent = `✦ Beacon: ${beaconTarget()?.label ?? target.label}`;
  el.append(where);
}

function beaconTarget() {
  const t = S.trackedTarget(state);
  if (!t) return null;
  const targetCrete = t.z > 74, playerCrete = player.z > 74;
  if (targetCrete && !playerCrete) { const l = npcById("lykon"); return { x: l.x, z: l.z, label: `${l.name} (sail to Crete)` }; }
  if (!targetCrete && playerCrete) { const s = npcById("ship_home"); return { x: s.x, z: s.z, label: "Ship back to Athens" }; }
  return t;
}

function refreshMarkers() {
  for (const v of npcViews) {
    const m = S.npcMarker(state, v.npc);
    v.marker.visible = Boolean(m);
    if (m) v.marker.material = W.markerMaterial(m);
    v.markerSymbol = m;
  }
  for (const p of pickupViews) p.group.visible = S.pickupVisible(state, p.pickup);
  const count = S.scrollCount(state);
  world.lyre.strings.forEach((s, i) => { s.material.emissive.set(i < count ? "#ffb52e" : "#000000"); s.material.emissiveIntensity = i < count ? 1.6 : 0; });
  world.lyre.light.intensity = 2 + count * 1.2;
  world.mist.visible = !S.bronzeAgeOpen(state);
}

function refreshAll() { refreshHud(); refreshTracker(); refreshMarkers(); }

// ---------- maps ----------
const MAP = { minX: BOUNDS.minX - 8, maxX: BOUNDS.maxX + 8, minZ: BOUNDS.minZ - 6, maxZ: BOUNDS.maxZ + 6, scale: 3 };
const land = document.createElement("canvas");
function drawLand() {
  land.width = Math.round((MAP.maxX - MAP.minX) * MAP.scale);
  land.height = Math.round((MAP.maxZ - MAP.minZ) * MAP.scale);
  const g = land.getContext("2d");
  const img = g.createImageData(land.width, land.height);
  for (let py = 0; py < land.height; py++) for (let px = 0; px < land.width; px++) {
    const x = MAP.minX + px / MAP.scale, z = MAP.minZ + py / MAP.scale;
    const h = heightAt(x, z);
    let c;
    if (h < 0.15) c = h < -1.5 ? [44, 110, 160] : [70, 150, 190];
    else if (h < 1.2) c = [226, 206, 152];
    else if (Math.abs(x) > 104 || z < -108) c = [140, 134, 120];
    else if (h > 6 && Math.hypot(x, (z + 72) * 1.15) < 22) c = [214, 204, 178];
    else c = [150 + Math.min(40, h * 4), 165, 100];
    if (h >= 0.15 && W.pathDistance(x, z) < 1.4) c = [222, 198, 146];
    const i = (py * land.width + px) * 4;
    img.data.set([c[0], c[1], c[2], 255], i);
  }
  g.putImageData(img, 0, 0);
  g.fillStyle = "rgba(110, 90, 70, .85)";
  for (const b of STATIC.boxes) g.fillRect((b.x - b.w / 2 - MAP.minX) * MAP.scale, (b.z - b.d / 2 - MAP.minZ) * MAP.scale, b.w * MAP.scale, b.d * MAP.scale);
  g.fillStyle = "rgba(245, 240, 226, .9)";
  for (const p of STATIC.platforms) if (!p.circle && !p.pier) g.fillRect((p.x - p.w / 2 - MAP.minX) * MAP.scale, (p.z - p.d / 2 - MAP.minZ) * MAP.scale, p.w * MAP.scale, p.d * MAP.scale);
  g.fillStyle = "#8a6440";
  for (const p of STATIC.platforms) if (p.pier) g.fillRect((p.x - p.w / 2 - MAP.minX) * MAP.scale, (p.z - p.d / 2 - MAP.minZ) * MAP.scale, p.w * MAP.scale, p.d * MAP.scale);
}

function markerColor(sym) { return sym === "•" ? "#61b8ff" : sym === "?" ? "#ffb02e" : "#ffcc33"; }
function drawOverlay(g, toPx, scale, full) {
  for (const p of pickupViews) {
    if (!p.group.visible || p.pickup.kind === "coin") continue;
    const [x, y] = toPx(p.pickup.x, p.pickup.z);
    g.fillStyle = "#7fc6ff"; g.beginPath(); g.arc(x, y, full ? 4 : 3, 0, Math.PI * 2); g.fill();
  }
  for (const v of npcViews) {
    const [x, y] = toPx(v.npc.x, v.npc.z);
    if (v.markerSymbol) {
      g.fillStyle = markerColor(v.markerSymbol); g.strokeStyle = "#3a2200"; g.lineWidth = 1.5;
      g.beginPath(); g.arc(x, y, full ? 7 : 5, 0, Math.PI * 2); g.fill(); g.stroke();
      if (full) { g.fillStyle = "#3a2200"; g.font = "bold 10px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(v.markerSymbol === "•" ? "" : v.markerSymbol, x, y + 0.5); }
    } else if (full || scale > 2) { g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.arc(x, y, 2, 0, Math.PI * 2); g.fill(); }
  }
  const b = beaconTarget();
  if (b) {
    const [x, y] = toPx(b.x, b.z);
    g.strokeStyle = "#fff0a8"; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, full ? 11 : 8, 0, Math.PI * 2); g.stroke();
  }
  const [px, py] = toPx(player.x, player.z);
  g.save(); g.translate(px, py); g.rotate(Math.PI - player.yaw);
  g.fillStyle = "#ff5a3c"; g.strokeStyle = "#fff"; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(0, -8); g.lineTo(6, 6); g.lineTo(0, 3); g.lineTo(-6, 6); g.closePath(); g.fill(); g.stroke();
  g.restore();
}

const mini = $("minimap"), miniG = mini.getContext("2d");
function drawMinimap() {
  const span = 70, sz = mini.width, scale = sz / span;
  miniG.fillStyle = "#2c6ea0"; miniG.fillRect(0, 0, sz, sz);
  const sx = (player.x - span / 2 - MAP.minX) * MAP.scale, sy = (player.z - span / 2 - MAP.minZ) * MAP.scale;
  miniG.drawImage(land, sx, sy, span * MAP.scale, span * MAP.scale, 0, 0, sz, sz);
  drawOverlay(miniG, (x, z) => [(x - player.x + span / 2) * scale, (z - player.z + span / 2) * scale], scale, false);
}

function drawWorldMap() {
  const c = $("worldMap"), g = c.getContext("2d");
  const scale = Math.min(c.width / (MAP.maxX - MAP.minX), c.height / (MAP.maxZ - MAP.minZ));
  const ox = (c.width - (MAP.maxX - MAP.minX) * scale) / 2, oy = (c.height - (MAP.maxZ - MAP.minZ) * scale) / 2;
  g.fillStyle = "#2c6ea0"; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(land, ox, oy, (MAP.maxX - MAP.minX) * scale, (MAP.maxZ - MAP.minZ) * scale);
  const toPx = (x, z) => [ox + (x - MAP.minX) * scale, oy + (z - MAP.minZ) * scale];
  g.font = "600 12px Georgia, serif"; g.textAlign = "center";
  for (const r of REGIONS) {
    const [x, y] = toPx(r.x, r.z);
    const locked = r.bronzeAge && !S.bronzeAgeOpen(state);
    g.fillStyle = "rgba(20,28,44,.75)";
    const w = g.measureText(r.name).width + 10;
    g.fillRect(x - w / 2, y - r.r * scale * 0.55 - 9, w, 16);
    g.fillStyle = locked ? "#c9b8ff" : "#fff3d2";
    g.fillText(locked ? `${r.name} (locked)` : r.name, x, y - r.r * scale * 0.55 + 3);
  }
  drawOverlay(g, toPx, scale, true);
}

// ---------- region banner ----------
let lastRegion = null;
let regionTimer = 0;
function showRegionBanner(name, sub) {
  const el = $("regionBanner");
  el.querySelector("strong").textContent = name;
  el.querySelector("span").textContent = sub;
  el.classList.add("show");
  clearTimeout(regionTimer);
  regionTimer = setTimeout(() => el.classList.remove("show"), 2800);
}
function checkRegion() {
  const r = regionAt(player.x, player.z);
  const id = r?.id ?? null;
  if (id === lastRegion) return;
  lastRegion = id;
  if (r) {
    showRegionBanner(r.name, REGION_SUB[r.id] ?? "");
    audio.setMood(r.id);
  }
}

// ---------- save ----------
let saveTimer = 0;
function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 800); }
function saveNow() {
  if (!started) return;
  state.player = { x: Math.round(player.x * 10) / 10, z: Math.round(player.z * 10) / 10, region: player.z > 74 ? "crete" : "mainland" };
  try { localStorage.setItem(S.SAVE_KEY, S.saveState(state)); } catch { /* storage full or blocked */ }
}
setInterval(() => { if (started && !race) saveNow(); }, 5000);
window.addEventListener("pagehide", saveNow);

// ---------- victory ----------
function showVictory() {
  $("victoryText").textContent = `You recovered all ${SCROLL_QUESTS.length} scrolls and restored the memory of Greek history! You earned ${state.kleos} kleos and discovered ${state.codex.length} of ${CODEX.length} codex entries${state.bestRace ? `, and ran the stadion in ${state.bestRace.toFixed(1)} s` : ""}. Keep exploring to find every entry.`;
  $("victoryScreen").hidden = false;
  audio.play("victory");
  $("keepExploring").focus();
}
$("keepExploring").addEventListener("click", () => { $("victoryScreen").hidden = true; });

// ---------- per-frame update ----------
const tmp = new THREE.Vector3();
function updatePlayer(dt) {
  let ix = 0, iz = 0;
  if (!dialogue && !busy && !anyPanelOpen() && !(race && race.countdown > 0)) {
    if (keys.has("w") || keys.has("arrowup")) iz -= 1;
    if (keys.has("s") || keys.has("arrowdown")) iz += 1;
    if (keys.has("a") || keys.has("arrowleft")) ix -= 1;
    if (keys.has("d") || keys.has("arrowright")) ix += 1;
    if (Math.hypot(touch.x, touch.z) > 0.15) { ix = touch.x; iz = touch.z; }
  }
  if (keys.has("q")) cam.yaw += dt * 1.8;
  if (keys.has("r")) cam.yaw -= dt * 1.8;
  let dirX = 0, dirZ = 0;
  if (ix || iz) {
    const len = Math.min(1, Math.hypot(ix, iz));
    const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
    const rx = -fz, rz = fx;
    dirX = (fx * -iz + rx * ix); dirZ = (fz * -iz + rz * ix);
    const n = Math.hypot(dirX, dirZ) || 1;
    dirX = (dirX / n) * len; dirZ = (dirZ / n) * len;
  } else if (moveTarget && !dialogue && !busy && !anyPanelOpen()) {
    const dx = moveTarget.x - player.x, dz = moveTarget.z - player.z;
    const d = Math.hypot(dx, dz);
    const arrive = moveTarget.npc ? talkRange(npcById(moveTarget.npc)) - 0.4 : 0.35;
    if (d <= arrive) {
      const npc = moveTarget.npc && npcById(moveTarget.npc);
      moveTarget = null;
      if (npc && !race) openDialogue(npc);
    } else {
      dirX = dx / d; dirZ = dz / d;
      moveTarget.stuck += dt;
      if (moveTarget.stuck > 0.5) {
        if (moveTarget.last - d < 0.25) moveTarget = null;
        else { moveTarget.last = d; moveTarget.stuck = 0; }
      }
    }
  }
  const sprint = keys.has("shift") || touch.sprint;
  const speed = (sprint ? 12 : 7) * (state.items.includes("sandals") ? 1.15 : 1);
  const moving = Math.hypot(dirX, dirZ) > 0.01;
  if (moving) {
    const stepX = dirX * speed * dt, stepZ = dirZ * speed * dt;
    const gate = S.bronzeAgeOpen(state);
    const next = moveWithCollisions(player.x, player.z, stepX, stepZ, gate);
    if (groundAt(next.x, next.z) - player.y < 0.85) { player.x = next.x; player.z = next.z; }
    const want = Math.atan2(dirX, dirZ);
    let diff = want - player.yaw;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    player.yaw += diff * Math.min(1, dt * 12);
  }
  player.speed = moving ? speed * Math.hypot(dirX, dirZ) : 0;
  const ground = groundAt(player.x, player.z);
  player.vy -= 24 * dt;
  player.y += player.vy * dt;
  if (player.y <= ground) {
    player.y = ground;
    player.vy = 0;
    player.grounded = true;
  } else if (player.grounded && player.vy <= 0 && player.y - ground < 0.6) {
    // Stay glued to slopes and steps when walking down instead of hopping.
    player.y = ground;
    player.vy = 0;
  } else player.grounded = false;

  playerMesh.position.set(player.x, player.y, player.z);
  playerMesh.rotation.y = player.yaw;
  player.walk += dt * (player.speed > 0 ? player.speed * 1.35 : 0);
  animateLimbs(playerMesh, player.speed > 0 ? Math.min(1, player.speed / 7) : 0, player.walk, !player.grounded);
  if (!reduceMotion && player.speed > 0) playerMesh.position.y += Math.abs(Math.sin(player.walk)) * 0.06;
}

function animateLimbs(g, amount, t, air) {
  const p = g.userData.parts;
  if (!p) return;
  const swing = air ? 0.7 : Math.sin(t) * 0.75 * amount;
  p.legL.rotation.x = air ? -0.5 : swing;
  p.legR.rotation.x = air ? 0.3 : -swing;
  p.armL.rotation.x = air ? -1.6 : -swing * 0.8;
  p.armR.rotation.x = air ? -1.6 : swing * 0.8;
}

function updateCamera(dt) {
  const talking = dialogue && dialogue.npc;
  cam.dist += ((talking ? 6.5 : race ? 9 : cam.targetDist) - cam.dist) * Math.min(1, dt * 4);
  const focus = tmp.set(player.x, player.y + 1.6, player.z);
  if (talking) {
    const n = viewById(talking.id);
    focus.lerp(new THREE.Vector3(talking.x, n.group.position.y + Math.min(2.2, n.height * 0.6), talking.z), 0.5);
  }
  cam.focus.lerp(focus, Math.min(1, dt * 8));
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const dirX = Math.sin(cam.yaw) * cp, dirZ = Math.cos(cam.yaw) * cp;
  let free = cam.dist;
  for (let d = 0.8; d <= cam.dist; d += 0.35) {
    if (cameraBlocked(cam.focus.x + dirX * d, cam.focus.y + sp * d, cam.focus.z + dirZ * d)) { free = Math.max(1.2, d - 0.5); break; }
  }
  cam.clip = free < cam.clip ? free : cam.clip + (free - cam.clip) * Math.min(1, dt * 2.5);
  let cx = cam.focus.x + dirX * cam.clip, cz = cam.focus.z + dirZ * cam.clip;
  let cy = cam.focus.y + sp * cam.clip;
  const minY = Math.max(heightAt(cx, cz), 0) + 0.9;
  if (cy < minY) cy = minY;
  camera.position.set(cx, cy, cz);
  camera.lookAt(cam.focus);
  gfx.follow(player.x, player.y, player.z);
}

const labelVec = new THREE.Vector3();
function updateNpcs(t, dt) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  for (const v of npcViews) {
    const d = Math.hypot(v.npc.x - player.x, v.npc.z - player.z);
    v.group.visible = d < 120;
    v.marker.visible = Boolean(v.markerSymbol) && d < 120;
    if (v.marker.visible) v.marker.position.y = v.group.position.y + v.height + 0.55 + (reduceMotion ? 0 : Math.sin(t * 3 + v.phase) * 0.12);
    if (v.npc.kind === "person" && d < 60) {
      const near = d < 7 || v.talking;
      const want = near ? Math.atan2(player.x - v.npc.x, player.z - v.npc.z) : v.baseYaw;
      let diff = want - v.group.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      v.group.rotation.y += diff * Math.min(1, dt * 4);
      const p = v.group.userData.parts;
      if (p && !reduceMotion) {
        const talk = v.talking ? Math.sin(t * 6 + v.phase) * 0.25 : 0;
        p.armR.rotation.x = -0.1 + Math.sin(t * 1.3 + v.phase) * 0.06 - Math.abs(talk);
        p.armL.rotation.x = -0.05 + Math.sin(t * 1.1 + v.phase) * 0.05;
        v.group.userData.torso.position.y = Math.sin(t * 1.6 + v.phase) * 0.015;
      }
    }
    const show = started && d < 22 && !dialogue && v.group.visible;
    if (show) {
      labelVec.set(v.npc.x, v.group.position.y + v.height + (v.markerSymbol ? 1.15 : 0.45), v.npc.z).project(camera);
      const on = labelVec.z < 1 && Math.abs(labelVec.x) < 1.1 && Math.abs(labelVec.y) < 1.1;
      v.label.hidden = !on;
      if (on) {
        v.label.style.transform = `translate(-50%, -100%) translate(${((labelVec.x + 1) / 2) * w}px, ${((1 - labelVec.y) / 2) * h}px)`;
        v.label.style.opacity = String(Math.min(1, (22 - d) / 6));
      }
    } else v.label.hidden = true;
  }
}

function updatePickups(t) {
  for (const p of pickupViews) {
    if (!p.group.visible) continue;
    p.group.userData.spin.rotation.y = t * 2 + p.phase;
    p.group.userData.spin.position.y = reduceMotion ? 0 : Math.sin(t * 2.4 + p.phase) * 0.12;
    if (Math.hypot(p.pickup.x - player.x, p.pickup.z - player.z) < 1.25 && Math.abs(groundAt(p.pickup.x, p.pickup.z) - player.y) < 2) {
      run(S.collectPickup(state, p.pickup.id));
    }
  }
}

let promptKey = "";
function updatePrompt() {
  const npc = !dialogue && !race && !busy && !anyPanelOpen() ? nearestNpc() : null;
  const key = npc ? npc.id : "";
  if (key === promptKey) return;
  promptKey = key;
  const el = $("prompt");
  if (!npc) { el.hidden = true; return; }
  const touchMode = document.body.classList.contains("touch-mode");
  el.innerHTML = `${touchMode ? "" : "<kbd>E</kbd>"}${npc.kind === "person" ? "Talk to" : "Inspect"} ${esc(npc.name)}`;
  el.hidden = false;
}

function updateWorld(t, dt) {
  world.water.userData.time.value = t;
  W.WIND.value = reduceMotion ? 0 : t;
  if (!reduceMotion) {
    world.lyre.lyre.rotation.y = t * 0.5;
    world.fire.fire.scale.y = 1.1 + Math.sin(t * 13) * 0.12 + Math.sin(t * 7.3) * 0.08;
    world.fire.light.intensity = 7 + Math.sin(t * 11) * 1.5;
    world.ships.forEach((s, i) => { s.position.y = Math.sin(t * 1.2 + i) * 0.12; s.rotation.z = Math.sin(t * 0.9 + i) * 0.03; });
    world.mist.material.opacity = 0.35 + Math.sin(t * 2) * 0.1;
  }
  const inside = Math.abs(player.x - PARTHENON.x) < PARTHENON.w / 2 + 1.5 && Math.abs(player.z - PARTHENON.z) < PARTHENON.d / 2 + 1.5;
  world.parthenon.roof.visible = !inside;
  const b = beaconTarget();
  beacon.visible = Boolean(b) && started;
  if (b) {
    beacon.position.set(b.x, groundAt(b.x, b.z), b.z);
    beacon.userData.ring.scale.setScalar(1 + (reduceMotion ? 0 : Math.sin(t * 3) * 0.15));
    const d = Math.hypot(b.x - player.x, b.z - player.z);
    beacon.children[0].material.opacity = Math.min(1, Math.max(0.15, (d - 3) / 15));
  }
  if (clickRing.material.opacity > 0) { clickRing.material.opacity = Math.max(0, clickRing.material.opacity - dt * 1.5); clickRing.scale.setScalar(clickRing.scale.x + dt * 1.2); }
  if (owl) {
    const tx = player.x - Math.cos(player.yaw) * 0.7, tz = player.z + Math.sin(player.yaw) * 0.7;
    owl.position.lerp(tmp.set(tx, player.y + 2.25 + Math.sin(t * 4) * 0.12, tz), Math.min(1, dt * 5));
    owl.rotation.y = player.yaw;
  }
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  gfx.resize(w, h);
  camera.aspect = w / h;
  camera.fov = w < h ? 68 : 55;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();

const clock = new THREE.Clock();
let elapsed = 0;
let miniTimer = 0;
function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  elapsed += dt;
  if (started) {
    updatePlayer(dt);
    updateRace(dt);
    checkRegion();
    updatePickups(elapsed);
    updatePrompt();
    miniTimer += dt;
    if (miniTimer > 0.1) { miniTimer = 0; drawMinimap(); }
  } else {
    cam.yaw = 0.9 + elapsed * 0.05;
    cam.targetDist = 30;
    cam.pitch = 0.5;
  }
  updateCamera(dt);
  updateNpcs(elapsed, dt);
  updateWorld(elapsed, dt);
  gfx.render();
  requestAnimationFrame(frame);
}

// ---------- start ----------
function beginGame(newState, isNew) {
  state = newState;
  const { x, z } = state.player;
  const safe = walkable(x, z) ? { x, z } : SPAWN;
  placePlayer(safe.x, safe.z);
  player.yaw = Math.PI;
  cam.yaw = 0;
  cam.targetDist = 11;
  cam.pitch = 0.42;
  cam.focus.set(player.x, player.y + 1.6, player.z);
  rebuildPlayer();
  closeDialogue();
  endRace();
  lastRegion = null;
  $("victoryScreen").hidden = true;
  started = true;
  $("startScreen").hidden = true;
  $("hud").hidden = false;
  $("side").hidden = false;
  const touchMode = window.matchMedia?.("(pointer: coarse)").matches;
  document.body.classList.toggle("touch-mode", Boolean(touchMode));
  $("touchControls").hidden = !touchMode;
  audio.init();
  audio.resume();
  setSound(state.settings.sound);
  audio.setMusic(state.settings.music);
  refreshAll();
  promptKey = "-";
  if (isNew) {
    setTimeout(() => toast("Follow the <b>golden beacon</b> to Clio, the Muse of History. Press <b>E</b> to talk.", "quest"), 900);
    saveNow();
  } else toast(`Welcome back! ${S.scrollCount(state)} of ${SCROLL_QUESTS.length} scrolls recovered.`, "quest");
}

function savedGame() {
  try { const raw = localStorage.getItem(S.SAVE_KEY); return raw ? S.loadState(raw) : null; } catch { return null; }
}

try {
  drawLand();
  reduceMotion = localStorage.getItem("greek-odyssey-motion") === "1" || (prefersReduced && localStorage.getItem("greek-odyssey-motion") !== "0");
  document.body.classList.toggle("reduce-motion", reduceMotion);
  const save = savedGame();
  if (save && (save.codex.length || Object.keys(save.quests).length)) {
    $("continueButton").hidden = false;
    $("continueButton").addEventListener("click", () => beginGame(savedGame() ?? S.createState(), false));
    $("newButton").textContent = "New journey";
  }
  $("newButton").addEventListener("click", () => {
    if (!$("continueButton").hidden && !confirm("Start a new journey? Your saved progress will be erased.")) return;
    localStorage.removeItem(S.SAVE_KEY);
    beginGame(S.createState(), true);
  });
  rebuildPlayer();
  refreshMarkers();
  $("loadingNote").textContent = "Ready.";
  document.documentElement.dataset.gameReady = "true";
  requestAnimationFrame(frame);
} catch (err) {
  console.error(err);
  $("startupError").hidden = false;
  $("startupError").textContent = `The game could not start: ${err.message}. Try a browser with WebGL enabled.`;
}

// Debug hook for automated browser checks.
window.greekOdyssey = {
  get state() { return state; },
  get player() { return { ...player }; },
  get playerModel() { return playerMesh; },
  get dialogue() { return dialogue ? { npc: dialogue.npc.id, node: dialogue.node } : null; },
  teleport(x, z) { placePlayer(x, z); },
  apply(effects) { run(S.applyEffects(state, effects)); },
  talk(id) { openDialogue(npcById(id)); },
};
