import test from "node:test";
import assert from "node:assert/strict";
import { WaveTank, barrierSegments } from "../../../public/science-experiments/wave-pool/waves.mjs";

const tank = () => new WaveTank({ nx: 121, nz: 81 });
function run(sim, seconds) {
  for (let i = 0; i < Math.round(seconds / sim.dt); i++) sim.step();
}

test("a ripple propagates at the selected wave speed and remains finite", () => {
  const sim = tank();
  sim.impulse(-4, 0);
  let arrival;
  for (let i = 0; i < 720; i++) {
    sim.step();
    if (arrival === undefined && Math.abs(sim.sample(0, 0)) > 0.001) arrival = sim.time;
  }
  assert.ok(Math.abs(arrival - 4 / sim.speed) < 0.4, `Arrival: ${arrival}`);
  assert.ok(sim.current.every(v => Number.isFinite(v) && Math.abs(v) < 1));
});

test("opposite-phase sources cancel at their equidistant centre, unlike in-phase sources", () => {
  const rms = phase => {
    const sim = tank();
    sim.setSources([{ x: -5, z: -2.4 }, { x: -5, z: 2.4, phase }]);
    let sum = 0, nearby = 0, count = 0;
    for (let i = 0; i < 1200; i++) {
      sim.step();
      if (i > 960) { sum += sim.sample(5, 0) ** 2; nearby += sim.sample(5, 1.8) ** 2; count++; }
    }
    return { centre: Math.sqrt(sum / count), nearby: Math.sqrt(nearby / count) };
  };
  const constructive = rms(0), destructive = rms(Math.PI);
  assert.ok(constructive.centre > 0.01, JSON.stringify(constructive));
  assert.ok(destructive.centre < constructive.centre * 0.02, JSON.stringify(destructive));
  assert.ok(destructive.nearby > 0.01, "Cancellation must not mean the entire pool is silent.");
});

test("a solid barrier blocks waves while a single slit transmits and diffracts them", () => {
  const energy = kind => {
    const sim = tank();
    sim.setBarrier(kind);
    sim.setSources([{ x: -5, z: 0 }]);
    let sum = 0, offAxis = 0;
    for (let i = 0; i < 1200; i++) {
      sim.step();
      if (i > 960) { sum += sim.sample(4, 0) ** 2; offAxis += sim.sample(4, 3) ** 2; }
    }
    return { sum, offAxis };
  };
  const wall = energy("solid"), slit = energy("single");
  assert.equal(wall.sum, 0); assert.equal(wall.offAxis, 0);
  assert.ok(slit.sum > 0.001);
  assert.ok(slit.offAxis > 0.0001, JSON.stringify(slit));
  assert.equal(barrierSegments("double").length, 3);
});

test("clearing removes old waves without removing the apparatus", () => {
  const sim = tank();
  sim.setBarrier("double");
  sim.setSources([{ x: -5, z: 0 }]);
  run(sim, 2);
  assert.ok(sim.current.some(v => v !== 0));
  sim.clear();
  assert.equal(sim.time, 0);
  assert.ok(sim.current.every(v => v === 0) && sim.previous.every(v => v === 0));
  assert.ok(sim.mask.some(v => v === 1));
  assert.equal(sim.sources.length, 1);
});

test("unstable timing and invalid apparatus settings are rejected", () => {
  assert.throws(() => new WaveTank({ dt: 1 }), /stability/);
  const sim = tank();
  assert.throws(() => sim.setDrive(NaN, 0.2), /Drive/);
  assert.throws(() => sim.setSources([{ x: Infinity, z: 0 }]), /inside/);
  assert.throws(() => barrierSegments("double", 2, 1), /separate/);
  sim.setBarrier("solid");
  assert.throws(() => sim.setSources([{ x: 0, z: 0 }]), /barrier/);
  assert.throws(() => sim.setSources([{ x: 0.2, z: 0 }]), /paddle/);
});
