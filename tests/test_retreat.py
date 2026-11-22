"""Low-health retreat, resting recovery and related AI fixes (mirrors src/game/rules.test.ts)."""

import unittest

from dungeon_duel.ai.controller import choose_action, with_retreat_memory
from dungeon_duel.ai.evaluation import is_terminal_score
from dungeon_duel.ai.bfs import hero_objective_path
from dungeon_duel.ai.retreat import should_retreat, wins_damage_race
from dungeon_duel.core.maps import get_preset_state
from dungeon_duel.core.models import (
    Action, ActionType, Actor, AgentState, GameState, GroundItem, HeroInventory, ItemType, Position, TileType,
)
from dungeon_duel.core.rules import RECOVERY_HP_PER_TURN, apply_action


def open_room(**kw) -> GameState:
    w, h = 9, 7
    tiles = [
        [TileType.WALL if x in (0, w - 1) or y in (0, h - 1) else TileType.FLOOR for x in range(w)]
        for y in range(h)
    ]
    state = GameState(
        map_id="room", width=w, height=h, tiles=tiles, items=[],
        hero=AgentState(Actor.HERO, 100, 100, 10, 2, Position(1, 1)),
        monster=AgentState(Actor.MONSTER, 120, 120, 15, 5, Position(3, 3)),
        inventory=HeroInventory(), active_actor=Actor.HERO,
    )
    for k, v in kw.items():
        setattr(state, k, v)
    return state


def dist(a: Position, b: Position) -> int:
    return abs(a.x - b.x) + abs(a.y - b.y)


def decide(state):
    return choose_action(state, thinking_deadline_ms=50)


class RecoveryTests(unittest.TestCase):
    def test_out_of_melee_recovers_melee_does_not_and_caps(self):
        s = open_room()
        s.hero.hp, s.monster.pos = 50, Position(6, 5)
        self.assertEqual(apply_action(s, Action(ActionType.MOVE_RIGHT))[0].hero.hp, 50 + RECOVERY_HP_PER_TURN)
        s.hero.pos, s.monster.pos = Position(3, 3), Position(4, 3)
        self.assertEqual(apply_action(s, Action(ActionType.WAIT))[0].hero.hp, 50)
        s.hero.pos, s.monster.pos, s.hero.hp = Position(1, 1), Position(6, 5), 99
        self.assertEqual(apply_action(s, Action(ActionType.MOVE_RIGHT))[0].hero.hp, 100)


class RetreatTests(unittest.TestCase):
    def test_low_hp_hero_that_loses_race_breaks_contact(self):
        s = open_room()
        s.hero.hp, s.hero.pos, s.monster.pos = 20, Position(4, 3), Position(5, 3)
        s.inventory.has_weapon = True
        self.assertFalse(wins_damage_race(s))
        self.assertTrue(should_retreat(s))
        action, telemetry = decide(s)
        self.assertEqual(telemetry["mode"], "RETREAT")
        nxt, _ = apply_action(s, action)
        self.assertGreaterEqual(dist(nxt.hero.pos, nxt.monster.pos), 2)

    def test_low_hp_monster_flees_armed_hero(self):
        s = open_room(active_actor=Actor.MONSTER)
        s.hero.pos, s.monster.pos, s.monster.hp = Position(3, 3), Position(4, 3), 30
        s.inventory.has_weapon = True
        action, telemetry = decide(s)
        self.assertEqual(telemetry["mode"], "RETREAT")
        nxt, _ = apply_action(s, action)
        self.assertGreaterEqual(dist(nxt.hero.pos, nxt.monster.pos), 2)

    def test_hurt_hero_drinks_carried_potion(self):
        s = open_room()
        s.hero.hp, s.hero.pos, s.monster.pos = 25, Position(4, 3), Position(5, 3)
        s.inventory.potions = 1
        self.assertEqual(decide(s)[0].type, ActionType.USE_POTION)

    def test_low_hp_but_winning_race_finishes_opponent(self):
        s = open_room()
        s.hero.hp, s.hero.pos, s.monster.pos, s.monster.hp = 10, Position(4, 3), Position(5, 3), 18
        s.inventory.has_weapon = True
        self.assertTrue(wins_damage_race(s))
        self.assertFalse(should_retreat(s))
        self.assertEqual(decide(s)[0].type, ActionType.ATTACK)

    def test_cornered_agent_fights_back(self):
        s = open_room()
        s.hero.hp, s.hero.pos, s.monster.pos = 20, Position(1, 1), Position(2, 1)
        s.inventory.has_weapon = True
        s.tiles[2][1] = TileType.WALL
        self.assertEqual(decide(s)[0].type, ActionType.ATTACK)

    def test_losing_agent_steps_back_early_and_recovers_to_80_percent(self):
        s = open_room()
        s.hero.hp, s.hero.pos, s.monster.pos = 50, Position(4, 3), Position(5, 3)
        s.inventory.has_weapon = True
        self.assertFalse(wins_damage_race(s))
        self.assertTrue(should_retreat(s), "losing and below 60% HP: step back")
        s.hero.hp = 70
        self.assertTrue(wins_damage_race(s))
        self.assertFalse(should_retreat(s))
        # Unarmed hero at 70%: loses the race but above 60%, so no retreat unless already retreating.
        s.inventory.has_weapon = False
        self.assertFalse(should_retreat(s))
        with_retreat_memory(s, Actor.HERO, {"mode": "RETREAT"})
        self.assertTrue(should_retreat(s))
        s.hero.hp = 85
        self.assertFalse(should_retreat(s), "recovered past 80% HP: re-engage")


class MiscFixTests(unittest.TestCase):
    def test_terminal_scores_recognised_after_turn_50(self):
        self.assertTrue(is_terminal_score(100000 - 200))
        self.assertTrue(is_terminal_score(-100000 + 200))
        self.assertFalse(is_terminal_score(150))
        self.assertFalse(is_terminal_score(float("inf")))

    def test_nearest_potion_is_chosen_not_first_listed(self):
        s = open_room()
        s.hero.hp, s.hero.pos, s.monster.pos = 40, Position(6, 3), Position(1, 5)
        s.items = [GroundItem(ItemType.POTION, Position(1, 1)), GroundItem(ItemType.POTION, Position(7, 3))]
        dist_, step = hero_objective_path(s)
        self.assertEqual(dist_, 1)
        self.assertEqual(step, ActionType.MOVE_RIGHT)


class MatchTests(unittest.TestCase):
    def test_presets_finish_decisively_without_reckless_low_hp_attacks(self):
        for name in ("balanced_crypt", "corridor_interception", "resource_rich"):
            state, reckless = get_preset_state(name), 0
            while state.outcome is None:
                actor = state.active_actor
                me = state.hero if actor == Actor.HERO else state.monster
                action, tel = decide(state)
                self.assertNotEqual(action.type, ActionType.WAIT, f"{name} waited")
                if me.hp / me.max_hp <= 0.35 and action.type == ActionType.ATTACK and tel["mode"] != "RETREAT" \
                        and not wins_damage_race(state):
                    reckless += 1
                state, _ = apply_action(state, action)
                with_retreat_memory(state, actor, tel)
            self.assertEqual(reckless, 0, name)
            self.assertNotEqual(state.outcome.outcome.value, "DRAW", f"{name} ended in a stalemate")


if __name__ == "__main__":
    unittest.main()
