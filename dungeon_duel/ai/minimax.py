"""
Minimax with Alpha-Beta pruning, iterative deepening, and move ordering.
"""

import time
from typing import Tuple, List, Optional
from dungeon_duel.core.models import GameState, Action, ActionType, Actor
from dungeon_duel.core.rules import decisive_actions, apply_action
from dungeon_duel.ai.evaluation import evaluate_hero_perspective, is_terminal_score


def order_moves(actions: List[Action]) -> List[Action]:
    priority = {
        ActionType.ATTACK: 10,
        ActionType.USE_POTION: 8,
        ActionType.PICK_UP: 7,
        ActionType.OPEN_DOOR: 6,
        ActionType.MOVE_UP: 5,
        ActionType.MOVE_DOWN: 5,
        ActionType.MOVE_LEFT: 5,
        ActionType.MOVE_RIGHT: 5,
        ActionType.WAIT: 1,
    }
    return sorted(actions, key=lambda a: priority.get(a.type, 0), reverse=True)


def minimax_search(
    state: GameState,
    depth: int,
    deadline_ms: Optional[float] = None,
) -> Tuple[Action, float, int, int, int]:
    start_time = time.perf_counter()
    deadline = start_time + (deadline_ms / 1000.0) if deadline_ms else float("inf")

    root_actions = decisive_actions(state)
    if not root_actions:
        raise ValueError("No legal actions in state")

    ordered_root_actions = order_moves(root_actions)
    best_action = ordered_root_actions[0]
    best_score = -float("inf") if state.active_actor == Actor.HERO else float("inf")

    total_nodes = 0
    total_cutoffs = 0
    completed_depth = 0

    for curr_depth in range(1, depth + 1):
        if time.perf_counter() >= deadline:
            break

        alpha = -float("inf")
        beta = float("inf")
        depth_best_action = best_action
        depth_best_score = -float("inf") if state.active_actor == Actor.HERO else float("inf")
        interrupted = False

        for action in ordered_root_actions:
            if time.perf_counter() >= deadline:
                interrupted = True
                break

            total_nodes += 1
            next_state, _ = apply_action(state, action)

            if state.active_actor == Actor.HERO:
                score, nodes, cuts, timeout = _alpha_beta(
                    next_state, curr_depth - 1, alpha, beta, False, deadline
                )
                total_nodes += nodes
                total_cutoffs += cuts
                if timeout:
                    interrupted = True
                    break
                if score > depth_best_score:
                    depth_best_score = score
                    depth_best_action = action
                alpha = max(alpha, score)
            else:
                score, nodes, cuts, timeout = _alpha_beta(
                    next_state, curr_depth - 1, alpha, beta, True, deadline
                )
                total_nodes += nodes
                total_cutoffs += cuts
                if timeout:
                    interrupted = True
                    break
                if score < depth_best_score:
                    depth_best_score = score
                    depth_best_action = action
                beta = min(beta, score)

            if beta <= alpha:
                total_cutoffs += 1
                break

        if not interrupted:
            completed_depth = curr_depth
            best_action = depth_best_action
            best_score = depth_best_score

            if is_terminal_score(best_score) and (
                (state.active_actor == Actor.HERO and best_score > 0)
                or (state.active_actor == Actor.MONSTER and best_score < 0)
            ):
                break
        else:
            break

    # No depth finished before the deadline: report the static evaluation instead of +/-inf.
    if best_score in (float("inf"), -float("inf")):
        best_score = evaluate_hero_perspective(state)

    return best_action, best_score, completed_depth, total_nodes, total_cutoffs


def _alpha_beta(
    state: GameState,
    depth: int,
    alpha: float,
    beta: float,
    is_maximizing: bool,
    deadline: float,
) -> Tuple[float, int, int, bool]:
    if time.perf_counter() >= deadline:
        return 0.0, 1, 0, True

    if state.outcome is not None or depth <= 0:
        return evaluate_hero_perspective(state), 1, 0, False

    actions = decisive_actions(state)
    if not actions:
        return evaluate_hero_perspective(state), 1, 0, False

    ordered = order_moves(actions)
    nodes = 1
    cutoffs = 0

    if is_maximizing:
        max_eval = -float("inf")
        for action in ordered:
            next_state, _ = apply_action(state, action)
            eval_score, n, c, timeout = _alpha_beta(
                next_state, depth - 1, alpha, beta, False, deadline
            )
            nodes += n
            cutoffs += c
            if timeout:
                return 0.0, nodes, cutoffs, True
            max_eval = max(max_eval, eval_score)
            alpha = max(alpha, eval_score)
            if beta <= alpha:
                cutoffs += 1
                break
        return max_eval, nodes, cutoffs, False
    else:
        min_eval = float("inf")
        for action in ordered:
            next_state, _ = apply_action(state, action)
            eval_score, n, c, timeout = _alpha_beta(
                next_state, depth - 1, alpha, beta, True, deadline
            )
            nodes += n
            cutoffs += c
            if timeout:
                return 0.0, nodes, cutoffs, True
            min_eval = min(min_eval, eval_score)
            beta = min(beta, eval_score)
            if beta <= alpha:
                cutoffs += 1
                break
        return min_eval, nodes, cutoffs, False
