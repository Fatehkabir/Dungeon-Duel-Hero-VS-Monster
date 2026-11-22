"""
Maps definitions and handcrafted levels.
"""

from typing import List, Dict, Optional
from dungeon_duel.core.models import (
    GameState,
    GroundItem,
    HeroInventory,
    AgentState,
    Actor,
    Position,
    TileType,
    ItemType,
)

BALANCED_CRYPT_MAP = [
    "##########",
    "#E..#....#",
    "##+####..#",
    "#......M.#",
    "#.###.##.#",
    "#........#",
    "#.##.###.#",
    "#..#...#.#",
    "#@...#...#",
    "##########",
]

CORRIDOR_INTERCEPTION_MAP = [
    "##########",
    "#@.#..+.E#",
    "#..#.#####",
    "##.#..#..#",
    "#..##.##.#",
    "#.M#...#.#",
    "#..#.##..#",
    "##.#..##.#",
    "#....#...#",
    "##########",
]

RESOURCE_RICH_MAP = [
    "##########",
    "#E.#.....#",
    "#+#.####.#",
    "#...#..#.#",
    "#.###..#.#",
    "#...#..M.#",
    "#.#.##.#.#",
    "#.#....#.#",
    "#@..##...#",
    "##########",
]


def parse_map(
    map_id: str,
    lines: List[str],
    items: List[GroundItem],
    action_limit: int = 300,
) -> GameState:
    height = len(lines)
    width = len(lines[0])
    tiles: List[List[TileType]] = []
    hero_pos = Position(1, 8)
    monster_pos = Position(7, 3)

    for y, line in enumerate(lines):
        row: List[TileType] = []
        for x, ch in enumerate(line):
            if ch == "#":
                row.append(TileType.WALL)
            elif ch == ".":
                row.append(TileType.FLOOR)
            elif ch == "+":
                row.append(TileType.DOOR_LOCKED)
            elif ch == "/":
                row.append(TileType.DOOR_OPEN)
            elif ch == "E":
                row.append(TileType.EXIT)
            elif ch == "@":
                hero_pos = Position(x, y)
                row.append(TileType.FLOOR)
            elif ch == "M":
                monster_pos = Position(x, y)
                row.append(TileType.FLOOR)
            else:
                row.append(TileType.FLOOR)
        tiles.append(row)

    return GameState(
        map_id=map_id,
        width=width,
        height=height,
        tiles=tiles,
        items=[GroundItem(i.type, Position(i.pos.x, i.pos.y)) for i in items],
        hero=AgentState(
            actor=Actor.HERO,
            hp=100,
            max_hp=100,
            base_attack=10,
            defense=2,
            pos=hero_pos,
        ),
        monster=AgentState(
            actor=Actor.MONSTER,
            hp=120,
            max_hp=120,
            base_attack=15,
            defense=5,
            pos=monster_pos,
        ),
        inventory=HeroInventory(),
        active_actor=Actor.HERO,
        actions_taken=0,
        action_limit=action_limit,
    )


def get_preset_state(map_name: str, action_limit: int = 300) -> GameState:
    if map_name == "balanced_crypt":
        return parse_map(
            "balanced_crypt",
            BALANCED_CRYPT_MAP,
            [
                GroundItem(ItemType.KEY, Position(7, 1)),
                GroundItem(ItemType.TREASURE, Position(2, 1)),
                GroundItem(ItemType.WEAPON, Position(1, 5)),
                GroundItem(ItemType.POTION, Position(5, 7)),
                GroundItem(ItemType.POTION, Position(3, 3)),
            ],
            action_limit=action_limit,
        )
    elif map_name == "corridor_interception":
        return parse_map(
            "corridor_interception",
            CORRIDOR_INTERCEPTION_MAP,
            [
                GroundItem(ItemType.KEY, Position(1, 6)),
                GroundItem(ItemType.TREASURE, Position(7, 1)),
                GroundItem(ItemType.WEAPON, Position(7, 8)),
                GroundItem(ItemType.POTION, Position(4, 1)),
            ],
            action_limit=action_limit,
        )
    elif map_name == "resource_rich":
        return parse_map(
            "resource_rich",
            RESOURCE_RICH_MAP,
            [
                GroundItem(ItemType.KEY, Position(6, 7)),
                GroundItem(ItemType.TREASURE, Position(2, 1)),
                GroundItem(ItemType.WEAPON, Position(3, 7)),
                GroundItem(ItemType.POTION, Position(5, 1)),
                GroundItem(ItemType.POTION, Position(1, 4)),
            ],
            action_limit=action_limit,
        )
    else:
        return get_preset_state("balanced_crypt", action_limit)
