"""
Headless simulation and benchmarking tool.
Usage: python tools/benchmark.py --matches=10 --hero-ai=medium --monster-ai=medium
"""

import argparse
import time
from dungeon_duel.core.models import Difficulty, OutcomeType
from dungeon_duel.core.maps import get_preset_state
from dungeon_duel.core.rules import apply_action
from dungeon_duel.ai.controller import choose_action


def run_benchmark(matches=5, hero_diff="medium", monster_diff="medium", map_name="balanced_crypt", seed_start=100):
    print("==================================================")
    print(" DUNGEON DUEL: HEADLESS BENCHMARK SUITE")
    print(f" Matches: {matches} | Map: {map_name}")
    print(f" Hero AI: {hero_diff.upper()} | Monster AI: {monster_diff.upper()}")
    print("==================================================")

    hero_wins = 0
    monster_wins = 0
    draws = 0
    total_actions = 0
    start_total_time = time.perf_counter()

    h_difficulty = Difficulty(hero_diff)
    m_difficulty = Difficulty(monster_diff)

    for i in range(matches):
        match_seed = seed_start + i
        state = get_preset_state(map_name)
        match_start = time.perf_counter()

        while state.outcome is None:
            action, _ = choose_action(
                state,
                hero_difficulty=h_difficulty,
                monster_difficulty=m_difficulty,
                thinking_deadline_ms=50,
                seed=match_seed,
            )
            state, _ = apply_action(state, action)

        match_dur = time.perf_counter() - match_start
        total_actions += state.actions_taken

        if state.outcome.outcome == OutcomeType.HERO_WIN:
            hero_wins += 1
            res_str = "HERO WIN"
        elif state.outcome.outcome == OutcomeType.MONSTER_WIN:
            monster_wins += 1
            res_str = "MONSTER WIN"
        else:
            draws += 1
            res_str = "DRAW"

        print(f"Match {i+1:02d}/{matches:02d}: {res_str} ({state.actions_taken} turns, {match_dur:.2f}s) - {state.outcome.reason[:40]}...")

    total_time = time.perf_counter() - start_total_time
    print("\n---------------- RESULTS SUMMARY -----------------")
    print(f"Total Matches Run:    {matches}")
    print(f"Hero AI Wins:         {hero_wins} ({(hero_wins/matches)*100:.1f}%)")
    print(f"Monster AI Wins:      {monster_wins} ({(monster_wins/matches)*100:.1f}%)")
    print(f"Draws:                {draws} ({(draws/matches)*100:.1f}%)")
    print(f"Avg Actions/Match:    {total_actions/matches:.1f}")
    print(f"Total Benchmark Time: {total_time:.2f}s")
    print("==================================================")


def main():
    parser = argparse.ArgumentParser(description="Headless benchmark suite")
    parser.add_argument("--matches", type=int, default=3)
    parser.add_argument("--hero-ai", default="medium", choices=["easy", "medium", "hard"])
    parser.add_argument("--monster-ai", default="medium", choices=["easy", "medium", "hard"])
    parser.add_argument("--map", default="balanced_crypt", choices=["balanced_crypt", "corridor_interception", "resource_rich"])
    parser.add_argument("--seed", type=int, default=100)
    args = parser.parse_args()

    run_benchmark(args.matches, args.hero_ai, args.monster_ai, args.map, args.seed)


if __name__ == "__main__":
    main()
