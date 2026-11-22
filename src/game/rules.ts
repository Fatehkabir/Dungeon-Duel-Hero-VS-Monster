/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Action,
  ActionType,
  Actor,
  GameState,
  HeroInventory,
  MatchOutcome,
  Position,
  TileType,
} from './models';

export const DIRECTIONS: Record<'MOVE_UP' | 'MOVE_DOWN' | 'MOVE_LEFT' | 'MOVE_RIGHT', Position> = {
  MOVE_UP: { x: 0, y: -1 },
  MOVE_DOWN: { x: 0, y: 1 },
  MOVE_LEFT: { x: -1, y: 0 },
  MOVE_RIGHT: { x: 1, y: 0 },
};

/**
 * Resting recovery: an agent that ends its own action out of melee range (not orthogonally adjacent to
 * its opponent) regains this much HP, up to its max. This is what gives breaking contact a purpose for
 * both sides (the Monster cannot drink potions). Set to 0 to disable the rule.
 */
export const RECOVERY_HP_PER_TURN = 2;

export function isOrthogonallyAdjacent(a: Position, b: Position): boolean {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
}

export function cloneGameState(state: GameState): GameState {
  return {
    mapId: state.mapId,
    width: state.width,
    height: state.height,
    tiles: state.tiles.map((row) => [...row]),
    items: state.items.map((item) => ({ type: item.type, pos: { ...item.pos } })),
    hero: {
      ...state.hero,
      pos: { ...state.hero.pos },
    },
    monster: {
      ...state.monster,
      pos: { ...state.monster.pos },
    },
    inventory: { ...state.inventory },
    activeActor: state.activeActor,
    actionsTaken: state.actionsTaken,
    actionLimit: state.actionLimit,
    outcome: state.outcome ? { ...state.outcome } : null,
    history: state.history, // shallow copy is fine for history in search branches
    retreating: state.retreating ? { ...state.retreating } : undefined,
  };
}

export function isWalkable(tiles: TileType[][], pos: Position, width: number, height: number): boolean {
  if (pos.x < 0 || pos.x >= width || pos.y < 0 || pos.y >= height) return false;
  const tile = tiles[pos.y][pos.x];
  return tile === 'FLOOR' || tile === 'DOOR_OPEN' || tile === 'EXIT';
}

export function calculateDamage(attackerAttack: number, defenderDefense: number): number {
  return Math.max(1, attackerAttack - defenderDefense);
}

export function getHeroCurrentAttack(hasWeapon: boolean, baseAttack = 10): number {
  return baseAttack + (hasWeapon ? 15 : 0);
}

export function legalActions(state: GameState): Action[] {
  if (state.outcome !== null || state.actionsTaken >= state.actionLimit) {
    return [];
  }

  const actions: Action[] = [];
  const currentActor = state.activeActor;
  const currentAgent = currentActor === 'HERO' ? state.hero : state.monster;
  const opponent = currentActor === 'HERO' ? state.monster : state.hero;
  const currentPos = currentAgent.pos;

  // 1. Movement Actions
  const moveTypes: ('MOVE_UP' | 'MOVE_DOWN' | 'MOVE_LEFT' | 'MOVE_RIGHT')[] = [
    'MOVE_UP',
    'MOVE_DOWN',
    'MOVE_LEFT',
    'MOVE_RIGHT',
  ];

  for (const moveType of moveTypes) {
    const delta = DIRECTIONS[moveType];
    const newPos = { x: currentPos.x + delta.x, y: currentPos.y + delta.y };

    if (isWalkable(state.tiles, newPos, state.width, state.height)) {
      // Cannot enter opponent's occupied tile
      if (!(newPos.x === opponent.pos.x && newPos.y === opponent.pos.y)) {
        actions.push({ type: moveType });
      }
    }
  }

  // 2. Attack Action
  // Attack requires orthogonal adjacency to opponent
  if (isOrthogonallyAdjacent(currentPos, opponent.pos)) {
    actions.push({ type: 'ATTACK' });
  }

  // Hero-only actions
  if (currentActor === 'HERO') {
    // 3. PICK_UP action: standing on tile with at least one item
    const itemAtPos = state.items.find(
      (item) => item.pos.x === currentPos.x && item.pos.y === currentPos.y
    );
    if (itemAtPos) {
      actions.push({ type: 'PICK_UP' });
    }

    // 4. USE_POTION action: has carried potion and is below max HP
    if (state.inventory.potions > 0 && state.hero.hp < state.hero.maxHp) {
      actions.push({ type: 'USE_POTION' });
    }

    // 5. OPEN_DOOR action: has key and adjacent to a DOOR_LOCKED
    if (state.inventory.keys > 0) {
      const adjacentDirs = [
        { x: 0, y: -1 },
        { x: 0, y: 1 },
        { x: -1, y: 0 },
        { x: 1, y: 0 },
      ];
      for (const dir of adjacentDirs) {
        const doorPos = { x: currentPos.x + dir.x, y: currentPos.y + dir.y };
        if (
          doorPos.x >= 0 &&
          doorPos.x < state.width &&
          doorPos.y >= 0 &&
          doorPos.y < state.height
        ) {
          if (state.tiles[doorPos.y][doorPos.x] === 'DOOR_LOCKED') {
            actions.push({ type: 'OPEN_DOOR', target: doorPos });
          }
        }
      }
    }
  }

  // 6. WAIT is always legal in a nonterminal state
  actions.push({ type: 'WAIT' });

  return actions;
}

/** Actions an agent should consider. Waiting is legal, but it is ignored while any other action exists. */
export function decisiveActions(actions: Action[]): Action[] {
  const active = actions.filter((action) => action.type !== 'WAIT');
  return active.length > 0 ? active : actions;
}

export function terminalResult(state: GameState): MatchOutcome | null {
  // Check in strict priority according to rules:
  // 1. Monster HP <= 0: Hero wins
  if (state.monster.hp <= 0) {
    return {
      winner: 'HERO',
      outcome: 'HERO_WIN',
      reason: 'Monster slain in combat! Hero achieved victory through martial dominance.',
    };
  }

  // 2. Hero HP <= 0: Monster wins
  if (state.hero.hp <= 0) {
    return {
      winner: 'MONSTER',
      outcome: 'MONSTER_WIN',
      reason: 'Hero perished in the dungeon! Monster successfully defended its lair.',
    };
  }

  // 3. Hero reaches exit while carrying required treasure: Hero wins
  const heroTile = state.tiles[state.hero.pos.y][state.hero.pos.x];
  if (heroTile === 'EXIT' && state.inventory.hasTreasure) {
    return {
      winner: 'HERO',
      outcome: 'HERO_WIN',
      reason: 'Hero escaped through the dungeon stairs carrying the required treasure!',
    };
  }

  // 4. Action limit reached without a winner: draw
  if (state.actionsTaken >= state.actionLimit) {
    return {
      winner: null,
      outcome: 'DRAW',
      reason: `Action limit reached (${state.actionLimit} turns) without a conclusive victor. Stalemate declared.`,
    };
  }

  return null;
}

export function applyAction(state: GameState, action: Action): { state: GameState; description: string } {
  if (state.outcome !== null) {
    throw new Error('Cannot apply action to terminal state');
  }

  // Create an independent clone to guarantee no state pollution across searches
  const next = cloneGameState(state);
  const actor = next.activeActor;
  let description = '';

  const activeAgent = actor === 'HERO' ? next.hero : next.monster;
  const opponentAgent = actor === 'HERO' ? next.monster : next.hero;

  switch (action.type) {
    case 'MOVE_UP':
    case 'MOVE_DOWN':
    case 'MOVE_LEFT':
    case 'MOVE_RIGHT': {
      const delta = DIRECTIONS[action.type];
      const newPos = { x: activeAgent.pos.x + delta.x, y: activeAgent.pos.y + delta.y };

      if (!isWalkable(next.tiles, newPos, next.width, next.height)) {
        throw new Error(`Illegal move: ${action.type} into non-walkable tile at (${newPos.x}, ${newPos.y})`);
      }
      if (newPos.x === opponentAgent.pos.x && newPos.y === opponentAgent.pos.y) {
        throw new Error(`Illegal move: tile (${newPos.x}, ${newPos.y}) occupied by opponent`);
      }

      activeAgent.pos = newPos;
      description = `${actor} moved ${action.type.replace('MOVE_', '').toLowerCase()} to (${newPos.x}, ${newPos.y})`;
      break;
    }

    case 'ATTACK': {
      if (!isOrthogonallyAdjacent(activeAgent.pos, opponentAgent.pos)) {
        throw new Error(`Illegal attack: opponent not orthogonally adjacent`);
      }

      const atk =
        actor === 'HERO'
          ? getHeroCurrentAttack(next.inventory.hasWeapon, next.hero.baseAttack)
          : next.monster.baseAttack;
      const def = opponentAgent.defense;
      const dmg = calculateDamage(atk, def);

      opponentAgent.hp = Math.max(0, opponentAgent.hp - dmg);
      description = `${actor} attacked ${opponentAgent.actor} dealing ${dmg} damage (${opponentAgent.actor} HP: ${opponentAgent.hp}/${opponentAgent.maxHp})`;
      break;
    }

    case 'PICK_UP': {
      if (actor !== 'HERO') {
        throw new Error('Monster cannot pick up items');
      }

      const itemIdx = next.items.findIndex(
        (it) => it.pos.x === activeAgent.pos.x && it.pos.y === activeAgent.pos.y
      );

      if (itemIdx === -1) {
        throw new Error(`Illegal PICK_UP: no item at position (${activeAgent.pos.x}, ${activeAgent.pos.y})`);
      }

      const item = next.items[itemIdx];
      next.items.splice(itemIdx, 1);

      if (item.type === 'WEAPON') {
        next.inventory.hasWeapon = true;
        description = `Hero equipped Weapon (+15 ATK bonus active)`;
      } else if (item.type === 'POTION') {
        next.inventory.potions += 1;
        description = `Hero picked up Potion (total: ${next.inventory.potions})`;
      } else if (item.type === 'KEY') {
        next.inventory.keys += 1;
        description = `Hero picked up Key (total: ${next.inventory.keys})`;
      } else if (item.type === 'TREASURE') {
        next.inventory.hasTreasure = true;
        description = `Hero acquired Required Treasure! Extraction objective unlocked`;
      }
      break;
    }

    case 'USE_POTION': {
      if (actor !== 'HERO') {
        throw new Error('Monster cannot use potions');
      }
      if (next.inventory.potions <= 0) {
        throw new Error('Illegal USE_POTION: no potions in inventory');
      }
      if (next.hero.hp >= next.hero.maxHp) {
        throw new Error('Illegal USE_POTION: Hero is already at full HP');
      }

      next.inventory.potions -= 1;
      const oldHp = next.hero.hp;
      next.hero.hp = Math.min(next.hero.maxHp, next.hero.hp + 30);
      const healed = next.hero.hp - oldHp;
      description = `Hero consumed Potion restoring +${healed} HP (${next.hero.hp}/${next.hero.maxHp} HP)`;
      break;
    }

    case 'OPEN_DOOR': {
      if (actor !== 'HERO') {
        throw new Error('Monster cannot open doors');
      }
      if (next.inventory.keys <= 0) {
        throw new Error('Illegal OPEN_DOOR: no carried keys');
      }
      if (!action.target) {
        throw new Error('Illegal OPEN_DOOR: missing target door position');
      }

      const t = action.target;
      if (!isOrthogonallyAdjacent(activeAgent.pos, t)) {
        throw new Error(`Illegal OPEN_DOOR: target (${t.x}, ${t.y}) not adjacent to Hero`);
      }
      if (next.tiles[t.y][t.x] !== 'DOOR_LOCKED') {
        throw new Error(`Illegal OPEN_DOOR: target (${t.x}, ${t.y}) is not a locked door`);
      }

      next.inventory.keys -= 1;
      next.tiles[t.y][t.x] = 'DOOR_OPEN';
      description = `Hero unlocked and opened door at (${t.x}, ${t.y}) using 1 key (${next.inventory.keys} keys left)`;
      break;
    }

    case 'WAIT': {
      description = `${actor} waited`;
      break;
    }

    default:
      throw new Error(`Unknown action type: ${(action as any).type}`);
  }

  // Resting recovery: out of melee range at the end of its own action, the agent regains a little HP.
  if (
    RECOVERY_HP_PER_TURN > 0 &&
    activeAgent.hp > 0 &&
    activeAgent.hp < activeAgent.maxHp &&
    !isOrthogonallyAdjacent(activeAgent.pos, opponentAgent.pos)
  ) {
    const before = activeAgent.hp;
    activeAgent.hp = Math.min(activeAgent.maxHp, activeAgent.hp + RECOVERY_HP_PER_TURN);
    description += ` (+${activeAgent.hp - before} HP recovered)`;
  }

  // Increment actions taken
  next.actionsTaken += 1;

  // Immediate terminal check
  next.outcome = terminalResult(next);

  // Alternate active actor for next turn
  next.activeActor = actor === 'HERO' ? 'MONSTER' : 'HERO';

  return { state: next, description };
}
