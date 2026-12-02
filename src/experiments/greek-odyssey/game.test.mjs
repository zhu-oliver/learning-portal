import test from "node:test";
import assert from "node:assert/strict";
import { NPCS, QUESTS, CODEX, PICKUPS, ITEMS, REGIONS, SCROLL_QUESTS } from "../../../public/adventures/greek-odyssey/content.mjs";
import {
  applyEffects, bronzeAgeOpen, collectPickup, createState, entryNode, loadState, npcMarker, pickupVisible,
  questStatus, rankFor, recordRace, saveState, scrollCount, trackedTarget, visibleChoices,
} from "../../../public/adventures/greek-odyssey/state.mjs";

const npc = id => NPCS.find(n => n.id === id);
const allEffects = () => NPCS.flatMap(n => Object.values(n.nodes).flatMap(node => [...(node.effects ?? []), ...(node.choices ?? []).flatMap(c => c.effects ?? [])])).concat(PICKUPS.flatMap(p => p.effects));

test("every dialogue link, effect and condition refers to real content", () => {
  const questIds = new Set(QUESTS.map(q => q.id));
  const codexIds = new Set(CODEX.map(c => c.id));
  assert.equal(new Set(NPCS.map(n => n.id)).size, NPCS.length, "NPC ids are unique");
  for (const n of NPCS) {
    assert.ok(n.nodes.start, `${n.id} has a start node`);
    assert.ok(REGIONS.some(r => r.id === n.region), `${n.id} region exists`);
    assert.ok(n.era, `${n.id} shows whether it is real, fictional or myth`);
    for (const entry of n.entries ?? []) assert.ok(n.nodes[entry.node], `${n.id} entry ${entry.node}`);
    if (n.gives) for (const key of ["active", "ready", "done"]) if (n.gives !== "q_main") assert.ok(n.nodes[key], `${n.id} needs a ${key} node`);
    for (const [key, node] of Object.entries(n.nodes)) {
      assert.ok(node.text.length > 20, `${n.id}.${key} has text`);
      assert.ok(node.choices?.length, `${n.id}.${key} always offers a way forward`);
      for (const choice of node.choices) assert.ok(choice.next === "end" || n.nodes[choice.next], `${n.id}.${key} -> ${choice.next}`);
    }
  }
  for (const effect of allEffects()) {
    if (effect.learn) assert.ok(codexIds.has(effect.learn), effect.learn);
    if (effect.start) assert.ok(questIds.has(effect.start), effect.start);
    if (effect.complete) assert.ok(questIds.has(effect.complete), effect.complete);
    if (effect.give) assert.ok(ITEMS[effect.give], effect.give);
    if (effect.progress) {
      const [q, o] = effect.progress.split(".");
      assert.ok(QUESTS.find(x => x.id === q)?.objectives.some(x => x.id === o), effect.progress);
    }
  }
  for (const quest of QUESTS) {
    assert.ok(npc(quest.giver)?.gives === quest.id, `${quest.id} giver offers it`);
    if (quest.reward.item) assert.ok(ITEMS[quest.reward.item]);
  }
  assert.equal(SCROLL_QUESTS.length, 8);
  assert.deepEqual(SCROLL_QUESTS.filter(id => QUESTS.find(q => q.id === id)?.reward.scroll), SCROLL_QUESTS);
});

test("every codex entry is reachable and each topic the student asked for is covered", () => {
  const learned = new Set(allEffects().filter(e => e.learn).map(e => e.learn));
  assert.deepEqual(CODEX.filter(entry => !learned.has(entry.id)).map(entry => entry.id), [], "every codex entry can be learned");
  for (const topic of ["olympians", "democracy", "socrates", "pythagoras", "hoplites", "phalanx", "sparta_govt", "helots", "minoans", "mycenaeans", "alphabet", "linear_b", "parthenon"]) {
    assert.ok(CODEX.some(c => c.id === topic), topic);
  }
  for (const n of NPCS.filter(n => n.kind === "person")) assert.match(n.era, /Real person|Fictional|Myth/, `${n.id} is labelled`);
  assert.equal(NPCS.filter(n => n.kind === "statue").length, 12, "twelve Olympian statues");
});

test("collectable quest objectives have enough sources to be completed", () => {
  for (const quest of QUESTS) for (const objective of quest.objectives) {
    if (quest.id === "q_main" || quest.id === "q_stadion") continue; // scroll count is derived; the race is timed by recordRace
    const ref = `${quest.id}.${objective.id}`;
    const pickups = PICKUPS.filter(p => p.effects.some(e => e.progress === ref)).length;
    const onceKeys = new Set(allEffects().filter(e => e.progress === ref && e.once).map(e => e.once));
    const unlimited = allEffects().some(e => e.progress === ref && !e.once && !PICKUPS.some(p => p.effects.includes(e)));
    assert.ok(unlimited || pickups + onceKeys.size >= objective.count, `${ref} needs ${objective.count} sources`);
  }
});

test("quests start, progress once per source, become ready and pay rewards once", () => {
  let { state, events } = applyEffects(createState(), [{ start: "q_olympus" }]);
  assert.equal(questStatus(state, "q_olympus"), "active");
  assert.ok(events.some(e => e.type === "questStart"));
  ({ state } = applyEffects(state, [{ progress: "q_olympus.gods", once: "god_zeus" }]));
  ({ state } = applyEffects(state, [{ progress: "q_olympus.gods", once: "god_zeus" }]));
  assert.equal(state.quests.q_olympus.progress.gods, 1, "talking twice to Zeus counts once");
  for (const god of ["hera", "poseidon", "athena", "apollo"]) ({ state } = applyEffects(state, [{ progress: "q_olympus.gods", once: `god_${god}` }]));
  ({ state, events } = applyEffects(state, [{ progress: "q_olympus.gods", once: "god_ares" }]));
  assert.ok(events.some(e => e.type === "questReady" && e.id === "q_olympus"));
  assert.equal(npcMarker(state, npc("lysimache")), "?");
  const before = state.kleos;
  ({ state, events } = applyEffects(state, [{ complete: "q_olympus" }]));
  assert.equal(questStatus(state, "q_olympus"), "done");
  assert.ok(state.items.includes("laurel"));
  assert.ok(events.some(e => e.type === "scroll"));
  assert.equal(state.kleos, before + 80);
  ({ state, events } = applyEffects(state, [{ complete: "q_olympus" }]));
  assert.equal(state.kleos, before + 80, "rewards are not paid twice");
});

test("progress before a quest starts is ignored and does not burn the once-key", () => {
  let { state } = applyEffects(createState(), [{ progress: "q_sparta.helots", once: "dromo" }]);
  assert.equal(state.flags.length, 0);
  ({ state } = applyEffects(state, [{ start: "q_sparta" }, { progress: "q_sparta.helots", once: "dromo" }]));
  assert.equal(state.quests.q_sparta.progress.helots, 1);
});

test("quests cannot be completed early", () => {
  let { state } = applyEffects(createState(), [{ start: "q_army" }, { complete: "q_army" }]);
  assert.equal(questStatus(state, "q_army"), "active");
  assert.equal(state.items.includes("helmet"), false);
});

test("the Bronze Age opens at three scrolls and gated dialogue choices follow it", () => {
  let state = createState();
  const lykonChoices = () => visibleChoices(state, npc("lykon").nodes.start).map(c => c.label);
  assert.ok(lykonChoices().includes("Why can't we sail?"));
  for (const id of ["q_olympus", "q_democracy"]) state.quests[id] = { status: "done", progress: {} };
  assert.equal(bronzeAgeOpen(state), false);
  state.quests.q_alphabet = { status: "active", progress: { letters: 5 } };
  const result = applyEffects(state, [{ complete: "q_alphabet" }]);
  state = result.state;
  assert.equal(scrollCount(state), 3);
  assert.ok(result.events.some(e => e.type === "bronzeAge"));
  assert.ok(lykonChoices().includes("Sail to Crete!"));
});

test("pickups only appear for active quests and are collected once", () => {
  const letter = PICKUPS.find(p => p.id === "letter_theta");
  let state = createState();
  assert.equal(pickupVisible(state, letter), false);
  assert.deepEqual(collectPickup(state, letter.id).events, []);
  ({ state } = applyEffects(state, [{ start: "q_alphabet" }]));
  let events;
  ({ state, events } = collectPickup(state, letter.id));
  assert.equal(state.quests.q_alphabet.progress.letters, 1);
  assert.equal(events[0].type, "pickup");
  assert.equal(collectPickup(state, letter.id).state.quests.q_alphabet.progress.letters, 1);
  ({ state } = collectPickup(state, "coin_0"));
  assert.equal(state.drachmae, 2);
});

test("entry nodes and markers follow quest state, including mid-quest checkpoints", () => {
  let state = createState();
  assert.equal(npcMarker(state, npc("kallias")), "!");
  ({ state } = applyEffects(state, [{ start: "q_army" }]));
  assert.equal(entryNode(state, "kallias"), "active");
  for (const id of ["gear_helmet", "gear_aspis", "gear_dory"]) ({ state } = collectPickup(state, id));
  assert.equal(entryNode(state, "kallias"), "drill");
  assert.equal(npcMarker(state, npc("kallias")), "?");
  assert.equal(npcMarker(state, npc("themistocles")), "•");
  ({ state } = applyEffects(state, [{ progress: "q_army.drill", once: "drill" }, { progress: "q_army.salamis", once: "themistocles" }]));
  assert.equal(entryNode(state, "kallias"), "ready");
  assert.equal(npcMarker(state, npc("themistocles")), null);
});

test("merchant purchases require coins and are one-time", () => {
  const start = npc("sosias").nodes.start;
  let state = createState();
  assert.equal(visibleChoices(state, start).some(c => c.label.includes("lyre")), false);
  state.drachmae = 30;
  const buy = visibleChoices(state, start).find(c => c.label.includes("lyre"));
  ({ state } = applyEffects(state, buy.effects));
  assert.equal(state.drachmae, 15);
  assert.ok(state.items.includes("lyre"));
  assert.equal(visibleChoices(state, start).some(c => c.label.includes("lyre")), false);
});

test("stadion race counts only fast runs and keeps the best time", () => {
  let { state } = applyEffects(createState(), [{ start: "q_stadion" }]);
  ({ state } = recordRace(state, 11.4));
  assert.equal(questStatus(state, "q_stadion"), "active");
  ({ state } = recordRace(state, 8.2));
  assert.equal(questStatus(state, "q_stadion"), "ready");
  ({ state } = recordRace(state, 9.9));
  assert.equal(state.bestRace, 8.2);
  assert.throws(() => recordRace(state, Number.NaN), RangeError);
});

test("ranks rise with kleos", () => {
  assert.equal(rankFor(0).title, "Wanderer");
  assert.equal(rankFor(300).title, "Scholar");
  assert.equal(rankFor(5000).title, "Hero of Hellas");
  assert.equal(rankFor(5000).next, null);
});

test("saves round-trip and malformed or tampered saves are cleaned", () => {
  let { state } = applyEffects(createState(), [{ start: "q_alphabet" }, { learn: "alphabet" }, { give: "owl" }]);
  state.player = { x: 12.5, z: -40, region: "mainland" };
  assert.deepEqual(loadState(saveState(state)), state);
  assert.deepEqual(loadState("{not json"), createState());
  assert.deepEqual(loadState(JSON.stringify({ version: 99 })), createState());
  const hacked = loadState(JSON.stringify({ version: 1, kleos: "lots", drachmae: -50, items: ["owl", "excalibur"], codex: ["alphabet", 7],
    quests: { q_alphabet: { status: "active", progress: { letters: 999 } }, q_fake: { status: "done" }, q_army: { status: "hacked" } },
    player: { x: Infinity, z: 3, region: "atlantis" }, settings: { sound: false } }));
  assert.equal(hacked.kleos, 0);
  assert.equal(hacked.drachmae, 0);
  assert.deepEqual(hacked.items, ["owl"]);
  assert.deepEqual(hacked.codex, ["alphabet"]);
  assert.equal(hacked.quests.q_alphabet.progress.letters, 5);
  assert.equal(hacked.quests.q_fake, undefined);
  assert.equal(hacked.quests.q_army, undefined);
  assert.deepEqual(hacked.player, { x: 0, z: 3, region: "mainland" });
  assert.equal(hacked.settings.sound, false);
});

test("the beacon always points somewhere useful until the story ends", () => {
  let state = createState();
  assert.equal(trackedTarget(state).label, "Clio");
  ({ state } = applyEffects(state, [{ start: "q_main" }]));
  const next = trackedTarget(state);
  assert.ok(next && next.quest !== "q_main");
  ({ state } = applyEffects(state, [{ start: "q_alphabet" }]));
  assert.match(trackedTarget(state).label, /Letter stone/);
});

function rng(seed) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

test("a random explorer can finish the entire story through dialogue and pickups alone", () => {
  for (const seed of [1, 7, 42]) {
    const random = rng(seed);
    let state = createState();
    let victory = false;
    for (let visit = 0; visit < 6000 && !victory; visit++) {
      const reachable = NPCS.filter(n => !REGIONS.find(r => r.id === n.region).bronzeAge || bronzeAgeOpen(state));
      for (const pickup of PICKUPS) if (pickupVisible(state, pickup)) {
        const region = REGIONS.find(r => Math.hypot(r.x - pickup.x, r.z - pickup.z) < r.r + 20 && r.bronzeAge);
        if (!region || bronzeAgeOpen(state)) ({ state } = collectPickup(state, pickup.id));
      }
      if (questStatus(state, "q_stadion") === "active") ({ state } = recordRace(state, 7));
      const person = reachable[Math.floor(random() * reachable.length)];
      let key = entryNode(state, person);
      for (let step = 0; step < 40 && key !== "end"; step++) {
        const node = person.nodes[key];
        let result = applyEffects(state, node.effects);
        state = result.state;
        if (result.events.some(e => e.type === "victory")) victory = true;
        const choices = visibleChoices(state, node);
        const choice = choices[Math.floor(random() * choices.length)];
        result = applyEffects(state, choice.effects);
        state = result.state;
        if (result.events.some(e => e.type === "victory")) victory = true;
        key = choice.next;
      }
    }
    assert.ok(victory, `seed ${seed} reached the ending`);
    assert.equal(scrollCount(state), 8);
    assert.equal(questStatus(state, "q_main"), "done");
    assert.equal(rankFor(state.kleos).title, "Hero of Hellas", `seed ${seed} ends with ${state.kleos} kleos`);
  }
});
