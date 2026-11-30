import test from "node:test";
import assert from "node:assert/strict";
import { HydroTurbine, HYDRO } from "../../../public/science-experiments/magnet-generator/hydro.mjs";
import { PowerWindow } from "../../../public/science-experiments/magnet-generator/induction.mjs";

const generator = { turns: 120, field: 0.06, polarity: 1, closed: true, load: "town" };
const dt = 1 / 120;
function run(turbine, gate, seconds, setup = generator) {
  let reading;
  for (let i = 0; i < Math.round(seconds / dt); i++) reading = turbine.step(gate, dt, setup);
  return reading;
}

test("closed hydro gates cannot start the magnet or generate power", () => {
  const turbine = new HydroTurbine();
  const reading = run(turbine, 0, 5);
  assert.equal(turbine.omega, 0); assert.equal(turbine.angle, 0);
  assert.equal(turbine.flow, 0); assert.equal(turbine.waterPower, 0);
  assert.equal(reading.emf, 0); assert.equal(reading.loadPower, 0);
});

test("opening gates supplies the expected flow and accelerates a power-producing generator", () => {
  const turbine = new HydroTurbine(), power = new PowerWindow();
  for (let i = 0; i < 1800; i++) {
    const reading = turbine.step(1, dt, generator);
    power.push(reading.loadPower, dt);
    assert.ok(turbine.shaftPower <= HYDRO.efficiency * turbine.waterPower + 1e-9);
    assert.ok(Number.isFinite(turbine.omega) && turbine.omega >= 0);
  }
  assert.equal(turbine.flow, 0.003);
  assert.ok(Math.abs(turbine.waterPower - 176.58) < 1e-9);
  assert.ok(turbine.omega > 5);
  assert.ok(power.average > 12, `Delivered ${power.average} W`);
});

test("partial opening reduces water flow and steady generator speed", () => {
  const low = new HydroTurbine(), high = new HydroTurbine();
  run(low, 0.2, 20); run(high, 1, 20);
  assert.ok(Math.abs(low.flow * 5 - high.flow) < 1e-12);
  assert.ok(low.omega < high.omega * 0.8);
});

test("gate changes update hydraulic input without advancing a paused rotor", () => {
  const turbine = new HydroTurbine();
  run(turbine, 1, 5);
  const angle = turbine.angle, energy = turbine.kinetic;
  turbine.setGate(0);
  assert.equal(turbine.flow, 0); assert.equal(turbine.shaftPower, 0);
  assert.equal(turbine.angle, angle); assert.equal(turbine.kinetic, energy);
});

test("closing gates stops the water immediately, then stored rotation coasts down to rest", () => {
  const turbine = new HydroTurbine();
  run(turbine, 1, 10);
  const spinning = turbine.omega;
  const initial = turbine.step(0, dt, generator);
  assert.equal(turbine.flow, 0); assert.equal(turbine.waterPower, 0); assert.equal(turbine.shaftPower, 0);
  assert.ok(turbine.omega > 0 && turbine.omega < spinning);
  assert.ok(initial.loadPower > 0);
  let lastEnergy = turbine.kinetic;
  for (let i = 0; i < 3600; i++) {
    turbine.step(0, dt, generator);
    assert.ok(turbine.kinetic <= lastEnergy + 1e-9);
    lastEnergy = turbine.kinetic;
  }
  assert.equal(turbine.omega, 0); assert.equal(turbine.kinetic, 0);
});

test("electrical loading brakes the rotor; an open circuit supplies no electrical power", () => {
  const loaded = new HydroTurbine(), open = new HydroTurbine();
  run(loaded, 1, 10); run(open, 1, 10);
  run(loaded, 0, 3);
  const reading = run(open, 0, 3, { ...generator, closed: false });
  assert.ok(loaded.omega < open.omega);
  assert.equal(reading.current, 0); assert.equal(reading.loadPower, 0);
});

test("invalid hydro inputs are rejected without advancing the rotor", () => {
  const turbine = new HydroTurbine();
  assert.throws(() => turbine.step(NaN, dt, generator), /Gate/);
  assert.throws(() => turbine.step(1.1, dt, generator), /Gate/);
  assert.throws(() => turbine.step(1, 0.5, generator), /time step/);
  assert.throws(() => turbine.step(1, dt, { ...generator, field: NaN }), /field/);
  assert.equal(turbine.angle, 0);
});
