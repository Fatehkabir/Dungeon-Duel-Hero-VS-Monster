"""
Low-health retreat: decides when an agent should break contact and where to run.

Mirrors src/game/retreat.ts.
"""

from typing import List, Optional

from dungeon_duel.core.actions import DIRECTIONS
from dungeon_duel.core.models import Action, ActionType, Actor, AgentState, GameState, ItemType, Position, TileType
from dungeon_duel.core.rules import calculate_damage, get_hero_current_attack
from dungeon_duel.ai.bfs import distance_map, hero_objective_path

# An agent at or below this fraction of max HP always tries to break contact (unless it wins the race).
RETREAT_HP_FRACTION = 0.35
# Between 35% and this fraction, an agent breaks contact as soon as the damage math says it will lose.
LOSING_HP_FRACTION = 0.6
# Once retreating, keep recovering until HP reaches this fraction (prevents flip-flopping).
RECOVER_HP_FRACTION = 0.8
# Below this fraction a hurt Hero heads for potions and uses them while it is safe.
SAFE_HEAL_HP_FRACTION = 0.6
# Bonus (in territory-tile units of 10) for the step that advances the Hero's objective.
OBJECTIVE_PULL = 150

# Optional extra: an unarmed Hero that would lose a straight fight never trades blows and fetches
# the weapon with the Monster in tow. Off by default: at full HP nothing changes between turns, so a
# deterministic dodge can repeat forever.
CONFIG = {"avoid_unwinnable_duels": False}

_MOVES = (ActionType.MOVE_UP, ActionType.MOVE_DOWN, ActionType.MOVE_LEFT, ActionType.MOVE_RIGHT)


def _agent(state: GameState, actor: Actor) -> AgentState:
    return state.hero if actor == Actor.HERO else state.monster


def _other(actor: Actor) -> Actor:
    return Actor.MONSTER if actor == Actor.HERO else Actor.HERO


def damage_per_hit(state: GameState, actor: Actor) -> int:
    """Damage one landed hit by `actor` deals to the other side."""
    if actor == Actor.HERO:
        return calculate_damage(
            get_hero_current_attack(state.inventory.has_weapon, state.hero.base_attack),
            state.monster.defense,
        )
    return calculate_damage(state.monster.base_attack, state.hero.defense)


def wins_damage_race(state: GameState) -> bool:
    """If the active actor trades blows and strikes first, does it kill no later than it is killed?"""
    me = state.active_actor
    opp = _other(me)
    my_hits = -(-_agent(state, opp).hp // damage_per_hit(state, me))
    opp_hits = -(-_agent(state, me).hp // damage_per_hit(state, opp))
    return my_hits <= opp_hits


def avoids_unwinnable_duel(state: GameState) -> bool:
    if not CONFIG["avoid_unwinnable_duels"]:
        return False
    if state.active_actor != Actor.HERO or state.inventory.has_weapon:
        return False
    if not any(it.type == ItemType.WEAPON for it in state.items):
        return False
    h, m = state.hero.pos, state.monster.pos
    near = abs(h.x - m.x) + abs(h.y - m.y) <= 2
    return near and not wins_damage_race(state)


def should_retreat(state: GameState) -> bool:
    """Break off when <= 35% HP, or <= 60% HP and losing the damage race; recover to 80% first.

    Never when the agent would still win the race: finishing the opponent is the best escape.
    """
    if avoids_unwinnable_duel(state):
        return True
    actor = state.active_actor
    me = _agent(state, actor)
    frac = me.hp / me.max_hp
    losing = not wins_damage_race(state)
    was_retreating = state.retreating.get(actor, False)
    hurt = (
        frac <= RETREAT_HP_FRACTION
        or (losing and frac <= LOSING_HP_FRACTION)
        or (was_retreating and frac < RECOVER_HP_FRACTION)
    )
    return hurt and losing


def _find_exit(state: GameState) -> Optional[Position]:
    for y in range(state.height):
        for x in range(state.width):
            if state.tiles[y][x] == TileType.EXIT:
                return Position(x, y)
    return None


def retreat_action(state: GameState, actions: List[Action]) -> Optional[Action]:
    """Retreat move for the active actor, or None when cornered (then it should fight)."""
    actor = state.active_actor
    me = _agent(state, actor).pos
    opp = _agent(state, _other(actor)).pos
    adjacent = me.is_adjacent(opp)

    if actor == Actor.HERO:
        potion = next((a for a in actions if a.type == ActionType.USE_POTION), None)
        if potion and state.hero.hp <= state.hero.max_hp - 30:  # no wasted healing
            return potion
        # Item and door actions cost a turn; take them only if it is not spent eating a lethal hit.
        survives_a_hit = state.hero.hp > damage_per_hit(state, Actor.MONSTER)
        if not adjacent or survives_a_hit:
            for kind in (ActionType.PICK_UP, ActionType.OPEN_DOOR):
                found = next((a for a in actions if a.type == kind), None)
                if found:
                    return found

    hurt_hero = actor == Actor.HERO and state.hero.hp <= state.hero.max_hp * SAFE_HEAL_HP_FRACTION
    exit_pos = _find_exit(state) if actor == Actor.HERO and state.inventory.has_treasure else None
    potions = (
        [it.pos for it in state.items if it.type == ItemType.POTION]
        if hurt_hero and state.inventory.potions == 0
        else []
    )
    weapons = (
        [it.pos for it in state.items if it.type == ItemType.WEAPON]
        if actor == Actor.HERO and not state.inventory.has_weapon
        else []
    )
    objective_step = hero_objective_path(state)[1] if actor == Actor.HERO else None

    candidates = []
    for action in actions:
        if action.type not in _MOVES:
            continue
        delta = DIRECTIONS[action.type]
        dest = Position(me.x + delta.x, me.y + delta.y)
        exposed = dest.is_adjacent(opp)
        my_map = distance_map(state.tiles, dest, state.width, state.height, {(opp.x, opp.y)})
        opp_map = distance_map(state.tiles, opp, state.width, state.height, {(dest.x, dest.y)})

        # Territory: tiles I can reach strictly before the opponent (it moves next).
        territory = sum(
            1
            for y in range(state.height)
            for x in range(state.width)
            if my_map[y][x] < opp_map[y][x]
        )
        sep_raw = opp_map[dest.y][dest.x]
        separation = sep_raw if sep_raw != float("inf") else 20
        score = territory * 10 + separation * 5
        if exposed:
            score -= 100000

        nearest_potion = min(
            (my_map[p.y][p.x] for p in potions if my_map[p.y][p.x] + 2 <= opp_map[p.y][p.x]),
            default=None,
        )
        if nearest_potion is not None:
            score += (30 - nearest_potion) * 15
        nearest_weapon = min(
            (my_map[w.y][w.x] for w in weapons if my_map[w.y][w.x] + 2 <= opp_map[w.y][w.x]),
            default=None,
        )
        if nearest_weapon is not None:
            score += (30 - nearest_weapon) * 18
        if exit_pos and my_map[exit_pos.y][exit_pos.x] < opp_map[exit_pos.y][exit_pos.x]:
            score += (40 - my_map[exit_pos.y][exit_pos.x]) * 25

        candidates.append((action, exposed, territory, score, action.type == objective_step))

    # The objective step only earns its bonus if it does not lead into a much smaller pocket.
    max_territory = max((c[2] for c in candidates if not c[1]), default=0)
    best = None
    for action, exposed, territory, score, is_objective in candidates:
        total = score + (OBJECTIVE_PULL if is_objective and territory >= max_territory * 0.5 else 0)
        if best is None or total > best[1]:
            best = (action, total, exposed)

    if best and not best[2]:
        return best[0]
    if not adjacent:
        return Action(ActionType.WAIT)  # no safe step: hold position out of reach and recover
    return None  # cornered: fight back
