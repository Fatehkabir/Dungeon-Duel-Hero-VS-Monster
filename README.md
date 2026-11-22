# DUNGEON DUEL: HERO AI vs MONSTER AI
### Autonomous Adversarial AI Strategy Simulator

A turn-based, grid-based dungeon game where two AI-controlled characters compete on a 10×10 dungeon matrix:
- **Hero AI**: Explores the dungeon, collects equipment (weapons, keys, potions), and attempts to unlock doors and escape with the required treasure, or slay the Monster.
- **Monster AI**: Pursues, intercepts corridors, flanks, and attempts to defeat the Hero.
- **User Role**: Observer and tactician. Configure duelist difficulties independently (Easy / Medium / Hard), inspect algorithmic heuristics, step through replay frames, and monitor real-time AI telemetry.

---

## 1. Quick Start

### Web Application (Interactive Browser Simulator)
The primary desktop-grade simulation is running as a React SPA with 60 FPS canvas graphics, real-time BFS/Minimax/MCTS engine, sound synthesis, and interactive telemetry dashboard:
```bash
npm run dev
# Open in browser: http://localhost:3000
```

### Python Package (CLI & Headless Simulation)
```bash
# Python 3.10+ required
python -m dungeon_duel --headless
```

### Run Automated Test Suites
```bash
# Python test suite (tests/test_retreat.py):
python3 -m unittest discover tests
# (Or with pytest if installed): pytest -v tests/

# TypeScript / Node.js test suite:
npx --yes tsx --test src/game/rules.test.ts
```

### Run Batch Benchmarks
```bash
python tools/benchmark.py --matches=5 --hero-ai=medium --monster-ai=medium
```

---

## 2. Core Game Rules

### Statistics
| Metric | Hero | Monster |
| :--- | :--- | :--- |
| **Max HP** | 100 | 120 |
| **Start HP** | 100 | 120 |
| **Base Attack** | 10 | 15 |
| **Defense** | 2 | 5 |
| **Weapon Bonus** | +15 (does not stack) | Cannot use weapons |
| **Potions** | Heals +30 HP (max 100) | Cannot use potions |
| **Key & Door** | Consumes 1 key to unlock | Cannot unlock doors |
| **Treasure & Exit** | Reaching exit with treasure wins | Cannot escape or pick up items |

### Combat Mechanics
```text
damage = max(1, attacker_attack - defender_defense)
Hero attack with weapon: 10 + 15 = 25 -> vs Monster DEF 5 = 20 damage
Monster attack: 15 -> vs Hero DEF 2 = 13 damage
```

### Legal Actions
1. `MOVE_UP`, `MOVE_DOWN`, `MOVE_LEFT`, `MOVE_RIGHT`: Orthogonal movement (no diagonals). Blocked by walls, locked doors, and opponent.
2. `PICK_UP`: Consumes 1 action to pick up weapon, key, potion, or treasure on the current cell.
3. `ATTACK`: Requires orthogonal adjacency (Manhattan distance = 1).
4. `USE_POTION`: Consumes 1 potion, restores +30 HP (legal only if injured).
5. `OPEN_DOOR`: Consumes 1 key and unlocks an adjacent door into an open doorway.
6. `WAIT`: Skips action while maintaining position.

### Victory Conditions
1. **Monster HP reaches 0**: Hero wins by combat dominance.
2. **Hero HP reaches 0**: Monster wins by lair defense.
3. **Hero reaches Exit Stairs holding Treasure**: Hero wins by extraction.
4. **Action limit reached (default 300)**: Match ends in a Draw.

### Retreat & Recovery
- **Resting recovery**: an agent that ends its own action out of melee range (not orthogonally adjacent to its
  opponent) regains **+2 HP** (up to max). Configurable via `RECOVERY_HP_PER_TURN` (`src/game/rules.ts`,
  `dungeon_duel/core/rules.py`); set it to `0` to disable. This is what lets the Monster (which cannot drink
  potions) recover after breaking contact.
- **Retreat trigger**: an agent steps back (a) at or below **35% HP**, or (b) at or below **60% HP** as soon as
  the damage math says it will lose if it keeps battling. It stays away until it has recovered to **80% HP**
  (hysteresis, so it does not flip-flop).
- **Exception**: if the agent would still win the damage race (it kills the opponent no later than it is killed),
  it stays and finishes the fight instead.
- **Hero while retreating**: drinks a carried potion, otherwise runs toward a reachable potion (never into the
  opponent's reach), keeps advancing its objective, and dashes for the exit when carrying the treasure.
- **Cornered**: if every step would leave the agent next to the opponent, it fights back.
- Equal-speed chases cannot land hits on an agent that keeps running (the chaser spends every turn closing the
  gap), so a long enough chase can end in a Draw on maps with loops. This is a property of the rules, not a bug.
- Optional: `retreatConfig.avoidUnwinnableDuels` (TS) / `CONFIG["avoid_unwinnable_duels"]` (Python) makes an
  unarmed Hero refuse to trade blows at any HP. Off by default because it can cause endless dodging.

---

## 3. Shared AI Architecture

Each agent executes the following decision pipeline:
```text
State -> BFS Navigation & Topological Geodesic Distance
           |
   Distance to Opponent <= 3?
          /          \
        YES           NO
        /              \
Minimax Alpha-Beta      Monte Carlo Tree Search (MCTS)
(Tactical Combat)       (Strategic Exploration & Goals)
        \              /
       Single Legal Action
```

Between the pipeline above and the action actually played sits a **plan** step:
1. If the agent is hurt (see *Retreat & Recovery*) the plan is to retreat; otherwise it follows its objective
   (Hero) or pursues the Hero (Monster).
2. Within tactical range (distance <= 3) the Minimax result **overrides the plan only when it is certain**:
   it sees a forced win, or the plan walks into a forced loss that another move avoids. Deeper search (Hard)
   sees more of these, so difficulty changes close-combat play.
3. At strategic range MCTS output is advisory/telemetry; the BFS-guided plan decides the move.

- **BFS**: Computes true walkable route distance and shortest paths around obstacles and walls. Adjacent agents evaluate to distance 1.
- **Minimax with Alpha-Beta Pruning**:
  - Hero maximizes Hero-perspective score; Monster minimizes it.
  - Easy: Depth 2 | Medium: Depth 4 | Hard: Depth 6.
  - Move ordering prioritizes Attacks, Potions, Pickups, and Moves.
  - Iterative deepening with configurable thinking deadline.
- **Monte Carlo Tree Search (MCTS)**:
  - Easy: 100 iterations | Medium: 500 iterations | Hard: 2,000 iterations.
  - Selection via UCT with positive exploration bonus for both agents.
  - Adversarial orientation: Hero maximizes Hero reward; Monster minimizes Hero reward (maximizes $1 - Q$).
  - BFS-guided rollouts with bounded heuristic fallback.

---

## 4. Keyboard Shortcuts
- `Space`: Pause / Resume simulation loop
- `N`: Advance exactly 1 step while paused
- `R`: Reset / restart match
- `P`: Toggle BFS vector overlay on dungeon board
- `D`: Toggle AI diagnostics & telemetry drawer
- `1x / 2x / 5x / MAX`: Adjust presentation speed

---

## 5. Project Structure
```text
dungeon_duel/
    __init__.py
    __main__.py
    config.py
    core/
        models.py
        actions.py
        rules.py
        maps.py
        validation.py
        serialization.py
    ai/
        bfs.py
        evaluation.py
        minimax.py
        mcts.py
        controller.py
        retreat.py
src/
    game/
        models.ts
        rules.ts
        maps.ts
        bfs.ts
        evaluation.ts
        minimax.ts
        mcts.ts
        controller.ts
        retreat.ts
        sound.ts
        rules.test.ts
    components/
        Header.tsx
        Footer.tsx
        MainMenu.tsx
        MatchSetup.tsx
        LiveMatch.tsx
        ResultsModal.tsx
        HelpAndRules.tsx
        CodeArchitecture.tsx
        SettingsModal.tsx
    App.tsx
tools/
    benchmark.py
tests/
    test_rules.py
    test_retreat.py
requirements.txt
README.md
```
