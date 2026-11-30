import test from "node:test";
import assert from "node:assert/strict";
import { induction, AREA, FIELD_LENGTH, TAU, PowerWindow } from "../../../public/science-experiments/magnet-generator/induction.mjs";

const setup = { turns: 100, field: 0.06, x: -0.5, velocity: 1 };
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`);

test("a stationary magnet produces flux but no EMF, current or power", () => {
  const value = induction({ ...setup, velocity: 0 });
  assert.ok(value.linkage > 0);
  close(value.emf, 0); close(value.current, 0); close(value.loadPower, 0);
});

test("Faraday voltage matches the numerical derivative of flux linkage", () => {
  const h = 1e-6;
  const value = induction({ ...setup, angle: 0.4, omega: 2 });
  const before = induction({ ...setup, x: setup.x - h, angle: 0.4 - 2 * h });
  const after = induction({ ...setup, x: setup.x + h, angle: 0.4 + 2 * h });
  assert.ok(Math.abs(value.emf + (after.linkage - before.linkage) / (2 * h)) < 1e-6);
  close(induction({ ...setup, x: 0, velocity: 0 }).linkage, setup.turns * setup.field * AREA);
  close(induction({ ...setup, x: FIELD_LENGTH }).linkage, setup.turns * setup.field * AREA / 2 ** 1.5);
});

test("reversing motion or magnet polarity reverses current, not delivered power", () => {
  const forward = induction(setup);
  for (const change of [{ velocity: -1 }, { polarity: -1 }]) {
    const reverse = induction({ ...setup, ...change });
    close(reverse.emf, -forward.emf); close(reverse.current, -forward.current);
    close(reverse.loadPower, forward.loadPower);
  }
  close(induction({ ...setup, velocity: 2 }).emf, forward.emf * 2);
});

test("more turns increase voltage but also increase winding resistance", () => {
  const a = induction(setup), b = induction({ ...setup, turns: 200 });
  close(b.emf, a.emf * 2);
  close(b.coilResistance, a.coilResistance * 2);
  assert.ok(Math.abs(b.current) > Math.abs(a.current) && Math.abs(b.current) < Math.abs(a.current) * 2);
});

test("an open circuit still has EMF but supplies no current or power", () => {
  const open = induction({ ...setup, closed: false });
  assert.ok(Math.abs(open.emf) > 1);
  close(open.current, 0); close(open.loadPower, 0); close(open.mechanicalPower, 0);
});

test("a rotating magnet generates AC and obeys the predicted RMS power", () => {
  const omega = TAU, count = 1200;
  let power = 0, voltageSquare = 0;
  for (let i = 0; i < count; i++) {
    const value = induction({ ...setup, x: 0, velocity: 0, angle: i / count * TAU, omega });
    power += value.loadPower / count; voltageSquare += value.emf ** 2 / count;
  }
  const peak = setup.turns * setup.field * AREA * omega;
  close(voltageSquare, peak ** 2 / 2);
  close(power, peak ** 2 / 2 / (24 + 2.5) ** 2 * 24);
  const a = induction({ ...setup, x: 0, velocity: 0, angle: Math.PI / 2, omega });
  const b = induction({ ...setup, x: 0, velocity: 0, angle: Math.PI * 1.5, omega });
  close(a.emf, -b.emf);
});

test("Lenz reaction opposes motion and mechanical power balances load plus copper loss", () => {
  for (const parameters of [setup, { ...setup, velocity: -1 }, { ...setup, x: 0, velocity: 0, angle: 1, omega: 4 }]) {
    const value = induction(parameters);
    close(value.mechanicalPower, value.loadPower + value.copperLoss);
    close(value.force * (parameters.velocity ?? 0) + value.torque * (parameters.omega ?? 0), -value.mechanicalPower);
    assert.ok(value.mechanicalPower >= 0);
  }
});

test("town challenge needs a full averaging window and three seconds of live power", () => {
  const window = new PowerWindow();
  const dt = 1 / 120;
  for (let i = 0; i < 597; i++) window.push(15, dt, true);
  assert.equal(window.won, false);
  for (let i = 0; i < 3; i++) window.push(15, dt, true);
  assert.equal(window.won, true);
  window.clear();
  for (let i = 0; i < 1200; i++) window.push(11.9, dt, true);
  assert.equal(window.won, false);
  for (let i = 0; i < 1200; i++) window.push(20, dt, false);
  assert.equal(window.won, false);
  window.clear(); close(window.average, 0);
});

test("the power average uses the complete two-second window, with initial stillness as zero", () => {
  const window = new PowerWindow();
  window.push(240, 1 / 120);
  close(window.average, 1);
  for (let i = 1; i < 240; i++) window.push(0, 1 / 120);
  close(window.average, 1);
  window.push(0, 1 / 120);
  close(window.average, 0);
});

test("the starting town generator is insufficient and a practical control adjustment wins", () => {
  const generate = (turns, rpm) => {
    const window = new PowerWindow(), dt = 1 / 120, omega = rpm / 60 * TAU;
    for (let i = 1; i <= 1200; i++) {
      const value = induction({ ...setup, turns, x: 0, velocity: 0, angle: i * dt * omega, omega, load: "town" });
      window.push(value.loadPower, dt, true);
    }
    return window;
  };
  const starting = generate(60, 30), upgraded = generate(120, 60);
  assert.ok(starting.average < 12); assert.equal(starting.won, false);
  assert.ok(upgraded.average > 12); assert.equal(upgraded.won, true);
});

test("invalid settings never produce plausible readings", () => {
  assert.throws(() => induction({ ...setup, field: NaN }), /field/);
  assert.throws(() => induction({ ...setup, turns: 0 }), /turns/);
  assert.throws(() => induction({ ...setup, velocity: Infinity }), /finite/);
  assert.throws(() => induction({ ...setup, load: "missing" }), /Invalid/);
  assert.throws(() => new PowerWindow(0), /window/);
});
