export const TAU = 2 * Math.PI;
export const AREA = Math.PI * 0.45 ** 2;
export const FIELD_LENGTH = 0.65;
export const LOADS = Object.freeze({
  lamp: Object.freeze({ resistance: 24, ratedPower: 6 }),
  town: Object.freeze({ resistance: 12, ratedPower: 12 }),
});

export function induction({
  turns, field, polarity = 1, x = 0, velocity = 0, angle = 0, omega = 0, closed = true, load = "lamp",
}) {
  if (!Number.isInteger(turns) || turns < 20 || turns > 400) throw new RangeError("Choose 20-400 whole turns.");
  if (!Number.isFinite(field) || field < 0.005 || field > 0.15) throw new RangeError("Magnet field must be 0.005-0.15 tesla.");
  if (![x, velocity, angle, omega].every(Number.isFinite)) throw new RangeError("Magnet position and motion must be finite.");
  if (![1, -1].includes(polarity) || typeof closed !== "boolean" || !Object.hasOwn(LOADS, load)) throw new RangeError("Invalid polarity, switch or load.");
  const q = 1 + (x / FIELD_LENGTH) ** 2;
  const profile = q ** -1.5;
  const gradient = -3 * x / FIELD_LENGTH ** 2 * q ** -2.5;
  const scale = polarity * turns * field * AREA;
  const linkage = scale * profile * Math.cos(angle);
  const spatialDerivative = scale * gradient * Math.cos(angle);
  const angularDerivative = -scale * profile * Math.sin(angle);
  const emf = -(spatialDerivative * velocity + angularDerivative * omega);
  const coilResistance = turns * 0.025;
  const loadResistance = LOADS[load].resistance;
  const current = closed ? emf / (coilResistance + loadResistance) : 0;
  return {
    flux: linkage / turns, linkage, emf, current, coilResistance, loadResistance,
    loadPower: current ** 2 * loadResistance,
    copperLoss: current ** 2 * coilResistance,
    mechanicalPower: emf * current,
    force: current * spatialDerivative,
    torque: current * angularDerivative,
  };
}

export class PowerWindow {
  constructor(count = 240) {
    if (!Number.isInteger(count) || count < 1) throw new RangeError("Power window must contain a positive whole number of samples.");
    this.values = new Float64Array(count);
    this.clear();
  }
  clear() { this.values.fill(0); this.sum = 0; this.count = 0; this.cursor = 0; this.hold = 0; this.won = false; }
  push(power, dt, eligible = false) {
    if (!Number.isFinite(power) || power < 0 || !Number.isFinite(dt) || dt <= 0) throw new RangeError("Power and sample timing must be valid.");
    this.sum += power - this.values[this.cursor];
    this.values[this.cursor] = power;
    this.cursor = (this.cursor + 1) % this.values.length;
    this.count = Math.min(this.values.length, this.count + 1);
    this.hold = eligible && this.count === this.values.length && this.average >= LOADS.town.ratedPower ? this.hold + dt : 0;
    if (this.hold + 1e-10 >= 3) this.won = true;
  }
  get average() { return Math.max(0, this.sum / this.values.length); }
}
