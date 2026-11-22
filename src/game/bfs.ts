/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ActionType, GameState, Position, TileType } from './models';
import { isWalkable } from './rules';

export interface BfsResult {
  distance: number;
  path: Position[]; // Path from start to destination including destination, excluding start
  nextStep: Position | null;
  action: ActionType | null;
}

/**
 * Computes shortest path from start to goal using unweighted Breadth-First Search.
 * @param tiles Dungeon tile matrix
 * @param start Starting position
 * @param goal Goal position
 * @param width Grid width
 * @param height Grid height
 * @param blockedCells Optional extra cells that cannot be traversed (e.g. opponent pos)
 * @param allowGoalBlocked If true, goal itself is reachable even if in blockedCells (e.g. tactical distance to opponent)
 */
export function bfsPath(
  tiles: TileType[][],
  start: Position,
  goal: Position,
  width: number,
  height: number,
  blockedCells: Position[] = [],
  allowGoalBlocked = true
): BfsResult {
  if (start.x === goal.x && start.y === goal.y) {
    return { distance: 0, path: [], nextStep: null, action: null };
  }

  // Orthogonal neighbors
  const deltas = [
    { x: 0, y: -1, action: 'MOVE_UP' as ActionType },
    { x: 0, y: 1, action: 'MOVE_DOWN' as ActionType },
    { x: -1, y: 0, action: 'MOVE_LEFT' as ActionType },
    { x: 1, y: 0, action: 'MOVE_RIGHT' as ActionType },
  ];

  const queue: Position[] = [{ ...start }];
  const visited = new Uint8Array(width * height);
  const parentIdx = new Int32Array(width * height).fill(-1);

  const startIndex = start.y * width + start.x;
  visited[startIndex] = 1;

  // Blocked lookup
  const isBlocked = (x: number, y: number): boolean => {
    if (allowGoalBlocked && x === goal.x && y === goal.y) {
      return false;
    }
    return blockedCells.some((b) => b.x === x && b.y === y);
  };

  let found = false;

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curIdx = cur.y * width + cur.x;

    if (cur.x === goal.x && cur.y === goal.y) {
      found = true;
      break;
    }

    for (const d of deltas) {
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;

      if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
        const nextIdx = ny * width + nx;

        if (!visited[nextIdx]) {
          const tile = tiles[ny][nx];
          const walkable = tile === 'FLOOR' || tile === 'DOOR_OPEN' || tile === 'EXIT';

          if (walkable && !isBlocked(nx, ny)) {
            visited[nextIdx] = 1;
            parentIdx[nextIdx] = curIdx;
            queue.push({ x: nx, y: ny });
          }
        }
      }
    }
  }

  if (!found) {
    return {
      distance: Infinity,
      path: [],
      nextStep: null,
      action: null,
    };
  }

  // Reconstruct path
  const path: Position[] = [];
  let currIndex = goal.y * width + goal.x;

  while (currIndex !== startIndex && currIndex !== -1) {
    const px = currIndex % width;
    const py = Math.floor(currIndex / width);
    path.unshift({ x: px, y: py });
    currIndex = parentIdx[currIndex];
  }

  const nextStep = path.length > 0 ? path[0] : null;
  let action: ActionType | null = null;
  if (nextStep) {
    if (nextStep.x > start.x) action = 'MOVE_RIGHT';
    else if (nextStep.x < start.x) action = 'MOVE_LEFT';
    else if (nextStep.y > start.y) action = 'MOVE_DOWN';
    else if (nextStep.y < start.y) action = 'MOVE_UP';
  }

  return {
    distance: path.length,
    path,
    nextStep,
    action,
  };
}

/**
 * Tactical distance between Hero and Monster.
 * BFS allows opponent cell as destination-only endpoint.
 * Orthogonally adjacent characters have distance = 1.
 */
export function getTacticalDistance(state: GameState): number {
  const heroPos = state.hero.pos;
  const monsterPos = state.monster.pos;

  if (Math.abs(heroPos.x - monsterPos.x) + Math.abs(heroPos.y - monsterPos.y) === 1) {
    return 1;
  }

  const res = bfsPath(
    state.tiles,
    heroPos,
    monsterPos,
    state.width,
    state.height,
    [monsterPos],
    true // destination-only allowed
  );

  return res.distance;
}

/**
 * Computes an all-pairs distance map from a source position across all reachable walkable tiles.
 */
export function computeDistanceMap(
  tiles: TileType[][],
  start: Position,
  width: number,
  height: number,
  blocked: Position[] = []
): number[][] {
  const distMap: number[][] = Array.from({ length: height }, () =>
    new Array(width).fill(Infinity)
  );

  distMap[start.y][start.x] = 0;
  const queue: Position[] = [{ ...start }];

  const isBlocked = (x: number, y: number): boolean => {
    return blocked.some((b) => b.x === x && b.y === y);
  };

  const deltas = [
    { x: 0, y: -1 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 1, y: 0 },
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curDist = distMap[cur.y][cur.x];

    for (const d of deltas) {
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;

      if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
        if (distMap[ny][nx] === Infinity) {
          const tile = tiles[ny][nx];
          if ((tile === 'FLOOR' || tile === 'DOOR_OPEN' || tile === 'EXIT') && !isBlocked(nx, ny)) {
            distMap[ny][nx] = curDist + 1;
            queue.push({ x: nx, y: ny });
          }
        }
      }
    }
  }

  return distMap;
}

/** Nearest reachable item of a type (BFS distance), or null. The first-listed item is not necessarily the closest. */
function nearestReachableItem(
  state: GameState,
  type: 'KEY' | 'POTION' | 'WEAPON' | 'TREASURE'
): { pos: Position; pathResult: BfsResult } | null {
  let best: { pos: Position; pathResult: BfsResult } | null = null;
  for (const item of state.items) {
    if (item.type !== type) continue;
    const res = bfsPath(state.tiles, state.hero.pos, item.pos, state.width, state.height, [state.monster.pos], false);
    if (res.distance < Infinity && (best === null || res.distance < best.pathResult.distance)) {
      best = { pos: item.pos, pathResult: res };
    }
  }
  return best;
}

/** Hero HP fraction at or below which finding a potion outranks weapon, relic and key. */
export const HEAL_FIRST_HP_FRACTION = 0.6;

/**
 * Goal selection helper for Hero:
 * Evaluates strategic objectives in order of priority:
 * 1. If hasTreasure: shortest path to EXIT.
 * 2. If exit or treasure is behind a locked door: path to Key -> Door.
 * 3. Nearest reachable weapon if not equipped.
 * 4. Potion if health is low.
 * 5. Treasure directly.
 */
export function getHeroStrategicObjective(state: GameState): {
  target: Position | null;
  targetType: string;
  pathResult: BfsResult | null;
} {
  const hPos = state.hero.pos;
  const mPos = state.monster.pos;
  const exitPos = { x: 0, y: 0 };
  let foundExit = false;

  for (let y = 0; y < state.height; y++) {
    for (let x = 0; x < state.width; x++) {
      if (state.tiles[y][x] === 'EXIT') {
        exitPos.x = x;
        exitPos.y = y;
        foundExit = true;
      }
    }
  }

  // 1. If Hero has treasure, highest priority is reaching exit
  if (state.inventory.hasTreasure && foundExit) {
    const toExit = bfsPath(state.tiles, hPos, exitPos, state.width, state.height, [mPos], false);
    if (toExit.distance < Infinity) {
      return { target: exitPos, targetType: 'EXIT', pathResult: toExit };
    }
  }

  // 1b. Hurt, with no potion in the pack: a reachable potion comes before weapon, relic and key.
  if (state.inventory.potions === 0 && state.hero.hp <= state.hero.maxHp * HEAL_FIRST_HP_FRACTION) {
    const potion = nearestReachableItem(state, 'POTION');
    if (potion) return { target: potion.pos, targetType: 'POTION', pathResult: potion.pathResult };
  }

  // 2. The hero starts unarmed. A reachable weapon comes before the key or the relic.
  if (!state.inventory.hasWeapon) {
    const weapon = state.items.find((i) => i.type === 'WEAPON');
    if (weapon) {
      const toWeapon = bfsPath(state.tiles, hPos, weapon.pos, state.width, state.height, [mPos], false);
      if (toWeapon.distance < Infinity) {
        return { target: weapon.pos, targetType: 'WEAPON', pathResult: toWeapon };
      }
    }
  }

  // 3. Check reachable treasure
  const treasure = state.items.find((i) => i.type === 'TREASURE');
  if (treasure) {
    const toTreasure = bfsPath(state.tiles, hPos, treasure.pos, state.width, state.height, [mPos], false);
    if (toTreasure.distance < Infinity) {
      return { target: treasure.pos, targetType: 'TREASURE', pathResult: toTreasure };
    }
  }

  // 3. If treasure or exit is blocked by locked door, look for reachable key
  const key = nearestReachableItem(state, 'KEY');
  if (key) return { target: key.pos, targetType: 'KEY', pathResult: key.pathResult };

  // 4. If key carried, look for nearest locked door
  if (state.inventory.keys > 0) {
    for (let y = 0; y < state.height; y++) {
      for (let x = 0; x < state.width; x++) {
        if (state.tiles[y][x] === 'DOOR_LOCKED') {
          // BFS to cell adjacent to door
          const doorAdjacent: Position[] = [
            { x, y: y - 1 },
            { x, y: y + 1 },
            { x: x - 1, y },
            { x: x + 1, y },
          ];
          for (const adj of doorAdjacent) {
            if (isWalkable(state.tiles, adj, state.width, state.height)) {
              const toAdj = bfsPath(state.tiles, hPos, adj, state.width, state.height, [mPos], false);
              if (toAdj.distance < Infinity) {
                return { target: { x, y }, targetType: 'DOOR_LOCKED', pathResult: toAdj };
              }
            }
          }
        }
      }
    }
  }

  // 6. Potion
  const potion = nearestReachableItem(state, 'POTION');
  if (potion) return { target: potion.pos, targetType: 'POTION', pathResult: potion.pathResult };

  return { target: null, targetType: 'NONE', pathResult: null };
}
