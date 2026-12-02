import test from "node:test";
import assert from "node:assert/strict";
import { NPCS, PICKUPS, REGIONS, TRAVEL, RACE } from "../../../public/adventures/greek-odyssey/content.mjs";
import { blocked, CRETE_DOCK, groundAt, heightAt, moveWithCollisions, MYCENAE, PARTHENON, regionAt, SPAWN, walkable } from "../../../public/adventures/greek-odyssey/layout.mjs";

const STEP = 0.75;
function flood(start, gateOpen) {
  const key = (i, j) => `${i},${j}`;
  const seen = new Set();
  const free = (x, z) => walkable(x, z) && !blocked(x, z, gateOpen);
  const i0 = Math.round(start.x / STEP), j0 = Math.round(start.z / STEP);
  assert.ok(free(i0 * STEP, j0 * STEP), `start ${start.x},${start.z} is free`);
  const queue = [[i0, j0]];
  seen.add(key(i0, j0));
  while (queue.length) {
    const [i, j] = queue.pop();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj, k = key(ni, nj);
      if (seen.has(k) || !free(ni * STEP, nj * STEP)) continue;
      seen.add(k);
      queue.push([ni, nj]);
    }
  }
  return { near: (x, z, range) => [...seen].some(k => { const [i, j] = k.split(",").map(Number); return Math.hypot(i * STEP - x, j * STEP - z) <= range; }) };
}

const bronzeRegion = (x, z) => REGIONS.some(r => r.bronzeAge && Math.hypot(r.x - x, r.z - z) < r.r + 2);

test("every person, object and pickup sits on dry land", () => {
  for (const n of NPCS) assert.ok(heightAt(n.x, n.z) > 0.15 || walkable(n.x, n.z), `${n.id} is on land`);
  for (const p of PICKUPS) {
    assert.ok(walkable(p.x, p.z), `${p.id} is on land`);
    assert.equal(blocked(p.x, p.z, true, 0), false, `${p.id} is not inside a wall`);
  }
  assert.ok(walkable(TRAVEL.crete.x, TRAVEL.crete.z) && walkable(TRAVEL.harbor.x, TRAVEL.harbor.z));
  assert.ok(walkable(RACE.start.x, RACE.start.z) && walkable(RACE.turn.x, RACE.turn.z));
});

test("the mainland, Mycenae and Crete are reachable on foot once open", () => {
  const mainland = flood(SPAWN, true);
  const crete = flood(CRETE_DOCK, true);
  for (const n of NPCS) {
    const area = n.region === "crete" ? crete : mainland;
    assert.ok(area.near(n.x, n.z, 2.6), `${n.id} can be reached within talking range`);
  }
  for (const p of PICKUPS) {
    const area = p.z > 74 ? crete : mainland;
    assert.ok(area.near(p.x, p.z, 1.3), `${p.id} can be picked up`);
  }
  assert.ok(mainland.near(RACE.turn.x, RACE.turn.z, 2), "the stadion turning post is reachable");
  assert.equal(mainland.near(CRETE_DOCK.x, CRETE_DOCK.z, 3), false, "Crete needs the ship");
});

test("the Lion Gate blocks Mycenae until the Bronze Age opens", () => {
  const locked = flood(SPAWN, false);
  const inside = NPCS.filter(n => n.region === "mycenae" && n.id !== "lion_gate");
  for (const n of inside) assert.equal(locked.near(n.x, n.z, 2.6), false, `${n.id} is behind the gate`);
  assert.ok(locked.near(NPCS.find(n => n.id === "lion_gate").x, NPCS.find(n => n.id === "lion_gate").z, 2.6), "the gate sign is outside");
  assert.ok(bronzeRegion(MYCENAE.x, MYCENAE.z));
});

test("movement slides along walls and never enters the sea", () => {
  let shore = { x: 0, z: 56 };
  for (let i = 0; i < 400; i++) shore = moveWithCollisions(shore.x, shore.z, 0, 0.1, true);
  assert.ok(shore.z < 70.5 && shore.z > 69, `walking north stops at the end of the pier (${shore.z})`);
  let beach = { x: 30, z: 50 };
  for (let i = 0; i < 400; i++) beach = moveWithCollisions(beach.x, beach.z, 0, 0.1, true);
  assert.ok(heightAt(beach.x, beach.z) > 0.15, "walking into the sea stops at the shore");
  const wall = moveWithCollisions(PARTHENON.x + PARTHENON.w / 2 + 2, PARTHENON.z - PARTHENON.d / 2, -1, 0, true);
  assert.ok(Number.isFinite(wall.x) && Number.isFinite(wall.z));
  assert.ok(groundAt(PARTHENON.x, PARTHENON.z) > heightAt(PARTHENON.x, PARTHENON.z), "the temple floor is raised");
  assert.equal(regionAt(0, -72).id, "acropolis");
  assert.equal(regionAt(0, 104).id, "crete");
});
