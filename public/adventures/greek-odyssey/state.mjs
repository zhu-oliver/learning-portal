// Pure game-state logic. No DOM or Three.js, so it can run under node:test.
import { CONTENT } from "./content.mjs";

export const SAVE_KEY = "greek-odyssey-save-v1";
const clone = value => JSON.parse(JSON.stringify(value));

export function createState() {
  return {
    version: 1,
    quests: {},
    flags: [],
    codex: [],
    items: [],
    pickups: [],
    kleos: 0,
    drachmae: 0,
    bestRace: null,
    player: { x: 0, z: 16, region: "mainland" },
    settings: { sound: true, music: true },
  };
}

const questById = (content, id) => content.QUESTS.find(q => q.id === id);
const npcById = (content, id) => content.NPCS.find(n => n.id === id);

export function scrollCount(state, content = CONTENT) {
  return content.SCROLL_QUESTS.filter(id => state.quests[id]?.status === "done").length;
}

export function objectiveProgress(state, questId, objectiveId, content = CONTENT) {
  if (questId === "q_main" && objectiveId === "scrolls") return scrollCount(state, content);
  return state.quests[questId]?.progress?.[objectiveId] ?? 0;
}

export function objectiveDone(state, ref, content = CONTENT) {
  const [questId, objectiveId] = ref.split(".");
  const objective = questById(content, questId)?.objectives.find(o => o.id === objectiveId);
  return Boolean(objective) && objectiveProgress(state, questId, objectiveId, content) >= objective.count;
}

export function questStatus(state, questId, content = CONTENT) {
  const quest = questById(content, questId);
  if (!quest) throw new Error(`Unknown quest ${questId}`);
  const entry = state.quests[questId];
  if (!entry) return "available";
  if (entry.status === "done") return "done";
  return quest.objectives.every(o => objectiveDone(state, `${questId}.${o.id}`, content)) ? "ready" : "active";
}

export function bronzeAgeOpen(state, content = CONTENT) {
  return scrollCount(state, content) >= content.BRONZE_AGE_SCROLLS;
}

export function rankFor(kleos, content = CONTENT) {
  let current = content.RANKS[0];
  for (const rank of content.RANKS) if (kleos >= rank.kleos) current = rank;
  const next = content.RANKS.find(rank => rank.kleos > kleos) ?? null;
  return { ...current, next };
}

const asList = value => (Array.isArray(value) ? value : [value]);

export function conditionMet(state, condition, content = CONTENT) {
  if (!condition) return true;
  if (condition.quest && condition.status) {
    const statuses = asList(condition.status);
    if (!statuses.includes(questStatus(state, condition.quest, content))) return false;
  }
  if (condition.objectiveDone && !asList(condition.objectiveDone).every(ref => objectiveDone(state, ref, content))) return false;
  if (condition.objectiveNotDone && asList(condition.objectiveNotDone).some(ref => objectiveDone(state, ref, content))) return false;
  if (condition.scrollsAtLeast !== undefined && scrollCount(state, content) < condition.scrollsAtLeast) return false;
  if (condition.scrollsBelow !== undefined && scrollCount(state, content) >= condition.scrollsBelow) return false;
  if (condition.drachmaeAtLeast !== undefined && state.drachmae < condition.drachmaeAtLeast) return false;
  if (condition.notItem && state.items.includes(condition.notItem)) return false;
  if (condition.item && !state.items.includes(condition.item)) return false;
  if (condition.flag && !state.flags.includes(condition.flag)) return false;
  return true;
}

export function entryNode(state, npcOrId, content = CONTENT) {
  const npc = typeof npcOrId === "string" ? npcById(content, npcOrId) : npcOrId;
  for (const entry of npc.entries ?? []) if (conditionMet(state, entry.if, content)) return entry.node;
  if (npc.gives) {
    const status = questStatus(state, npc.gives, content);
    if (status === "done" && npc.nodes.done) return "done";
    if (status === "ready" && npc.nodes.ready) return "ready";
    if (status === "active" && npc.nodes.active) return "active";
  }
  return "start";
}

export function visibleChoices(state, node, content = CONTENT) {
  return (node.choices ?? []).filter(choice => conditionMet(state, choice.if, content));
}

function addUnique(list, value) {
  if (list.includes(value)) return false;
  list.push(value);
  return true;
}

function grantReward(state, quest, events, content) {
  const reward = quest.reward ?? {};
  state.kleos += reward.kleos ?? 0;
  state.drachmae += reward.drachmae ?? 0;
  if (reward.item && addUnique(state.items, reward.item)) events.push({ type: "item", id: reward.item });
  if (reward.scroll) events.push({ type: "scroll", quest: quest.id, count: scrollCount(state, content) });
}

/** Applies dialogue or pickup effects and returns a new state plus UI events. */
export function applyEffects(previous, effects = [], content = CONTENT) {
  const state = clone(previous);
  const events = [];
  const rankBefore = rankFor(state.kleos, content).title;
  const bronzeBefore = bronzeAgeOpen(state, content);
  for (const effect of effects) {
    if (effect.learn) {
      if (!content.CODEX.some(entry => entry.id === effect.learn)) throw new Error(`Unknown codex entry ${effect.learn}`);
      if (addUnique(state.codex, effect.learn)) { state.kleos += 5; events.push({ type: "learn", id: effect.learn }); }
    }
    if (effect.start) {
      const quest = questById(content, effect.start);
      if (!quest) throw new Error(`Unknown quest ${effect.start}`);
      if (!state.quests[effect.start]) {
        state.quests[effect.start] = { status: "active", progress: Object.fromEntries(quest.objectives.map(o => [o.id, 0])) };
        events.push({ type: "questStart", id: effect.start });
      }
    }
    if (effect.progress) {
      const [questId, objectiveId] = effect.progress.split(".");
      const quest = questById(content, questId);
      const objective = quest?.objectives.find(o => o.id === objectiveId);
      if (!objective) throw new Error(`Unknown objective ${effect.progress}`);
      const entry = state.quests[questId];
      const onceKey = effect.once ? `${questId}:${effect.once}` : null;
      if (entry?.status === "active" && !(onceKey && state.flags.includes(onceKey)) && entry.progress[objectiveId] < objective.count) {
        const wasReady = questStatus(state, questId, content) === "ready";
        entry.progress[objectiveId] += 1;
        if (onceKey) state.flags.push(onceKey);
        state.kleos += 5;
        events.push({ type: "progress", quest: questId, objective: objectiveId, value: entry.progress[objectiveId], count: objective.count });
        if (!wasReady && questStatus(state, questId, content) === "ready") events.push({ type: "questReady", id: questId });
      }
    }
    if (effect.complete) {
      const quest = questById(content, effect.complete);
      if (!quest) throw new Error(`Unknown quest ${effect.complete}`);
      if (questStatus(state, quest.id, content) === "ready") {
        state.quests[quest.id].status = "done";
        events.push({ type: "questComplete", id: quest.id });
        grantReward(state, quest, events, content);
        if (quest.id === "q_main") events.push({ type: "victory" });
      }
    }
    if (effect.give && addUnique(state.items, effect.give)) events.push({ type: "item", id: effect.give });
    if (effect.drachmae) { state.drachmae = Math.max(0, state.drachmae + effect.drachmae); events.push({ type: "drachmae", amount: effect.drachmae }); }
    if (effect.kleos) state.kleos += effect.kleos;
    if (effect.travel) events.push({ type: "travel", to: effect.travel });
    if (effect.race) events.push({ type: "race", id: effect.race });
  }
  const rankAfter = rankFor(state.kleos, content).title;
  if (rankAfter !== rankBefore) events.push({ type: "rank", title: rankAfter });
  if (!bronzeBefore && bronzeAgeOpen(state, content)) events.push({ type: "bronzeAge" });
  return { state, events };
}

export function pickupVisible(state, pickup, content = CONTENT) {
  if (state.pickups.includes(pickup.id)) return false;
  if (!pickup.quest) return true;
  return questStatus(state, pickup.quest, content) === "active";
}

export function collectPickup(previous, pickupId, content = CONTENT) {
  const pickup = content.PICKUPS.find(p => p.id === pickupId);
  if (!pickup) throw new Error(`Unknown pickup ${pickupId}`);
  if (!pickupVisible(previous, pickup, content)) return { state: previous, events: [] };
  const marked = clone(previous);
  marked.pickups.push(pickup.id);
  const result = applyEffects(marked, pickup.effects, content);
  result.events.unshift({ type: "pickup", id: pickup.id, kind: pickup.kind });
  return result;
}

/** Returns "!", "?", "•" or null for the marker above an NPC. */
export function npcMarker(state, npc, content = CONTENT) {
  if (npc.gives) {
    const status = questStatus(state, npc.gives, content);
    if (status === "available") return "!";
    if (status === "ready") return "?";
    if (status === "active" && (npc.entries ?? []).some(entry => entry.node !== "hint" && conditionMet(state, entry.if, content))) return "?";
  }
  if (npc.objective) {
    const { quest, once } = npc.objective;
    if (questStatus(state, quest, content) === "active" && !state.flags.includes(`${quest}:${once}`)) return "•";
  }
  return null;
}

export function recordRace(previous, seconds, content = CONTENT) {
  if (!Number.isFinite(seconds) || seconds <= 0) throw new RangeError("Race time must be positive.");
  const state = clone(previous);
  state.bestRace = state.bestRace === null ? seconds : Math.min(state.bestRace, seconds);
  if (seconds <= content.RACE.limit) return applyEffects(state, [{ progress: "q_stadion.run" }], content);
  return { state, events: [] };
}

/** The quest location the golden beacon should point at. */
export function trackedTarget(state, content = CONTENT) {
  const actives = content.QUESTS.filter(q => q.id !== "q_main" && ["active", "ready"].includes(questStatus(state, q.id, content)));
  const quest = actives.find(q => questStatus(state, q.id, content) === "ready") ?? actives[0];
  if (quest) {
    const giver = npcById(content, quest.giver);
    if (questStatus(state, quest.id, content) === "active") {
      const pickup = content.PICKUPS.find(p => p.quest === quest.id && pickupVisible(state, p, content));
      if (pickup) return { quest: quest.id, x: pickup.x, z: pickup.z, label: pickup.label };
      const helper = content.NPCS.find(n => n.objective?.quest === quest.id && npcMarker(state, n, content) === "•");
      if (helper) return { quest: quest.id, x: helper.x, z: helper.z, label: helper.name };
    }
    return { quest: quest.id, x: giver.x, z: giver.z, label: giver.name };
  }
  const main = questStatus(state, "q_main", content);
  if (main === "available" || main === "ready") { const clio = npcById(content, "clio"); return { quest: "q_main", x: clio.x, z: clio.z, label: "Clio" }; }
  if (main === "done") return null;
  const next = content.QUESTS.find(q => !q.optional && q.id !== "q_main" && questStatus(state, q.id, content) === "available"
    && (!content.REGIONS.find(r => r.id === q.region)?.bronzeAge || bronzeAgeOpen(state, content)));
  if (!next) return null;
  const giver = npcById(content, next.giver);
  return { quest: next.id, x: giver.x, z: giver.z, label: giver.name };
}

const finite = (value, fallback) => (Number.isFinite(value) ? value : fallback);

/** Parses a saved game, discarding anything unknown or malformed. */
export function loadState(json, content = CONTENT) {
  const fresh = createState();
  let raw;
  try { raw = typeof json === "string" ? JSON.parse(json) : json; } catch { return fresh; }
  if (!raw || typeof raw !== "object" || raw.version !== 1) return fresh;
  const known = (list, ids) => (Array.isArray(list) ? [...new Set(list.filter(v => typeof v === "string" && ids.has(v)))] : []);
  const state = fresh;
  state.codex = known(raw.codex, new Set(content.CODEX.map(c => c.id)));
  state.items = known(raw.items, new Set(Object.keys(content.ITEMS)));
  state.pickups = known(raw.pickups, new Set(content.PICKUPS.map(p => p.id)));
  state.flags = Array.isArray(raw.flags) ? [...new Set(raw.flags.filter(f => typeof f === "string" && f.length < 80))] : [];
  state.kleos = Math.max(0, Math.floor(finite(raw.kleos, 0)));
  state.drachmae = Math.max(0, Math.floor(finite(raw.drachmae, 0)));
  state.bestRace = Number.isFinite(raw.bestRace) && raw.bestRace > 0 ? raw.bestRace : null;
  for (const quest of content.QUESTS) {
    const entry = raw.quests?.[quest.id];
    if (!entry || !["active", "done"].includes(entry.status)) continue;
    const progress = {};
    for (const o of quest.objectives) progress[o.id] = Math.min(o.count, Math.max(0, Math.floor(finite(entry.progress?.[o.id], 0))));
    state.quests[quest.id] = { status: entry.status, progress };
  }
  const p = raw.player ?? {};
  state.player = { x: finite(p.x, 0), z: finite(p.z, 16), region: p.region === "crete" ? "crete" : "mainland" };
  state.settings = { sound: raw.settings?.sound !== false, music: raw.settings?.music !== false };
  return state;
}

export function saveState(state) {
  return JSON.stringify(state);
}
