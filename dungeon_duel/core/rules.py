"""
Authoritative game rules engine for Dungeon Duel.
"""

from typing import List, Optional, Tuple
from dungeon_duel.core.models import (
    Action,
    ActionType,
    Actor,
    GameState,
    MatchOutcome,
    OutcomeType,
    Position,
    TileType,
    ItemType,
)
from dungeon_duel.core.actions import DIRECTIONS


# Resting recovery: an agent that ends its own action out of melee range (not orthogonally adjacent
# to its opponent) regains this much HP, up to its max. Gives breaking contact a purpose for both
# sides (the Monster cannot drink potions). Set to 0 to disable.
RECOVERY_HP_PER_TURN = 2


def calculate_damage(attacker_attack: int, defender_defense: int) -> int:
    return max(1, attacker_attack - defender_defense)


def get_hero_current_attack(has_weapon: bool, base_attack: int = 10) -> int:
    return base_attack + (15 if has_weapon else 0)


def is_walkable(tiles: List[List[TileType]], pos: Position, width: int, height: int) -> bool:
    if pos.x < 0 or pos.x >= width or pos.y < 0 or pos.y >= height:
        return False
    tile = tiles[pos.y][pos.x]
    return tile in (TileType.FLOOR, TileType.DOOR_OPEN, TileType.EXIT)


def legal_actions(state: GameState) -> List[Action]:
    if state.outcome is not None or state.actions_taken >= state.action_limit:
        return []

    actions: List[Action] = []
    actor = state.active_actor
    active_agent = state.hero if actor == Actor.HERO else state.monster
    opponent = state.monster if actor == Actor.HERO else state.hero
    pos = active_agent.pos

    # 1. Movement Actions
    for move_type, delta in DIRECTIONS.items():
        new_pos = Position(pos.x + delta.x, pos.y + delta.y)
        if is_walkable(state.tiles, new_pos, state.width, state.height):
            if new_pos != opponent.pos:
                actions.append(Action(move_type))

    # 2. Attack Action (orthogonal adjacency)
    if pos.is_adjacent(opponent.pos):
        actions.append(Action(ActionType.ATTACK))

    # Hero-only actions
    if actor == Actor.HERO:
        # 3. PICK_UP: item at position
        for it in state.items:
            if it.pos == pos:
                actions.append(Action(ActionType.PICK_UP))
                break

        # 4. USE_POTION: has potion and hp < max_hp
        if state.inventory.potions > 0 and state.hero.hp < state.hero.max_hp:
            actions.append(Action(ActionType.USE_POTION))

        # 5. OPEN_DOOR: adjacent locked door and carried key > 0
        if state.inventory.keys > 0:
            for d in [Position(0, -1), Position(0, 1), Position(-1, 0), Position(1, 0)]:
                door_pos = Position(pos.x + d.x, pos.y + d.y)
                if 0 <= door_pos.x < state.width and 0 <= door_pos.y < state.height:
                    if state.tiles[door_pos.y][door_pos.x] == TileType.DOOR_LOCKED:
                        actions.append(Action(ActionType.OPEN_DOOR, door_pos))

    # 6. WAIT is always legal in nonterminal state
    actions.append(Action(ActionType.WAIT))

    return actions


def decisive_actions(state: GameState) -> List[Action]:
    """Legal actions with WAIT removed while any other action exists."""
    actions = legal_actions(state)
    active = [action for action in actions if action.type != ActionType.WAIT]
    return active or actions


def terminal_result(state: GameState) -> Optional[MatchOutcome]:
    # 1. Monster HP reaches zero: Hero wins
    if state.monster.hp <= 0:
        return MatchOutcome(
            winner=Actor.HERO,
            outcome=OutcomeType.HERO_WIN,
            reason="Monster slain in combat! Hero achieved victory through martial dominance.",
        )

    # 2. Hero HP reaches zero: Monster wins
    if state.hero.hp <= 0:
        return MatchOutcome(
            winner=Actor.MONSTER,
            outcome=OutcomeType.MONSTER_WIN,
            reason="Hero perished in the dungeon! Monster successfully defended its lair.",
        )

    # 3. Hero reaches exit while carrying required treasure: Hero wins
    hero_tile = state.tiles[state.hero.pos.y][state.hero.pos.x]
    if hero_tile == TileType.EXIT and state.inventory.has_treasure:
        return MatchOutcome(
            winner=Actor.HERO,
            outcome=OutcomeType.HERO_WIN,
            reason="Hero escaped through the dungeon stairs carrying the required treasure!",
        )

    # 4. Action limit reached without a winner: draw
    if state.actions_taken >= state.action_limit:
        return MatchOutcome(
            winner=None,
            outcome=OutcomeType.DRAW,
            reason=f"Action limit reached ({state.action_limit} turns) without a conclusive victor. Stalemate declared.",
        )

    return None


def apply_action(state: GameState, action: Action) -> Tuple[GameState, str]:
    if state.outcome is not None:
        raise ValueError("Cannot apply action to terminal state")

    next_state = state.clone()
    actor = next_state.active_actor
    active_agent = next_state.hero if actor == Actor.HERO else next_state.monster
    opponent = next_state.monster if actor == Actor.HERO else next_state.hero
    desc = ""

    if action.type in DIRECTIONS:
        delta = DIRECTIONS[action.type]
        new_pos = Position(active_agent.pos.x + delta.x, active_agent.pos.y + delta.y)
        if not is_walkable(next_state.tiles, new_pos, next_state.width, next_state.height):
            raise ValueError(f"Illegal move {action.type} into non-walkable tile at {new_pos}")
        if new_pos == opponent.pos:
            raise ValueError(f"Illegal move into opponent occupied tile at {new_pos}")
        next_state.last_pos[actor] = active_agent.pos
        active_agent.pos = new_pos
        desc = f"{actor.value} moved {action.type.value} to ({new_pos.x}, {new_pos.y})"

    elif action.type == ActionType.ATTACK:
        if not active_agent.pos.is_adjacent(opponent.pos):
            raise ValueError("Illegal attack: opponent not orthogonally adjacent")
        atk = (
            get_hero_current_attack(next_state.inventory.has_weapon, next_state.hero.base_attack)
            if actor == Actor.HERO
            else next_state.monster.base_attack
        )
        dmg = calculate_damage(atk, opponent.defense)
        opponent.hp = max(0, opponent.hp - dmg)
        desc = f"{actor.value} attacked {opponent.actor.value} for {dmg} damage ({opponent.hp}/{opponent.max_hp} HP)"

    elif action.type == ActionType.PICK_UP:
        if actor != Actor.HERO:
            raise ValueError("Monster cannot pick up items")
        item_idx = next((i for i, it in enumerate(next_state.items) if it.pos == active_agent.pos), None)
        if item_idx is None:
            raise ValueError(f"Illegal PICK_UP at {active_agent.pos}: no item present")
        item = next_state.items.pop(item_idx)
        if item.type == ItemType.WEAPON:
            next_state.inventory.has_weapon = True
            desc = "Hero equipped weapon (+15 ATK bonus active)"
        elif item.type == ItemType.POTION:
            next_state.inventory.potions += 1
            desc = f"Hero picked up potion (total: {next_state.inventory.potions})"
        elif item.type == ItemType.KEY:
            next_state.inventory.keys += 1
            desc = f"Hero picked up key (total: {next_state.inventory.keys})"
        elif item.type == ItemType.TREASURE:
            next_state.inventory.has_treasure = True
            desc = "Hero acquired required treasure! Exit objective unlocked"

    elif action.type == ActionType.USE_POTION:
        if actor != Actor.HERO:
            raise ValueError("Monster cannot use potions")
        if next_state.inventory.potions <= 0:
            raise ValueError("Illegal USE_POTION: no potions carried")
        if next_state.hero.hp >= next_state.hero.max_hp:
            raise ValueError("Illegal USE_POTION: Hero is already at full HP")
        next_state.inventory.potions -= 1
        healed = min(next_state.hero.max_hp - next_state.hero.hp, 30)
        next_state.hero.hp += healed
        desc = f"Hero drank potion restoring +{healed} HP ({next_state.hero.hp}/{next_state.hero.max_hp} HP)"

    elif action.type == ActionType.OPEN_DOOR:
        if actor != Actor.HERO:
            raise ValueError("Monster cannot open doors")
        if next_state.inventory.keys <= 0:
            raise ValueError("Illegal OPEN_DOOR: no carried keys")
        if action.target is None:
            raise ValueError("Illegal OPEN_DOOR: target door position required")
        if not active_agent.pos.is_adjacent(action.target):
            raise ValueError(f"Illegal OPEN_DOOR: target {action.target} not adjacent")
        if next_state.tiles[action.target.y][action.target.x] != TileType.DOOR_LOCKED:
            raise ValueError(f"Illegal OPEN_DOOR: tile at {action.target} is not a locked door")
        next_state.inventory.keys -= 1
        next_state.tiles[action.target.y][action.target.x] = TileType.DOOR_OPEN
        desc = f"Hero unlocked door at ({action.target.x}, {action.target.y}) using 1 key"

    elif action.type == ActionType.WAIT:
        desc = f"{actor.value} waited"

    if action.type not in DIRECTIONS:
        next_state.last_pos.pop(actor, None)

    if (
        RECOVERY_HP_PER_TURN > 0
        and 0 < active_agent.hp < active_agent.max_hp
        and not active_agent.pos.is_adjacent(opponent.pos)
    ):
        before = active_agent.hp
        active_agent.hp = min(active_agent.max_hp, active_agent.hp + RECOVERY_HP_PER_TURN)
        desc += f" (+{active_agent.hp - before} HP recovered)"

    next_state.actions_taken += 1
    next_state.outcome = terminal_result(next_state)
    next_state.active_actor = Actor.MONSTER if actor == Actor.HERO else Actor.HERO

    return next_state, desc
