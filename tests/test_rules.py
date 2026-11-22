"""
Unit tests for Dungeon Duel rules engine.
"""

import unittest
from dungeon_duel.core.models import (
    GameState,
    Position,
    TileType,
    Actor,
    Action,
    ActionType,
    HeroInventory,
    AgentState,
    GroundItem,
    ItemType,
    OutcomeType,
)
from dungeon_duel.core.rules import (
    calculate_damage,
    get_hero_current_attack,
    legal_actions,
    apply_action,
    terminal_result,
)
from dungeon_duel.ai.bfs import bfs_path, get_tactical_distance
from dungeon_duel.ai.minimax import minimax_search
from dungeon_duel.ai.mcts import mcts_search
from dungeon_duel.core.maps import get_preset_state
from dungeon_duel.core.validation import validate_map_solvability


class TestDungeonDuelRules(unittest.TestCase):
    def setUp(self):
        tiles = [
            [TileType.WALL, TileType.WALL, TileType.WALL, TileType.WALL, TileType.WALL],
            [TileType.WALL, TileType.FLOOR, TileType.FLOOR, TileType.EXIT, TileType.WALL],
            [TileType.WALL, TileType.FLOOR, TileType.WALL, TileType.FLOOR, TileType.WALL],
            [TileType.WALL, TileType.FLOOR, TileType.DOOR_LOCKED, TileType.FLOOR, TileType.WALL],
            [TileType.WALL, TileType.WALL, TileType.WALL, TileType.WALL, TileType.WALL],
        ]
        self.state = GameState(
            map_id="test",
            width=5,
            height=5,
            tiles=tiles,
            items=[],
            hero=AgentState(Actor.HERO, hp=100, max_hp=100, base_attack=10, defense=2, pos=Position(1, 1)),
            monster=AgentState(Actor.MONSTER, hp=120, max_hp=120, base_attack=15, defense=5, pos=Position(3, 3)),
            inventory=HeroInventory(),
            active_actor=Actor.HERO,
        )

    def test_damage_formula(self):
        self.assertEqual(calculate_damage(10, 5), 5)
        self.assertEqual(calculate_damage(25, 5), 20)
        self.assertEqual(calculate_damage(15, 2), 13)
        self.assertEqual(calculate_damage(2, 10), 1)

    def test_movement_boundaries(self):
        actions = legal_actions(self.state)
        types = [a.type for a in actions]
        self.assertIn(ActionType.MOVE_RIGHT, types)
        self.assertIn(ActionType.MOVE_DOWN, types)
        self.assertNotIn(ActionType.MOVE_UP, types)
        self.assertNotIn(ActionType.MOVE_LEFT, types)

    def test_occupied_tile_blocked(self):
        self.state.monster.pos = Position(2, 1)
        actions = legal_actions(self.state)
        types = [a.type for a in actions]
        self.assertNotIn(ActionType.MOVE_RIGHT, types)
        self.assertIn(ActionType.ATTACK, types)

    def test_potion_healing_and_cap(self):
        self.state.hero.hp = 80
        self.state.inventory.potions = 1
        next_state, _ = apply_action(self.state, Action(ActionType.USE_POTION))
        self.assertEqual(next_state.hero.hp, 100)
        self.assertEqual(next_state.inventory.potions, 0)

    def test_weapon_pickup(self):
        self.state.items.append(GroundItem(ItemType.WEAPON, Position(1, 1)))
        actions = legal_actions(self.state)
        self.assertTrue(any(a.type == ActionType.PICK_UP for a in actions))
        next_state, _ = apply_action(self.state, Action(ActionType.PICK_UP))
        self.assertTrue(next_state.inventory.has_weapon)
        self.assertEqual(get_hero_current_attack(next_state.inventory.has_weapon), 25)

    def test_door_opening(self):
        self.state.hero.pos = Position(1, 3)
        self.state.inventory.keys = 1
        actions = legal_actions(self.state)
        open_action = next((a for a in actions if a.type == ActionType.OPEN_DOOR), None)
        self.assertIsNotNone(open_action)
        self.assertEqual(open_action.target, Position(2, 3))
        next_state, _ = apply_action(self.state, open_action)
        self.assertEqual(next_state.inventory.keys, 0)
        self.assertEqual(next_state.tiles[3][2], TileType.DOOR_OPEN)

    def test_treasure_exit_victory(self):
        self.state.hero.pos = Position(3, 1)
        self.state.inventory.has_treasure = True
        res = terminal_result(self.state)
        self.assertIsNotNone(res)
        self.assertEqual(res.outcome, OutcomeType.HERO_WIN)

    def test_state_cloning_independence(self):
        cloned = self.state.clone()
        cloned.hero.hp = 1
        cloned.tiles[1][1] = TileType.WALL
        self.assertEqual(self.state.hero.hp, 100)
        self.assertEqual(self.state.tiles[1][1], TileType.FLOOR)

    def test_tactical_distance(self):
        self.state.monster.pos = Position(1, 2)
        dist = get_tactical_distance(self.state)
        self.assertEqual(dist, 1)

    def test_minimax_winning_attack(self):
        self.state.monster.hp = 5
        self.state.monster.pos = Position(1, 2)
        act, score, _, _, _ = minimax_search(self.state, depth=2)
        self.assertEqual(act.type, ActionType.ATTACK)

    def test_mcts_returns_legal_action(self):
        act, iters, _, _ = mcts_search(self.state, iterations=30)
        legals = [a.type for a in legal_actions(self.state)]
        self.assertIn(act.type, legals)

    def test_preset_maps_solvability(self):
        for name in ("balanced_crypt", "corridor_interception", "resource_rich"):
            state = get_preset_state(name)
            solvable, reason = validate_map_solvability(state)
            self.assertTrue(solvable, f"{name}: {reason}")


if __name__ == "__main__":
    unittest.main()
