/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GroundItem, MapDefinition, Position, TileType } from './models';

// Map 1: Balanced Crypt (10x10)
// Features pillars, central combat arenas, flanking corridors, locked door guarding treasure/exit path.
const BALANCED_CRYPT_TILES: string[] = [
  '##########',
  '#E..#....#',
  '##+####..#',
  '#......M.#',
  '#.###.##.#',
  '#........#',
  '#.##.###.#',
  '#..#...#.#',
  '#@...#...#',
  '##########',
];

// Map 2: Corridor / Interception Dungeon (10x10)
// High choke points, long corridors, strategic interception angles.
const CORRIDOR_INTERCEPTION_TILES: string[] = [
  '##########',
  '#@.#..+.E#',
  '#..#.#####',
  '##.#..#..#',
  '#..##.##.#',
  '#.M#...#.#',
  '#..#.##..#',
  '##.#..##.#',
  '#....#...#',
  '##########',
];

// Map 3: Resource-Rich Dungeon (10x10)
// Multiple potions, weapons, open tactical options and secondary paths.
const RESOURCE_RICH_TILES: string[] = [
  '##########',
  '#E.#.....#',
  '#+#.####.#',
  '#...#..#.#',
  '#.###..#.#',
  '#...#..M.#',
  '#.#.##.#.#',
  '#.#....#.#',
  '#@..##...#',
  '##########',
];

export function parseTileChar(char: string): TileType {
  switch (char) {
    case '#':
      return 'WALL';
    case '.':
      return 'FLOOR';
    case '+':
      return 'DOOR_LOCKED';
    case '/':
      return 'DOOR_OPEN';
    case 'E':
      return 'EXIT';
    case '@':
    case 'M':
      return 'FLOOR'; // Spawns are placed on walkable floor
    default:
      return 'FLOOR';
  }
}

export function createMapFromAscii(
  id: string,
  name: string,
  description: string,
  lines: string[],
  items: GroundItem[]
): MapDefinition {
  const height = lines.length;
  const width = lines[0].length;
  const tiles: TileType[][] = [];

  let heroSpawn: Position = { x: 1, y: 8 };
  let monsterSpawn: Position = { x: 7, y: 3 };
  let exitPos: Position = { x: 1, y: 1 };

  for (let y = 0; y < height; y++) {
    const row: TileType[] = [];
    for (let x = 0; x < width; x++) {
      const char = lines[y][x];
      if (char === '@') {
        heroSpawn = { x, y };
        row.push('FLOOR');
      } else if (char === 'M') {
        monsterSpawn = { x, y };
        row.push('FLOOR');
      } else if (char === 'E') {
        exitPos = { x, y };
        row.push('EXIT');
      } else {
        row.push(parseTileChar(char));
      }
    }
    tiles.push(row);
  }

  return {
    id,
    name,
    description,
    width,
    height,
    tiles,
    items,
    heroSpawn,
    monsterSpawn,
    exitPos,
  };
}

export const MAP_BALANCED_CRYPT: MapDefinition = createMapFromAscii(
  'balanced_crypt',
  'Balanced Crypt',
  'Dual pillar halls with balanced chokepoints and symmetrical access routes.',
  BALANCED_CRYPT_TILES,
  [
    { type: 'KEY', pos: { x: 7, y: 1 } },
    { type: 'TREASURE', pos: { x: 2, y: 1 } },
    { type: 'WEAPON', pos: { x: 1, y: 5 } },
    { type: 'POTION', pos: { x: 5, y: 7 } },
    { type: 'POTION', pos: { x: 3, y: 3 } },
  ]
);

export const MAP_CORRIDOR_INTERCEPTION: MapDefinition = createMapFromAscii(
  'corridor_interception',
  'Corridor Interception',
  'Narrow corridors favoring monster intercept angles and tactical ambush lines.',
  CORRIDOR_INTERCEPTION_TILES,
  [
    { type: 'KEY', pos: { x: 1, y: 6 } },
    { type: 'TREASURE', pos: { x: 7, y: 1 } },
    { type: 'WEAPON', pos: { x: 7, y: 8 } },
    { type: 'POTION', pos: { x: 4, y: 1 } },
  ]
);

export const MAP_RESOURCE_RICH: MapDefinition = createMapFromAscii(
  'resource_rich',
  'Resource-Rich Dungeon',
  'Multiple vitality potions, tactical weapon pickups, and winding halls.',
  RESOURCE_RICH_TILES,
  [
    { type: 'KEY', pos: { x: 6, y: 7 } },
    { type: 'TREASURE', pos: { x: 2, y: 1 } },
    { type: 'WEAPON', pos: { x: 3, y: 7 } },
    { type: 'POTION', pos: { x: 5, y: 1 } },
    { type: 'POTION', pos: { x: 1, y: 4 } },
  ]
);

export const PRESET_MAPS: Record<string, MapDefinition> = {
  balanced_crypt: MAP_BALANCED_CRYPT,
  corridor_interception: MAP_CORRIDOR_INTERCEPTION,
  resource_rich: MAP_RESOURCE_RICH,
};

/**
 * Validates map progression to ensure the Hero's objective (Key -> Door -> Treasure -> Exit)
 * is mathematically solvable without monster interference.
 */
export function validateMapSolvability(map: MapDefinition): { valid: boolean; reason?: string } {
  if (map.width !== 10 || map.height !== 10) {
    return { valid: false, reason: 'Map must be exactly 10x10' };
  }

  // Check required entities
  const hasTreasure = map.items.some((i) => i.type === 'TREASURE');
  if (!hasTreasure) return { valid: false, reason: 'Missing required treasure' };

  const hasKey = map.items.some((i) => i.type === 'KEY');
  if (!hasKey) return { valid: false, reason: 'Missing key' };

  let hasLockedDoor = false;
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (map.tiles[y][x] === 'DOOR_LOCKED') hasLockedDoor = true;
    }
  }
  if (!hasLockedDoor) return { valid: false, reason: 'Map requires at least one locked door' };

  const onBorder = (pos: Position) =>
    pos.x === 0 || pos.y === 0 || pos.x === map.width - 1 || pos.y === map.height - 1;
  if (onBorder(map.heroSpawn) || map.tiles[map.heroSpawn.y][map.heroSpawn.x] !== 'FLOOR') {
    return { valid: false, reason: 'Hero spawn must be an interior floor tile' };
  }
  if (onBorder(map.monsterSpawn) || map.tiles[map.monsterSpawn.y][map.monsterSpawn.x] !== 'FLOOR') {
    return { valid: false, reason: 'Monster spawn must be an interior floor tile' };
  }
  for (let y = 0; y < map.height; y++) {
    if (map.tiles[y].length !== map.width) {
      return { valid: false, reason: `Row ${y} is ${map.tiles[y].length} cells wide` };
    }
    for (let x = 0; x < map.width; x++) {
      if ((x === 0 || y === 0 || x === map.width - 1 || y === map.height - 1) && map.tiles[y][x] !== 'WALL') {
        return { valid: false, reason: `Border cell (${x}, ${y}) must stay a wall` };
      }
    }
  }
  for (const item of map.items) {
    const tile = map.tiles[item.pos.y]?.[item.pos.x];
    if (tile !== 'FLOOR' && tile !== 'EXIT') {
      return {
        valid: false,
        reason: `${item.type} at (${item.pos.x}, ${item.pos.y}) is on ${tile ?? 'an invalid cell'}`,
      };
    }
  }

  // Progression state search:
  // State: (x, y, keysCarried, openedDoors, hasTreasure)
  // The door must be required: extraction works with keys, and fails while every door stays locked.
  interface ProgState {
    x: number;
    y: number;
    keys: number;
    openDoors: Set<string>;
    hasTreasure: boolean;
    collectedItems: Set<string>;
  }

  const lockedDoors: Position[] = [];
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (map.tiles[y][x] === 'DOOR_LOCKED') {
        lockedDoors.push({ x, y });
      }
    }
  }

  const canExtract = (allowDoors: boolean): boolean => {
    const queue: ProgState[] = [
      {
        x: map.heroSpawn.x,
        y: map.heroSpawn.y,
        keys: 0,
        openDoors: new Set(),
        hasTreasure: false,
        collectedItems: new Set(),
      },
    ];

    const visited = new Set<string>();

    const encodeState = (s: ProgState): string => {
      const doorArr = Array.from(s.openDoors).sort().join(';');
      const itemArr = Array.from(s.collectedItems).sort().join(';');
      return `${s.x},${s.y},${s.keys},${s.hasTreasure ? 1 : 0},[${doorArr}],[${itemArr}]`;
    };

    visited.add(encodeState(queue[0]));

    let steps = 0;
    const MAX_SEARCH_STEPS = 50000;

    while (queue.length > 0 && steps < MAX_SEARCH_STEPS) {
      steps++;
      const cur = queue.shift()!;

      if (cur.x === map.exitPos.x && cur.y === map.exitPos.y && cur.hasTreasure) {
        return true;
      }

      for (const item of map.items) {
        const itemKey = `${item.pos.x},${item.pos.y},${item.type}`;
        if (item.pos.x === cur.x && item.pos.y === cur.y && !cur.collectedItems.has(itemKey)) {
          const nextCollected = new Set(cur.collectedItems);
          nextCollected.add(itemKey);
          const nextState: ProgState = {
            ...cur,
            keys: item.type === 'KEY' ? cur.keys + 1 : cur.keys,
            hasTreasure: item.type === 'TREASURE' ? true : cur.hasTreasure,
            collectedItems: nextCollected,
          };
          const hash = encodeState(nextState);
          if (!visited.has(hash)) {
            visited.add(hash);
            queue.push(nextState);
          }
        }
      }

      if (allowDoors && cur.keys > 0) {
        for (const d of lockedDoors) {
          const doorKey = `${d.x},${d.y}`;
          if (!cur.openDoors.has(doorKey) && Math.abs(cur.x - d.x) + Math.abs(cur.y - d.y) === 1) {
            const nextDoors = new Set(cur.openDoors);
            nextDoors.add(doorKey);
            const nextState: ProgState = {
              ...cur,
              keys: cur.keys - 1,
              openDoors: nextDoors,
            };
            const hash = encodeState(nextState);
            if (!visited.has(hash)) {
              visited.add(hash);
              queue.push(nextState);
            }
          }
        }
      }

      const neighbors = [
        { x: cur.x, y: cur.y - 1 },
        { x: cur.x, y: cur.y + 1 },
        { x: cur.x - 1, y: cur.y },
        { x: cur.x + 1, y: cur.y },
      ];

      for (const nextPos of neighbors) {
        if (nextPos.x < 0 || nextPos.x >= map.width || nextPos.y < 0 || nextPos.y >= map.height) continue;
        const tile = map.tiles[nextPos.y][nextPos.x];

        const isWalkableTile =
          tile === 'FLOOR' ||
          tile === 'EXIT' ||
          (allowDoors && tile === 'DOOR_LOCKED' && cur.openDoors.has(`${nextPos.x},${nextPos.y}`));

        if (isWalkableTile) {
          const nextState: ProgState = {
            ...cur,
            x: nextPos.x,
            y: nextPos.y,
          };
          const hash = encodeState(nextState);
          if (!visited.has(hash)) {
            visited.add(hash);
            queue.push(nextState);
          }
        }
      }
    }

    return false;
  };

  if (!canExtract(true)) {
    return {
      valid: false,
      reason: 'Progression validation failed: Hero cannot structurally retrieve key, unlock door, gather treasure, and reach exit.',
    };
  }

  if (canExtract(false)) {
    return {
      valid: false,
      reason: 'Treasure and exit are reachable without unlocking a door.',
    };
  }

  return { valid: true };
}

/**
 * Deterministic pseudo-random procedural map generator with solvability guarantee.
 */
export function generateProceduralMap(seedString: string): MapDefinition {
  // Simple deterministic PRNG based on seed hash
  let seed = 0;
  for (let i = 0; i < seedString.length; i++) {
    seed = (seed * 31 + seedString.charCodeAt(i)) >>> 0;
  }
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Attempt up to 40 procedural generations; if none solvable, fallback to balanced crypt
  for (let attempt = 0; attempt < 40; attempt++) {
    const width = 10;
    const height = 10;
    const tiles: TileType[][] = [];

    // Outer walls
    for (let y = 0; y < height; y++) {
      const row: TileType[] = [];
      for (let x = 0; x < width; x++) {
        if (x === 0 || x === width - 1 || y === 0 || y === height - 1) {
          row.push('WALL');
        } else {
          row.push('FLOOR');
        }
      }
      tiles.push(row);
    }

    // Add 8-12 internal wall segments
    const wallCount = 8 + Math.floor(nextRand() * 5);
    for (let w = 0; w < wallCount; w++) {
      const wx = 2 + Math.floor(nextRand() * 6);
      const wy = 2 + Math.floor(nextRand() * 6);
      tiles[wy][wx] = 'WALL';
    }

    // Fixed functional landmarks. The vault is (1,1) exit + (2,1) treasure,
    // entered only through the door at (3,1).
    const heroSpawn = { x: 1, y: 8 };
    const monsterSpawn = { x: 8, y: 3 };
    const exitPos = { x: 1, y: 1 };
    const treasurePos = { x: 2, y: 1 };
    const doorPos = { x: 3, y: 1 };
    tiles[exitPos.y][exitPos.x] = 'EXIT';
    tiles[treasurePos.y][treasurePos.x] = 'FLOOR';
    tiles[doorPos.y][doorPos.x] = 'DOOR_LOCKED';

    const items: GroundItem[] = [
      { type: 'KEY', pos: { x: 7, y: 7 } },
      { type: 'TREASURE', pos: { ...treasurePos } },
      { type: 'WEAPON', pos: { x: 4, y: 5 } },
      { type: 'POTION', pos: { x: 7, y: 2 } },
      { type: 'POTION', pos: { x: 2, y: 7 } },
    ];

    // Ensure item and spawn tiles are floor, then seal the vault so that
    // conversion cannot open a bypass around the door.
    tiles[heroSpawn.y][heroSpawn.x] = 'FLOOR';
    tiles[monsterSpawn.y][monsterSpawn.x] = 'FLOOR';
    for (const it of items) {
      if (it.type !== 'TREASURE' && tiles[it.pos.y][it.pos.x] === 'WALL') {
        tiles[it.pos.y][it.pos.x] = 'FLOOR';
      }
    }
    tiles[2][1] = 'WALL';
    tiles[2][2] = 'WALL';
    tiles[2][3] = 'WALL';

    const candidate: MapDefinition = {
      id: `procedural_${seedString}`,
      name: `Procedural Dungeon (${seedString})`,
      description: `Algorithmic dungeon generated from seed ${seedString}.`,
      width,
      height,
      tiles,
      items,
      heroSpawn,
      monsterSpawn,
      exitPos,
    };

    const check = validateMapSolvability(candidate);
    if (check.valid) {
      return candidate;
    }
  }

  // Fallback to validated balanced crypt if procedural attempts fail
  return MAP_BALANCED_CRYPT;
}
