"""
Core data models and enums for Dungeon Duel.
"""

from __future__ import annotations
from dataclasses import dataclass, field
from enum import Enum, auto
from typing import List, Optional, Tuple, Dict, Any


class Actor(Enum):
    HERO = "HERO"
    MONSTER = "MONSTER"


class ActionType(Enum):
    MOVE_UP = "MOVE_UP"
    MOVE_DOWN = "MOVE_DOWN"
    MOVE_LEFT = "MOVE_LEFT"
    MOVE_RIGHT = "MOVE_RIGHT"
    PICK_UP = "PICK_UP"
    ATTACK = "ATTACK"
    USE_POTION = "USE_POTION"
    OPEN_DOOR = "OPEN_DOOR"
    WAIT = "WAIT"


class TileType(Enum):
    FLOOR = "."
    WALL = "#"
    DOOR_LOCKED = "+"
    DOOR_OPEN = "/"
    EXIT = "E"


class ItemType(Enum):
    WEAPON = "WEAPON"
    POTION = "POTION"
    KEY = "KEY"
    TREASURE = "TREASURE"


class OutcomeType(Enum):
    HERO_WIN = "HERO_WIN"
    MONSTER_WIN = "MONSTER_WIN"
    DRAW = "DRAW"


class Difficulty(Enum):
    EASY = "easy"
    MEDIUM = "medium"
    HARD = "hard"


@dataclass(frozen=True)
class Position:
    x: int
    y: int

    def is_adjacent(self, other: Position) -> bool:
        return abs(self.x - other.x) + abs(self.y - other.y) == 1


@dataclass(frozen=True)
class Action:
    type: ActionType
    target: Optional[Position] = None


@dataclass
class GroundItem:
    type: ItemType
    pos: Position


@dataclass
class HeroInventory:
    has_weapon: bool = False
    potions: int = 0
    keys: int = 0
    has_treasure: bool = False

    def clone(self) -> HeroInventory:
        return HeroInventory(
            has_weapon=self.has_weapon,
            potions=self.potions,
            keys=self.keys,
            has_treasure=self.has_treasure,
        )


@dataclass
class AgentState:
    actor: Actor
    hp: int
    max_hp: int
    base_attack: int
    defense: int
    pos: Position

    def clone(self) -> AgentState:
        return AgentState(
            actor=self.actor,
            hp=self.hp,
            max_hp=self.max_hp,
            base_attack=self.base_attack,
            defense=self.defense,
            pos=Position(self.pos.x, self.pos.y),
        )


@dataclass
class MatchOutcome:
    winner: Optional[Actor]
    outcome: OutcomeType
    reason: str


@dataclass
class GameState:
    map_id: str
    width: int
    height: int
    tiles: List[List[TileType]]
    items: List[GroundItem]
    hero: AgentState
    monster: AgentState
    inventory: HeroInventory
    active_actor: Actor
    actions_taken: int = 0
    action_limit: int = 300
    outcome: Optional[MatchOutcome] = None
    # Retreat memory for hysteresis: once an agent starts retreating it keeps doing so until it has
    # recovered. Callers update it after each action (see ai.controller.with_retreat_memory).
    retreating: Dict[Actor, bool] = field(default_factory=dict)
    # Cell each actor stepped off on its previous action (cleared by non-move actions); lets the AI
    # avoid the two-step A->B->A loop.
    last_pos: Dict[Actor, Position] = field(default_factory=dict)

    def clone(self) -> GameState:
        return GameState(
            map_id=self.map_id,
            width=self.width,
            height=self.height,
            tiles=[list(row) for row in self.tiles],
            items=[GroundItem(i.type, Position(i.pos.x, i.pos.y)) for i in self.items],
            hero=self.hero.clone(),
            monster=self.monster.clone(),
            inventory=self.inventory.clone(),
            active_actor=self.active_actor,
            actions_taken=self.actions_taken,
            action_limit=self.action_limit,
            outcome=MatchOutcome(self.outcome.winner, self.outcome.outcome, self.outcome.reason)
            if self.outcome
            else None,
            retreating=dict(self.retreating),
            last_pos=dict(self.last_pos),
        )
