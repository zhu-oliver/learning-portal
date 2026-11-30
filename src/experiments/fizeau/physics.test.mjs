import test from "node:test";
import assert from "node:assert/strict";
import { C, experiment, extinctionRPM, inferredSpeed, packetAt } from "../../../public/science-experiments/fizeau/physics.mjs";

const setup = { teeth: 720, distance: 8633, rpm: 0 };
const near = (a, b, tolerance = 1e-8) => assert.ok(Math.abs(a - b) < tolerance, `${a} should equal ${b}`);

test("the wheel transmits at rest, extinguishes at half a pitch, and reopens at a full pitch", () => {
  const first = extinctionRPM(720, 8633);
  near(first, 723.4653316730376, 0.000001);
  for (const [multiple, brightness] of [[0, 1], [0.5, 0.5], [1, 0], [1.5, 0.5], [2, 1], [3, 0], [4, 1]]) {
    near(experiment({ ...setup, rpm: first * multiple }).brightness, brightness);
  }
  near(experiment(setup).roundTrip, 2 * 8633 / C);
  assert.equal(experiment(setup).gapTime, Infinity);
});

test("all extinction orders recover c rather than mistaking a later minimum for the first", () => {
  for (const teeth of [8, 72, 720, 1440]) {
    for (const distance of [100, 8633, 30_000]) {
      for (const order of [1, 2, 3]) {
        const rpm = extinctionRPM(teeth, distance, order);
        const result = experiment({ teeth, distance, rpm });
        near(result.brightness, 0);
        assert.equal(result.order, order);
        near(inferredSpeed({ teeth, distance, rpm }, order), C, 0.00001);
        assert.equal(result.nearMinimum, true);
      }
    }
  }
});

test("doubling teeth or distance halves the first extinction RPM; RPM converts to rev/s", () => {
  near(extinctionRPM(1440, 8633), extinctionRPM(720, 8633) / 2);
  near(extinctionRPM(720, 17266), extinctionRPM(720, 8633) / 2);
  near(experiment({ ...setup, rpm: 756 }).frequency, 12.6);
  near(inferredSpeed({ ...setup, rpm: 756 }), 313_274_304);
  assert.ok(experiment({ ...setup, rpm: 756 }).brightness > 0.04);
});

test("return packet and rotating wheel share the same physical time", () => {
  const s = { ...setup, rpm: extinctionRPM(720, 8633) };
  near(packetAt(s, 0).rotation, 0);
  near(packetAt(s, 0.5).position, 1);
  assert.equal(packetAt(s, 0.5).leg, "return");
  near(packetAt(s, 1).position, 0);
  near(packetAt(s, 1).rotation, Math.PI / 720);
  assert.equal(packetAt(s, 1).returnPassed, false);
  assert.equal(packetAt({ ...s, rpm: s.rpm * 2 }, 1).returnPassed, true);
  assert.equal(packetAt({ ...s, rpm: 0 }, 1).returnPassed, true);
});

test("detector transmission agrees with overlap of equal-width teeth and gaps", () => {
  const samples = 10_000;
  for (const ratio of [0.13, 0.4, 0.7, 1, 1.24, 1.9, 2, 2.71, 3.2]) {
    const s = { ...setup, rpm: extinctionRPM(720, 8633) * ratio };
    const shift = experiment(s).pitchShift;
    let open = 0;
    for (let i = 0; i < samples; i++) {
      const start = -0.25 + (i + 0.5) / samples * 0.5;
      const phase = ((start + shift) % 1 + 1) % 1;
      if (Math.min(phase, 1 - phase) < 0.25) open++;
    }
    near(experiment(s).brightness, open / samples, 0.0003);
  }
});

test("invalid inputs do not produce plausible-looking measurements", () => {
  for (const bad of [{ teeth: 0 }, { teeth: 8.5 }, { distance: 0 }, { distance: NaN }, { rpm: -1 }, { rpm: Infinity }]) {
    assert.throws(() => experiment({ ...setup, ...bad }), RangeError);
  }
  assert.throws(() => inferredSpeed(setup, 0), RangeError);
  assert.throws(() => extinctionRPM(720, 8633, 1.5), RangeError);
  assert.throws(() => packetAt(setup, 1.01), RangeError);
});
