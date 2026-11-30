import { readFileSync } from "node:fs";
import path from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const script = readFileSync(path.join(process.cwd(), "public", "games", "game-music.js"), "utf8");

function setup(game: string) {
  const events = new EventTarget();
  const document = Object.assign(new EventTarget(), { hidden: false, documentElement: { dataset: { portalSoundGame: game } } });
  const gains: { setValueAtTime: ReturnType<typeof vi.fn>; cancelScheduledValues: ReturnType<typeof vi.fn> }[] = [];
  const oscillators: { start: ReturnType<typeof vi.fn>; frequency: { setValueAtTime: ReturnType<typeof vi.fn> } }[] = [];
  const context = {
    state: "running",
    currentTime: 0,
    createGain() {
      const gain = { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn() };
      gains.push(gain);
      return { gain, connect: vi.fn(), disconnect: vi.fn() };
    },
    createOscillator() {
      const oscillator = { type: "", frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn().mockReturnValue({ connect: vi.fn() }), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), onended: null };
      oscillators.push(oscillator);
      return oscillator;
    },
  };
  const portalSound = { enabled: true, getAudio: () => portalSound.enabled ? { context, master: {} } : null };
  const speechSynthesis = { speaking: false, pending: false };
  const win = {
    portalSound, speechSynthesis, addEventListener: events.addEventListener.bind(events),
    gameMusic: undefined as undefined | {
      update: (active: boolean) => void; stop: () => void; effect: (kind: string) => void;
      useAudio: (provider: () => { context: typeof context; master: object } | null) => void;
    },
  };
  runInNewContext(script, { window: win, document });
  return { music: win.gameMusic!, context, gains, oscillators, portalSound, speechSynthesis, document, events };
}

describe("game music", () => {
  it.each(["math-army", "code-commander", "spelling-snake", "ecosystem-island", "fraction-factory", "typing-ninja", "time-traveler", "map-quest", "planet-hopper"])("plays and pauses the %s theme without scheduling while inactive", (game) => {
    const audio = setup(game);
    audio.music.update(false);
    expect(audio.oscillators).toHaveLength(0);
    audio.music.update(true);
    expect(audio.oscillators).toHaveLength(2);
    audio.music.update(false);
    expect(audio.gains[0].setValueAtTime).toHaveBeenLastCalledWith(0, 0);
    audio.context.currentTime = 1;
    audio.music.update(true);
    expect(audio.oscillators).toHaveLength(4);
  });

  it("uses the game's own mute setting and stops immediately when hidden", () => {
    const audio = setup("fraction-factory");
    let enabled = false;
    audio.music.useAudio(() => enabled ? { context: audio.context, master: {} } : null);
    audio.music.update(true);
    expect(audio.oscillators).toHaveLength(0);
    enabled = true;
    audio.music.update(true);
    audio.document.hidden = true;
    audio.document.dispatchEvent(new Event("visibilitychange"));
    expect(audio.gains[0].setValueAtTime).toHaveBeenLastCalledWith(0, 0);
    audio.music.update(true);
    expect(audio.oscillators).toHaveLength(2);
    audio.document.hidden = false;
    enabled = false;
    audio.music.update(true);
    expect(audio.oscillators).toHaveLength(2);
  });

  it("mutes portal music and keeps Spelling Snake action cues out of speech", () => {
    const audio = setup("spelling-snake");
    audio.music.update(true);
    audio.speechSynthesis.speaking = true;
    audio.music.effect("collect");
    expect(audio.oscillators).toHaveLength(2);
    audio.speechSynthesis.speaking = false;
    audio.music.effect("collect");
    expect(audio.oscillators).toHaveLength(3);
    audio.portalSound.enabled = false;
    audio.events.dispatchEvent(new Event("portal-sound-change"));
    expect(audio.gains[2].setValueAtTime).toHaveBeenLastCalledWith(0, 0);
    audio.music.update(true);
    expect(audio.oscillators).toHaveLength(3);
  });
});
