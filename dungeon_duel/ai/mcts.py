"""
Monte Carlo Tree Search with UCT selection and BFS-guided rollouts.
"""

import math
import random
import time
from typing import List, Optional, Tuple, Dict
from dungeon_duel.core.models import GameState, Action, ActionType, Actor, OutcomeType, ItemType
from dungeon_duel.core.rules import decisive_actions, apply_action
from dungeon_duel.ai.evaluation import evaluate_hero_perspective
from dungeon_duel.ai.bfs import bfs_path, hero_objective_path


class MCTSNode:
    def __init__(
        self,
        state: GameState,
        action: Optional[Action] = None,
        parent: Optional["MCTSNode"] = None,
    ):
        self.state = state
        self.action = action
        self.parent = parent
        self.children: List[MCTSNode] = []
        self.untried_actions: List[Action] = decisive_actions(state)
        self.visits: int = 0
        self.total_hero_reward: float = 0.0


def heuristic_to_reward(h_score: float) -> float:
    clamped = max(-200.0, min(200.0, h_score))
    return 0.5 + (clamped / 400.0) * 0.45


def mcts_search(
    state: GameState,
    iterations: int,
    deadline_ms: Optional[float] = None,
    c: float = 1.4142,
    max_rollout_steps: int = 20,
    seed: Optional[int] = None,
) -> Tuple[Action, int, float, Dict[ActionType, int]]:
    start_time = time.perf_counter()
    deadline = start_time + (deadline_ms / 1000.0) if deadline_ms else float("inf")
    rng = random.Random(seed)

    root_actions = decisive_actions(state)
    if not root_actions:
        raise ValueError("No legal actions at MCTS root")

    if len(root_actions) == 1:
        return root_actions[0], 0, 0.0, {root_actions[0].type: 1}

    root = MCTSNode(state)
    completed_iterations = 0
    total_rollout_steps = 0

    for _ in range(iterations):
        if time.perf_counter() >= deadline:
            break

        # 1. Selection
        node = root
        while not node.untried_actions and node.children:
            node = _select_child(node, c)

        # 2. Expansion
        if node.untried_actions:
            action = node.untried_actions.pop(rng.randrange(len(node.untried_actions)))
            next_state, _ = apply_action(node.state, action)
            child = MCTSNode(next_state, action=action, parent=node)
            node.children.append(child)
            node = child

        # 3. Simulation
        reward, steps = _rollout(node.state, max_rollout_steps, rng)
        total_rollout_steps += steps

        # 4. Backpropagation
        curr: Optional[MCTSNode] = node
        while curr is not None:
            curr.visits += 1
            curr.total_hero_reward += reward
            curr = curr.parent

        completed_iterations += 1

    # Selection by highest visit count
    best_child = max(
        root.children,
        key=lambda ch: (
            ch.visits,
            ch.total_hero_reward / ch.visits
            if root.state.active_actor == Actor.HERO
            else 1.0 - ch.total_hero_reward / ch.visits,
        ),
    )

    action_visits = {ch.action.type: ch.visits for ch in root.children if ch.action}
    avg_steps = total_rollout_steps / max(1, completed_iterations)

    return best_child.action or root_actions[0], completed_iterations, avg_steps, action_visits


def _select_child(parent: MCTSNode, c: float) -> MCTSNode:
    log_parent = math.log(max(1, parent.visits))
    best_child = parent.children[0]
    best_uct = -float("inf")

    is_hero = parent.state.active_actor == Actor.HERO

    for ch in parent.children:
        if ch.visits == 0:
            return ch

        exploitation = (
            ch.total_hero_reward / ch.visits
            if is_hero
            else 1.0 - ch.total_hero_reward / ch.visits
        )
        exploration = c * math.sqrt(log_parent / ch.visits)
        uct = exploitation + exploration

        if uct > best_uct:
            best_uct = uct
            best_child = ch

    return best_child


def _rollout(state: GameState, max_steps: int, rng: random.Random) -> Tuple[float, int]:
    curr = state
    steps = 0

    while curr.outcome is None and steps < max_steps:
        steps += 1
        actions = decisive_actions(curr)
        if not actions:
            break

        # BFS / Heuristic guided rollout
        action = _pick_rollout_action(curr, actions, rng)
        curr, _ = apply_action(curr, action)

    if curr.outcome is not None:
        if curr.outcome.outcome == OutcomeType.HERO_WIN:
            return 1.0, steps
        elif curr.outcome.outcome == OutcomeType.MONSTER_WIN:
            return 0.0, steps
        else:
            return 0.5, steps

    h = evaluate_hero_perspective(curr)
    return heuristic_to_reward(h), steps


def _pick_rollout_action(state: GameState, actions: List[Action], rng: random.Random) -> Action:
    # 1. Attack if available
    attack = next((a for a in actions if a.type == ActionType.ATTACK), None)
    if attack and rng.random() < 0.8:
        return attack

    # 2. Heal if low
    if state.active_actor == Actor.HERO:
        potion = next((a for a in actions if a.type == ActionType.USE_POTION), None)
        if potion and state.hero.hp <= 40:
            return potion

        # Pick up
        pickup = next((a for a in actions if a.type == ActionType.PICK_UP), None)
        if pickup:
            return pickup

        # Open door
        open_door = next((a for a in actions if a.type == ActionType.OPEN_DOOR), None)
        if open_door:
            return open_door

        # Follow the current objective: exit, treasure, key, door, weapon, or potion
        if rng.random() < 0.75:
            _, move_act = hero_objective_path(state)
            if move_act:
                matching = next((a for a in actions if a.type == move_act), None)
                if matching:
                    return matching
    else:
        # Monster pursue
        if rng.random() < 0.8:
            _, _, move_act = bfs_path(
                state.tiles, state.monster.pos, state.hero.pos, state.width, state.height
            )
            if move_act:
                matching = next((a for a in actions if a.type == move_act), None)
                if matching:
                    return matching

    return rng.choice(actions)
