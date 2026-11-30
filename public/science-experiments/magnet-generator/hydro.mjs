import { induction } from "./induction.mjs";

export const HYDRO = Object.freeze({
  density: 1000, gravity: 9.81, head: 6, maxFlow: 0.003, efficiency: 0.7,
  inertia: 1.2, viscousDrag: 0.25, quadraticDrag: 0.035,
});

export class HydroTurbine {
  constructor() { this.reset(); }

  reset() {
    this.omega = this.angle = this.flow = this.waterPower = this.shaftPower = this.kinetic = 0;
  }

  setGate(gate) {
    if (!Number.isFinite(gate) || gate < 0 || gate > 1) throw new RangeError("Gate opening must be between zero and one.");
    this.flow = HYDRO.maxFlow * gate;
    this.waterPower = HYDRO.density * HYDRO.gravity * HYDRO.head * this.flow;
    this.shaftPower = this.waterPower * HYDRO.efficiency * this.omega / (this.omega + 2);
  }

  step(gate, dt, generator) {
    if (!Number.isFinite(dt) || dt <= 0 || dt > 1 / 60) throw new RangeError("Hydro time step must be positive and no greater than 1/60 s.");
    const before = induction({ ...generator, x: 0, velocity: 0, angle: this.angle, omega: this.omega });
    this.setGate(gate);
    // The soft denominator gives finite starting torque and leaves unused jet
    // energy in the outflow instead of treating a stalled turbine as a power source.
    const driveTorque = this.waterPower * HYDRO.efficiency / (this.omega + 2);
    const drag = HYDRO.viscousDrag * this.omega + HYDRO.quadraticDrag * this.omega ** 2;
    let omega = Math.max(0, this.omega + (driveTorque + before.torque - drag) / HYDRO.inertia * dt);
    if (gate === 0 && omega < 0.03) omega = 0;
    const averageOmega = (this.omega + omega) / 2;
    this.angle += averageOmega * dt;
    this.omega = omega;
    this.shaftPower = driveTorque * averageOmega;
    this.kinetic = 0.5 * HYDRO.inertia * omega ** 2;
    return induction({ ...generator, x: 0, velocity: 0, angle: this.angle, omega });
  }
}
