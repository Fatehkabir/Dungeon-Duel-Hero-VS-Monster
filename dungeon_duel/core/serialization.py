"""
JSON and text match serialization and export.
"""

import json
from typing import Dict, Any, List
from dungeon_duel.core.models import GameState, Position, ItemType, TileType, Actor, ActionType, Action


def state_to_dict(state: GameState) -> Dict[str, Any]:
    return {
        "map_id": state.map_id,
        "width": state.width,
        "height": state.height,
        "actions_taken": state.actions_taken,
        "action_limit": state.action_limit,
        "active_actor": state.active_actor.value,
        "hero": {
            "hp": state.hero.hp,
            "max_hp": state.hero.max_hp,
            "attack": state.hero.base_attack,
            "defense": state.hero.defense,
            "pos": [state.hero.pos.x, state.hero.pos.y],
        },
        "monster": {
            "hp": state.monster.hp,
            "max_hp": state.monster.max_hp,
            "attack": state.monster.base_attack,
            "defense": state.monster.defense,
            "pos": [state.monster.pos.x, state.monster.pos.y],
        },
        "inventory": {
            "has_weapon": state.inventory.has_weapon,
            "potions": state.inventory.potions,
            "keys": state.inventory.keys,
            "has_treasure": state.inventory.has_treasure,
        },
        "outcome": {
            "winner": state.outcome.winner.value if state.outcome.winner else None,
            "outcome": state.outcome.outcome.value,
            "reason": state.outcome.reason,
        }
        if state.outcome
        else None,
    }


def export_match_json(match_data: Dict[str, Any]) -> str:
    return json.dumps(match_data, indent=2)


def export_match_text(action_log: List[str], outcome_reason: str) -> str:
    lines = [
        "========================================",
        "DUNGEON DUEL: MATCH REPLAY RECORD",
        "========================================",
        "",
        "Action Sequence:",
    ]
    for i, log in enumerate(action_log, 1):
        lines.append(f"{i:03d}: {log}")
    lines.append("")
    lines.append(f"Match Resolution: {outcome_reason}")
    lines.append("========================================")
    return "\n".join(lines)
