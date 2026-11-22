# Changes: low-health retreat + bug fixes

## The reported bug: no retreat / recovery at low health
**Root cause.** `computeNextAiAction` ran Minimax/MCTS and then discarded the result
(`const action = progressed ?? res.action`) in favour of a fixed script ("attack if adjacent, else walk the
objective"). Nothing in it ever fled, the Hero only drank a potion at HP <= 30 *and* adjacent, and the Monster had
no way to regain HP at all.

**Fix** (TypeScript `src/game/retreat.ts` + `controller.ts`; mirrored in `dungeon_duel/ai/retreat.py`):
- Agents step back at <= 35% HP, or at <= 60% HP as soon as the damage math says they will lose if they keep
  battling, and stay away until 80% HP (hysteresis).
- They keep fighting only if they would still win the damage race (finishing blow).
- Hero: drinks a carried potion, runs to a reachable potion, keeps advancing its objective, dashes for the exit
  with the treasure. Moves never step next to the opponent when an alternative exists, and prefer open areas over
  dead ends. Cornered agents fight back.
- **New rule: resting recovery** (+2 HP when an agent ends its action out of melee). The Monster cannot use
  potions, so without this it could not "regain health". `RECOVERY_HP_PER_TURN = 0` disables it.
- UI: RETREAT badge + tooltip with the AI's reason in the action log.

Result over 83 maps (3 presets + 80 procedural): attacks while at <= 35% HP fell from 94% to 4% of low-HP turns
(Hero) and from 100% to 15% (Monster, far fewer such turns now); the remainder are finishing blows or cornered fights.

## Other bugs fixed
| Where | Bug | Fix |
|---|---|---|
| controller (TS+Py) | Search result discarded, so Easy/Medium/Hard played identically | Minimax now overrides the plan when it sees a forced win / avoids a forced loss |
| minimax (TS+Py) | "Forced win" early-exit tested `score >= 100000 - 50`, which stops matching after turn 50 | `isTerminalScore` |
| minimax (TS+Py) | If no depth finished before the deadline, telemetry showed `+/-Infinity` | falls back to static eval |
| evaluation (TS+Py) | "Winning in combat" ignored whose turn it is despite its comment | turn-order aware |
| bfs.ts | Hero went for the first-listed potion/key, not the nearest | nearest reachable (Python already did this) |
| bfs (TS+Py) | Comment promised "potion if health is low" but potion was always the last priority | potion is first when hurt and none carried |
| LiveMatch.tsx | Any AI exception silently froze the match forever | falls back to a legal move |
| ResultsModal.tsx | "POTIONS CONSUMED" displayed potions *remaining* | shows used and left |
| Python port | README lists `config.py`, which does not exist (nothing imports it) | not changed; new `tests/test_retreat.py` added alongside your `test_rules.py` |
| tools/benchmark.py | Fails with `No module named 'dungeon_duel'` when run as `python tools/benchmark.py` | run it as `PYTHONPATH=. python tools/benchmark.py ...` |

## Not changed (worth knowing)
- Equal-speed alternating turns mean a chaser can never hit a runner with room to run. With retreat in place the
  Hero now wins ~98% of simulated matches (was ~48%, mostly because the old Hero attacked while unarmed and
  dying). If you want more balance, the Monster needs smarter pursuit (cutting off routes), not more HP.
- MCTS (distance > 3) is advisory; BFS pathing decides far-range moves.
- `retreatConfig.avoidUnwinnableDuels` (off) lets an unarmed Hero refuse to fight at any HP, but it can cause loops.
- Procedural maps are not validated for weapon/potion reachability or monster-to-hero connectivity (none failed in 60 seeds).
- `ResultsModal` receives `onExportJson`/`onExportTxt` but never uses them.

## Tests
`npx tsx --test src/game/rules.test.ts` (27 pass, 10 new) and `python3 -m unittest discover tests` (22 pass: your 12 + 10 new).
