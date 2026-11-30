const TAU = 2 * Math.PI;

export function barrierSegments(kind, gap = 1.2, separation = 4, depth = 16) {
  if (!["none", "solid", "single", "double"].includes(kind)) throw new RangeError("Unknown barrier layout.");
  if (![gap, separation, depth].every(Number.isFinite) || gap <= 0 || depth <= gap) throw new RangeError("Slit width must be positive and smaller than the pool.");
  if (kind === "double" && (separation <= gap || separation + gap >= depth)) throw new RangeError("Slits must be separate and fit inside the pool.");
  const half = depth / 2;
  if (kind === "none") return [];
  if (kind === "solid") return [[-half, half]];
  if (kind === "single") return [[-half, -gap / 2], [gap / 2, half]];
  return [[-half, -separation / 2 - gap / 2], [-separation / 2 + gap / 2, separation / 2 - gap / 2], [separation / 2 + gap / 2, half]];
}

export class WaveTank {
  constructor({ nx = 181, nz = 121, width = 24, depth = 16, speed = 2.8, dt = 1 / 120 } = {}) {
    if (![nx, nz].every(n => Number.isInteger(n) && n >= 9) ||
      ![width, depth, speed, dt].every(n => Number.isFinite(n) && n > 0)) throw new RangeError("Invalid wave grid or timing.");
    this.nx = nx; this.nz = nz; this.width = width; this.depth = depth;
    this.speed = speed; this.dt = dt;
    this.dx = width / (nx - 1); this.dz = depth / (nz - 1);
    this.rx = (speed * dt / this.dx) ** 2; this.rz = (speed * dt / this.dz) ** 2;
    if (this.rx + this.rz > 1) throw new RangeError("Time step exceeds the wave solver's stability limit.");
    this.current = new Float32Array(nx * nz);
    this.previous = new Float32Array(nx * nz);
    this.next = new Float32Array(nx * nz);
    this.mask = new Uint8Array(nx * nz);
    this.damping = new Float32Array(nx * nz);
    for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
      const edge = Math.min(x, z, nx - 1 - x, nz - 1 - z);
      this.damping[z * nx + x] = 0.0007 + 0.16 * Math.max(0, 1 - edge / 12) ** 2;
    }
    this.sources = []; this.time = 0;
    this.frequency = 1.1; this.amplitude = 0.35;
  }

  point(x, z) {
    if (![x, z].every(Number.isFinite) || Math.abs(x) > this.width / 2 || Math.abs(z) > this.depth / 2) throw new RangeError("Point must be inside the pool.");
    return [(x + this.width / 2) / this.dx, (z + this.depth / 2) / this.dz];
  }

  setDrive(frequency, amplitude) {
    if (!Number.isFinite(frequency) || frequency < 0.2 || frequency > 3 ||
      !Number.isFinite(amplitude) || amplitude < 0 || amplitude > 0.8) throw new RangeError("Drive must be 0.2-3 Hz with amplitude 0-0.8 m.");
    this.frequency = frequency; this.amplitude = amplitude;
  }

  setSources(sources) {
    const next = sources.map(({ x, z, phase = 0, enabled = true }) => {
      const [gx, gz] = this.point(x, z);
      if (!Number.isFinite(phase)) throw new RangeError("Source phase must be finite.");
      const cx = Math.round(gx), cz = Math.round(gz);
      if (enabled && this.mask[cz * this.nx + cx]) throw new RangeError("Place the source in water, not in a barrier.");
      const cells = [];
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
        const px = cx + i, pz = cz + j;
        if (px > 0 && px < this.nx - 1 && pz > 0 && pz < this.nz - 1 && i * i + j * j <= 4) {
          if (enabled && this.mask[pz * this.nx + px]) throw new RangeError("Keep the whole source paddle clear of the barrier.");
          cells.push([pz * this.nx + px, Math.exp(-(i * i + j * j) / 2)]);
        }
      }
      return { x, z, phase, enabled, cells };
    });
    this.sources = next;
  }

  setBarrier(kind, gap = 1.2, separation = 4) {
    const segments = barrierSegments(kind, gap, separation, this.depth);
    this.mask.fill(0);
    for (let z = 0; z < this.nz; z++) for (let x = 0; x < this.nx; x++) {
      const wx = x * this.dx - this.width / 2, wz = z * this.dz - this.depth / 2;
      if (Math.abs(wx) <= this.dx * 0.75 && segments.some(([a, b]) => wz >= a && wz <= b)) {
        const i = z * this.nx + x;
        this.mask[i] = 1;
        this.current[i] = this.previous[i] = this.next[i] = 0;
      }
    }
    return segments;
  }

  clear() {
    this.current.fill(0); this.previous.fill(0); this.next.fill(0); this.time = 0;
  }

  impulse(x, z, height = 0.45) {
    const [gx, gz] = this.point(x, z);
    if (!Number.isFinite(height) || Math.abs(height) > 0.8) throw new RangeError("Ripple height must be finite and at most 0.8 m.");
    if (this.mask[Math.round(gz) * this.nx + Math.round(gx)]) throw new RangeError("Drop a ripple in water, not on a barrier.");
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
      const px = Math.round(gx) + i, pz = Math.round(gz) + j;
      if (px <= 0 || px >= this.nx - 1 || pz <= 0 || pz >= this.nz - 1) continue;
      const index = pz * this.nx + px;
      if (this.mask[index]) continue;
      const value = height * Math.exp(-(i * i + j * j) / 3);
      this.current[index] += value; this.previous[index] += value;
    }
  }

  sample(x, z) {
    const [gx, gz] = this.point(x, z);
    const ix = Math.min(this.nx - 2, Math.floor(gx)), iz = Math.min(this.nz - 2, Math.floor(gz));
    const fx = gx - ix, fz = gz - iz, i = iz * this.nx + ix, u = this.current;
    return (u[i] * (1 - fx) + u[i + 1] * fx) * (1 - fz) +
      (u[i + this.nx] * (1 - fx) + u[i + this.nx + 1] * fx) * fz;
  }

  step() {
    const { nx, nz, current: u, previous: p, next: n, mask, damping, rx, rz } = this;
    for (let z = 1; z < nz - 1; z++) for (let x = 1; x < nx - 1; x++) {
      const i = z * nx + x;
      if (mask[i]) { n[i] = 0; continue; }
      const centre = u[i];
      const left = mask[i - 1] ? centre : u[i - 1], right = mask[i + 1] ? centre : u[i + 1];
      const up = mask[i - nx] ? centre : u[i - nx], down = mask[i + nx] ? centre : u[i + nx];
      const d = damping[i];
      n[i] = (2 * centre - (1 - d) * p[i] + rx * (left + right - 2 * centre) + rz * (up + down - 2 * centre)) / (1 + d);
    }
    this.time += this.dt;
    for (const source of this.sources) {
      if (!source.enabled) continue;
      const drive = this.amplitude * Math.sin(TAU * this.frequency * this.time + source.phase);
      for (const [i, weight] of source.cells) if (!mask[i]) n[i] = n[i] * (1 - weight) + drive * weight;
    }
    this.previous = u; this.current = n; this.next = p;
  }
}
