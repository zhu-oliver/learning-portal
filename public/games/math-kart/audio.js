(() => {
  "use strict";
  let engine, nextNote = 0, nextEngineUpdate = 0, beat = 0;
  const voices = new Set();
  const melody = [261.63, 329.63, 392, 329.63, 293.66, 349.23, 440, 349.23,
    329.63, 392, 493.88, 392, 293.66, 349.23, 392, 329.63];

  function voice(context, master, frequency, endFrequency, duration, volume, type) {
    const now = context.currentTime;
    const oscillator = context.createOscillator(), gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain).connect(master);
    const item = { context, oscillator, gain };
    voices.add(item);
    oscillator.onended = () => { voices.delete(item); oscillator.disconnect(); gain.disconnect(); };
    oscillator.start(now);
    oscillator.stop(now + duration + 0.01);
  }
  function stop() {
    if (engine) {
      const current = engine, now = current.context.currentTime;
      current.gain.gain.cancelScheduledValues(now);
      current.gain.gain.setValueAtTime(0, now);
      current.oscillator.onended = () => { current.oscillator.disconnect(); current.gain.disconnect(); };
      current.oscillator.stop(now);
      engine = null;
    }
    for (const item of voices) {
      const now = item.context.currentTime;
      item.gain.gain.cancelScheduledValues(now);
      item.gain.gain.setValueAtTime(0, now);
    }
    nextNote = 0;
    nextEngineUpdate = 0;
    beat = 0;
  }
  function update(active, speed) {
    const audio = window.portalSound.getAudio();
    if (!active || document.hidden || !audio) {
      if (engine) stop();
      return;
    }
    const { context, master } = audio, now = context.currentTime;
    if (!engine) {
      const oscillator = context.createOscillator(), gain = context.createGain();
      oscillator.type = "sawtooth";
      gain.gain.value = 0;
      oscillator.connect(gain).connect(master);
      oscillator.start();
      engine = { context, oscillator, gain };
    }
    if (now >= nextEngineUpdate) {
      const pace = Math.max(0, Math.min(1, speed / 36));
      engine.oscillator.frequency.setTargetAtTime(45 + pace * 115, now, 0.15);
      engine.gain.gain.setTargetAtTime(0.012 + pace * 0.012, now, 0.1);
      nextEngineUpdate = now + 0.1;
    }
    if (now >= nextNote) {
      const note = melody[beat % melody.length];
      voice(context, master, note, note, 0.17, 0.018, "triangle");
      if (beat % 2 === 0) voice(context, master, note / 2, note / 2, 0.2, 0.012, "sine");
      beat++;
      nextNote = now + 0.25;
    }
  }
  function effect(kind) {
    const audio = window.portalSound.getAudio();
    if (!audio || document.hidden) return;
    const effects = {
      boost: [300, 1050, 0.4, 0.065, "sawtooth"],
      spin: [360, 95, 0.35, 0.045, "triangle"],
      bonk: [180, 55, 0.16, 0.05, "square"],
      finish: [523, 1047, 0.45, 0.045, "triangle"],
    };
    const values = effects[kind];
    if (!values) throw new Error(`Unknown kart sound: ${kind}`);
    voice(audio.context, audio.master, ...values);
  }
  window.kartSound = { update, stop, effect };
  window.addEventListener("portal-sound-change", () => { if (!window.portalSound.enabled) stop(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
  window.addEventListener("pagehide", stop);
})();
