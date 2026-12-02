// Procedural lyre music and sound effects. Nothing plays until init() runs inside a user gesture.
const MODES = {
  dorian: [0, 2, 3, 5, 7, 9, 10, 12, 14, 15],
  phrygian: [0, 1, 3, 5, 7, 8, 10, 12, 13, 15],
};

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.musicOn = true;
    this.mode = "dorian";
    this.root = 293.66;
    this.index = 4;
    this.beat = 0;
  }

  init() {
    if (this.ctx) { this.resume(); return true; }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return false;
    try { this.ctx = new Context(); } catch { return false; }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? 0.85 : 0;
    this.master.connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.musicOn ? 0.42 : 0;
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.9;
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    // A short feedback echo makes the plucked notes sound like they're played in a courtyard.
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.31;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.28;
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 1800;
    this.musicBus.connect(delay);
    delay.connect(tone);
    tone.connect(feedback);
    feedback.connect(delay);
    tone.connect(this.master);
    this.nextNote = ctx.currentTime + 0.4;
    this.timer = setInterval(() => this.schedule(), 110);
    this.resume();
    return true;
  }

  resume() { if (this.ctx?.state === "suspended") this.ctx.resume().catch(() => {}); }

  setEnabled(on) {
    this.enabled = on;
    if (this.ctx) this.master.gain.setTargetAtTime(on ? 0.85 : 0, this.ctx.currentTime, 0.04);
  }

  setMusic(on) {
    this.musicOn = on;
    if (this.ctx) this.musicBus.gain.setTargetAtTime(on ? 0.42 : 0, this.ctx.currentTime, 0.2);
  }

  setMood(region) {
    const bronze = region === "crete" || region === "mycenae";
    this.mode = bronze ? "phrygian" : "dorian";
    this.root = bronze ? 261.63 : 293.66;
  }

  pluck(freq, when, { dur = 1.6, gain = 0.16, bus = this.musicBus, bright = 2600 } = {}) {
    const ctx = this.ctx;
    const out = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(bright, when);
    filter.frequency.exponentialRampToValueAtTime(400, when + dur);
    out.gain.setValueAtTime(0.0001, when);
    out.gain.exponentialRampToValueAtTime(gain, when + 0.006);
    out.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    filter.connect(out);
    out.connect(bus);
    for (const [type, mult, level] of [["triangle", 1, 1], ["sine", 2, 0.35], ["sine", 3, 0.12]]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq * mult;
      g.gain.value = level;
      osc.connect(g);
      g.connect(filter);
      osc.start(when);
      osc.stop(when + dur + 0.05);
    }
  }

  schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    if (!this.enabled || !this.musicOn) { this.nextNote = Math.max(this.nextNote, ctx.currentTime + 0.1); return; }
    const beat = 0.36;
    while (this.nextNote < ctx.currentTime + 0.6) {
      const scale = MODES[this.mode];
      const t = this.nextNote;
      if (this.beat % 8 === 0) this.pluck(this.root / 2, t, { dur: 3.2, gain: 0.12, bright: 900 });
      if (this.beat % 8 === 4) this.pluck(this.root * 0.75, t, { dur: 2.4, gain: 0.08, bright: 900 });
      if (Math.random() > 0.28) {
        this.index = Math.min(scale.length - 1, Math.max(0, this.index + [-2, -1, -1, 1, 1, 2, 0][Math.floor(Math.random() * 7)]));
        const freq = this.root * 2 ** (scale[this.index] / 12);
        this.pluck(freq, t + (Math.random() - 0.5) * 0.015, { gain: 0.11 + Math.random() * 0.05 });
        if (this.beat % 4 === 2 && Math.random() > 0.6) this.pluck(freq * 2 ** (-5 / 12), t, { gain: 0.06 });
      }
      this.beat += 1;
      this.nextNote += Math.random() > 0.82 ? beat * 2 : beat;
    }
  }

  tone(freq, when, { type = "sine", dur = 0.2, gain = 0.2, slide = 0 } = {}) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    if (slide) osc.frequency.exponentialRampToValueAtTime(freq * slide, when + dur);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(gain, when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  play(name) {
    if (!this.ctx || !this.enabled) return;
    this.resume();
    const t = this.ctx.currentTime + 0.01;
    const sfx = { bus: this.sfxBus };
    switch (name) {
      case "talk": this.tone(520, t, { dur: 0.07, gain: 0.08, slide: 1.3 }); break;
      case "select": this.pluck(740, t, { ...sfx, dur: 0.4, gain: 0.14 }); break;
      case "coin": this.tone(1318, t, { type: "triangle", dur: 0.09, gain: 0.12 }); this.tone(1976, t + 0.07, { type: "triangle", dur: 0.18, gain: 0.12 }); break;
      case "pickup": [659, 880, 1175].forEach((f, i) => this.pluck(f, t + i * 0.06, { ...sfx, dur: 0.7, gain: 0.16 })); break;
      case "learn": [1175, 1480, 1760].forEach((f, i) => this.tone(f, t + i * 0.07, { dur: 0.5, gain: 0.07 })); break;
      case "correct": [587, 740, 880].forEach((f, i) => this.pluck(f, t + i * 0.08, { ...sfx, dur: 0.9, gain: 0.17 })); break;
      case "wrong": this.tone(220, t, { type: "triangle", dur: 0.28, gain: 0.14, slide: 0.8 }); break;
      case "quest": [440, 554, 659, 880].forEach((f, i) => this.pluck(f, t + i * 0.09, { ...sfx, dur: 1.2, gain: 0.17 })); break;
      case "scroll":
        [392, 523, 659, 784, 1046].forEach((f, i) => this.pluck(f, t + i * 0.1, { ...sfx, dur: 1.8, gain: 0.18 }));
        [523, 659, 784].forEach(f => this.tone(f, t + 0.55, { type: "sawtooth", dur: 1.4, gain: 0.035 }));
        break;
      case "jump": this.tone(300, t, { dur: 0.16, gain: 0.07, slide: 1.8 }); break;
      case "travel": this.tone(180, t, { type: "sawtooth", dur: 1.2, gain: 0.05, slide: 3 }); break;
      case "countdown": this.tone(660, t, { type: "square", dur: 0.14, gain: 0.06 }); break;
      case "go": this.tone(990, t, { type: "square", dur: 0.35, gain: 0.07 }); break;
      case "victory":
        [392, 494, 587, 784, 988, 1175].forEach((f, i) => this.pluck(f, t + i * 0.12, { ...sfx, dur: 2.4, gain: 0.18 }));
        break;
      default: break;
    }
  }
}
