/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { bfsPath, getHeroStrategicObjective, getTacticalDistance } from './bfs';
import { evaluateHeroPerspective } from './evaluation';
import { Action, ActionType, Actor, GameState } from './models';
import { applyAction, decisiveActions, legalActions } from './rules';

export interface MctsNode {
  state: GameState;
  action: Action | null; // action that led to this node
  actor: Actor; // actor who is to move at this node
  parent: MctsNode | null;
  children: MctsNode[];
  untriedActions: Action[];
  visits: number;
  totalHeroReward: number; // accumulated reward from HERO perspective in [0, 1]
}

export interface MctsResult {
  action: Action;
  requestedIterations: number;
  completedIterations: number;
  avgRolloutLength: number;
  elapsedMs: number;
  rootActionStats: { action: ActionType; visits: number; winRate: number }[];
}

export interface MctsOptions {
  iterations: number;
  deadlineMs?: number;
  explorationConstant?: number; // default Math.SQRT2
  maxRolloutSteps?: number;    // default 20
  seed?: number;
}

/**
 * Normalizes heuristic score to bounded [0, 1] Hero-perspective reward.
 */
function heuristicToReward(heuristicScore: number): number {
  // Typical heuristic scores range from -200 to +200
  // Sigmoid / clamped linear transformation into [0.05, 0.95]
  const clamped = Math.max(-200, Math.min(200, heuristicScore));
  return 0.5 + (clamped / 400) * 0.45;
}

export function mctsSearch(state: GameState, options: MctsOptions): MctsResult {
  const startTime = performance.now();
  const requestedIterations = options.iterations;
  const deadline = options.deadlineMs ? startTime + options.deadlineMs : Infinity;
  const c = options.explorationConstant ?? Math.SQRT2;
  const maxRolloutSteps = options.maxRolloutSteps ?? 20;

  // Root node
  const rootActions = decisiveActions(legalActions(state));
  if (rootActions.length === 0) {
    throw new Error('No legal actions available for MCTS root');
  }

  // Quick check: if only 1 legal action, return immediately
  if (rootActions.length === 1) {
    return {
      action: rootActions[0],
      requestedIterations,
      completedIterations: 0,
      avgRolloutLength: 0,
      elapsedMs: performance.now() - startTime,
      rootActionStats: [{ action: rootActions[0].type, visits: 1, winRate: 0.5 }],
    };
  }

  const root: MctsNode = {
    state,
    action: null,
    actor: state.activeActor,
    parent: null,
    children: [],
    untriedActions: [...rootActions],
    visits: 0,
    totalHeroReward: 0,
  };

  let completedIterations = 0;
  let totalRolloutSteps = 0;

  // Simple pseudo-random generator
  let seed = options.seed ?? 123456789;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let iter = 0; iter < requestedIterations; iter++) {
    if (performance.now() >= deadline) {
      break;
    }

    // 1. Selection
    let node = root;
    while (node.untriedActions.length === 0 && node.children.length > 0) {
      node = selectBestChild(node, c);
    }

    // 2. Expansion
    if (node.untriedActions.length > 0) {
      const actionIndex = Math.floor(rand() * node.untriedActions.length);
      const actionToTry = node.untriedActions.splice(actionIndex, 1)[0];
      const { state: nextState } = applyAction(node.state, actionToTry);

      const childNode: MctsNode = {
        state: nextState,
        action: actionToTry,
        actor: nextState.activeActor,
        parent: node,
        children: [],
        untriedActions: decisiveActions(legalActions(nextState)),
        visits: 0,
        totalHeroReward: 0,
      };

      node.children.push(childNode);
      node = childNode;
    }

    // 3. Simulation / Rollout with BFS-guided heuristic policy
    const { reward: heroReward, steps: rolloutSteps } = runRollout(
      node.state,
      maxRolloutSteps,
      rand
    );
    totalRolloutSteps += rolloutSteps;

    // 4. Backpropagation
    // Hero reward in [0, 1] is backpropagated up to root
    let curr: MctsNode | null = node;
    while (curr !== null) {
      curr.visits += 1;
      curr.totalHeroReward += heroReward;
      curr = curr.parent;
    }

    completedIterations++;
  }

  // Final Action Selection at Root: primary criterion is most visits; tie-break: highest average reward
  let bestChild = root.children[0];
  let maxVisits = -1;

  for (const child of root.children) {
    if (child.visits > maxVisits) {
      maxVisits = child.visits;
      bestChild = child;
    } else if (child.visits === maxVisits) {
      // Tie-break: highest average win rate for the active actor
      const bestWinRate =
        root.actor === 'HERO'
          ? bestChild.totalHeroReward / (bestChild.visits || 1)
          : 1 - bestChild.totalHeroReward / (bestChild.visits || 1);
      const childWinRate =
        root.actor === 'HERO'
          ? child.totalHeroReward / (child.visits || 1)
          : 1 - child.totalHeroReward / (child.visits || 1);
      if (childWinRate > bestWinRate) {
        bestChild = child;
      }
    }
  }

  const rootActionStats = root.children.map((child) => ({
    action: child.action!.type,
    visits: child.visits,
    winRate:
      root.actor === 'HERO'
        ? child.totalHeroReward / (child.visits || 1)
        : 1 - child.totalHeroReward / (child.visits || 1),
  }));

  const avgRolloutLength =
    completedIterations > 0 ? totalRolloutSteps / completedIterations : 0;
  const elapsedMs = performance.now() - startTime;

  return {
    action: bestChild?.action ?? rootActions[0],
    requestedIterations,
    completedIterations,
    avgRolloutLength,
    elapsedMs,
    rootActionStats,
  };
}

/**
 * UCT selection:
 * Hero decision node maximizes: (Q_hero / N) + c * sqrt(ln(N_p) / N_c)
 * Monster decision node minimizes hero reward -> maximizes: (1 - Q_hero / N) + c * sqrt(ln(N_p) / N_c)
 */
function selectBestChild(parent: MctsNode, c: number): MctsNode {
  let bestChild = parent.children[0];
  let bestUct = -Infinity;
  const logParent = Math.log(Math.max(1, parent.visits));
  const actorToMove = parent.state.activeActor;

  for (const child of parent.children) {
    if (child.visits === 0) {
      return child;
    }

    const exploitation =
      actorToMove === 'HERO'
        ? child.totalHeroReward / child.visits
        : 1.0 - child.totalHeroReward / child.visits;

    const exploration = c * Math.sqrt(logParent / child.visits);
    const uctValue = exploitation + exploration;

    if (uctValue > bestUct) {
      bestUct = uctValue;
      bestChild = child;
    }
  }

  return bestChild;
}

/**
 * BFS-guided rollout with controlled randomness.
 */
function runRollout(
  startState: GameState,
  maxSteps: number,
  rand: () => number
): { reward: number; steps: number } {
  let state = startState;
  let steps = 0;

  while (state.outcome === null && steps < maxSteps) {
    steps++;
    const actions = decisiveActions(legalActions(state));
    if (actions.length === 0) break;

    // Pick rollout action guided by BFS & priorities
    const action = selectRolloutAction(state, actions, rand);
    const result = applyAction(state, action);
    state = result.state;
  }

  // Terminal reward or bounded heuristic
  if (state.outcome) {
    if (state.outcome.outcome === 'HERO_WIN') {
      return { reward: 1.0, steps };
    } else if (state.outcome.outcome === 'MONSTER_WIN') {
      return { reward: 0.0, steps };
    } else {
      return { reward: 0.5, steps };
    }
  }

  // Nonterminal cutoff: convert bounded heuristic to [0, 1]
  const hScore = evaluateHeroPerspective(state);
  return { reward: heuristicToReward(hScore), steps };
}

function selectRolloutAction(
  state: GameState,
  actions: Action[],
  rand: () => number
): Action {
  const actor = state.activeActor;

  // 1. Prefer an immediate winning action
  const attack = actions.find((a) => a.type === 'ATTACK');
  if (attack) {
    // If adjacent, attack has high priority
    if (rand() < 0.8) return attack;
  }

  // 2. Heal if critically injured
  if (actor === 'HERO') {
    const potion = actions.find((a) => a.type === 'USE_POTION');
    if (potion && state.hero.hp <= 40) {
      return potion;
    }

    // 3. Pick up items standing on tile
    const pickup = actions.find((a) => a.type === 'PICK_UP');
    if (pickup) {
      return pickup;
    }

    // 4. Open adjacent locked door if holding key
    const openDoor = actions.find((a) => a.type === 'OPEN_DOOR');
    if (openDoor) {
      return openDoor;
    }

    // 5. BFS objective guidance (80% follow BFS, 20% random exploration)
    if (rand() < 0.8) {
      const objective = getHeroStrategicObjective(state);
      if (objective.pathResult && objective.pathResult.action) {
        const moveAction = actions.find(
          (a) => a.type === objective.pathResult!.action
        );
        if (moveAction) return moveAction;
      }
    }
  } else {
    // Monster strategy: pursue hero
    if (rand() < 0.85) {
      const pathToHero = bfsPath(
        state.tiles,
        state.monster.pos,
        state.hero.pos,
        state.width,
        state.height,
        [state.hero.pos],
        true // Allow hero cell as destination
      );
      if (pathToHero.action) {
        const moveAction = actions.find((a) => a.type === pathToHero.action);
        if (moveAction) return moveAction;
      }
    }
  }

  // Fallback: random legal action
  const idx = Math.floor(rand() * actions.length);
  return actions[idx];
}
