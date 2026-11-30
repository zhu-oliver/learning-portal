import test from "node:test";
import assert from "node:assert/strict";
import { Universe, TYPES, G, DT, MAX_BODIES, createExperiment, orbitGuide, forecast, subtract } from "../../../public/science-experiments/gravity-playground/gravity.mjs";

const length = v => Math.hypot(...v);
function run(u, years) {
  const events = [];
  for (let i = 0; i < Math.round(years / DT); i++) events.push(...u.step());
  return events;
}
const relativeError = (a, b) => Math.abs(a - b) / Math.max(Math.abs(a), 1e-20);

test("an inclined circular orbit closes and conserves energy and momentum over five periods", () => {
  const u = createExperiment("orbit"), a = u.bodies[0], b = u.bodies[1];
  const guide = orbitGuide(a, b), period = 2 * Math.PI * guide.distance / guide.circular;
  const initial = u.diagnostics(), initialPosition = subtract(b.position, a.position);
  assert.equal(run(u, period * 5).length, 0);
  assert.ok(length(subtract(subtract(b.position, a.position), initialPosition)) < 0.004);
  assert.ok(relativeError(initial.energy, u.diagnostics().energy) < 1e-6);
  assert.ok(length(u.diagnostics().momentum) < 1e-16);
});

test("slower tangential motion makes a bound ellipse; an above-escape launch leaves", () => {
  const ellipse = createExperiment("ellipse"), escape = createExperiment("escape");
  let minimum = Infinity, maximum = 0;
  for (let i = 0; i < 14400; i++) {
    ellipse.step();
    const r = length(subtract(ellipse.bodies[1].position, ellipse.bodies[0].position));
    minimum = Math.min(minimum, r); maximum = Math.max(maximum, r);
    escape.step();
  }
  assert.ok(maximum / minimum > 3);
  const guide = orbitGuide(escape.bodies[0], escape.bodies[1]);
  assert.ok(guide.distance > 10 && guide.specificEnergy > 0);
});

test("binary stars orbit their common centre of mass, with the heavier star closer", () => {
  const u = createExperiment("binary"), initial = u.diagnostics();
  const start = [...u.bodies[0].position];
  run(u, 1);
  assert.ok(length(subtract(start, u.bodies[0].position)) > 0.1);
  assert.ok(length(u.bodies[0].position) < length(u.bodies[1].position));
  assert.ok(length(u.diagnostics().center) < 1e-12);
  assert.ok(relativeError(initial.energy, u.diagnostics().energy) < 1e-6);
});

test("figure-eight initial conditions remain finite and non-colliding", () => {
  const u = createExperiment("three"), start = u.diagnostics();
  assert.equal(run(u, 3).length, 0);
  assert.equal(u.bodies.length, 3);
  assert.ok(relativeError(start.energy, u.diagnostics().energy) < 0.0001);
  assert.ok(length(u.diagnostics().center) < 1e-12);
});

test("the gravity-assist probe gains outbound speed without creating system energy", () => {
  const u = createExperiment("assist"), initial = u.diagnostics();
  const probe = u.bodies.find(b => b.id === "probe"), incoming = length(probe.velocity);
  let outbound = false;
  for (let i = 0; i < 9600; i++) {
    assert.equal(u.step().length, 0);
    if (probe.position[0] > 0 && length(probe.position) > 4.5) { outbound = true; break; }
  }
  assert.ok(outbound);
  assert.ok(length(probe.velocity) > incoming * 1.3);
  assert.ok(relativeError(initial.energy, u.diagnostics().energy) < 0.0001);
});

test("contact merges conserve mass, linear momentum and volume, including coincident bodies", () => {
  const u = new Universe([
    { ...TYPES.star, id: "a", name: "A", mass: 2, position: [0, 0, 0], velocity: [1, 0, 0] },
    { ...TYPES.star, id: "b", name: "B", mass: 1, position: [0, 0, 0], velocity: [-1, 2, 0] },
  ]);
  const before = u.diagnostics(), events = u.step();
  assert.equal(events.length, 1); assert.equal(u.bodies.length, 1);
  assert.equal(u.bodies[0].id, "a"); assert.equal(u.bodies[0].mass, 3);
  assert.ok(Math.abs(u.bodies[0].radius ** 3 - 2 * TYPES.star.radius ** 3) < 1e-12);
  assert.deepEqual(u.diagnostics().momentum, before.momentum);
  assert.ok(u.bodies[0].velocity.every(Number.isFinite));
});

test("a genuinely vertical separation attracts vertically rather than colliding in projection", () => {
  const u = new Universe([
    { ...TYPES.rocky, id: "a", name: "A", position: [0, 1, 0], velocity: [0, 0, 0] },
    { ...TYPES.rocky, id: "b", name: "B", position: [0, -1, 0], velocity: [0, 0, 0] },
  ]);
  u.step();
  assert.ok(u.bodies[0].velocity[1] < 0 && u.bodies[1].velocity[1] > 0);
  assert.equal(u.bodies.length, 2);
});

test("a launch forecast predicts motion without altering the live universe and flags contact", () => {
  const u = createExperiment("free"), before = JSON.stringify(u);
  const launched = { ...TYPES.rocky, id: "new", name: "New", position: [1, 0, 0], velocity: [0, 0, Math.sqrt(G)] };
  const path = forecast(u, launched);
  assert.equal(JSON.stringify(u), before);
  assert.ok(path.points.length > 50 && !path.collision);
  const copy = new Universe(u.bodies); copy.add(launched); run(copy, 0.6);
  assert.ok(length(subtract(path.points.at(-1), copy.bodies[1].position)) < 0.001);
  assert.equal(forecast(u, { ...launched, position: [0, 0, 0] }).collision, true);
});

test("invalid inputs and capacity limits are explicit errors", () => {
  const sample = { ...TYPES.rocky, id: "a", name: "A", position: [0, 0, 0], velocity: [0, 0, 0] };
  assert.throws(() => new Universe([{ ...sample, mass: NaN }]), /mass/);
  assert.throws(() => new Universe([{ ...sample, position: [0, 0] }]), /three-dimensional/);
  const u = new Universe([sample]);
  assert.throws(() => u.step(1), /time step/);
  assert.throws(() => u.setGravity(Infinity), /multiplier/);
  assert.throws(() => u.remove("a"), /at least one/);
  assert.throws(() => u.add(sample), /unique/);
  for (let i = 1; i < MAX_BODIES; i++) u.add({ ...sample, id: `body-${i}`, position: [i, 0, 0] });
  assert.throws(() => u.add({ ...sample, id: "extra" }), /at most/);
});
