/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { GameState, Position, TileType } from './models';
import {
  applyAction,
  calculateDamage,
  cloneGameState,
  getHeroCurrentAttack,
  isOrthogonallyAdjacent,
  legalActions,
  terminalResult,
} from './rules';
import { bfsPath, getTacticalDistance } from './bfs';
import { evaluateHeroPerspective, TERMINAL_HERO_WIN } from './evaluation';
import { minimaxSearch } from './minimax';
import { mctsSearch } from './mcts';
import { computeNextAiAction, withRetreatMemory } from './controller';
import { shouldRetreat, winsDamageRace } from './retreat';
import { RECOVERY_HP_PER_TURN } from './rules';
import { isTerminalScore } from './evaluation';
import { getHeroStrategicObjective } from './bfs';
import { generateProceduralMap, MAP_BALANCED_CRYPT, PRESET_MAPS, validateMapSolvability } from './maps';

function createMockGameState(overrides?: Partial<GameState>): GameState {
  // Simple 5x5 test grid surrounded by walls
  const tiles: TileType[][] = [
    ['WALL', 'WALL', 'WALL', 'WALL', 'WALL'],
    ['WALL', 'FLOOR', 'FLOOR', 'EXIT', 'WALL'],
    ['WALL', 'FLOOR', 'WALL', 'FLOOR', 'WALL'],
    ['WALL', 'FLOOR', 'DOOR_LOCKED', 'FLOOR', 'WALL'],
    ['WALL', 'WALL', 'WALL', 'WALL', 'WALL'],
  ];

  const defaultState: GameState = {
    mapId: 'test_map',
    width: 5,
    height: 5,
    tiles,
    items: [],
    hero: {
      actor: 'HERO',
      hp: 100,
      maxHp: 100,
      baseAttack: 10,
      defense: 2,
      pos: { x: 1, y: 1 },
    },
    monster: {
      actor: 'MONSTER',
      hp: 120,
      maxHp: 120,
      baseAttack: 15,
      defense: 5,
      pos: { x: 3, y: 3 },
    },
    inventory: {
      hasWeapon: false,
      potions: 0,
      keys: 0,
      hasTreasure: false,
    },
    activeActor: 'HERO',
    actionsTaken: 0,
    actionLimit: 300,
    outcome: null,
    history: [],
  };

  return { ...defaultState, ...overrides };
}

/** Advance one action exactly as the UI loop does: apply, append to history, record retreat memory. */
function stepLikeUi(state: GameState, decision: ReturnType<typeof computeNextAiAction>): GameState {
  const actor = state.activeActor;
  const { state: next, description } = applyAction(state, decision.action);
  return withRetreatMemory(
    {
      ...next,
      history: [
        ...state.history,
        {
          actionIndex: next.actionsTaken,
          actor,
          action: decision.action,
          description,
          heroHp: next.hero.hp,
          monsterHp: next.monster.hp,
          heroPos: { ...next.hero.pos },
          monsterPos: { ...next.monster.pos },
          telemetry: decision,
        },
      ],
    },
    actor,
    decision
  );
}

test('Rule 1: Orthogonal adjacency and no diagonals', () => {
  const p1: Position = { x: 1, y: 1 };
  const p2: Position = { x: 1, y: 2 }; // South
  const p3: Position = { x: 2, y: 2 }; // Diagonal

  assert.equal(isOrthogonallyAdjacent(p1, p2), true);
  assert.equal(isOrthogonallyAdjacent(p1, p3), false);
});

test('Rule 2: Movement boundaries and walls block traversal', () => {
  const state = createMockGameState();
  const actions = legalActions(state);
  const actionTypes = actions.map((a) => a.type);

  // At (1, 1), North is Wall (1, 0), West is Wall (0, 1)
  // East is Floor (2, 1), South is Floor (1, 2)
  assert.equal(actionTypes.includes('MOVE_RIGHT'), true);
  assert.equal(actionTypes.includes('MOVE_DOWN'), true);
  assert.equal(actionTypes.includes('MOVE_UP'), false);
  assert.equal(actionTypes.includes('MOVE_LEFT'), false);
});

test('Rule 3: Occupied opponent tile is illegal for normal move', () => {
  const state = createMockGameState({
    hero: { actor: 'HERO', hp: 100, maxHp: 100, baseAttack: 10, defense: 2, pos: { x: 1, y: 1 } },
    monster: { actor: 'MONSTER', hp: 120, maxHp: 120, baseAttack: 15, defense: 5, pos: { x: 2, y: 1 } },
  });

  const actions = legalActions(state);
  // MOVE_RIGHT would step onto monster's tile (2, 1), which is forbidden
  assert.equal(actions.some((a) => a.type === 'MOVE_RIGHT'), false);
  // Instead, ATTACK should be legal because monster is adjacent!
  assert.equal(actions.some((a) => a.type === 'ATTACK'), true);
});

test('Rule 4: Combat damage formula max(1, atk - def)', () => {
  // Hero attack: 10 base, weapon bonus +15 = 25
  assert.equal(calculateDamage(10, 5), 5); // 10 - 5 = 5
  assert.equal(calculateDamage(25, 5), 20); // 25 - 5 = 20
  assert.equal(calculateDamage(15, 2), 13); // Monster ATK 15 - Hero DEF 2 = 13
  assert.equal(calculateDamage(2, 10), 1); // Minimum 1 damage
});

test('Rule 5: Potion consumption, heal +30, and max HP cap', () => {
  const state = createMockGameState({
    hero: { actor: 'HERO', hp: 80, maxHp: 100, baseAttack: 10, defense: 2, pos: { x: 1, y: 1 } },
    inventory: { hasWeapon: false, potions: 1, keys: 0, hasTreasure: false },
  });

  const { state: next } = applyAction(state, { type: 'USE_POTION' });
  // 80 + 30 = 110, capped at 100
  assert.equal(next.hero.hp, 100);
  assert.equal(next.inventory.potions, 0);

  // At full HP, USE_POTION is not legal
  const nextActions = legalActions(next);
  assert.equal(nextActions.some((a) => a.type === 'USE_POTION'), false);
});

test('Rule 6: Separate pickup action and weapon non-stacking', () => {
  const state = createMockGameState({
    items: [
      { type: 'WEAPON', pos: { x: 1, y: 1 } },
    ],
  });

  const actions = legalActions(state);
  assert.equal(actions.some((a) => a.type === 'PICK_UP'), true);

  const { state: next } = applyAction(state, { type: 'PICK_UP' });
  assert.equal(next.inventory.hasWeapon, true);
  assert.equal(next.items.length, 0);
  assert.equal(getHeroCurrentAttack(next.inventory.hasWeapon), 25);
});

test('Rule 7: Monster cannot collect items or use resources', () => {
  const state = createMockGameState({
    activeActor: 'MONSTER',
    monster: { actor: 'MONSTER', hp: 60, maxHp: 120, baseAttack: 15, defense: 5, pos: { x: 1, y: 1 } },
    items: [{ type: 'POTION', pos: { x: 1, y: 1 } }],
  });

  const actions = legalActions(state);
  assert.equal(actions.some((a) => a.type === 'PICK_UP'), false);
  assert.equal(actions.some((a) => a.type === 'USE_POTION'), false);
});

test('Rule 8: Door opening consumes key and requires separate move', () => {
  const state = createMockGameState({
    hero: { actor: 'HERO', hp: 100, maxHp: 100, baseAttack: 10, defense: 2, pos: { x: 1, y: 3 } },
    inventory: { hasWeapon: false, potions: 0, keys: 1, hasTreasure: false },
  });

  // Door is at (2, 3), adjacent to Hero at (1, 3)
  const actions = legalActions(state);
  const openAction = actions.find((a) => a.type === 'OPEN_DOOR');
  assert.ok(openAction);
  assert.deepEqual(openAction.target, { x: 2, y: 3 });

  const { state: next } = applyAction(state, openAction);
  assert.equal(next.inventory.keys, 0);
  assert.equal(next.tiles[3][2], 'DOOR_OPEN');
  // Hero is STILL at (1, 3) - entering requires separate move
  assert.deepEqual(next.hero.pos, { x: 1, y: 3 });
});

test('Rule 9: Escape victory requires carried treasure', () => {
  // Exit is at (3, 1)
  const stateNoTreasure = createMockGameState({
    hero: { actor: 'HERO', hp: 100, maxHp: 100, baseAttack: 10, defense: 2, pos: { x: 3, y: 1 } },
    inventory: { hasWeapon: false, potions: 0, keys: 0, hasTreasure: false },
  });

  assert.equal(terminalResult(stateNoTreasure), null);

  const stateWithTreasure = createMockGameState({
    hero: { actor: 'HERO', hp: 100, maxHp: 100, baseAttack: 10, defense: 2, pos: { x: 3, y: 1 } },
    inventory: { hasWeapon: false, potions: 0, keys: 0, hasTreasure: true },
  });

  const res = terminalResult(stateWithTreasure);
  assert.ok(res);
  assert.equal(res.outcome, 'HERO_WIN');
  assert.equal(res.winner, 'HERO');
});

test('Rule 10: State cloning independence (no leaks across search)', () => {
  const state = createMockGameState({
    inventory: { hasWeapon: false, potions: 1, keys: 1, hasTreasure: false },
  });

  const cloned = cloneGameState(state);
  cloned.hero.hp = 10;
  cloned.inventory.potions = 99;
  cloned.tiles[1][1] = 'WALL';

  assert.equal(state.hero.hp, 100);
  assert.equal(state.inventory.potions, 1);
  assert.equal(state.tiles[1][1], 'FLOOR');
});

test('BFS: Shortest path and tactical distance', () => {
  const state = createMockGameState({
    hero: { actor: 'HERO', hp: 100, maxHp: 100, baseAttack: 10, defense: 2, pos: { x: 1, y: 1 } },
    monster: { actor: 'MONSTER', hp: 120, maxHp: 120, baseAttack: 15, defense: 5, pos: { x: 1, y: 2 } },
  });

  const dist = getTacticalDistance(state);
  assert.equal(dist, 1); // adjacent = 1
});

test('Minimax: Finds immediate winning attack', () => {
  const state = createMockGameState({
    activeActor: 'HERO',
    hero: { actor: 'HERO', hp: 100, maxHp: 100, baseAttack: 10, defense: 2, pos: { x: 1, y: 1 } },
    monster: { actor: 'MONSTER', hp: 5, maxHp: 120, baseAttack: 15, defense: 5, pos: { x: 1, y: 2 } },
  });

  // Hero does 5 damage, monster has 5 HP -> attack immediately slays monster!
  const res = minimaxSearch(state, { depth: 2 });
  assert.equal(res.action.type, 'ATTACK');
  assert.ok(res.score >= TERMINAL_HERO_WIN - 50);
});

test('MCTS: Returns valid legal action and runs requested iterations', () => {
  const state = createMockGameState();
  const res = mctsSearch(state, { iterations: 50 });

  assert.ok(res.action);
  const legal = legalActions(state);
  assert.ok(legal.some((a) => a.type === res.action.type));
  assert.equal(res.completedIterations, 50);
});

test('Minimax: counts nodes below the root', () => {
  const state = createMockGameState();
  const res = minimaxSearch(state, { depth: 2 });
  assert.ok(res.nodesSearched > legalActions(state).length);
});

test('Simulation: hero and monster advance instead of standing still', () => {
  const map = MAP_BALANCED_CRYPT;
  let state = createMockGameState({
    mapId: map.id,
    width: map.width,
    height: map.height,
    tiles: map.tiles.map((row) => [...row]),
    items: map.items.map((item) => ({ type: item.type, pos: { ...item.pos } })),
    hero: {
      actor: 'HERO',
      hp: 100,
      maxHp: 100,
      baseAttack: 10,
      defense: 2,
      pos: { ...map.heroSpawn },
    },
    monster: {
      actor: 'MONSTER',
      hp: 120,
      maxHp: 120,
      baseAttack: 15,
      defense: 5,
      pos: { ...map.monsterSpawn },
    },
  });
  const heroStart = { ...state.hero.pos };
  const monsterStart = { ...state.monster.pos };
  let waits = 0;

  for (let step = 0; step < 20; step++) {
    const decision = computeNextAiAction(state, {
      heroDifficulty: 'easy',
      monsterDifficulty: 'easy',
      thinkingDeadlineMs: 40,
    });
    if (decision.action.type === 'WAIT') waits += 1;
    state = applyAction(state, decision.action).state;
    if (state.outcome) break;
  }

  assert.equal(waits, 0);
  assert.ok(
    state.hero.pos.x !== heroStart.x || state.hero.pos.y !== heroStart.y,
    'hero should leave the spawn tile'
  );
  assert.ok(
    state.monster.pos.x !== monsterStart.x || state.monster.pos.y !== monsterStart.y,
    'monster should leave the spawn tile'
  );
});

test('Simulation: preset matches end without a movement loop', () => {
  for (const map of Object.values(PRESET_MAPS)) {
    let state = createMockGameState({
      mapId: map.id,
      width: map.width,
      height: map.height,
      tiles: map.tiles.map((row) => [...row]),
      items: map.items.map((item) => ({ type: item.type, pos: { ...item.pos } })),
      hero: {
        actor: 'HERO',
        hp: 100,
        maxHp: 100,
        baseAttack: 10,
        defense: 2,
        pos: { ...map.heroSpawn },
      },
      monster: {
        actor: 'MONSTER',
        hp: 120,
        maxHp: 120,
        baseAttack: 15,
        defense: 5,
        pos: { ...map.monsterSpawn },
      },
    });
    const seen = new Set<string>();

    for (let step = 0; step < 300 && !state.outcome; step++) {
      const key = [
        state.activeActor,
        state.hero.pos.x,
        state.hero.pos.y,
        state.monster.pos.x,
        state.monster.pos.y,
        state.hero.hp,
        state.monster.hp,
        state.inventory.hasWeapon,
        state.inventory.keys,
        state.inventory.potions,
        state.inventory.hasTreasure,
      ].join(':');
      assert.equal(seen.has(key), false, `${map.id} repeated a position at step ${step} (${key})`);
      seen.add(key);

      const decision = computeNextAiAction(state, {
        heroDifficulty: 'easy',
        monsterDifficulty: 'easy',
        thinkingDeadlineMs: 30,
      });
      assert.notEqual(decision.action.type, 'WAIT', `${map.id} waited at step ${step}`);
      state = stepLikeUi(state, decision);
    }

    assert.ok(state.outcome, `${map.id} should reach an outcome`);
    assert.notEqual(state.outcome?.outcome, 'DRAW', `${map.id} ended in a stalemate`);
  }
});

test('Maps: preset and procedural dungeons are solvable only through a door', () => {
  for (const map of Object.values(PRESET_MAPS)) {
    const solvability = validateMapSolvability(map);
    assert.equal(solvability.valid, true, `${map.id}: ${solvability.reason}`);
  }
  const procedural = generateProceduralMap('0x9F41C');
  const proceduralCheck = validateMapSolvability(procedural);
  assert.equal(proceduralCheck.valid, true, proceduralCheck.reason);
});

// ---------------------------------------------------------------------------
// Low-health retreat and recovery
// ---------------------------------------------------------------------------

/** 9x7 open room (7x5 interior) with a pillar-free floor, so escape routes are obvious. */
function openRoom(overrides?: Partial<GameState>): GameState {
  const W = 9;
  const H = 7;
  const tiles: TileType[][] = Array.from({ length: H }, (_, y) =>
    Array.from({ length: W }, (_, x) =>
      x === 0 || y === 0 || x === W - 1 || y === H - 1 ? 'WALL' : 'FLOOR'
    )
  );
  return createMockGameState({ width: W, height: H, tiles, ...overrides });
}

const AI = { heroDifficulty: 'medium', monsterDifficulty: 'medium', thinkingDeadlineMs: 50 } as const;

function manhattan(a: Position, b: Position): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

test('Recovery: out-of-melee agents regain HP, melee agents do not, capped at max', () => {
  const base = openRoom();
  const far = {
    ...base,
    hero: { ...base.hero, hp: 50, pos: { x: 1, y: 1 } },
    monster: { ...base.monster, pos: { x: 6, y: 5 } },
  };
  const afterMove = applyAction(far, { type: 'MOVE_RIGHT' }).state;
  assert.equal(afterMove.hero.hp, 50 + RECOVERY_HP_PER_TURN);

  const adjacent = {
    ...far,
    hero: { ...far.hero, pos: { x: 3, y: 3 } },
    monster: { ...far.monster, pos: { x: 4, y: 3 } },
  };
  const afterWait = applyAction(adjacent, { type: 'WAIT' }).state;
  assert.equal(afterWait.hero.hp, 50, 'no recovery while orthogonally adjacent');

  const nearlyFull = { ...far, hero: { ...far.hero, hp: 99 } };
  assert.equal(applyAction(nearlyFull, { type: 'MOVE_RIGHT' }).state.hero.hp, 100);

  const monsterTurn = { ...far, activeActor: 'MONSTER' as const, monster: { ...far.monster, hp: 60 } };
  assert.equal(applyAction(monsterTurn, { type: 'MOVE_LEFT' }).state.monster.hp, 60 + RECOVERY_HP_PER_TURN);
});

test('Retreat: low-HP hero that loses the damage race breaks contact instead of attacking', () => {
  const base = openRoom();
  const state: GameState = {
    ...base,
    hero: { ...base.hero, hp: 20, pos: { x: 4, y: 3 } },
    monster: { ...base.monster, pos: { x: 5, y: 3 } },
    inventory: { ...base.inventory, hasWeapon: true },
  };
  assert.equal(winsDamageRace(state), false);
  assert.equal(shouldRetreat(state), true);
  const d = computeNextAiAction(state, AI);
  assert.equal(d.mode, 'RETREAT');
  assert.ok(d.action.type.startsWith('MOVE_'), `expected a move, got ${d.action.type}`);
  const next = applyAction(state, d.action).state;
  assert.ok(manhattan(next.hero.pos, next.monster.pos) >= 2, 'must not step next to the monster');
});

test('Retreat: low-HP monster flees an armed hero it cannot beat', () => {
  const base = openRoom();
  const state: GameState = {
    ...base,
    activeActor: 'MONSTER',
    hero: { ...base.hero, hp: 100, pos: { x: 3, y: 3 } },
    monster: { ...base.monster, hp: 30, pos: { x: 4, y: 3 } },
    inventory: { ...base.inventory, hasWeapon: true },
  };
  const d = computeNextAiAction(state, AI);
  assert.equal(d.mode, 'RETREAT');
  const next = applyAction(state, d.action).state;
  assert.ok(manhattan(next.hero.pos, next.monster.pos) >= 2);
});

test('Retreat: hurt hero drinks a carried potion', () => {
  const base = openRoom();
  const state: GameState = {
    ...base,
    hero: { ...base.hero, hp: 25, pos: { x: 4, y: 3 } },
    monster: { ...base.monster, pos: { x: 5, y: 3 } },
    inventory: { ...base.inventory, potions: 1 },
  };
  assert.equal(computeNextAiAction(state, AI).action.type, 'USE_POTION');
});

test('Retreat: low HP but winning the race still finishes the opponent', () => {
  const base = openRoom();
  const state: GameState = {
    ...base,
    hero: { ...base.hero, hp: 10, pos: { x: 4, y: 3 } },
    monster: { ...base.monster, hp: 18, pos: { x: 5, y: 3 } },
    inventory: { ...base.inventory, hasWeapon: true },
  };
  assert.equal(winsDamageRace(state), true);
  assert.equal(shouldRetreat(state), false);
  assert.equal(computeNextAiAction(state, AI).action.type, 'ATTACK');
});

test('Retreat: a cornered low-HP agent fights back', () => {
  const base = openRoom();
  // Hero in the top-left corner with the monster blocking both exits.
  const state: GameState = {
    ...base,
    hero: { ...base.hero, hp: 20, pos: { x: 1, y: 1 } },
    monster: { ...base.monster, pos: { x: 2, y: 1 } },
    inventory: { ...base.inventory, hasWeapon: true },
  };
  // (1,2) is open, but stepping there leaves the hero adjacent to nothing safer; verify the decision is legal
  // and that when every step stays adjacent it attacks.
  const boxed = openRoom({
    hero: { ...base.hero, hp: 20, pos: { x: 1, y: 1 } },
    monster: { ...base.monster, pos: { x: 2, y: 1 } },
    inventory: { ...base.inventory, hasWeapon: true },
  });
  boxed.tiles[2][1] = 'WALL'; // seal the only other exit
  const d = computeNextAiAction(boxed, AI);
  assert.equal(d.action.type, 'ATTACK');
  assert.ok(legalActions(state).length > 0);
});

test('Retreat: a losing agent steps back early (60% HP), recovers to 80% before re-engaging', () => {
  const base = openRoom();
  // Armed hero at 50 HP vs a full-health monster: 6 hits to kill it, but it needs only 4 -> losing.
  const losing: GameState = {
    ...base,
    hero: { ...base.hero, hp: 50, pos: { x: 4, y: 3 } },
    monster: { ...base.monster, pos: { x: 5, y: 3 } },
    inventory: { ...base.inventory, hasWeapon: true },
  };
  assert.equal(winsDamageRace(losing), false);
  assert.equal(shouldRetreat(losing), true, 'losing and below 60% HP: step back');

  // Same hero at 70 HP wins the race (6 hits vs 6), so it keeps fighting.
  const healthy = { ...losing, hero: { ...losing.hero, hp: 70 } };
  assert.equal(winsDamageRace(healthy), true);
  assert.equal(shouldRetreat(healthy), false);

  // Unarmed hero at 70% HP loses the race but is above 60%: no retreat yet, unless already retreating.
  const unarmed: GameState = { ...losing, hero: { ...losing.hero, hp: 70 }, inventory: { ...losing.inventory, hasWeapon: false } };
  assert.equal(shouldRetreat(unarmed), false);
  const remembered = withRetreatMemory(unarmed, 'HERO', { mode: 'RETREAT' });
  assert.equal(shouldRetreat(remembered), true, 'already retreating below 80% HP keeps retreating');
  const recovered = withRetreatMemory({ ...unarmed, hero: { ...unarmed.hero, hp: 85 } }, 'HERO', { mode: 'RETREAT' });
  assert.equal(shouldRetreat(recovered), false, 'recovered past 80% HP: re-engage');
});

test('Search: terminal scores are recognised after turn 50 (old +-50 window was not)', () => {
  assert.equal(isTerminalScore(100000 - 200), true);
  assert.equal(isTerminalScore(-100000 + 200), true);
  assert.equal(isTerminalScore(150), false);
  assert.equal(isTerminalScore(Infinity), false);
});

test('Objective: the nearest potion is chosen, not the first one listed', () => {
  const base = openRoom();
  const state: GameState = {
    ...base,
    hero: { ...base.hero, hp: 40, pos: { x: 6, y: 3 } },
    monster: { ...base.monster, pos: { x: 1, y: 5 } },
    items: [
      { type: 'POTION', pos: { x: 1, y: 1 } }, // listed first but far away
      { type: 'POTION', pos: { x: 7, y: 3 } }, // adjacent
    ],
  };
  const obj = getHeroStrategicObjective(state);
  assert.equal(obj.targetType, 'POTION');
  assert.deepEqual(obj.target, { x: 7, y: 3 });
});

test('Simulation: low-HP attacks only happen when cornered or winning the race', () => {
  for (const map of Object.values(PRESET_MAPS)) {
    let state = createMockGameState({
      mapId: map.id,
      width: map.width,
      height: map.height,
      tiles: map.tiles.map((row) => [...row]),
      items: map.items.map((item) => ({ type: item.type, pos: { ...item.pos } })),
      hero: { actor: 'HERO', hp: 100, maxHp: 100, baseAttack: 10, defense: 2, pos: { ...map.heroSpawn } },
      monster: { actor: 'MONSTER', hp: 120, maxHp: 120, baseAttack: 15, defense: 5, pos: { ...map.monsterSpawn } },
    });
    let reckless = 0;
    for (let step = 0; step < 300 && !state.outcome; step++) {
      const actor = state.activeActor;
      const me = actor === 'HERO' ? state.hero : state.monster;
      const d = computeNextAiAction(state, AI);
      if (me.hp / me.maxHp <= 0.35 && d.action.type === 'ATTACK' && d.mode !== 'RETREAT' && !winsDamageRace(state)) {
        reckless += 1;
      }
      state = stepLikeUi(state, d);
    }
    assert.equal(reckless, 0, `${map.id}: attacked at low HP without being cornered or winning the race`);
  }
});
