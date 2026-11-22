"""
Action definitions and direction constants.
"""

from typing import Dict
from dungeon_duel.core.models import ActionType, Position

DIRECTIONS: Dict[ActionType, Position] = {
    ActionType.MOVE_UP: Position(0, -1),
    ActionType.MOVE_DOWN: Position(0, 1),
    ActionType.MOVE_LEFT: Position(-1, 0),
    ActionType.MOVE_RIGHT: Position(1, 0),
}
