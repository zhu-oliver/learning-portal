import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const start = html.indexOf('// ===== Physics, materials and levels');
const end = html.indexOf('// ===== Bridge members, vehicles, effects, camera');
assert.ok(start >= 0 && end > start, 'The headless physics section must be present');
const { LEVELS, MATS, createSim, stepSim, designCost } = vm.runInNewContext(
  html.slice(start, end) + '\n({ LEVELS, MATS, createSim, stepSim, designCost })'
);

for (const level of LEVELS.slice(9)) {
  test(`${level.name}: buildable reference stays within budget and survives the drive`, () => {
    const edges = new Set();
    const reachable = new Set(level.anchors.map(([x, y]) => `${x},${y}`));
    for (const [x1, y1, x2, y2, type] of level.solution) {
      assert.ok(level.mats.includes(type), `Unavailable material: ${type}`);
      assert.ok(Math.hypot(x2 - x1, y2 - y1) > 0 &&
        Math.hypot(x2 - x1, y2 - y1) <= MATS[type].maxLen + 1e-6, 'Member length');
      assert.ok([x1, x2].every(x => x >= 0 && x <= level.span) &&
        [y1, y2].every(y => y >= level.minY && y <= level.maxY), 'Member bounds');
      const key = [`${x1},${y1}`, `${x2},${y2}`].sort().join('|');
      assert.ok(!edges.has(key), `Duplicate member: ${key}`);
      edges.add(key);
    }
    let size;
    do {
      size = reachable.size;
      for (const [x1, y1, x2, y2] of level.solution) {
        const a = `${x1},${y1}`, b = `${x2},${y2}`;
        if (reachable.has(a) || reachable.has(b)) { reachable.add(a); reachable.add(b); }
      }
    } while (size !== reachable.size);
    for (const [x1, y1, x2, y2] of level.solution) {
      assert.ok(reachable.has(`${x1},${y1}`) && reachable.has(`${x2},${y2}`), 'Disconnected member');
    }
    assert.ok(designCost(level.solution) <= level.budget, 'Reference exceeds the level budget');
    const sim = createSim(level, level.solution);
    while (sim.state === 'running') stepSim(sim, 1 / 60);
    assert.equal(sim.state, 'won', 'Reference must get the vehicle across');
    assert.equal(sim.cons.filter(member => member.broken).length, 0, 'Reference should not lose pieces');
    const unsupported = createSim(level, level.solution.filter(member => member[4] === 'road'));
    while (unsupported.state === 'running') stepSim(unsupported, 1 / 60);
    assert.notEqual(unsupported.state, 'won', 'Road alone should not solve an advanced level');
  });
}
