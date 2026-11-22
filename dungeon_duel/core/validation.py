"""
Map validation and solvability proofs.
"""

from collections import deque
from typing import Tuple, Set, FrozenSet
from dungeon_duel.core.models import GameState, Position, TileType, ItemType


def validate_map_solvability(state: GameState) -> Tuple[bool, str]:
    if state.width != 10 or state.height != 10:
        return False, "Map must be exactly 10x10"

    has_treasure = any(it.type == ItemType.TREASURE for it in state.items)
    if not has_treasure:
        return False, "Missing required treasure item"

    has_key = any(it.type == ItemType.KEY for it in state.items)
    if not has_key:
        return False, "Missing key item"

    has_locked_door = any(
        state.tiles[y][x] == TileType.DOOR_LOCKED
        for y in range(state.height)
        for x in range(state.width)
    )
    if not has_locked_door:
        return False, "Missing required locked door"

    # Find exit pos
    exit_pos = None
    for y in range(state.height):
        for x in range(state.width):
            if state.tiles[y][x] == TileType.EXIT:
                exit_pos = Position(x, y)
                break
        if exit_pos:
            break

    if not exit_pos:
        return False, "Missing exit stairs"

    def on_border(pos: Position) -> bool:
        return pos.x == 0 or pos.y == 0 or pos.x == state.width - 1 or pos.y == state.height - 1

    if on_border(state.hero.pos) or state.tiles[state.hero.pos.y][state.hero.pos.x] != TileType.FLOOR:
        return False, "Hero spawn must be an interior floor tile"
    if on_border(state.monster.pos) or state.tiles[state.monster.pos.y][state.monster.pos.x] != TileType.FLOOR:
        return False, "Monster spawn must be an interior floor tile"

    for y in range(state.height):
        if len(state.tiles[y]) != state.width:
            return False, f"Row {y} is {len(state.tiles[y])} cells wide"
        for x in range(state.width):
            if x == 0 or y == 0 or x == state.width - 1 or y == state.height - 1:
                if state.tiles[y][x] != TileType.WALL:
                    return False, f"Border cell ({x}, {y}) must stay a wall"

    for it in state.items:
        tile = state.tiles[it.pos.y][it.pos.x]
        if tile not in (TileType.FLOOR, TileType.EXIT):
            return False, f"{it.type.value} at ({it.pos.x}, {it.pos.y}) is on {tile.value}"

    def can_extract(allow_doors: bool) -> bool:
        # (x, y, keys, has_treasure, opened doors, picked items)
        start = (state.hero.pos.x, state.hero.pos.y, 0, False, frozenset(), frozenset())
        queue = deque([start])
        visited: Set[Tuple[int, int, int, bool, FrozenSet[Tuple[int, int]], FrozenSet[Tuple[int, int, str]]]] = {start}
        steps = 0
        max_steps = 40000

        while queue and steps < max_steps:
            steps += 1
            x, y, keys, has_tr, open_doors, picked = queue.popleft()

            if x == exit_pos.x and y == exit_pos.y and has_tr:
                return True

            for it in state.items:
                it_sig = (it.pos.x, it.pos.y, it.type.value)
                if it.pos.x == x and it.pos.y == y and it_sig not in picked:
                    new_picked = picked | {it_sig}
                    new_keys = keys + 1 if it.type == ItemType.KEY else keys
                    new_has_tr = True if it.type == ItemType.TREASURE else has_tr
                    state_sig = (x, y, new_keys, new_has_tr, open_doors, new_picked)
                    if state_sig not in visited:
                        visited.add(state_sig)
                        queue.append(state_sig)

            if allow_doors and keys > 0:
                for dx, dy in [(0, -1), (0, 1), (-1, 0), (1, 0)]:
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < state.width and 0 <= ny < state.height:
                        if state.tiles[ny][nx] == TileType.DOOR_LOCKED and (nx, ny) not in open_doors:
                            new_doors = open_doors | {(nx, ny)}
                            state_sig = (x, y, keys - 1, has_tr, new_doors, picked)
                            if state_sig not in visited:
                                visited.add(state_sig)
                                queue.append(state_sig)

            for dx, dy in [(0, -1), (0, 1), (-1, 0), (1, 0)]:
                nx, ny = x + dx, y + dy
                if 0 <= nx < state.width and 0 <= ny < state.height:
                    t = state.tiles[ny][nx]
                    walkable = t in (TileType.FLOOR, TileType.EXIT) or (
                        allow_doors and t == TileType.DOOR_LOCKED and (nx, ny) in open_doors
                    )
                    if walkable:
                        state_sig = (nx, ny, keys, has_tr, open_doors, picked)
                        if state_sig not in visited:
                            visited.add(state_sig)
                            queue.append(state_sig)

        return False

    if not can_extract(True):
        return False, "Progression check failed: cannot reach exit with treasure"

    if can_extract(False):
        return False, "Treasure and exit are reachable without unlocking a door"

    return True, "Solvable"
