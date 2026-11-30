export const G = 4 * Math.PI ** 2;
export const SOFTENING = 0.015;
export const DT = 1 / 4800;
export const MAX_BODIES = 16;
export const KM_S = 4.74047;
export const TYPES = Object.freeze({
  rocky: { name: "Rocky planet", mass: 0.000003, radius: 0.05, kind: "planet", color: 0x7ecde4 },
  giant: { name: "Gas giant", mass: 0.001, radius: 0.085, kind: "giant", color: 0xe9ba88 },
  dwarf: { name: "Dwarf star", mass: 0.15, radius: 0.11, kind: "star", color: 0xff9670 },
  star: { name: "Star", mass: 1, radius: 0.14, kind: "star", color: 0xffd18a },
});
const finite = value => typeof value === "number" && Number.isFinite(value);
const norm = v => Math.hypot(...v);
export const subtract = (a, b) => a.map((v, i) => v - b[i]);
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function body(parameters) {
  const { id, name, mass, radius, position, velocity, kind = "planet", color = 0x7ecde4 } = parameters;
  if (typeof id !== "string" || !id || typeof name !== "string" || !name) throw new TypeError("Bodies need a non-empty ID and name.");
  if (!finite(mass) || mass < 1e-8 || mass > 100) throw new RangeError("Body mass must be between 1e-8 and 100 solar masses.");
  if (!finite(radius) || radius <= 0 || radius > 10) throw new RangeError("Body radius must be positive and no greater than 10 AU.");
  for (const vector of [position, velocity]) {
    if (!Array.isArray(vector) || vector.length !== 3 || !vector.every(finite)) throw new TypeError("Position and velocity must be finite three-dimensional vectors.");
  }
  if (!["planet", "giant", "star"].includes(kind) || !Number.isInteger(color) || color < 0 || color > 0xffffff) throw new TypeError("Invalid body appearance.");
  return { id, name, mass, radius, position: [...position], velocity: [...velocity], kind, color };
}

export function orbitGuide(primary, satellite, strength = 1) {
  if (!finite(strength) || strength <= 0) throw new RangeError("Gravity strength must be positive.");
  const r = subtract(satellite.position, primary.position), v = subtract(satellite.velocity, primary.velocity);
  const distance = norm(r);
  if (distance === 0) throw new RangeError("An orbital guide needs separated bodies.");
  const softened = Math.hypot(distance, SOFTENING), mu = G * strength * (primary.mass + satellite.mass);
  const circular = Math.sqrt(mu * distance ** 2 / softened ** 3), escape = Math.sqrt(2 * mu / softened);
  let normal = cross(r, v);
  if (norm(normal) < 1e-12) normal = Math.abs(r[1]) < distance * 0.9 ? [0, -1, 0] : [0, 0, 1];
  const tangent = cross(normal, r), length = norm(tangent);
  return { distance, speed: norm(v), circular, escape, specificEnergy: norm(v) ** 2 / 2 - mu / softened, tangent: tangent.map(x => x / length) };
}

function accelerations(bodies, strength) {
  const result = bodies.map(() => [0, 0, 0]);
  for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
    const delta = subtract(bodies[j].position, bodies[i].position);
    const r2 = delta.reduce((sum, x) => sum + x * x, SOFTENING ** 2);
    const factor = G * strength / r2 ** 1.5;
    for (let k = 0; k < 3; k++) {
      result[i][k] += delta[k] * factor * bodies[j].mass;
      result[j][k] -= delta[k] * factor * bodies[i].mass;
    }
  }
  return result;
}

export class Universe {
  constructor(bodies, strength = 1) {
    if (!Array.isArray(bodies) || bodies.length < 1 || bodies.length > MAX_BODIES) throw new RangeError(`Use between 1 and ${MAX_BODIES} bodies.`);
    this.bodies = bodies.map(body);
    if (new Set(this.bodies.map(b => b.id)).size !== bodies.length) throw new TypeError("Body IDs must be unique.");
    this.setGravity(strength); this.time = 0;
  }

  setGravity(strength) {
    if (!finite(strength) || strength < 0.1 || strength > 3) throw new RangeError("Gravity multiplier must be between 0.1 and 3.");
    this.strength = strength;
  }

  add(parameters) {
    if (this.bodies.length >= MAX_BODIES) throw new RangeError(`The playground supports at most ${MAX_BODIES} bodies.`);
    const next = body(parameters);
    if (this.bodies.some(b => b.id === next.id)) throw new TypeError("Body IDs must be unique.");
    this.bodies.push(next);
    return next;
  }

  remove(id) {
    if (this.bodies.length === 1) throw new RangeError("Keep at least one body in the playground.");
    const index = this.bodies.findIndex(b => b.id === id);
    if (index < 0) throw new RangeError("The selected body no longer exists.");
    this.bodies.splice(index, 1);
  }

  merge() {
    const events = [];
    let changed = true;
    while (changed) {
      changed = false;
      outer: for (let i = 0; i < this.bodies.length; i++) for (let j = i + 1; j < this.bodies.length; j++) {
        const a = this.bodies[i], b = this.bodies[j];
        if (norm(subtract(a.position, b.position)) > a.radius + b.radius) continue;
        const winner = a.mass >= b.mass ? a : b, loser = winner === a ? b : a, mass = a.mass + b.mass;
        const merged = {
          ...winner, mass, radius: Math.cbrt(a.radius ** 3 + b.radius ** 3),
          position: a.position.map((x, k) => (x * a.mass + b.position[k] * b.mass) / mass),
          velocity: a.velocity.map((v, k) => (v * a.mass + b.velocity[k] * b.mass) / mass),
        };
        this.bodies[i] = merged; this.bodies.splice(j, 1);
        events.push({ survivor: winner.id, removed: loser.id, name: winner.name });
        changed = true; break outer;
      }
    }
    return events;
  }

  step(dt = DT) {
    if (!finite(dt) || dt <= 0 || dt > 1 / 1200) throw new RangeError("Use a positive gravity time step no greater than 1/1200 year.");
    const events = this.merge(), first = accelerations(this.bodies, this.strength);
    for (let i = 0; i < this.bodies.length; i++) for (let k = 0; k < 3; k++) {
      this.bodies[i].velocity[k] += first[i][k] * dt / 2;
      this.bodies[i].position[k] += this.bodies[i].velocity[k] * dt;
    }
    const second = accelerations(this.bodies, this.strength);
    for (let i = 0; i < this.bodies.length; i++) for (let k = 0; k < 3; k++) {
      this.bodies[i].velocity[k] += second[i][k] * dt / 2;
      if (!finite(this.bodies[i].position[k]) || !finite(this.bodies[i].velocity[k])) throw new Error("The orbital state exceeded numerical limits. Restart the experiment.");
    }
    events.push(...this.merge()); this.time += dt;
    return events;
  }

  diagnostics() {
    let mass = 0, kinetic = 0, potential = 0;
    const momentum = [0, 0, 0], center = [0, 0, 0], angular = [0, 0, 0];
    for (const b of this.bodies) {
      mass += b.mass; kinetic += b.mass * norm(b.velocity) ** 2 / 2;
      const l = cross(b.position, b.velocity);
      for (let k = 0; k < 3; k++) { momentum[k] += b.mass * b.velocity[k]; center[k] += b.mass * b.position[k]; angular[k] += b.mass * l[k]; }
    }
    for (let i = 0; i < this.bodies.length; i++) for (let j = i + 1; j < this.bodies.length; j++) {
      potential -= G * this.strength * this.bodies[i].mass * this.bodies[j].mass / Math.hypot(norm(subtract(this.bodies[i].position, this.bodies[j].position)), SOFTENING);
    }
    return { mass, kinetic, potential, energy: kinetic + potential, momentum, center: center.map(x => x / mass), angular };
  }

  centerFrame() {
    const { center, momentum, mass } = this.diagnostics();
    for (const b of this.bodies) for (let k = 0; k < 3; k++) { b.position[k] -= center[k]; b.velocity[k] -= momentum[k] / mass; }
  }
}

export function forecast(universe, proposed, duration = 0.6) {
  if (!finite(duration) || duration <= 0 || duration > 2) throw new RangeError("Forecast duration must be between zero and two years.");
  const copy = new Universe(universe.bodies, universe.strength);
  copy.add(proposed);
  const points = [[...proposed.position]], steps = Math.ceil(duration * 1200), dt = duration / steps;
  for (let i = 0; i < steps; i++) {
    const events = copy.step(dt), current = copy.bodies.find(b => b.id === proposed.id);
    if (!current) return { points, collision: true };
    if (i % 6 === 0 || events.length || i === steps - 1) points.push([...current.position]);
    if (events.length) return { points, collision: true };
  }
  return { points, collision: false };
}

export const EXPERIMENTS = Object.freeze({
  orbit: { title: "Falling, but always missing.", tag: "01 / ORBIT SCHOOL", text: "Gravity bends a sideways launch into an orbit. Select the planet: its speed is close to the circular-orbit guide. Try Escape, then restart.", span: 4.6 },
  ellipse: { title: "Slow launch. Long ellipse.", tag: "02 / CHANGE THE SPEED", text: "The same gravity makes a stretched orbit when the sideways launch is slower. Watch it speed up near the star. Circularize gives it a new sideways velocity.", span: 4.6 },
  escape: { title: "Fast enough to leave.", tag: "03 / ESCAPE VELOCITY", text: "Above escape speed, this planet is not bound to the star. Gravity still slows and bends its path. Use Fit system or Follow selected as it leaves.", span: 6 },
  binary: { title: "Both stars do the falling.", tag: "04 / BINARY STARS", text: "Neither star is pinned in place. Both orbit their shared centre of mass, marked by the cross. The heavier star makes the smaller circle.", span: 4.8 },
  three: { title: "Three bodies. One delicate dance.", tag: "05 / THE THREE-BODY DANCE", text: "Three equal stars start near a figure-eight choreography. Every body pulls on every other. Launch a small visitor and see how the dance changes.", span: 4.2 },
  assist: { title: "Borrow some orbital energy.", tag: "06 / GRAVITY ASSIST", text: "A moving star can trade orbital energy with the little probe. Follow its speed relative to the centre of mass before and after the encounter. Energy is exchanged, not created.", span: 10.5 },
  free: { title: "Build your own little universe.", tag: "07 / FREE PLAYGROUND", text: "Launch planets or stars, tilt an orbit out of the plane, or drag an arrow to choose a velocity. Bodies attract one another and merge on contact. Up to 16 bodies.", span: 5.5 },
});

export function createExperiment(name) {
  if (!Object.hasOwn(EXPERIMENTS, name)) throw new RangeError("Unknown gravity experiment.");
  let bodies;
  const sun = { ...TYPES.star, id: "sun", name: "Sol", position: [0, 0, 0], velocity: [0, 0, 0] };
  const planet = { ...TYPES.rocky, id: "planet", name: "Terra", position: [1.6, 0, 0], velocity: [0, 0, 0] };
  if (["orbit", "ellipse", "escape"].includes(name)) {
    const speed = orbitGuide(sun, planet).circular * (name === "ellipse" ? 0.66 : name === "escape" ? 1.55 : 1);
    planet.velocity = [0, speed * Math.sin(0.25), speed * Math.cos(0.25)];
    bodies = [sun, planet];
  } else if (name === "binary" || name === "assist") {
    const companion = { ...TYPES.star, id: "companion", name: "Azure", mass: 0.65, radius: 0.12, color: 0x9acfff, position: [2.4, 0, 0], velocity: [0, 0, 0] };
    companion.velocity[2] = orbitGuide(sun, companion).circular;
    bodies = [sun, companion];
    if (name === "assist") {
      const pair = new Universe(bodies);
      pair.centerFrame();
      pair.add({ ...TYPES.rocky, id: "probe", name: "Voyager", radius: 0.035, mass: 1e-7, color: 0xc5f4dd, position: [-4, 0, 1.75], velocity: [6, 0, 0] });
      pair.centerFrame();
      return pair;
    }
  } else if (name === "three") {
    const positions = [[-0.97000436, 0, 0.24308753], [0.97000436, 0, -0.24308753], [0, 0, 0]];
    const velocities = [[0.466203685, 0, 0.43236573], [0.466203685, 0, 0.43236573], [-0.93240737, 0, -0.86473146]];
    bodies = positions.map((position, i) => ({ ...TYPES.star, id: `dancer-${i}`, name: ["Amber", "Azure", "Violet"][i], radius: 0.085, color: [0xffc083, 0x8ddbf7, 0xc7a3ff][i], position, velocity: velocities[i].map(v => v * Math.sqrt(G)) }));
  } else bodies = [sun];
  const universe = new Universe(bodies);
  universe.centerFrame();
  return universe;
}
