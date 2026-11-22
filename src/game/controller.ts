/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { bfsPath, getHeroStrategicObjective, getTacticalDistance } from './bfs';
import { isTerminalScore } from './evaluation';
import { Action, Actor, DecisionTelemetry, Difficulty, GameState, Position } from './models';
import { mctsSearch } from './mcts';
import { minimaxSearch } from './minimax';
import { decisiveActions, DIRECTIONS, isOrthogonallyAdjacent, legalActions } from './rules';
import { avoidsUnwinnableDuel, retreatAction, SAFE_HEAL_HP_FRACTION, shouldRetreat } from './retreat';

export interface AgentConfig {
  heroDifficulty: Difficulty;
  monsterDifficulty: Difficulty;
  thinkingDeadlineMs?: number; // default e.g. 250ms or unbounded
}

function moveDestination(state: GameState, action: Action): Position | null {
  if (
    action.type !== 'MOVE_UP' &&
    action.type !== 'MOVE_DOWN' &&
    action.type !== 'MOVE_LEFT' &&
    action.type !== 'MOVE_RIGHT'
  ) {
    return null;
  }
  const pos = state.activeActor === 'HERO' ? state.hero.pos : state.monster.pos;
  const delta = DIRECTIONS[action.type];
  return { x: pos.x + delta.x, y: pos.y + delta.y };
}

/** Cell this actor stepped off on their previous turn. Returning there is the usual two-step loop. */
function cellJustLeft(state: GameState): Position | null {
  const own = state.history.filter((entry) => entry.actor === state.activeActor);
  if (own.length < 2) return null;
  const prior = own[own.length - 2];
  return state.activeActor === 'HERO' ? prior.heroPos : prior.monsterPos;
}

function avoidReverse(state: GameState, action: Action, actions: Action[]): Action {
  const back = cellJustLeft(state);
  const dest = moveDestination(state, action);
  if (!back || !dest || dest.x !== back.x || dest.y !== back.y) return action;

  const alternatives = actions.filter((candidate) => {
    const next = moveDestination(state, candidate);
    return !next || next.x !== back.x || next.y !== back.y;
  });
  return alternatives.find((candidate) => candidate.type.startsWith('MOVE_')) ?? alternatives[0] ?? action;
}

function strategicAction(state: GameState): Action | null {
  const actions = decisiveActions(legalActions(state));
  if (actions.length === 0) return null;
  const hero = state.hero.pos;
  const monster = state.monster.pos;
  const adjacent = isOrthogonallyAdjacent(hero, monster);

  if (state.activeActor === 'HERO') {
    const potion = actions.find((action) => action.type === 'USE_POTION');
    // Heal while it is safe: out of melee, hurt enough that a full +30 is not wasted.
    if (
      potion &&
      !adjacent &&
      state.hero.hp <= state.hero.maxHp * SAFE_HEAL_HP_FRACTION &&
      state.hero.hp <= state.hero.maxHp - 30
    ) {
      return potion;
    }
    const attack = actions.find((action) => action.type === 'ATTACK');
    if (attack) return attack;
    const pickup = actions.find((action) => action.type === 'PICK_UP');
    if (pickup) return pickup;
    const door = actions.find((action) => action.type === 'OPEN_DOOR');
    if (door) return door;

    const objective = getHeroStrategicObjective(state);
    const step = objective.pathResult?.action;
    const move = step ? actions.find((action) => action.type === step) : undefined;
    if (move) return avoidReverse(state, move, actions);

    // The monster is standing in the only corridor. Press toward it instead of
    // retreating, which is what turns a blocked path into a two-step loop.
    const chase = bfsPath(state.tiles, hero, monster, state.width, state.height, [monster], true);
    if (chase.action) {
      const chaseMove = actions.find((action) => action.type === chase.action);
      if (chaseMove) return avoidReverse(state, chaseMove, actions);
    }
  } else {
    const attack = actions.find((action) => action.type === 'ATTACK');
    if (attack) return attack;
    const path = bfsPath(
      state.tiles,
      state.monster.pos,
      state.hero.pos,
      state.width,
      state.height,
      [state.hero.pos],
      true
    );
    if (path.action) {
      const move = actions.find((action) => action.type === path.action);
      if (move) return avoidReverse(state, move, actions);
    }
  }

  const fallback = actions.find((action) => action.type !== 'WAIT') ?? actions[0];
  return avoidReverse(state, fallback, actions);
}

function sameAction(a: Action, b: Action): boolean {
  return (
    a.type === b.type &&
    a.target?.x === b.target?.x &&
    a.target?.y === b.target?.y
  );
}

/** Does `score` (hero perspective) mean the given actor has a forced win / forced loss? */
function isForcedWin(actor: Actor, score: number): boolean {
  return isTerminalScore(score) && (actor === 'HERO' ? score > 0 : score < 0);
}
function isForcedLoss(actor: Actor, score: number): boolean {
  return isTerminalScore(score) && (actor === 'HERO' ? score < 0 : score > 0);
}

/**
 * Record whether the actor that just moved was retreating, so the next decision can apply
 * hysteresis. Call after applyAction with the telemetry that produced the action.
 */
export function withRetreatMemory(
  state: GameState,
  actor: Actor,
  telemetry: Pick<DecisionTelemetry, 'mode'>
): GameState {
  return {
    ...state,
    retreating: {
      HERO: false,
      MONSTER: false,
      ...state.retreating,
      [actor]: telemetry.mode === 'RETREAT',
    },
  };
}

/** Last-resort decision used by the UI if the search layer throws, so a match never freezes silently. */
export function fallbackDecision(state: GameState, error: unknown): DecisionTelemetry {
  const action = decisiveActions(legalActions(state))[0] ?? { type: 'WAIT' as const };
  return {
    actor: state.activeActor,
    actionIndex: state.actionsTaken,
    algorithm: 'MINIMAX',
    bfsDistance: getTacticalDistance(state),
    requestedDepthOrIterations: 0,
    completedDepthOrIterations: 0,
    nodesOrRollouts: 0,
    elapsedMs: 0,
    action,
    mode: 'ADVANCE',
    explanation: `AI error (${error instanceof Error ? error.message : String(error)}); falling back to ${action.type}.`,
  };
}

/** Decide what the agent wants to do: break contact when hurt, otherwise follow its objective. */
function planAction(state: GameState): {
  action: Action;
  mode: 'ADVANCE' | 'RETREAT';
  reason: string;
} {
  const actor = state.activeActor;
  const agent = actor === 'HERO' ? state.hero : state.monster;
  if (shouldRetreat(state)) {
    const actions = decisiveActions(legalActions(state));
    const flee = retreatAction(state, actions);
    const hp = `${agent.hp}/${agent.maxHp} HP`;
    const why = avoidsUnwinnableDuel(state)
      ? 'Unarmed and outmatched'
      : `Losing the fight at ${hp}`;
    if (flee) {
      const what =
        flee.type === 'USE_POTION'
          ? 'drinking a potion'
          : flee.type === 'PICK_UP'
          ? 'grabbing the potion underfoot'
          : flee.type === 'WAIT'
          ? 'holding position out of reach to recover'
          : `breaking contact with ${flee.type}`;
      return { action: flee, mode: 'RETREAT', reason: `${why}: ${what}.` };
    }
    const fight = strategicAction(state) ?? actions[0];
    return {
      action: fight,
      mode: 'RETREAT',
      reason: `${why} and cornered: fighting back with ${fight.type}.`,
    };
  }
  const action = strategicAction(state) ?? decisiveActions(legalActions(state))[0];
  return {
    action,
    mode: 'ADVANCE',
    reason:
      action.type === 'ATTACK'
        ? 'Striking.'
        : `Pressing the ${actor === 'HERO' ? 'objective' : 'pursuit'} with ${action.type}.`,
  };
}

export function computeNextAiAction(
  state: GameState,
  config: AgentConfig
): DecisionTelemetry {
  const actor = state.activeActor;
  const difficulty = actor === 'HERO' ? config.heroDifficulty : config.monsterDifficulty;
  const deadlineMs = config.thinkingDeadlineMs;

  // A & B: Compute tactical distance between agents
  const dist = getTacticalDistance(state);

  // C & D: Pipeline branch: if distance <= 3, use Minimax; otherwise use MCTS
  if (dist <= 3) {
    // Minimax Alpha-Beta Search
    let depth = 4;
    if (difficulty === 'easy') depth = 2;
    else if (difficulty === 'medium') depth = 4;
    else if (difficulty === 'hard') depth = 6;

    const res = minimaxSearch(state, {
      depth,
      deadlineMs,
      enableMoveOrdering: true,
    });

    const plan = planAction(state);
    let action = plan.action;
    let searchOverrode = false;

    // Lookahead only overrides the plan when it is certain: it sees a forced win, or the plan walks
    // into a forced loss that another move avoids. Deeper search (harder difficulty) sees more.
    if (res.completedDepth >= 1 && !sameAction(res.action, action)) {
      const planScore = res.candidateScores.find((c) => c.action === action.type)?.score;
      if (
        isForcedWin(actor, res.score) ||
        (planScore !== undefined &&
          isForcedLoss(actor, planScore) &&
          !isForcedLoss(actor, res.score))
      ) {
        action = res.action;
        searchOverrode = true;
      }
    }

    const explanation = `Opponent within tactical combat range (${dist} ${dist === 1 ? 'tile' : 'tiles'}). ${
      searchOverrode
        ? `Minimax found a forced line, playing ${action.type}.`
        : plan.reason
    } Minimax depth ${res.completedDepth}/${res.requestedDepth}.`;

    return {
      actor,
      actionIndex: state.actionsTaken,
      algorithm: 'MINIMAX',
      bfsDistance: dist,
      requestedDepthOrIterations: res.requestedDepth,
      completedDepthOrIterations: res.completedDepth,
      nodesOrRollouts: res.nodesSearched,
      elapsedMs: res.elapsedMs,
      evaluationScore: res.score,
      action,
      mode: plan.mode,
      searchOverrode,
      explanation,
      rootCandidates: res.candidateScores.map((c) => ({
        action: c.action,
        scoreOrVisits: c.score,
      })),
    };
  } else {
    // Monte Carlo Tree Search
    let iterations = 500;
    if (difficulty === 'easy') iterations = 100;
    else if (difficulty === 'medium') iterations = 500;
    else if (difficulty === 'hard') iterations = 2000;

    const res = mctsSearch(state, {
      iterations,
      deadlineMs,
      explorationConstant: Math.SQRT2,
      maxRolloutSteps: 20,
    });

    const plan = planAction(state);
    const action = plan.action;
    const explanation = `Opponent at strategic distance (${Number.isFinite(dist) ? dist + ' tiles' : 'unreachable'}). ${plan.reason} (${res.completedIterations} MCTS rollouts, advisory at this range).`;

    return {
      actor,
      actionIndex: state.actionsTaken,
      algorithm: 'MCTS',
      bfsDistance: dist,
      requestedDepthOrIterations: res.requestedIterations,
      completedDepthOrIterations: res.completedIterations,
      nodesOrRollouts: res.completedIterations,
      elapsedMs: res.elapsedMs,
      action,
      mode: plan.mode,
      explanation,
      rootCandidates: res.rootActionStats.map((c) => ({
        action: c.action,
        scoreOrVisits: c.visits,
      })),
    };
  }
}
