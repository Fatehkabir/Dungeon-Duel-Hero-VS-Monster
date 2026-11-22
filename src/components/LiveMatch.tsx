/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Action,
  ActionLogEntry,
  ActionType,
  Difficulty,
  GameState,
  MatchOutcome,
  Position,
  TileType,
} from '../game/models';
import { applyAction, cloneGameState, getHeroCurrentAttack, legalActions } from '../game/rules';
import { computeNextAiAction, fallbackDecision, withRetreatMemory } from '../game/controller';
import { bfsPath, getHeroStrategicObjective } from '../game/bfs';
import { soundManager } from '../game/sound';
import {
  WallTileSvg,
  FloorTileSvg,
  LockedDoorTile,
  OpenDoorTile,
  ExitStairsTile,
  HeroSpriteSvg,
  MonsterSpriteSvg,
  PotionSpriteSvg,
  WeaponSpriteSvg,
  KeySpriteSvg,
  TreasureSpriteSvg,
} from './DungeonSprites';

interface LiveMatchProps {
  initialState: GameState;
  heroDifficulty: Difficulty;
  monsterDifficulty: Difficulty;
  thinkingDeadlineMs?: number;
  initialSpeed: number;
  onMatchComplete: (finalState: GameState) => void;
  onStateChange?: (state: GameState) => void;
  onRestart: () => void;
  onConfigure: () => void;
}

export const LiveMatch: React.FC<LiveMatchProps> = ({
  initialState,
  heroDifficulty,
  monsterDifficulty,
  thinkingDeadlineMs,
  initialSpeed,
  onMatchComplete,
  onStateChange,
  onRestart,
  onConfigure,
}) => {
  const [gameState, setGameState] = useState<GameState>(() => cloneGameState(initialState));
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(initialSpeed);
  const [showCoordinates, setShowCoordinates] = useState<boolean>(false);
  const [showPathOverlay, setShowPathOverlay] = useState<boolean>(true);
  const [isIsometricView, setIsIsometricView] = useState<boolean>(true);
  const [hoveredTile, setHoveredTile] = useState<{ x: number; y: number } | null>(null);
  const [actionHistory, setActionHistory] = useState<ActionLogEntry[]>(() =>
    [...initialState.history].reverse()
  );
  const [strike, setStrike] = useState<{
    id: number;
    attacker: 'HERO' | 'MONSTER';
    damage: number;
    durationMs: number;
    pose: 'contact' | 'recover';
  } | null>(null);

  // Refs for loop management to avoid stale state in async loop
  const stateRef = useRef<GameState>(gameState);
  stateRef.current = gameState;

  const isPausedRef = useRef<boolean>(isPaused);
  isPausedRef.current = isPaused;

  const speedRef = useRef<number>(playbackSpeed);
  speedRef.current = playbackSpeed;

  const onMatchCompleteRef = useRef(onMatchComplete);
  onMatchCompleteRef.current = onMatchComplete;
  const onStateChangeRef = useRef(onStateChange);
  onStateChangeRef.current = onStateChange;
  const onRestartRef = useRef(onRestart);
  onRestartRef.current = onRestart;

  const isSimulatingRef = useRef<boolean>(false);
  const loopTimeoutRef = useRef<number | null>(null);
  const strikeTimerRef = useRef<number | null>(null);
  const strikeRecoverRef = useRef<number | null>(null);
  const sessionIdRef = useRef<number>(Date.now());

  // Action execution step
  const executeStep = useCallback(() => {
    const current = stateRef.current;
    if (current.outcome !== null) return false;

    try {
      // 1. AI Decision
      // A failing search must never freeze the match silently: fall back to a legal move instead.
      let telemetry;
      try {
        telemetry = computeNextAiAction(current, {
          heroDifficulty,
          monsterDifficulty,
          thinkingDeadlineMs,
        });
      } catch (aiError) {
        console.error('AI decision failed, using fallback:', aiError);
        telemetry = fallbackDecision(current, aiError);
      }

      // 2. Sound effect
      if (telemetry.action.type === 'ATTACK') soundManager.playAttack();
      else if (telemetry.action.type.startsWith('MOVE')) soundManager.playStep();
      else if (telemetry.action.type === 'PICK_UP') soundManager.playPickup();
      else if (telemetry.action.type === 'USE_POTION') soundManager.playPotion();
      else if (telemetry.action.type === 'OPEN_DOOR') soundManager.playDoor();

      // 3. Apply action
      const { state: nextState, description } = applyAction(current, telemetry.action);

      if (telemetry.action.type === 'ATTACK') {
        const victimBefore = current.activeActor === 'HERO' ? current.monster.hp : current.hero.hp;
        const victimAfter = current.activeActor === 'HERO' ? nextState.monster.hp : nextState.hero.hp;
        const speed = speedRef.current;
        const stepDelay = speed >= 999 ? 120 : speed === 5 ? 180 : speed === 2 ? 360 : 720;
        const durationMs = Math.round(stepDelay * 0.92);
        if (strikeTimerRef.current) window.clearTimeout(strikeTimerRef.current);
        if (strikeRecoverRef.current) window.clearTimeout(strikeRecoverRef.current);
        const strikeId = nextState.actionsTaken;
        setStrike({
          id: strikeId,
          attacker: current.activeActor,
          damage: Math.max(1, victimBefore - victimAfter),
          durationMs,
          pose: 'contact',
        });
        strikeRecoverRef.current = window.setTimeout(() => {
          setStrike((currentStrike) =>
            currentStrike && currentStrike.id === strikeId ? { ...currentStrike, pose: 'recover' } : currentStrike
          );
        }, Math.round(durationMs * 0.46));
        strikeTimerRef.current = window.setTimeout(() => setStrike(null), durationMs);
      }

      const logEntry: ActionLogEntry = {
        actionIndex: nextState.actionsTaken,
        actor: current.activeActor,
        action: telemetry.action,
        description,
        heroHp: nextState.hero.hp,
        monsterHp: nextState.monster.hp,
        heroPos: { ...nextState.hero.pos },
        monsterPos: { ...nextState.monster.pos },
        telemetry,
      };

      // Remember whether this actor was retreating so the next decision can apply hysteresis.
      const logged: GameState = withRetreatMemory(
        { ...nextState, history: [...current.history, logEntry] },
        current.activeActor,
        telemetry
      );

      setActionHistory((prev) => [logEntry, ...prev]);
      setGameState(logged);
      onStateChangeRef.current?.(logged);

      if (logged.outcome !== null) {
        if (logged.outcome.outcome === 'HERO_WIN') soundManager.playVictory();
        else if (logged.outcome.outcome === 'MONSTER_WIN') soundManager.playDefeat();
        onMatchCompleteRef.current(logged);
        return false;
      }

      return true;
    } catch (err) {
      console.error('Error applying AI step:', err);
      return false;
    }
  }, [heroDifficulty, monsterDifficulty, thinkingDeadlineMs]);

  // Main simulation ticker loop
  useEffect(() => {
    let active = true;
    const currentSession = sessionIdRef.current;

    const runLoop = () => {
      if (!active || sessionIdRef.current !== currentSession) return;

      if (!isPausedRef.current && stateRef.current.outcome === null) {
        const canContinue = executeStep();
        if (!canContinue) return;
      }

      const speed = speedRef.current;
      const delay = speed >= 999 ? 20 : speed === 5 ? 100 : speed === 2 ? 300 : 650;

      loopTimeoutRef.current = window.setTimeout(runLoop, delay);
    };

    loopTimeoutRef.current = window.setTimeout(runLoop, 350);

    return () => {
      active = false;
      if (loopTimeoutRef.current) clearTimeout(loopTimeoutRef.current);
      if (strikeTimerRef.current) window.clearTimeout(strikeTimerRef.current);
      if (strikeRecoverRef.current) window.clearTimeout(strikeRecoverRef.current);
    };
  }, [executeStep]);

  // Keyboard shortcuts handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if text input has focus
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPaused((p) => !p);
      } else if (e.code === 'KeyN') {
        e.preventDefault();
        if (isPausedRef.current && stateRef.current.outcome === null) {
          executeStep();
        }
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        onRestartRef.current();
      } else if (e.code === 'KeyP') {
        e.preventDefault();
        setShowPathOverlay((v) => !v);
      } else if (e.code === 'KeyI') {
        e.preventDefault();
        setIsIsometricView((v) => !v);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [executeStep]);

  // Compute overlay path
  let overlayPath: Position[] = [];
  if (showPathOverlay) {
    if (gameState.activeActor === 'HERO') {
      const objective = getHeroStrategicObjective(gameState);
      overlayPath = objective.pathResult?.path ?? [];
    } else {
      // Monster pursues hero
      const res = bfsPath(
        gameState.tiles,
        gameState.monster.pos,
        gameState.hero.pos,
        gameState.width,
        gameState.height,
        [gameState.hero.pos],
        true
      );
      overlayPath = res.path;
    }
  }

  const heroAtk = getHeroCurrentAttack(gameState.inventory.hasWeapon, gameState.hero.baseAttack);

  return (
    <div className="w-full px-3 sm:px-6 py-2 max-w-[1720px] mx-auto flex flex-col gap-3">
      {/* Top Bar: Match Status, Action Count, Transport Controls */}
      <div className="w-full bg-[#0c0e12] border border-[#282a2e] rounded-xl px-3 py-2 sm:px-4 sm:py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-[#1a1c20] px-3 py-1.5 rounded-lg border border-[#282a2e]">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                gameState.activeActor === 'HERO' ? 'bg-[#ffc665] shadow-[0_0_8px_#ffc665]' : 'bg-[#ffb3af] shadow-[0_0_8px_#a4001b]'
              } animate-pulse`}
            />
            <span className="font-headline text-xs sm:text-sm font-bold text-[#e2e2e8]">
              ACTIVE TURN: <span className={gameState.activeActor === 'HERO' ? 'text-[#ffc665]' : 'text-[#ffb3af]'}>
                {gameState.activeActor === 'HERO' ? 'HERO' : 'MONSTER'}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-2 font-mono text-xs text-[#d4c4b0]/80">
            <span>Turn <strong className="text-[#ffc665]">{gameState.actionsTaken}</strong> / {gameState.actionLimit}</span>
          </div>
        </div>

        {/* Transport & Control Deck */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold uppercase flex items-center gap-1.5 border transition-all cursor-pointer ${
              isPaused
                ? 'bg-[#10e7d2] text-[#003731] border-[#41fce6] shadow-[0_0_12px_rgba(16,231,210,0.3)]'
                : 'bg-[#1e2024] text-[#ffc665] border-[#ffc665]/40 hover:bg-[#282a2e]'
            }`}
            title="Hotkey: Space"
          >
            <span className="material-symbols-outlined text-[16px]">
              {isPaused ? 'play_arrow' : 'pause'}
            </span>
            {isPaused ? 'RESUME' : 'PAUSE'}
          </button>

          <button
            type="button"
            disabled={!isPaused || gameState.outcome !== null}
            onClick={() => executeStep()}
            className="px-3 py-1.5 rounded-lg bg-[#1e2024] hover:bg-[#282a2e] disabled:opacity-40 disabled:cursor-not-allowed border border-[#282a2e] text-[#e2e2e8] font-mono text-xs flex items-center gap-1 cursor-pointer"
            title="Step 1 action while paused (Hotkey: N)"
          >
            <span className="material-symbols-outlined text-[16px]">skip_next</span>
            STEP (N)
          </button>

          <div className="flex items-center bg-[#1a1c20] border border-[#282a2e] rounded-lg p-0.5">
            {[1, 2, 5, 999].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setPlaybackSpeed(s)}
                className={`px-2 py-1 rounded text-xs font-mono cursor-pointer ${
                  playbackSpeed === s
                    ? 'bg-[#ffc665] text-[#281900] font-bold'
                    : 'text-[#d4c4b0]/70 hover:text-[#e2e2e8]'
                }`}
              >
                {s === 999 ? 'MAX' : `${s}x`}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowPathOverlay((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg font-mono text-xs border cursor-pointer ${
              showPathOverlay
                ? 'bg-[#10e7d2]/20 border-[#10e7d2] text-[#10e7d2]'
                : 'bg-[#1e2024] border-[#282a2e] text-[#d4c4b0]/70'
            }`}
            title="Toggle Path Overlay (Hotkey: P)"
          >
            PATH (P)
          </button>

          <button
            type="button"
            onClick={() => setIsIsometricView((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg font-mono text-xs border cursor-pointer transition-all flex items-center gap-1 ${
              isIsometricView
                ? 'bg-[#ffc665]/20 border-[#ffc665] text-[#ffc665] shadow-[0_0_8px_rgba(255,198,101,0.25)]'
                : 'bg-[#1e2024] border-[#282a2e] text-[#d4c4b0]/70 hover:text-[#e2e2e8]'
            }`}
            title="Toggle 3D Isometric View (Hotkey: I)"
          >
            <span className="material-symbols-outlined text-[15px]">view_in_ar</span>
            <span>3D ISO (I)</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCoordinates((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg font-mono text-xs border cursor-pointer ${
              showCoordinates
                ? 'bg-[#ffc665]/20 border-[#ffc665] text-[#ffc665]'
                : 'bg-[#1e2024] border-[#282a2e] text-[#d4c4b0]/70'
            }`}
            title="Toggle Coordinates"
          >
            GRID (X,Y)
          </button>

          <button
            type="button"
            onClick={() => onRestartRef.current()}
            className="p-1.5 rounded-lg bg-[#1e2024] hover:bg-[#282a2e] border border-[#282a2e] text-[#d4c4b0] hover:text-[#ffc665] cursor-pointer"
            title="Restart Match (Hotkey: R)"
          >
            <span className="material-symbols-outlined text-[18px]">replay</span>
          </button>
        </div>
      </div>

      {/* Main Simulation Viewport: 3-Column Arena */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* Left Rail: Hero Status Card (3 cols) */}
        <div className="order-2 lg:order-1 lg:col-span-3 flex flex-col gap-2.5">
          <div className="bg-[#1a1c20] border border-[#ffc665]/40 rounded-xl p-3.5 shadow-xl flex flex-col gap-2.5">
            <div className="flex items-center justify-between pb-1.5 border-b border-[#282a2e]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded bg-[#ffc665]/20 border border-[#ffc665] flex items-center justify-center font-headline font-bold text-[#ffc665] text-xs">
                  @
                </div>
                <div>
                  <span className="font-headline text-xs font-bold text-[#ffc665]">HERO</span>
                  <span className="font-mono text-[9px] text-[#d4c4b0]/70 block uppercase">
                    TIER: {heroDifficulty}
                  </span>
                </div>
              </div>
              <span className="font-mono text-xs text-[#10e7d2] font-semibold">
                ({gameState.hero.pos.x}, {gameState.hero.pos.y})
              </span>
            </div>

            {/* Health Segmented Bar */}
            <div className="flex flex-col gap-1 bg-[#0c0e12] p-2 rounded-lg border border-[#282a2e]">
              <div className="flex justify-between font-mono text-xs">
                <span className="text-[#9d8f7c]">HEALTH</span>
                <span
                  className="text-[#ffc665] font-bold"
                  style={
                    strike?.attacker === 'MONSTER'
                      ? { animation: `duel-hp ${strike.durationMs}ms ease-out` }
                      : undefined
                  }
                >
                  {gameState.hero.hp} / {gameState.hero.maxHp} HP
                </span>
              </div>
              <div className="w-full h-2.5 bg-[#1e2024] rounded flex gap-0.5 overflow-hidden p-0.5">
                {Array.from({ length: 10 }).map((_, i) => {
                  const isFilled = gameState.hero.hp > i * 10;
                  return (
                    <div
                      key={i}
                      className={`flex-1 rounded-xs transition-all duration-200 ${
                        isFilled ? 'bg-[#ffc665] shadow-[0_0_4px_#ffc665]' : 'bg-[#282a2e]'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Combat Attributes Matrix */}
            <div className="grid grid-cols-2 gap-2 font-mono text-xs">
              <div className="bg-[#1e2024] p-2 rounded border border-[#282a2e]">
                <span className="text-[#9d8f7c] text-[10px] block">TOTAL ATTACK</span>
                <span className="text-[#e2e2e8] font-bold text-xs">
                  {heroAtk} {gameState.inventory.hasWeapon && <span className="text-[#ffc665] text-[10px]">(+15)</span>}
                </span>
              </div>
              <div className="bg-[#1e2024] p-2 rounded border border-[#282a2e]">
                <span className="text-[#9d8f7c] text-[10px] block">DEFENSE</span>
                <span className="text-[#10e7d2] font-bold text-xs">{gameState.hero.defense} DEF</span>
              </div>
            </div>

            {/* Equipment & Carried Inventory Slots */}
            <div className="flex flex-col gap-1 bg-[#0c0e12] p-2 rounded-lg border border-[#282a2e]">
              <span className="font-mono text-[9px] text-[#9d8f7c] uppercase">INVENTORY</span>
              <div className="grid grid-cols-4 gap-1 font-mono text-center text-xs">
                <div
                  className={`p-1.5 rounded border flex flex-col items-center justify-center transition-all ${
                    gameState.inventory.hasWeapon
                      ? 'bg-[#ffc665]/20 border-[#ffc665] text-[#ffc665] shadow-[0_0_8px_rgba(255,198,101,0.3)]'
                      : 'bg-[#1e2024] border-[#282a2e] text-[#d4c4b0]/40 opacity-50'
                  }`}
                  title="Runic Broadsword (+15 Attack)"
                >
                  <div className="w-5 h-5 flex items-center justify-center">
                    <WeaponSpriteSvg />
                  </div>
                  <span className="text-[8px] font-mono mt-0.5">{gameState.inventory.hasWeapon ? 'ACTIVE' : 'NONE'}</span>
                </div>

                <div
                  className={`p-1.5 rounded border flex flex-col items-center justify-center transition-all ${
                    gameState.inventory.potions > 0
                      ? 'bg-[#ffb3af]/20 border-[#ffb3af] text-[#ffb3af] shadow-[0_0_8px_rgba(255,179,175,0.3)]'
                      : 'bg-[#1e2024] border-[#282a2e] text-[#d4c4b0]/40 opacity-50'
                  }`}
                  title="Vitality Potion (+30 HP)"
                >
                  <div className="w-5 h-5 flex items-center justify-center">
                    <PotionSpriteSvg />
                  </div>
                  <span className="text-[8px] font-mono mt-0.5">{gameState.inventory.potions} POT</span>
                </div>

                <div
                  className={`p-1.5 rounded border flex flex-col items-center justify-center transition-all ${
                    gameState.inventory.keys > 0
                      ? 'bg-[#ffc665]/20 border-[#ffc665] text-[#ffc665] shadow-[0_0_8px_rgba(255,198,101,0.3)]'
                      : 'bg-[#1e2024] border-[#282a2e] text-[#d4c4b0]/40 opacity-50'
                  }`}
                  title="Dungeon Gate Key"
                >
                  <div className="w-5 h-5 flex items-center justify-center">
                    <KeySpriteSvg />
                  </div>
                  <span className="text-[8px] font-mono mt-0.5">{gameState.inventory.keys} KEY</span>
                </div>

                <div
                  className={`p-1.5 rounded border flex flex-col items-center justify-center transition-all ${
                    gameState.inventory.hasTreasure
                      ? 'bg-[#10e7d2]/20 border-[#10e7d2] text-[#10e7d2] shadow-[0_0_10px_rgba(16,231,210,0.5)]'
                      : 'bg-[#1e2024] border-[#282a2e] text-[#d4c4b0]/40 opacity-50'
                  }`}
                  title="Required Relic Chest"
                >
                  <div className="w-5 h-5 flex items-center justify-center">
                    <TreasureSpriteSvg />
                  </div>
                  <span className="text-[8px] font-mono mt-0.5">{gameState.inventory.hasTreasure ? 'CLAIMED' : 'SEEKING'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Center: 10x10 Arena Board (6 cols) */}
        <div className="order-1 lg:order-2 lg:col-span-6 flex flex-col items-center justify-center">
          <div className="w-full bg-[#1a1c20] border border-[#282a2e] rounded-xl p-3 shadow-2xl flex flex-col items-center overflow-visible">
            {/* 3D Perspective Wrapper */}
            <div className={`w-full flex items-center justify-center [perspective:1400px] ${isIsometricView ? 'py-8' : 'py-2'}`}>
              {/* Grid Container with 3D Isometric Depth */}
              <div
                className={`relative w-full max-w-[640px] aspect-square p-2 bg-[#0c0e12] rounded-xl border border-[#282a2e] grid grid-cols-10 gap-1 transition-all duration-500 ease-out select-none ${
                  isIsometricView
                    ? '[transform:rotateX(22deg)_rotateZ(-4deg)] shadow-[-16px_26px_36px_rgba(0,0,0,0.95),0_35px_50px_-15px_rgba(0,0,0,0.9),inset_0_1px_2px_rgba(255,255,255,0.12)] border-b-6 border-r-3 border-[#08090c]'
                    : 'shadow-2xl'
                }`}
              >
                {gameState.tiles.map((row, y) =>
                  row.map((tile, x) => {
                    const isHero = gameState.hero.pos.x === x && gameState.hero.pos.y === y;
                    const isMonster = gameState.monster.pos.x === x && gameState.monster.pos.y === y;
                    const attackDx = gameState.monster.pos.x - gameState.hero.pos.x;
                    const attackDy = gameState.monster.pos.y - gameState.hero.pos.y;
                    const heroStrikes = strike?.attacker === 'HERO';
                    const monsterStrikes = strike?.attacker === 'MONSTER';
                    const strikeAngle = Math.atan2(attackDy, attackDx) * (180 / Math.PI);
                    const item = gameState.items.find((it) => it.pos.x === x && it.pos.y === y);
                    const isPathCell = overlayPath.some((p) => p.x === x && p.y === y);
                    const isHovered = hoveredTile?.x === x && hoveredTile?.y === y;

                    // 3D Directional Wall Shadow Checks
                    const hasWallAbove = y > 0 && gameState.tiles[y - 1][x] === 'WALL';
                    const hasWallLeft = x > 0 && gameState.tiles[y][x - 1] === 'WALL';
                    const hasWallTopLeft = x > 0 && y > 0 && gameState.tiles[y - 1][x - 1] === 'WALL';

                    return (
                      <div
                        key={`${x}-${y}`}
                        onMouseEnter={() => setHoveredTile({ x, y })}
                        onMouseLeave={() => setHoveredTile(null)}
                        className={`relative aspect-square rounded overflow-visible select-none transition-all duration-150 ${
                          (isHero && monsterStrikes) || (isMonster && heroStrikes)
                            ? 'ring-2 ring-white z-50 shadow-[0_0_18px_rgba(255,255,255,0.95)]'
                            : (isHero && heroStrikes) || (isMonster && monsterStrikes)
                            ? 'z-40'
                            : isHero
                            ? 'ring-2 ring-[#ffc665] z-30 shadow-[0_0_12px_rgba(255,198,101,0.85)]'
                            : isMonster
                            ? 'ring-2 ring-[#c084fc] z-30 shadow-[0_0_12px_rgba(168,85,247,0.85)]'
                            : isHovered
                            ? 'ring-2 ring-[#ffc665] z-30'
                            : 'ring-1 ring-black/50'
                        }`}
                      >
                        {/* 1. Base Terrain: Realistic Walls or Floor Flagstones */}
                        {tile === 'WALL' ? (
                          <WallTileSvg x={x} y={y} />
                        ) : (
                          <FloorTileSvg x={x} y={y} />
                        )}

                        {/* 2. 3D Shadow and Subtle Gradient Overlays */}
                        {tile === 'WALL' ? (
                          <>
                            {/* Wall Top Highlight Bevel */}
                            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-b from-white/25 to-transparent pointer-events-none z-10" />
                            {/* 3D Isometric Lighting Shading Gradient (top-left light source) */}
                            <div className="absolute inset-0 bg-gradient-to-br from-white/[0.08] via-transparent to-black/55 pointer-events-none z-10" />
                            {/* Bottom Extrusion Shadow */}
                            <div className="absolute inset-x-0 bottom-0 h-2 bg-gradient-to-t from-black/85 to-transparent pointer-events-none z-10" />
                          </>
                        ) : (
                          <>
                            {/* Sunken Floor 3D Gradient Overlay */}
                            <div className="absolute inset-0 bg-gradient-to-br from-white/[0.03] via-transparent to-black/45 pointer-events-none z-10" />
                            {/* Floor Recessed Rim Shadow */}
                            <div className="absolute inset-0 ring-1 ring-inset ring-black/35 pointer-events-none z-10" />

                            {/* Directional Wall Cast Shadow from Above */}
                            {hasWallAbove && (
                              <div className="absolute inset-x-0 top-0 h-3 bg-gradient-to-b from-black/80 via-black/35 to-transparent pointer-events-none z-10" />
                            )}
                            {/* Directional Wall Cast Shadow from Left */}
                            {hasWallLeft && (
                              <div className="absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/70 via-black/30 to-transparent pointer-events-none z-10" />
                            )}
                            {/* Diagonal Corner Shadow */}
                            {hasWallTopLeft && !hasWallAbove && !hasWallLeft && (
                              <div className="absolute top-0 left-0 w-2.5 h-2.5 bg-gradient-to-br from-black/60 to-transparent pointer-events-none z-10" />
                            )}
                          </>
                        )}

                        {/* 3. Architectural Features */}
                        {tile === 'DOOR_LOCKED' && (
                          <div className="absolute inset-0 p-0.5 pointer-events-none z-15">
                            <LockedDoorTile />
                          </div>
                        )}
                        {tile === 'DOOR_OPEN' && (
                          <div className="absolute inset-0 p-0.5 pointer-events-none z-15">
                            <OpenDoorTile />
                          </div>
                        )}
                        {tile === 'EXIT' && (
                          <div className="absolute inset-0 p-0.5 pointer-events-none z-15">
                            <ExitStairsTile />
                          </div>
                        )}

                        {/* 4. BFS Tactical Path Highlight */}
                        {isPathCell && !isHero && !isMonster && tile !== 'WALL' && (
                          <div className="absolute inset-0 bg-[#10e7d2]/15 ring-1 ring-[#10e7d2] pointer-events-none flex items-center justify-center z-15">
                            <div className="w-2 h-2 rounded-full bg-[#10e7d2] shadow-[0_0_8px_#10e7d2] opacity-80" />
                          </div>
                        )}

                        {/* 5. Ground Item (when unoccupied) */}
                        {item && !isHero && !isMonster && (
                          <div className="absolute inset-0 p-0.5 pointer-events-none flex items-center justify-center z-15">
                            {item.type === 'WEAPON' && <WeaponSpriteSvg />}
                            {item.type === 'POTION' && <PotionSpriteSvg />}
                            {item.type === 'KEY' && <div className="w-full h-full p-1"><KeySpriteSvg /></div>}
                            {item.type === 'TREASURE' && (
                              <div className="w-full h-full animate-pulse">
                                <TreasureSpriteSvg />
                              </div>
                            )}
                          </div>
                        )}

                        {/* 6. Occupying Character: Realistic Hero or Monster */}
                        {isHero && (
                          <div
                            key={heroStrikes ? `hero-strike-${strike.id}` : 'hero-idle'}
                            className="absolute -inset-[18%] z-30 pointer-events-none"
                            style={{
                              transform: heroStrikes && strike.pose === 'contact'
                                ? `translate(${attackDx * 62}%, ${attackDy * 62}%) scale(1.18)`
                                : monsterStrikes && strike.pose === 'contact'
                                  ? `translate(${-attackDx * 16}px, ${-attackDy * 16}px)`
                                  : 'translate(0, 0) scale(1)',
                              transition: strike
                                ? `transform ${Math.max(100, Math.round(strike.durationMs * 0.2))}ms cubic-bezier(0.15, 0.85, 0.2, 1)`
                                : undefined,
                            }}
                          >
                            <HeroSpriteSvg
                              isTurn={gameState.activeActor === 'HERO' && !strike}
                              armed={gameState.inventory.hasWeapon}
                            />
                            {heroStrikes && (
                              <div
                                className="absolute left-1/2 top-1/2 z-40 h-3 w-[160%] pointer-events-none"
                                style={{ transform: `translate(-50%, -50%) rotate(${strikeAngle}deg)` }}
                              >
                                <div
                                  className="h-full w-full rounded-full"
                                  style={{
                                    background: 'linear-gradient(90deg, transparent, #fff 25%, #ffc665 70%, transparent)',
                                    boxShadow: '0 0 14px #ffc665, 0 0 4px #fff',
                                    animation: `duel-slash-x ${strike.durationMs}ms ease-out forwards`,
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        )}
                        {isMonster && (
                          <div
                            key={monsterStrikes ? `monster-strike-${strike.id}` : 'monster-idle'}
                            className="absolute -inset-[18%] z-30 pointer-events-none"
                            style={{
                              transform: monsterStrikes && strike.pose === 'contact'
                                ? `translate(${-attackDx * 62}%, ${-attackDy * 62}%) scale(1.18)`
                                : heroStrikes && strike.pose === 'contact'
                                  ? `translate(${attackDx * 16}px, ${attackDy * 16}px)`
                                  : 'translate(0, 0) scale(1)',
                              transition: strike
                                ? `transform ${Math.max(100, Math.round(strike.durationMs * 0.2))}ms cubic-bezier(0.15, 0.85, 0.2, 1)`
                                : undefined,
                            }}
                          >
                            <MonsterSpriteSvg isTurn={gameState.activeActor === 'MONSTER' && !strike} />
                            {monsterStrikes && (
                              <div
                                className="absolute left-1/2 top-1/2 z-40 h-3 w-[160%] pointer-events-none"
                                style={{ transform: `translate(-50%, -50%) rotate(${Math.atan2(-attackDy, -attackDx) * (180 / Math.PI)}deg)` }}
                              >
                                <div
                                  className="h-full w-full rounded-full"
                                  style={{
                                    background: 'linear-gradient(90deg, transparent, #fff 25%, #ff6b6b 70%, transparent)',
                                    boxShadow: '0 0 14px #ff4d4d, 0 0 4px #fff',
                                    animation: `duel-slash-x ${strike.durationMs}ms ease-out forwards`,
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        )}
                        {isHero && monsterStrikes && (
                          <>
                            <div
                              key={`hero-impact-${strike.id}`}
                              className="absolute left-1/2 top-1/2 z-40 w-[90%] aspect-square rounded-full pointer-events-none"
                              style={{
                                background: 'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(255,70,50,0.65) 42%, transparent 72%)',
                                animation: `duel-impact ${strike.durationMs}ms ease-out forwards`,
                              }}
                            />
                            <span
                              key={`hero-dmg-${strike.id}`}
                              className="absolute left-1/2 -top-2 z-[60] px-1.5 py-0.5 rounded-md bg-[#2a0508]/95 border border-white font-mono font-black text-sm text-white pointer-events-none"
                              style={{ animation: `duel-damage ${strike.durationMs}ms ease-out forwards` }}
                            >
                              -{strike.damage}
                            </span>
                          </>
                        )}
                        {isMonster && heroStrikes && (
                          <>
                            <div
                              key={`monster-impact-${strike.id}`}
                              className="absolute left-1/2 top-1/2 z-40 w-[90%] aspect-square rounded-full pointer-events-none"
                              style={{
                                background: 'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(255,198,101,0.7) 42%, transparent 72%)',
                                animation: `duel-impact ${strike.durationMs}ms ease-out forwards`,
                              }}
                            />
                            <span
                              key={`monster-dmg-${strike.id}`}
                              className="absolute left-1/2 -top-2 z-[60] px-1.5 py-0.5 rounded-md bg-[#1a1204]/95 border border-[#ffc665] font-mono font-black text-sm text-[#ffc665] pointer-events-none"
                              style={{ animation: `duel-damage ${strike.durationMs}ms ease-out forwards` }}
                            >
                              -{strike.damage}
                            </span>
                          </>
                        )}

                        {/* 7. Item Underfoot Badge (if agent is standing on top of an item) */}
                        {item && (isHero || isMonster) && (
                          <div
                            className="absolute bottom-0.5 right-0.5 px-1 py-0.2 bg-[#0c0e12]/90 border border-[#ffc665] rounded text-[8px] font-mono text-[#ffc665] z-30 pointer-events-none shadow-md"
                            title={`Standing on ${item.type}`}
                          >
                            {item.type === 'WEAPON' && '⚔'}
                            {item.type === 'POTION' && '🧪'}
                            {item.type === 'KEY' && '🗝'}
                            {item.type === 'TREASURE' && '💎'}
                          </div>
                        )}

                        {/* 8. Grid Coordinates Overlay */}
                        {showCoordinates && (
                          <span className="absolute top-0.5 left-0.5 text-[7px] font-mono text-[#d4c4b0]/80 leading-none bg-[#0c0e12]/80 px-0.5 rounded pointer-events-none z-30">
                            {x},{y}
                          </span>
                        )}
                      </div>
                    );
                  })
                )}

                {/* Atmospheric Torchlight & Ambient Vignette Gradient Overlay */}
                <div
                  className="absolute inset-0 rounded-xl pointer-events-none z-25 transition-all duration-300"
                  style={{
                    background: `radial-gradient(circle at ${(gameState.hero.pos.x + 0.5) * 10}% ${(gameState.hero.pos.y + 0.5) * 10}%, rgba(255, 198, 101, 0.12) 0%, rgba(255, 198, 101, 0.03) 25%, rgba(0, 0, 0, 0) 55%), radial-gradient(circle at ${(gameState.monster.pos.x + 0.5) * 10}% ${(gameState.monster.pos.y + 0.5) * 10}%, rgba(164, 0, 27, 0.12) 0%, rgba(164, 0, 27, 0.03) 22%, rgba(0, 0, 0, 0) 50%)`,
                    boxShadow: isIsometricView
                      ? 'inset 0 0 20px rgba(0, 0, 0, 0.85), inset 0 2px 4px rgba(255, 255, 255, 0.08)'
                      : 'inset 0 0 14px rgba(0, 0, 0, 0.75)',
                  }}
                />
              </div>
            </div>

            {/* Hover Tooltip / Status bar */}
            {hoveredTile && (
              <div className="mt-3 w-full bg-[#0c0e12] border border-[#282a2e] rounded-lg px-3 py-2 font-mono text-xs text-[#d4c4b0]">
                {gameState.tiles[hoveredTile.y][hoveredTile.x].replace('_', ' ').toLowerCase()}
                {gameState.items.some((i) => i.pos.x === hoveredTile.x && i.pos.y === hoveredTile.y) && (
                  <span className="text-[#ffc665] ml-2">
                    {gameState.items.find((i) => i.pos.x === hoveredTile.x && i.pos.y === hoveredTile.y)?.type.toLowerCase()}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Rail: Monster Status Card (3 cols) */}
        <div className="order-3 lg:col-span-3 flex flex-col gap-3">
          <div className="bg-[#1a1c20] border border-[#7e22ce]/50 rounded-xl p-4 shadow-xl flex flex-col gap-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#282a2e]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded bg-[#6b21a8]/40 border border-[#d8b4fe] flex items-center justify-center font-headline font-bold text-[#e9d5ff]">
                  M
                </div>
                <div>
                  <span className="font-headline text-sm font-bold text-[#e9d5ff]">MONSTER</span>
                  <span className="font-mono text-[9px] text-[#d4c4b0]/70 block uppercase">
                    TIER: {monsterDifficulty}
                  </span>
                </div>
              </div>
              <span className="font-mono text-xs text-[#ffb3af] font-semibold">
                ({gameState.monster.pos.x}, {gameState.monster.pos.y})
              </span>
            </div>

            {/* Health Segmented Bar */}
            <div className="flex flex-col gap-1.5 bg-[#0c0e12] p-2.5 rounded-lg border border-[#282a2e]">
              <div className="flex justify-between font-mono text-xs">
                <span className="text-[#9d8f7c]">HEALTH POOL</span>
                <span
                  className="text-[#ffb3af] font-bold"
                  style={
                    strike?.attacker === 'HERO'
                      ? { animation: `duel-hp ${strike.durationMs}ms ease-out` }
                      : undefined
                  }
                >
                  {gameState.monster.hp} / {gameState.monster.maxHp} HP
                </span>
              </div>
              <div className="w-full h-3 bg-[#1e2024] rounded flex gap-0.5 overflow-hidden p-0.5">
                {Array.from({ length: 12 }).map((_, i) => {
                  const isFilled = gameState.monster.hp > i * 10;
                  return (
                    <div
                      key={i}
                      className={`flex-1 rounded-xs transition-all duration-200 ${
                        isFilled ? 'bg-[#7e22ce] shadow-[0_0_4px_#7e22ce]' : 'bg-[#282a2e]'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Combat Attributes Matrix */}
            <div className="grid grid-cols-2 gap-2 font-mono text-xs">
              <div className="bg-[#1e2024] p-2 rounded border border-[#282a2e]">
                <span className="text-[#9d8f7c] text-[10px] block">ATTACK POWER</span>
                <span className="text-[#ffb3af] font-bold text-sm">{gameState.monster.baseAttack} ATK</span>
              </div>
              <div className="bg-[#1e2024] p-2 rounded border border-[#282a2e]">
                <span className="text-[#9d8f7c] text-[10px] block">ARMOR DEFENSE</span>
                <span className="text-[#10e7d2] font-bold text-sm">{gameState.monster.defense} DEF</span>
              </div>
            </div>

          </div>
        </div>
      </div>

      <div className="bg-[#1a1c20] border border-[#282a2e] rounded-xl p-4 shadow-xl flex flex-col gap-3 font-mono text-xs">
          <div className="flex items-center justify-between pb-2 border-b border-[#282a2e]">
            <span className="font-headline text-sm font-bold text-[#e2e2e8]">What happened</span>
            <span className="text-[#d4c4b0]/70 text-[11px]">{actionHistory.length} turns</span>
          </div>

          <div className="h-56 overflow-y-auto flex flex-col gap-1.5 pr-1">
            {actionHistory.length > 0 ? (
              actionHistory.map((item) => (
                <div
                  key={item.actionIndex}
                  className="bg-[#0c0e12] p-2 rounded-lg border border-[#282a2e] flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        item.actor === 'HERO' ? 'bg-[#ffc665]/20 text-[#ffc665]' : 'bg-[#a4001b]/30 text-[#ffb3af]'
                      }`}
                    >
                      #{item.actionIndex}
                    </span>
                    {item.telemetry?.mode === 'RETREAT' && (
                      <span
                        title={item.telemetry.explanation}
                        className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#10e7d2]/15 text-[#10e7d2] shrink-0"
                      >
                        RETREAT
                      </span>
                    )}
                    <span
                      className="text-[#e2e2e8] truncate text-xs"
                      title={item.telemetry?.explanation}
                    >
                      {item.description}
                    </span>
                  </div>
                  <span className="text-[#9d8f7c] text-[10px] shrink-0 font-semibold">
                    H:{item.heroHp} M:{item.monsterHp}
                  </span>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-[#9d8f7c]">
                No actions taken yet. Match initializing...
              </div>
            )}
          </div>
      </div>
    </div>
  );
};
