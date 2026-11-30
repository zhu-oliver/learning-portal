(() => {
  "use strict";
  const game = document.documentElement.dataset.portalSoundGame;
  const themes = {
    "math-army": [196, 246.94, 293.66, 246.94, 220, 261.63, 329.63, 261.63],
    "code-commander": [220, 261.63, 329.63, 392, 293.66, 261.63, 220, 196],
    "spelling-snake": [261.63, 329.63, 392, 440, 392, 329.63, 293.66, 329.63],
    "ecosystem-island": [261.63, 329.63, 392, 493.88, 440, 392, 329.63, 293.66],
    "fraction-factory": [261.63, 392, 329.63, 392, 293.66, 440, 349.23, 392],
    "typing-ninja": [220, 261.63, 329.63, 392, 329.63, 261.63, 293.66, 196],
    "time-traveler": [220, 261.63, 329.63, 440, 392, 329.63, 293.66, 246.94],
    "map-quest": [261.63, 392, 329.63, 440, 392, 349.23, 293.66, 329.63],
    "planet-hopper": [196, 293.66, 392, 493.88, 440, 392, 293.66, 246.94],
  };
  const effects = {
    collect: [520, 820, 0.18, "triangle"],
    wrong: [300, 140, 0.22, "triangle"],
    upgrade: [380, 1000, 0.4, "sawtooth"],
    action: [220, 100, 0.15, "square"],
    travel: [300, 650, 0.4, "sine"],
    win: [523, 1047, 0.45, "triangle"],
  };
  const notes = themes[game];
  if (!notes) throw new Error(`Unknown game music theme: ${game}`);
  let getAudio = () => window.portalSound?.getAudio(), nextNote = 0, beat = 0;
  const voices = new Set();
  function tone(audio, from, to, duration, volume, type, background = false) {
    const { context, master } = audio, now = context.currentTime;
    const oscillator = context.createOscillator(), gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, now);
    oscillator.frequency.exponentialRampToValueAtTime(to, now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain).connect(master);
    const voice = { context, oscillator, gain, background };
    voices.add(voice);
    oscillator.onended = () => { voices.delete(voice); oscillator.disconnect(); gain.disconnect(); };
    oscillator.start(now);
    oscillator.stop(now + duration + 0.01);
  }
  function stop(backgroundOnly = false) {
    for (const voice of voices) {
      if (backgroundOnly && !voice.background) continue;
      const now = voice.context.currentTime;
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(0, now);
    }
    nextNote = 0;
    beat = 0;
  }
  function update(active) {
    const audio = getAudio();
    if (!active || document.hidden || !audio || audio.context.state !== "running") {
      if (voices.size) stop(true);
      return;
    }
    const now = audio.context.currentTime;
    if (now >= nextNote) {
      const note = notes[beat % notes.length];
      tone(audio, note, note, 0.26, 0.012, "triangle", true);
      if (beat % 2 === 0) tone(audio, note / 2, note / 2, 0.3, 0.008, "sine", true);
      nextNote = now + 0.38;
      beat++;
    }
  }
  function effect(name) {
    const audio = getAudio();
    if (game === "spelling-snake" && (window.speechSynthesis?.speaking || window.speechSynthesis?.pending)) return;
    if (!audio || audio.context.state !== "running" || document.hidden) return;
    const value = effects[name];
    if (!value) throw new Error(`Unknown game effect: ${name}`);
    tone(audio, value[0], value[1], value[2], 0.045, value[3]);
  }
  window.gameMusic = { update, stop, effect, useAudio(provider) { getAudio = provider; } };
  window.addEventListener("portal-sound-change", () => { if (!window.portalSound.enabled) stop(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
  window.addEventListener("pagehide", stop);
})();
