import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { experiment, extinctionRPM, packetAt } from "../../../public/science-experiments/fizeau/physics.mjs";

const source = readFileSync(new URL("../../../public/science-experiments/fizeau/lab.js", import.meta.url), "utf8");
const start = source.indexOf("\nfunction frame(now) {");
const end = source.indexOf("\ntry {", start);
assert.ok(start >= 0 && end > start, "Animation frame must be available for headless playback tests.");

function playback(rate, overrides = {}) {
  const context = {
    requestAnimationFrame() {},
    document: { hidden: false },
    $: () => ({ hidden: true, checked: true }),
    guide: null, playing: true, last: 0, progress: 0.2, hold: 0,
    replaySpeed: rate, duration: 4, lightMode: "packet", continuousRotation: 0,
    reading: { angle: 0.6 },
    animatePacket() {}, updateCamera() {}, updateLabels() {},
    renderer: { render() {} }, scene: {}, camera: {},
    ...overrides,
  };
  runInNewContext(source.slice(start, end), context);
  return context;
}

for (const rate of [0.25, 0.5, 1, 2, 4]) {
  test(`${rate}x advances the replay at the selected rate`, () => {
    const state = playback(rate);
    for (let i = 1; i <= 32; i++) state.frame(i * 16);
    assert.ok(Math.abs(state.progress - (0.2 + 0.512 * rate / 4)) < 1e-10);
  });
}

test("changing speed while paused preserves the packet and loop hold", () => {
  const state = playback(1, { playing: false, hold: 0.4 });
  state.replaySpeed = 4;
  state.frame(16);
  assert.equal(state.progress, 0.2);
  assert.equal(state.hold, 0.4);
});

test("loop hold uses replay speed and restarts the packet at the wheel", () => {
  const slow = playback(0.25, { progress: 1, hold: 1.28 });
  slow.frame(16);
  assert.equal(slow.progress, 1);
  const fast = playback(4, { progress: 1, hold: 1.28 });
  fast.frame(16);
  assert.equal(fast.progress, 0);
  assert.equal(fast.hold, 0);
});

test("continuous mode rotates beyond a packet round trip without a loop hold", () => {
  const state = playback(2, { lightMode: "continuous", progress: 1, hold: 1.28 });
  for (let i = 1; i <= 320; i++) state.frame(i * 16);
  assert.ok(Math.abs(state.continuousRotation - 0.6 * 5.12 * 2 / 4) < 1e-10);
  assert.equal(state.progress, 1);
  assert.equal(state.hold, 1.28);
});

test("continuous rotation wraps smoothly and respects pause and zero RPM", () => {
  const state = playback(4, { lightMode: "continuous", continuousRotation: 2 * Math.PI - 0.001 });
  state.frame(16);
  assert.ok(Math.abs(state.continuousRotation - 0.0086) < 1e-10);
  state.playing = false;
  const paused = state.continuousRotation;
  state.frame(32);
  assert.equal(state.continuousRotation, paused);
  state.playing = true;
  state.reading.angle = 0;
  state.frame(48);
  assert.equal(state.continuousRotation, paused);
});

test("continuous rendering hides the packet and preserves detector transmission", () => {
  const mesh = () => ({
    visible: true,
    rotation: { z: 0 },
    position: { set() {}, copy() {} },
    scale: { setScalar() {} },
    color: { setHex() {} },
    material: { color: { setHex() {} } },
  });
  const setup = { teeth: 720, distance: 8633, rpm: 0 };
  const elements = { timeRange: {}, packetState: {} };
  const context = {
    lightMode: "continuous", continuousRotation: 0.3, setup, progress: 0.2,
    reading: experiment(setup), packetAt, wheelX: -3.2, mirrorX: 8, beamY: 3.04,
    $: id => elements[id], drawRim() {},
  };
  for (const name of ["wheelRotor", "packet", "packetHalo", "pulseLight", "sourceBeam",
    "outwardBeam", "returnBeam", "returnAfterWheel", "receiverBeam", "detectorGlow",
    "detectorBack", "detectorBackGlow", "detectorBackLight"]) context[name] = mesh();
  const animationStart = source.indexOf("\nfunction animatePacket() {");
  const animationEnd = source.indexOf("\nlet last =", animationStart);
  assert.ok(animationStart >= 0 && animationEnd > animationStart);
  runInNewContext(source.slice(animationStart, animationEnd), context);
  const first = extinctionRPM(setup.teeth, setup.distance);
  for (const [rpm, brightness] of [[0, 1], [first / 2, 0.5], [first, 0]]) {
    setup.rpm = rpm;
    context.reading = experiment(setup);
    context.animatePacket();
    assert.equal(context.packet.visible, false);
    assert.equal(context.packetHalo.visible, false);
    assert.equal(context.pulseLight.visible, false);
    assert.ok(context.outwardBeam.material.opacity > 0);
    assert.ok(context.returnBeam.material.opacity > 0);
    assert.ok(Math.abs(context.detectorBack.material.emissiveIntensity - 2.5 * brightness) < 1e-10);
    assert.ok(Math.abs(context.receiverBeam.material.opacity - 0.4 * brightness) < 1e-10);
  }
  context.lightMode = "packet";
  context.animatePacket();
  assert.equal(context.packet.visible, true);
  assert.equal(context.packetHalo.visible, true);
  assert.equal(context.pulseLight.visible, true);
});
