import { readFileSync } from "node:fs";
import path from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const script = readFileSync(path.join(process.cwd(), "public", "games", "math-kart", "audio.js"), "utf8");

function setup() {
  const events = new EventTarget(), doc = new EventTarget();
  const param = () => ({
    value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn(),
  });
  const oscillators: { frequency: ReturnType<typeof param>; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = [];
  const gains: ReturnType<typeof param>[] = [];
  const context = {
    currentTime: 0,
    createOscillator() {
      const oscillator = { type: "", frequency: param(), connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), onended: null };
      oscillator.connect.mockReturnValue({ connect: vi.fn() });
      oscillators.push(oscillator);
      return oscillator;
    },
    createGain() {
      const gain = param();
      gains.push(gain);
      return { gain, connect: vi.fn(), disconnect: vi.fn() };
    },
  };
  const portalSound = { enabled: true, getAudio: () => portalSound.enabled ? { context, master: {} } : null };
  const win = {
    portalSound,
    addEventListener: events.addEventListener.bind(events),
    kartSound: undefined as undefined | { update: (active: boolean, speed: number) => void; stop: () => void; effect: (kind: string) => void },
  };
  const document = Object.assign(doc, { hidden: false });
  runInNewContext(script, { window: win, document });
  return { sound: win.kartSound!, portalSound, context, oscillators, gains, events, document };
}

describe("Math Kart audio", () => {
  it("plays race music and adjusts a single engine to player speed", () => {
    const game = setup();
    game.sound.update(true, 0);
    expect(game.oscillators).toHaveLength(3);
    expect(game.oscillators[0].frequency.setTargetAtTime).toHaveBeenLastCalledWith(45, 0, 0.15);
    game.context.currentTime = 0.3;
    game.sound.update(true, 36);
    expect(game.oscillators[0].frequency.setTargetAtTime).toHaveBeenLastCalledWith(160, 0.3, 0.15);
    expect(game.oscillators).toHaveLength(4);
    expect(game.oscillators[0].start).toHaveBeenCalledOnce();
    game.sound.update(false, 0);
    expect(game.oscillators[0].stop).toHaveBeenCalledOnce();
    expect(game.gains[1].setValueAtTime).toHaveBeenLastCalledWith(0, 0.3);
  });

  it("plays distinct action sounds, mutes immediately, and restarts only when active", () => {
    const game = setup();
    game.sound.update(true, 10);
    game.sound.effect("boost");
    const boost = game.oscillators.at(-1)!;
    expect(boost.frequency.setValueAtTime).toHaveBeenCalledWith(300, 0);
    expect(boost.frequency.exponentialRampToValueAtTime).toHaveBeenCalledWith(1050, 0.4);
    game.portalSound.enabled = false;
    game.events.dispatchEvent(new Event("portal-sound-change"));
    expect(game.oscillators[0].stop).toHaveBeenCalledOnce();
    expect(game.gains.at(-1)!.setValueAtTime).toHaveBeenLastCalledWith(0, 0);
    const count = game.oscillators.length;
    game.sound.update(true, 20);
    game.sound.effect("spin");
    expect(game.oscillators).toHaveLength(count);
    game.portalSound.enabled = true;
    game.sound.update(false, 0);
    expect(game.oscillators).toHaveLength(count);
    game.sound.update(true, 20);
    expect(game.oscillators.length).toBeGreaterThan(count);
  });

  it("stops race audio when hidden and does not play action effects in a hidden tab", () => {
    const game = setup();
    game.sound.update(true, 15);
    game.document.hidden = true;
    game.document.dispatchEvent(new Event("visibilitychange"));
    expect(game.oscillators[0].stop).toHaveBeenCalledOnce();
    const count = game.oscillators.length;
    game.sound.effect("bonk");
    game.sound.update(true, 15);
    expect(game.oscillators).toHaveLength(count);
    game.document.hidden = false;
    game.sound.update(true, 15);
    expect(game.oscillators.length).toBeGreaterThan(count);
  });
});
