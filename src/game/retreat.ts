/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { computeDistanceMap, getHeroStrategicObjective } from './bfs';
import { Action, Actor, AgentState, GameState, Position } from './models';
import {
  calculateDamage,
  DIRECTIONS,
  getHeroCurrentAttack,
  isOrthogonallyAdjacent,
} from './rules';

/**
 * Optional extra: an unarmed Hero that would lose a straight fight never trades blows (whatever its
 * HP) and fetches the weapon with the Monster in tow. Off by default: at full HP nothing changes
 * between turns, so a deterministic dodge can repeat forever (stalemates / loop detector failures).
 */
export const retreatConfig = { avoidUnwinnableDuels: false };

/** An agent at or below this fraction of max HP always tries to break contact (unless it wins the race). */
export const RETREAT_HP_FRACTION = 0.35;
/** Between 35% and this fraction, an agent breaks contact as soon as the damage math says it will lose. */
export const LOSING_HP_FRACTION = 0.6;
/** Once retreating, keep recovering until HP reaches this fraction (prevents flip-flopping). */
export const RECOVER_HP_FRACTION = 0.8;
/** Below this fraction a hurt Hero heads for potions and drinks/uses them while it is safe. */
export const SAFE_HEAL_HP_FRACTION = 0.6;

/** Bonus (in territory-tile units of 10) for the step that advances the Hero's objective. */
const OBJECTIVE_PULL = 150;

function agentOf(state: GameState, actor: Actor): AgentState {
  return actor === 'HERO' ? state.hero : state.monster;
}

function otherActor(actor: Actor): Actor {
  return actor === 'HERO' ? 'MONSTER' : 'HERO';
}

/** Damage one landed hit by `actor` deals to the other side. */
export function damagePerHit(state: GameState, actor: Actor): number {
  if (actor === 'HERO') {
    return calculateDamage(
      getHeroCurrentAttack(state.inventory.hasWeapon, state.hero.baseAttack),
      state.monster.defense
    );
  }
  return calculateDamage(state.monster.baseAttack, state.hero.defense);
}

/**
 * If the active actor trades blows from here and strikes first, does it kill the opponent no later
 * than the opponent kills it? Damage is deterministic, so this is exact (ignoring potions/recovery).
 */
export function winsDamageRace(state: GameState): boolean {
  const me = state.activeActor;
  const opp = otherActor(me);
  const myHitsNeeded = Math.ceil(agentOf(state, opp).hp / damagePerHit(state, me));
  const oppHitsNeeded = Math.ceil(agentOf(state, me).hp / damagePerHit(state, opp));
  return myHitsNeeded <= oppHitsNeeded;
}

/** Is there a weapon the Hero has not picked up yet? */
function weaponOnGround(state: GameState): boolean {
  return state.items.some((i) => i.type === 'WEAPON');
}

/**
 * An unarmed Hero that would lose a straight fight (5 damage vs the Monster's 13) must not trade
 * blows, whatever its HP. An agent that keeps moving cannot be hit by an equal-speed pursuer, so it
 * keeps the Monster in tow and fetches the weapon first. Only applies while a weapon is on the map
 * and `retreatConfig.avoidUnwinnableDuels` is enabled.
 */
export function avoidsUnwinnableDuel(state: GameState): boolean {
  if (!retreatConfig.avoidUnwinnableDuels) return false;
  if (state.activeActor !== 'HERO' || state.inventory.hasWeapon || !weaponOnGround(state)) return false;
  const near = isOrthogonallyAdjacent(state.hero.pos, state.monster.pos) ||
    Math.abs(state.hero.pos.x - state.monster.pos.x) + Math.abs(state.hero.pos.y - state.monster.pos.y) <= 2;
  return near && !winsDamageRace(state);
}

/**
 * Should the active actor break off the fight?
 * - At or below 35% HP: yes.
 * - Between 35% and 60% HP: yes as soon as it would lose a straight fight ("realizes it will lose").
 * - Once retreating it keeps going until HP recovers to 80%, so it does not flip-flop.
 * - Never when it would still win the damage race: finishing the opponent is the best escape.
 */
export function shouldRetreat(state: GameState): boolean {
  if (avoidsUnwinnableDuel(state)) return true;
  const actor = state.activeActor;
  const me = agentOf(state, actor);
  const frac = me.hp / me.maxHp;
  const losing = !winsDamageRace(state);
  const wasRetreating = state.retreating?.[actor] === true;
  const hurt =
    frac <= RETREAT_HP_FRACTION ||
    (losing && frac <= LOSING_HP_FRACTION) ||
    (wasRetreating && frac < RECOVER_HP_FRACTION);
  return hurt && losing;
}

function moveDestination(from: Position, action: Action): Position | null {
  if (
    action.type !== 'MOVE_UP' &&
    action.type !== 'MOVE_DOWN' &&
    action.type !== 'MOVE_LEFT' &&
    action.type !== 'MOVE_RIGHT'
  ) {
    return null;
  }
  const d = DIRECTIONS[action.type];
  return { x: from.x + d.x, y: from.y + d.y };
}

function findExit(state: GameState): Position | null {
  for (let y = 0; y < state.height; y++) {
    for (let x = 0; x < state.width; x++) {
      if (state.tiles[y][x] === 'EXIT') return { x, y };
    }
  }
  return null;
}

/**
 * Picks the retreat move for the active actor, or null when it is cornered (then it should fight).
 * `actions` are the legal decisive actions.
 *
 * Priority:
 *  1. Hero drinks a carried potion when hurt (heals 30, more than the Monster's hit).
 *  2. Hero picks up an item underfoot / opens an adjacent door if that turn is not spent taking a
 *     lethal hit.
 *  3. Otherwise move to the neighbouring tile with the best escape score:
 *     - never step next to the opponent if any alternative exists,
 *     - prefer tiles from which it reaches more of the map before the opponent does (avoids dead
 *       ends and favours loops around pillars),
 *     - Hero keeps advancing its objective, is pulled toward a potion when hurt and toward the weapon
 *       when unarmed, and toward the exit when carrying the treasure, if it gets there first.
 *  4. No safe step: hold position and recover if not in melee, otherwise null (cornered).
 */
export function retreatAction(state: GameState, actions: Action[]): Action | null {
  const actor = state.activeActor;
  const me = agentOf(state, actor).pos;
  const opp = agentOf(state, otherActor(actor)).pos;
  const adjacent = isOrthogonallyAdjacent(me, opp);

  if (actor === 'HERO') {
    const potion = actions.find((a) => a.type === 'USE_POTION');
    if (potion && state.hero.hp <= state.hero.maxHp - 30) return potion; // no wasted healing

    // Item and door actions cost a turn; take them only if that turn is not spent eating a lethal hit.
    const survivesAHit = state.hero.hp > damagePerHit(state, 'MONSTER');
    if (!adjacent || survivesAHit) {
      const pickup = actions.find((a) => a.type === 'PICK_UP');
      if (pickup) return pickup;
      const door = actions.find((a) => a.type === 'OPEN_DOOR');
      if (door) return door;
    }
  }

  const exit = actor === 'HERO' && state.inventory.hasTreasure ? findExit(state) : null;
  const hurtHero =
    actor === 'HERO' && state.hero.hp <= state.hero.maxHp * SAFE_HEAL_HP_FRACTION;
  const potions =
    hurtHero && state.inventory.potions === 0
      ? state.items.filter((i) => i.type === 'POTION').map((i) => i.pos)
      : [];
  const weapons =
    actor === 'HERO' && !state.inventory.hasWeapon
      ? state.items.filter((i) => i.type === 'WEAPON').map((i) => i.pos)
      : [];

  // Keep making progress on the objective while staying out of reach (key, door, weapon, relic...).
  const objectiveStep =
    actor === 'HERO' ? getHeroStrategicObjective(state).pathResult?.action ?? null : null;

  const candidates: {
    action: Action;
    dest: Position;
    exposed: boolean;
    territory: number;
    score: number;
    isObjective: boolean;
  }[] = [];

  for (const action of actions) {
    const dest = moveDestination(me, action);
    if (!dest) continue;

    const exposed = isOrthogonallyAdjacent(dest, opp);
    const myMap = computeDistanceMap(state.tiles, dest, state.width, state.height, [opp]);
    const oppMap = computeDistanceMap(state.tiles, opp, state.width, state.height, [dest]);

    // Territory: tiles I can reach strictly before the opponent (it moves next).
    let territory = 0;
    for (let y = 0; y < state.height; y++) {
      for (let x = 0; x < state.width; x++) {
        if (myMap[y][x] < oppMap[y][x]) territory++;
      }
    }
    const sepRaw = oppMap[dest.y][dest.x];
    const separation = Number.isFinite(sepRaw) ? sepRaw : 20;

    let score = territory * 10 + separation * 5;
    if (exposed) score -= 100000;
    candidates.push({ action, dest, exposed, territory, score, isObjective: action.type === objectiveStep });

    // Pull toward a potion that can be reached, picked up and drunk before being caught.
    let nearestPotion = Infinity;
    for (const p of potions) {
      const mine = myMap[p.y][p.x];
      if (mine + 2 <= oppMap[p.y][p.x] && mine < nearestPotion) nearestPotion = mine;
    }
    if (Number.isFinite(nearestPotion)) score += (30 - nearestPotion) * 15;

    // Pull toward the weapon: it turns a lost duel into a won one.
    let nearestWeapon = Infinity;
    for (const w of weapons) {
      const mine = myMap[w.y][w.x];
      if (mine + 2 <= oppMap[w.y][w.x] && mine < nearestWeapon) nearestWeapon = mine;
    }
    if (Number.isFinite(nearestWeapon)) score += (30 - nearestWeapon) * 18;

    // Extraction wins the game outright, so a clear lead to the exit dominates everything else.
    if (exit && myMap[exit.y][exit.x] < oppMap[exit.y][exit.x]) {
      score += (40 - myMap[exit.y][exit.x]) * 25;
    }

  }

  // The objective step only earns its bonus if it does not lead into a much smaller pocket of the map.
  const maxTerritory = Math.max(0, ...candidates.filter((c) => !c.exposed).map((c) => c.territory));
  let best: { action: Action; score: number; exposed: boolean } | null = null;
  for (const c of candidates) {
    const score =
      c.score + (c.isObjective && c.territory >= maxTerritory * 0.5 ? OBJECTIVE_PULL : 0);
    if (best === null || score > best.score) best = { action: c.action, score, exposed: c.exposed };
  }

  if (best && !best.exposed) return best.action;

  // No step avoids contact.
  if (!adjacent) {
    const wait = actions.find((a) => a.type === 'WAIT');
    if (wait) return wait;
    // WAIT is stripped from decisive actions while others exist; hold position explicitly.
    return { type: 'WAIT' };
  }
  return null; // cornered: fight back
}
