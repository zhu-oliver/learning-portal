export const C = 299_792_458;
export const LIMITS = Object.freeze({
  teeth: [8, 1440],
  distance: [100, 30_000],
  rpm: [0, 100_000_000],
});

export function validateSetup({ teeth, distance, rpm }) {
  for (const [name, value] of Object.entries({ teeth, distance, rpm })) {
    const [min, max] = LIMITS[name];
    if (!Number.isFinite(value) || value < min || value > max) {
      throw new RangeError(`${name} must be between ${min} and ${max}.`);
    }
  }
  if (!Number.isInteger(teeth)) throw new RangeError("The number of teeth must be a whole number.");
}

export function extinctionRPM(teeth, distance, order = 1) {
  validateSetup({ teeth, distance, rpm: 0 });
  if (!Number.isInteger(order) || order < 1) throw new RangeError("Extinction order must be a positive whole number.");
  return 15 * C * (2 * order - 1) / (teeth * distance);
}

export function inferredSpeed({ teeth, distance, rpm }, order = 1) {
  validateSetup({ teeth, distance, rpm });
  if (!Number.isInteger(order) || order < 1) throw new RangeError("Extinction order must be a positive whole number.");
  return teeth * distance * rpm / (15 * (2 * order - 1));
}

export function experiment(setup) {
  validateSetup(setup);
  const { teeth, distance, rpm } = setup;
  const frequency = rpm / 60;
  const roundTrip = 2 * distance / C;
  const pitchShift = teeth * frequency * roundTrip;
  const fraction = pitchShift - Math.floor(pitchShift);
  const brightness = Math.max(0, Math.min(1, 1 - 2 * Math.min(fraction, 1 - fraction)));
  const order = Math.max(1, Math.round(pitchShift + 0.5));
  const candidate = inferredSpeed(setup, order);
  return {
    frequency, roundTrip, pitchShift, brightness, order, candidate,
    angle: frequency * roundTrip * 2 * Math.PI,
    gapTime: frequency > 0 ? 1 / (2 * teeth * frequency) : Infinity,
    errorPercent: 100 * (candidate / C - 1),
    nearMinimum: brightness <= 0.02,
  };
}

// A representative narrow packet starts at a gap's centre, unlike the
// detector average, which integrates light across the entire open gap.
export function packetAt(setup, fraction) {
  const result = experiment(setup);
  if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) {
    throw new RangeError("Packet time must be between 0 and 1 round trips.");
  }
  const shift = result.pitchShift * fraction;
  const phase = ((shift % 1) + 1) % 1;
  return {
    elapsed: result.roundTrip * fraction,
    rotation: result.angle * fraction,
    leg: fraction < 0.5 ? "outbound" : "return",
    position: fraction < 0.5 ? fraction * 2 : 2 * (1 - fraction),
    gapOpen: Math.min(phase, 1 - phase) < 0.25,
    returnPassed: Math.min(result.pitchShift % 1, 1 - result.pitchShift % 1) < 0.25,
  };
}
