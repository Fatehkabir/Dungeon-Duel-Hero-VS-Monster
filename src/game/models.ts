/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Position {
  x: number;
  y: number;
}

export type Actor = 'HERO' | 'MONSTER';

export type ActionType =
  | 'MOVE_UP'
  | 'MOVE_DOWN'
  | 'MOVE_LEFT'
  | 'MOVE_RIGHT'
  | 'PICK_UP'
  | 'ATTACK'
  | 'USE_POTION'
  | 'OPEN_DOOR'
  | 'WAIT';

export interface Action {
  type: ActionType;
  target?: Position; // for OPEN_DOOR or explicit attacks
}

export type TileType = 'FLOOR' | 'WALL' | 'DOOR_LOCKED' | 'DOOR_OPEN' | 'EXIT';

export type ItemType = 'WEAPON' | 'POTION' | 'KEY' | 'TREASURE';

export interface GroundItem {
  type: ItemType;
  pos: Position;
}

export interface HeroInventory {
  hasWeapon: boolean; // Weapon equipped (+15 ATK, does not stack)
  potions: number;    // Carried potions (each heals 30 HP up to 100)
  keys: number;       // Carried keys (consumed on OPEN_DOOR)
  hasTreasure: boolean; // Required treasure for exit victory
}

export interface AgentState {
  actor: Actor;
  hp: number;
  maxHp: number;
  baseAttack: number;
  defense: number;
  pos: Position;
}

export type OutcomeType = 'HERO_WIN' | 'MONSTER_WIN' | 'DRAW';

export interface MatchOutcome {
  winner: Actor | null;
  outcome: OutcomeType;
  reason: string;
}

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface DecisionTelemetry {
  actor: Actor;
  actionIndex: number;
  algorithm: 'MINIMAX' | 'MCTS';
  bfsDistance: number;
  requestedDepthOrIterations: number;
  completedDepthOrIterations: number;
  nodesOrRollouts: number;
  elapsedMs: number;
  evaluationScore?: number;
  action: Action;
  explanation: string;
  /** RETREAT when the agent is hurt and trying to break contact / recover; ADVANCE otherwise. */
  mode?: 'ADVANCE' | 'RETREAT';
  /** True when the search layer replaced the planned move (forced win found, or forced loss avoided). */
  searchOverrode?: boolean;
  rootCandidates?: { action: ActionType; scoreOrVisits: number }[];
}

export interface ActionLogEntry {
  actionIndex: number;
  actor: Actor;
  action: Action;
  description: string;
  heroHp: number;
  monsterHp: number;
  heroPos: Position;
  monsterPos: Position;
  telemetry?: DecisionTelemetry;
}

export interface MapDefinition {
  id: string;
  name: string;
  description: string;
  width: number;
  height: number;
  tiles: TileType[][]; // [y][x]
  items: GroundItem[];
  heroSpawn: Position;
  monsterSpawn: Position;
  exitPos: Position;
}

export interface GameState {
  mapId: string;
  width: number;
  height: number;
  tiles: TileType[][]; // Mutable doors become DOOR_OPEN
  items: GroundItem[];
  hero: AgentState;
  monster: AgentState;
  inventory: HeroInventory;
  activeActor: Actor;
  actionsTaken: number;
  actionLimit: number;
  outcome: MatchOutcome | null;
  history: ActionLogEntry[];
  /**
   * Retreat memory used for hysteresis: once an agent starts retreating it keeps doing so until it
   * has recovered, instead of flip-flopping around the low-HP threshold. Optional; callers that do
   * not track it simply get threshold-only behaviour.
   */
  retreating?: Record<Actor, boolean>;
}
