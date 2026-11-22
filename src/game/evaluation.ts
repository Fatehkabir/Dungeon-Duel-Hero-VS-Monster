/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { bfsPath, getHeroStrategicObjective, getTacticalDistance } from './bfs';
import { GameState } from './models';
import { calculateDamage, getHeroCurrentAttack } from './rules';

export interface EvaluationWeights {
  hpWeight: number;             // Relative HP impact
  weaponBonus: number;          // Carrying equipped weapon
  potionWeight: number;         // Each carried potion
  keyWeight: number;            // Carrying keys
  treasureWeight: number;       // Carrying required treasure
  exitProximityWeight: number;  // Proximity to exit when holding treasure
  goalProximityWeight: number;  // Distance to current key/relic objective
  combatEngagementWeight: number; // Positive when hero has winning combat math, negative when weak
}

export const DEFAULT_WEIGHTS: EvaluationWeights = {
  hpWeight: 1.5,
  weaponBonus: 25.0,
  potionWeight: 12.0,
  keyWeight: 8.0,
  treasureWeight: 60.0,
  exitProximityWeight: 5.0,
  goalProximityWeight: 2.0,
  combatEngagementWeight: 3.0,
};

export const TERMINAL_HERO_WIN = 100000;
export const TERMINAL_MONSTER_WIN = -100000;
export const TERMINAL_DRAW = 0;

/**
 * True for scores produced by a decided game. Terminal scores are 100000 minus the number of actions
 * taken, so a fixed "within 50 of 100000" test stops matching after turn 50.
 */
export function isTerminalScore(score: number): boolean {
  return Number.isFinite(score) && Math.abs(score) > TERMINAL_HERO_WIN / 2;
}

/**
 * Evaluates the game state from the HERO perspective.
 * Positive values favor the Hero, negative values favor the Monster.
 * Hero maximizes this value; Monster minimizes it.
 */
export function evaluateHeroPerspective(
  state: GameState,
  weights: EvaluationWeights = DEFAULT_WEIGHTS
): number {
  // Terminal checks dominate all nonterminal heuristics
  if (state.outcome) {
    if (state.outcome.outcome === 'HERO_WIN') {
      // Reward faster wins
      return TERMINAL_HERO_WIN - state.actionsTaken;
    } else if (state.outcome.outcome === 'MONSTER_WIN') {
      // Penalize faster losses
      return TERMINAL_MONSTER_WIN + state.actionsTaken;
    } else {
      return TERMINAL_DRAW;
    }
  }

  // 1. Health differential
  const heroHpScore = state.hero.hp;
  const monsterHpScore = state.monster.hp;
  const hpDelta = (heroHpScore - monsterHpScore) * weights.hpWeight;

  // 2. Equipment & items
  const weaponScore = state.inventory.hasWeapon ? weights.weaponBonus : 0;
  const potionScore = state.inventory.potions * weights.potionWeight;
  const keyScore = state.inventory.keys * weights.keyWeight;
  const treasureScore = state.inventory.hasTreasure ? weights.treasureWeight : 0;

  // 3. Combat advantage analysis
  const heroAtk = getHeroCurrentAttack(state.inventory.hasWeapon, state.hero.baseAttack);
  const heroDamageDealt = calculateDamage(heroAtk, state.monster.defense);
  const monsterDamageDealt = calculateDamage(state.monster.baseAttack, state.hero.defense);

  // Turns for Hero to kill Monster vs Monster to kill Hero
  const turnsToKillMonster = Math.ceil(state.monster.hp / heroDamageDealt);
  const turnsToKillHero = Math.ceil(state.hero.hp / monsterDamageDealt);

  // Hero is winning if they can kill the monster first. Whoever moves next strikes first, so the
  // hero needs to be strictly faster when it is the monster's turn.
  const isWinningInCombat =
    state.activeActor === 'HERO'
      ? turnsToKillMonster <= turnsToKillHero
      : turnsToKillMonster < turnsToKillHero;
  const tacticalDist = getTacticalDistance(state);
  const boundedDist = Number.isFinite(tacticalDist) ? tacticalDist : 10;

  let combatScore = 0;
  if (isWinningInCombat) {
    // An equipped, strong Hero wants to close distance or engage Monster!
    combatScore = (10 - boundedDist) * weights.combatEngagementWeight;
  } else {
    // A weak or unequipped Hero prefers separation to gather resources or unlock exit
    combatScore = boundedDist * weights.combatEngagementWeight;
  }

  // 4. Progress toward exit if carrying treasure
  let exitProgressScore = 0;
  if (state.inventory.hasTreasure) {
    let exitPos = { x: 0, y: 0 };
    for (let y = 0; y < state.height; y++) {
      for (let x = 0; x < state.width; x++) {
        if (state.tiles[y][x] === 'EXIT') {
          exitPos = { x, y };
        }
      }
    }
    const toExit = bfsPath(
      state.tiles,
      state.hero.pos,
      exitPos,
      state.width,
      state.height,
      [state.monster.pos],
      false
    );
    if (Number.isFinite(toExit.distance)) {
      exitProgressScore = Math.max(0, 15 - toExit.distance) * weights.exitProximityWeight;
    }
  }

  // 5. Progress toward the current key, door, treasure, or weapon
  let goalProgressScore = 0;
  if (!state.inventory.hasTreasure) {
    const objective = getHeroStrategicObjective(state);
    const goalDistance = objective.pathResult?.distance;
    if (goalDistance !== undefined && Number.isFinite(goalDistance)) {
      goalProgressScore = Math.max(0, 15 - goalDistance) * weights.goalProximityWeight;
    }
  }

  // Total composite heuristic
  const totalScore =
    hpDelta +
    weaponScore +
    potionScore +
    keyScore +
    treasureScore +
    combatScore +
    exitProgressScore +
    goalProgressScore;

  return totalScore;
}
