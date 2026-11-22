/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { evaluateHeroPerspective, isTerminalScore } from './evaluation';
import { Action, ActionType, GameState } from './models';
import { applyAction, decisiveActions, legalActions } from './rules';

export interface MinimaxResult {
  action: Action;
  score: number;
  requestedDepth: number;
  completedDepth: number;
  nodesSearched: number;
  cutoffs: number;
  elapsedMs: number;
  candidateScores: { action: ActionType; score: number }[];
}

export interface MinimaxOptions {
  depth: number;
  deadlineMs?: number; // optional wall-clock deadline
  enableMoveOrdering?: boolean;
}

/**
 * Orders moves sensibly to increase Alpha-Beta pruning cutoffs:
 * 1. ATTACK (often decisive / lethal)
 * 2. USE_POTION (critical survival)
 * 3. PICK_UP (treasure/weapon/key)
 * 4. OPEN_DOOR
 * 5. Movement actions
 * 6. WAIT (last)
 */
function orderMoves(actions: Action[]): Action[] {
  const priority = (a: Action): number => {
    switch (a.type) {
      case 'ATTACK':
        return 10;
      case 'USE_POTION':
        return 8;
      case 'PICK_UP':
        return 7;
      case 'OPEN_DOOR':
        return 6;
      case 'MOVE_UP':
      case 'MOVE_DOWN':
      case 'MOVE_LEFT':
      case 'MOVE_RIGHT':
        return 5;
      case 'WAIT':
        return 1;
      default:
        return 0;
    }
  };

  return [...actions].sort((a, b) => priority(b) - priority(a));
}

export function minimaxSearch(
  state: GameState,
  options: MinimaxOptions
): MinimaxResult {
  const startTime = performance.now();
  const requestedDepth = options.depth;
  const deadline = options.deadlineMs ? startTime + options.deadlineMs : Infinity;

  const rootActions = decisiveActions(legalActions(state));
  if (rootActions.length === 0) {
    throw new Error('No legal actions available in state');
  }

  const orderedRootActions = options.enableMoveOrdering !== false ? orderMoves(rootActions) : rootActions;

  let completedDepth = 0;
  let bestAction = orderedRootActions[0];
  let bestScore = state.activeActor === 'HERO' ? -Infinity : Infinity;
  let totalNodes = 0;
  let totalCutoffs = 0;
  let candidateScores: { action: ActionType; score: number }[] = [];

  // Iterative deepening from depth 1 up to requested depth
  for (let currentDepth = 1; currentDepth <= requestedDepth; currentDepth++) {
    let depthBestAction = bestAction;
    let depthBestScore = state.activeActor === 'HERO' ? -Infinity : Infinity;
    let iterationInterrupted = false;
    const currentCandidates: { action: ActionType; score: number }[] = [];

    let alpha = -Infinity;
    let beta = Infinity;

    for (const action of orderedRootActions) {
      if (performance.now() >= deadline) {
        iterationInterrupted = true;
        break;
      }

      totalNodes++;
      const { state: nextState } = applyAction(state, action);
      const counters = { nodes: 0, cutoffs: 0 };

      let score: number;
      if (state.activeActor === 'HERO') {
        // Monster will minimize next
        score = alphaBetaRecurse(
          nextState,
          currentDepth - 1,
          alpha,
          beta,
          false,
          deadline,
          counters
        );
        totalNodes += counters.nodes;
        totalCutoffs += counters.cutoffs;
        if (score === null as any) {
          iterationInterrupted = true;
          break;
        }

        currentCandidates.push({ action: action.type, score });

        if (score > depthBestScore) {
          depthBestScore = score;
          depthBestAction = action;
        }
        alpha = Math.max(alpha, score);
      } else {
        // Hero will maximize next
        score = alphaBetaRecurse(
          nextState,
          currentDepth - 1,
          alpha,
          beta,
          true,
          deadline,
          counters
        );
        totalNodes += counters.nodes;
        totalCutoffs += counters.cutoffs;
        if (score === null as any) {
          iterationInterrupted = true;
          break;
        }

        currentCandidates.push({ action: action.type, score });

        if (score < depthBestScore) {
          depthBestScore = score;
          depthBestAction = action;
        }
        beta = Math.min(beta, score);
      }

      if (beta <= alpha) {
        totalCutoffs++;
        break;
      }
    }

    if (!iterationInterrupted) {
      completedDepth = currentDepth;
      bestAction = depthBestAction;
      bestScore = depthBestScore;
      candidateScores = currentCandidates;

      // If an immediate definitive win is found, stop searching deeper
      if (
        (state.activeActor === 'HERO' && isTerminalScore(bestScore) && bestScore > 0) ||
        (state.activeActor === 'MONSTER' && isTerminalScore(bestScore) && bestScore < 0)
      ) {
        break;
      }
    } else {
      break;
    }
  }

  const elapsedMs = performance.now() - startTime;

  // No depth finished before the deadline: report the static evaluation instead of +/-Infinity.
  if (!Number.isFinite(bestScore)) bestScore = evaluateHeroPerspective(state);

  return {
    action: bestAction,
    score: bestScore,
    requestedDepth,
    completedDepth,
    nodesSearched: totalNodes,
    cutoffs: totalCutoffs,
    elapsedMs,
    candidateScores,
  };
}

function alphaBetaRecurse(
  state: GameState,
  depth: number,
  alpha: number,
  beta: number,
  isMaximizing: boolean,
  deadline: number,
  counters: { nodes: number; cutoffs: number }
): number {
  counters.nodes++;

  // Check deadline
  if (performance.now() >= deadline) {
    return null as any; // Trigger cooperative cancel
  }

  // 1. Terminal checks before heuristic evaluation
  if (state.outcome !== null) {
    return evaluateHeroPerspective(state);
  }

  // 2. Leaf depth evaluation
  if (depth <= 0) {
    return evaluateHeroPerspective(state);
  }

  const actions = decisiveActions(legalActions(state));
  if (actions.length === 0) {
    return evaluateHeroPerspective(state);
  }

  const orderedActions = orderMoves(actions);

  if (isMaximizing) {
    let maxEval = -Infinity;
    for (const action of orderedActions) {
      const { state: nextState } = applyAction(state, action);
      const evalScore = alphaBetaRecurse(
        nextState,
        depth - 1,
        alpha,
        beta,
        false,
        deadline,
        counters
      );
      if (evalScore === null) return null as any;

      maxEval = Math.max(maxEval, evalScore);
      alpha = Math.max(alpha, evalScore);
      if (beta <= alpha) {
        counters.cutoffs++;
        break;
      }
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const action of orderedActions) {
      const { state: nextState } = applyAction(state, action);
      const evalScore = alphaBetaRecurse(
        nextState,
        depth - 1,
        alpha,
        beta,
        true,
        deadline,
        counters
      );
      if (evalScore === null) return null as any;

      minEval = Math.min(minEval, evalScore);
      beta = Math.min(beta, evalScore);
      if (beta <= alpha) {
        counters.cutoffs++;
        break;
      }
    }
    return minEval;
  }
}
