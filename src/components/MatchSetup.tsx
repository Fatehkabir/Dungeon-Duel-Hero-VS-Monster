/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Difficulty, GameState, MapDefinition } from '../game/models';
import { generateProceduralMap, MAP_BALANCED_CRYPT, PRESET_MAPS } from '../game/maps';
import { bfsPath } from '../game/bfs';
import {
  WallTileSvg,
  FloorTileSvg,
  LockedDoorTile,
  ExitStairsTile,
  HeroSpriteSvg,
  MonsterSpriteSvg,
  PotionSpriteSvg,
  WeaponSpriteSvg,
  KeySpriteSvg,
  TreasureSpriteSvg,
} from './DungeonSprites';

interface MatchSetupProps {
  onStartMatch: (config: {
    heroDifficulty: Difficulty;
    monsterDifficulty: Difficulty;
    mapId: string;
    customSeed: string;
    actionLimit: number;
    speed: number;
    deadlineMs?: number;
  }) => void;
  onBack: () => void;
  onRunHeadlessBenchmark: () => void;
}

export const MatchSetup: React.FC<MatchSetupProps> = ({
  onStartMatch,
  onBack,
}) => {
  const [heroDifficulty, setHeroDifficulty] = useState<Difficulty>('medium');
  const [monsterDifficulty, setMonsterDifficulty] = useState<Difficulty>('medium');
  const [selectedMapId, setSelectedMapId] = useState<string>('balanced_crypt');
  const [seedString, setSeedString] = useState<string>('0x9F41C');
  const [actionLimit, setActionLimit] = useState<number>(300);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(2);
  const [hasDeadline, setHasDeadline] = useState<boolean>(true);

  // Active map preview
  let currentMap: MapDefinition = PRESET_MAPS[selectedMapId] || MAP_BALANCED_CRYPT;
  if (selectedMapId === 'procedural') {
    currentMap = generateProceduralMap(seedString);
  }

  // Calculate quick metrics for preview
  let walkableCount = 0;
  for (let y = 0; y < currentMap.height; y++) {
    for (let x = 0; x < currentMap.width; x++) {
      if (currentMap.tiles[y][x] !== 'WALL') walkableCount++;
    }
  }

  const pathPreview = bfsPath(
    currentMap.tiles,
    currentMap.heroSpawn,
    currentMap.exitPos,
    currentMap.width,
    currentMap.height,
    [currentMap.monsterSpawn],
    false
  );

  const randomizeSeed = () => {
    const hex = '0x' + Math.floor(Math.random() * 0xffffff).toString(16).toUpperCase();
    setSeedString(hex);
  };

  const handleStart = () => {
    onStartMatch({
      heroDifficulty,
      monsterDifficulty,
      mapId: selectedMapId,
      customSeed: seedString,
      actionLimit,
      speed: playbackSpeed,
      deadlineMs: hasDeadline ? 250 : undefined,
    });
  };

  return (
    <div className="w-full px-4 sm:px-8 py-6 max-w-[1600px] mx-auto flex flex-col gap-6">
      {/* Sub-header Breadcrumb */}
      <div className="w-full py-2.5 px-4 bg-[#0c0e12] border border-[#282a2e] rounded-lg flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
        <div className="flex items-center gap-2 text-[#9d8f7c]">
          <span>SETUP ENGINE</span>
          <span>/</span>
          <span className="text-[#ffc665] font-semibold">SIM_CONFIGURATION_DUEL</span>
          <span>/</span>
          <span className="text-[#10e7d2] uppercase">{selectedMapId}</span>
        </div>
        <div className="flex items-center gap-4 text-[#d4c4b0]/70">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10e7d2]" />
            <span>HEURISTICS PIPELINE: ACTIVE</span>
          </div>
          <div className="hidden md:flex items-center gap-1.5">
            <span>MEM ALLOC:</span>
            <span className="text-[#e2e2e8]">4.2 MB</span>
          </div>
        </div>
      </div>

      {/* Primary Configuration Matrix: 3-Column Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Hero Intelligence Architecture (4 cols) */}
        <div className="xl:col-span-4 flex flex-col gap-4">
          <div className="bg-[#1a1c20] border border-[#ffc665]/40 rounded-xl p-5 shadow-xl flex flex-col gap-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded bg-[#ffc665]/20 border border-[#ffc665]/40 flex items-center justify-center text-[#ffc665]">
                  <span className="material-symbols-outlined text-[20px]">shield_person</span>
                </div>
                <div>
                  <span className="font-mono text-[10px] text-[#9d8f7c] uppercase tracking-widest block">
                    AGENT 01 // AUTONOMOUS
                  </span>
                  <h2 className="font-headline text-lg text-[#ffc665] font-bold">HERO TACTICAL AI</h2>
                </div>
              </div>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#1e2024] text-[#d4c4b0] border border-[#282a2e]">
                PLAYER ROLE
              </span>
            </div>

            {/* Difficulty Selector */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-baseline font-mono text-xs">
                <span className="text-[#9d8f7c] uppercase">SEARCH DEPTH & ALGORITHM</span>
                <span className="text-[#ffc665] font-bold">
                  {heroDifficulty === 'easy' && 'MCTS 100 ITER / D2'}
                  {heroDifficulty === 'medium' && 'MCTS 500 ITER / D4'}
                  {heroDifficulty === 'hard' && 'MCTS 2000 ITER / D6'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['easy', 'medium', 'hard'] as Difficulty[]).map((level) => {
                  const isSelected = heroDifficulty === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setHeroDifficulty(level)}
                      className={`py-3 px-2 rounded-lg text-center transition-all cursor-pointer border ${
                        isSelected
                          ? 'bg-[#ffc665] text-[#281900] font-bold border-[#ffdead] shadow-[0_0_12px_rgba(255,198,101,0.3)]'
                          : 'bg-[#1e2024] text-[#d4c4b0] border-[#282a2e] hover:bg-[#282a2e]'
                      }`}
                    >
                      <div className="font-mono text-xs font-bold uppercase">{level}</div>
                      <div className="font-mono text-[9px] opacity-80">
                        {level === 'easy' ? '100 iters' : level === 'medium' ? '500 iters' : '2000 iters'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Heuristics Profile Display */}
            <div className="bg-[#0c0e12] border border-[#282a2e] rounded-lg p-4 flex flex-col gap-3 font-mono text-xs">
              <div className="flex items-center justify-between pb-1 border-b border-[#282a2e]">
                <span className="text-[#9d8f7c] uppercase">HEURISTIC PROFILE</span>
                <span className="text-[#10e7d2]">BALANCED RATIONALITY</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#d4c4b0]/80">Escape Opportunity:</span>
                <span className="text-[#10e7d2] font-semibold">Priority 1 (Holding Relic)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#d4c4b0]/80">Resource Gathering:</span>
                <span className="text-[#ffc665] font-semibold">Key -&gt; Weapon -&gt; Potion</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#d4c4b0]/80">Tactical Range Switch:</span>
                <span className="text-[#ffb3af] font-semibold">Distance ≤ 3 (Minimax)</span>
              </div>
            </div>

            {/* Hero Base Attributes */}
            <div className="grid grid-cols-3 gap-2 font-mono text-center text-xs">
              <div className="p-2 bg-[#1e2024] rounded-lg border border-[#282a2e]">
                <div className="text-[#9d8f7c] text-[10px]">HEALTH</div>
                <div className="text-[#ffc665] font-bold">100 HP</div>
              </div>
              <div className="p-2 bg-[#1e2024] rounded-lg border border-[#282a2e]">
                <div className="text-[#9d8f7c] text-[10px]">ATTACK</div>
                <div className="text-[#e2e2e8] font-bold">10 (+15 WPN)</div>
              </div>
              <div className="p-2 bg-[#1e2024] rounded-lg border border-[#282a2e]">
                <div className="text-[#9d8f7c] text-[10px]">DEFENSE</div>
                <div className="text-[#10e7d2] font-bold">2 DEF</div>
              </div>
            </div>
          </div>
        </div>

        {/* CENTER COLUMN: 10x10 Map Selector & Live Radar (4 cols) */}
        <div className="xl:col-span-4 flex flex-col gap-4">
          <div className="bg-[#1a1c20] border border-[#282a2e] rounded-xl p-5 shadow-xl flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded bg-[#10e7d2]/10 border border-[#10e7d2]/30 flex items-center justify-center text-[#10e7d2]">
                  <span className="material-symbols-outlined text-[20px]">grid_4x4</span>
                </div>
                <div>
                  <span className="font-mono text-[10px] text-[#9d8f7c] uppercase tracking-widest block">
                    MAP TOPOLOGY
                  </span>
                  <h3 className="font-headline text-base text-[#e2e2e8] font-bold">{currentMap.name}</h3>
                </div>
              </div>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#1e2024] text-[#10e7d2] border border-[#10e7d2]/30">
                10×10 TILES
              </span>
            </div>

            {/* Map Selection Buttons */}
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'balanced_crypt', title: 'BALANCED CRYPT', desc: 'Dual halls & chokes' },
                { id: 'corridor_interception', title: 'CORRIDOR INTERCEPT', desc: 'Narrow ambush trench' },
                { id: 'resource_rich', title: 'RESOURCE-RICH', desc: 'Multiple potions & relics' },
                { id: 'procedural', title: 'PROCEDURAL SEED', desc: 'Custom cellular seed' },
              ].map((mapItem) => {
                const isSelected = selectedMapId === mapItem.id;
                return (
                  <button
                    key={mapItem.id}
                    type="button"
                    onClick={() => setSelectedMapId(mapItem.id)}
                    className={`p-3 rounded-lg text-left transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-[#1e2024] border-[#ffc665] text-[#ffc665] shadow-[0_0_12px_rgba(255,198,101,0.2)]'
                        : 'bg-[#1a1c20] border-[#282a2e] text-[#d4c4b0] hover:bg-[#282a2e]'
                    }`}
                  >
                    <div className="font-headline text-xs font-bold">{mapItem.title}</div>
                    <div className="font-body text-[10px] text-[#d4c4b0]/70 truncate">{mapItem.desc}</div>
                  </button>
                );
              })}
            </div>

            {/* 10x10 Grid Canvas Preview */}
            <div className="relative bg-[#0c0e12] border border-[#282a2e] rounded-xl p-3 flex flex-col items-center justify-center">
              <div className="w-full flex items-center justify-between pb-1.5 font-mono text-[10px] text-[#9d8f7c] border-b border-[#282a2e]/60">
                <span>GRID: X[0..9] Y[0..9]</span>
                <span className="text-[#10e7d2]">SOLVABILITY: VERIFIED</span>
              </div>

              {/* Grid Tiles with 3D Depth */}
              <div className="relative grid grid-cols-10 gap-0.5 sm:gap-1 w-full max-w-[280px] sm:max-w-[300px] aspect-square p-1.5 bg-[#0c0e12] rounded-xl my-1.5 border border-[#282a2e]/60 shadow-xl overflow-hidden">
                {currentMap.tiles.map((row, y) =>
                  row.map((tile, x) => {
                    const isHero = currentMap.heroSpawn.x === x && currentMap.heroSpawn.y === y;
                    const isMonster = currentMap.monsterSpawn.x === x && currentMap.monsterSpawn.y === y;
                    const item = currentMap.items.find((it) => it.pos.x === x && it.pos.y === y);

                    // 3D Directional Shadows
                    const hasWallAbove = y > 0 && currentMap.tiles[y - 1][x] === 'WALL';
                    const hasWallLeft = x > 0 && currentMap.tiles[y][x - 1] === 'WALL';

                    return (
                      <div
                        key={`${x}-${y}`}
                        className="relative aspect-square rounded overflow-hidden flex items-center justify-center select-none ring-1 ring-black/40"
                        title={`(${x}, ${y}): ${tile}`}
                      >
                        {/* Terrain Base */}
                        {tile === 'WALL' ? (
                          <WallTileSvg x={x} y={y} />
                        ) : (
                          <FloorTileSvg x={x} y={y} />
                        )}

                        {/* 3D Shadows & Gradient Overlays */}
                        {tile === 'WALL' ? (
                          <>
                            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-b from-white/20 to-transparent pointer-events-none z-10" />
                            <div className="absolute inset-0 bg-gradient-to-br from-white/[0.08] via-transparent to-black/55 pointer-events-none z-10" />
                            <div className="absolute inset-x-0 bottom-0 h-1.5 bg-gradient-to-t from-black/85 to-transparent pointer-events-none z-10" />
                          </>
                        ) : (
                          <>
                            <div className="absolute inset-0 bg-gradient-to-br from-white/[0.03] via-transparent to-black/45 pointer-events-none z-10" />
                            {hasWallAbove && (
                              <div className="absolute inset-x-0 top-0 h-2.5 bg-gradient-to-b from-black/80 via-black/35 to-transparent pointer-events-none z-10" />
                            )}
                            {hasWallLeft && (
                              <div className="absolute inset-y-0 left-0 w-2.5 bg-gradient-to-r from-black/70 via-black/30 to-transparent pointer-events-none z-10" />
                            )}
                          </>
                        )}

                        {/* Doors & Stairs */}
                        {tile === 'DOOR_LOCKED' && (
                          <div className="absolute inset-0 p-0.5 pointer-events-none z-15">
                            <LockedDoorTile />
                          </div>
                        )}
                        {tile === 'EXIT' && (
                          <div className="absolute inset-0 p-0.5 pointer-events-none z-15">
                            <ExitStairsTile />
                          </div>
                        )}

                        {/* Items */}
                        {item && !isHero && !isMonster && (
                          <div className="absolute inset-0 p-0.5 pointer-events-none flex items-center justify-center z-15">
                            {item.type === 'WEAPON' && <WeaponSpriteSvg />}
                            {item.type === 'POTION' && <PotionSpriteSvg />}
                            {item.type === 'KEY' && <div className="w-full h-full p-1"><KeySpriteSvg /></div>}
                            {item.type === 'TREASURE' && <TreasureSpriteSvg />}
                          </div>
                        )}

                        {/* Hero & Monster Spawns */}
                        {isHero && (
                          <div className="absolute inset-0 p-0.5 z-20 pointer-events-none">
                            <HeroSpriteSvg isTurn={true} armed={false} />
                          </div>
                        )}
                        {isMonster && (
                          <div className="absolute inset-0 p-0.5 z-20 pointer-events-none">
                            <MonsterSpriteSvg isTurn={false} />
                          </div>
                        )}
                      </div>
                    );
                  })
                )}

                {/* Subtle Torchlight Ambient Overlay */}
                <div
                  className="absolute inset-0 rounded-xl pointer-events-none z-25"
                  style={{
                    background: `radial-gradient(circle at ${(currentMap.heroSpawn.x + 0.5) * 10}% ${(currentMap.heroSpawn.y + 0.5) * 10}%, rgba(255, 198, 101, 0.12) 0%, rgba(255, 198, 101, 0.03) 25%, rgba(0, 0, 0, 0) 55%), radial-gradient(circle at ${(currentMap.monsterSpawn.x + 0.5) * 10}% ${(currentMap.monsterSpawn.y + 0.5) * 10}%, rgba(164, 0, 27, 0.12) 0%, rgba(164, 0, 27, 0.03) 22%, rgba(0, 0, 0, 0) 50%)`,
                    boxShadow: 'inset 0 0 14px rgba(0, 0, 0, 0.75)',
                  }}
                />
              </div>

              {/* Legend Bar */}
              <div className="w-full grid grid-cols-4 gap-1.5 pt-2 border-t border-[#282a2e]/60 font-mono text-[10px]">
                <div className="flex items-center gap-1 justify-center bg-[#1e2024] py-1 rounded">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#ffc665] flex items-center justify-center text-[7px] font-bold text-[#281900]">@</span>
                  <span className="text-[#d4c4b0]">Hero</span>
                </div>
                <div className="flex items-center gap-1 justify-center bg-[#1e2024] py-1 rounded">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#a4001b] flex items-center justify-center text-[7px] font-bold text-[#ffdad6]">M</span>
                  <span className="text-[#d4c4b0]">Monster</span>
                </div>
                <div className="flex items-center gap-1 justify-center bg-[#1e2024] py-1 rounded">
                  <span className="text-[#ffc665] text-[10px]">🗝</span>
                  <span className="text-[#d4c4b0]">Key/Item</span>
                </div>
                <div className="flex items-center gap-1 justify-center bg-[#1e2024] py-1 rounded">
                  <span className="text-[#10e7d2] font-bold text-[10px]">&gt;</span>
                  <span className="text-[#d4c4b0]">Exit</span>
                </div>
              </div>
            </div>

            {/* Metrics */}
            <div className="flex items-center justify-between bg-[#0c0e12] border border-[#282a2e] p-3 rounded-lg font-mono text-xs">
              <div className="flex flex-col">
                <span className="text-[#9d8f7c] text-[9px] uppercase">WALKABLE TILES</span>
                <span className="text-[#e2e2e8] font-semibold">{walkableCount} / 100</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[#9d8f7c] text-[9px] uppercase">EXIT DISTANCE</span>
                <span className="text-[#ffc665] font-semibold">
                  {Number.isFinite(pathPreview.distance) ? `${pathPreview.distance} STEPS` : 'BLOCKED (+)'}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[#9d8f7c] text-[9px] uppercase">GRID SPEC</span>
                <span className="text-[#10e7d2] font-semibold">10×10 ORTHOGONAL</span>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Monster AI & Match Engine Parameters (4 cols) */}
        <div className="xl:col-span-4 flex flex-col gap-4">
          <div className="bg-[#1a1c20] border border-[#a4001b]/40 rounded-xl p-5 shadow-xl flex flex-col gap-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded bg-[#a4001b]/20 border border-[#a4001b]/40 flex items-center justify-center text-[#ffb3af]">
                  <span className="material-symbols-outlined text-[20px]">skull</span>
                </div>
                <div>
                  <span className="font-mono text-[10px] text-[#9d8f7c] uppercase tracking-widest block">
                    AGENT 02 // ADVERSARY
                  </span>
                  <h2 className="font-headline text-lg text-[#ffb3af] font-bold">MONSTER STRATEGY AI</h2>
                </div>
              </div>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#1e2024] text-[#ffb3af] border border-[#a4001b]/40">
                HUNTER ROLE
              </span>
            </div>

            {/* Monster Difficulty Selector */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-baseline font-mono text-xs">
                <span className="text-[#9d8f7c] uppercase">SEARCH DEPTH & LOGIC</span>
                <span className="text-[#ffb3af] font-bold">
                  {monsterDifficulty === 'easy' && 'MINIMAX DEPTH 2'}
                  {monsterDifficulty === 'medium' && 'MINIMAX DEPTH 4'}
                  {monsterDifficulty === 'hard' && 'MINIMAX DEPTH 6'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['easy', 'medium', 'hard'] as Difficulty[]).map((level) => {
                  const isSelected = monsterDifficulty === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setMonsterDifficulty(level)}
                      className={`py-3 px-2 rounded-lg text-center transition-all cursor-pointer border ${
                        isSelected
                          ? 'bg-[#a4001b] text-[#ffdad6] font-bold border-[#ffb3af] shadow-[0_0_12px_rgba(164,0,27,0.3)]'
                          : 'bg-[#1e2024] text-[#d4c4b0] border-[#282a2e] hover:bg-[#282a2e]'
                      }`}
                    >
                      <div className="font-mono text-xs font-bold uppercase">{level}</div>
                      <div className="font-mono text-[9px] opacity-80">
                        {level === 'easy' ? 'Depth 2' : level === 'medium' ? 'Depth 4' : 'Depth 6'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Monster Base Attributes */}
            <div className="grid grid-cols-3 gap-2 font-mono text-center text-xs">
              <div className="p-2 bg-[#1e2024] rounded-lg border border-[#282a2e]">
                <div className="text-[#9d8f7c] text-[10px]">HEALTH</div>
                <div className="text-[#ffb3af] font-bold">120 HP</div>
              </div>
              <div className="p-2 bg-[#1e2024] rounded-lg border border-[#282a2e]">
                <div className="text-[#9d8f7c] text-[10px]">ATTACK</div>
                <div className="text-[#e2e2e8] font-bold">15 ATK</div>
              </div>
              <div className="p-2 bg-[#1e2024] rounded-lg border border-[#282a2e]">
                <div className="text-[#9d8f7c] text-[10px]">DEFENSE</div>
                <div className="text-[#10e7d2] font-bold">5 DEF</div>
              </div>
            </div>
          </div>

          {/* Engine Parameters Card */}
          <div className="bg-[#1a1c20] border border-[#282a2e] rounded-xl p-5 shadow-xl flex flex-col gap-4 font-mono text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-[#282a2e]">
              <span className="font-headline text-base text-[#e2e2e8] font-bold">MATCH PARAMETERS</span>
              <span className="text-[#10e7d2]">ASYNC SIM</span>
            </div>

            {/* Action Limit Tuner */}
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <span className="text-[#e2e2e8]">ACTION LIMIT</span>
                <span className="text-[#9d8f7c] text-[10px]">Stalemate threshold</span>
              </div>
              <div className="flex items-center bg-[#0c0e12] border border-[#282a2e] rounded p-1">
                <button
                  type="button"
                  onClick={() => setActionLimit(Math.max(50, actionLimit - 50))}
                  className="w-7 h-7 rounded bg-[#1e2024] flex items-center justify-center text-[#e2e2e8] hover:bg-[#282a2e] cursor-pointer"
                >
                  -
                </button>
                <span className="px-3 text-center text-[#ffc665] font-bold">{actionLimit}</span>
                <button
                  type="button"
                  onClick={() => setActionLimit(Math.min(1000, actionLimit + 50))}
                  className="w-7 h-7 rounded bg-[#1e2024] flex items-center justify-center text-[#e2e2e8] hover:bg-[#282a2e] cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {/* Seed Input */}
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <span className="text-[#e2e2e8]">RNG SEED</span>
                <span className="text-[#9d8f7c] text-[10px]">Bit-perfect reproducibility</span>
              </div>
              <div className="flex items-center gap-1 bg-[#0c0e12] border border-[#282a2e] rounded p-1">
                <input
                  type="text"
                  value={seedString}
                  onChange={(e) => setSeedString(e.target.value)}
                  className="w-24 bg-transparent text-[#10e7d2] font-mono text-xs px-2 focus:outline-none uppercase"
                />
                <button
                  type="button"
                  onClick={randomizeSeed}
                  className="w-7 h-7 rounded bg-[#1e2024] hover:bg-[#282a2e] flex items-center justify-center text-[#ffc665] cursor-pointer"
                  title="Randomize Seed"
                >
                  <span className="material-symbols-outlined text-[16px]">casino</span>
                </button>
              </div>
            </div>

            {/* Playback Speed */}
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <span className="text-[#e2e2e8]">PLAYBACK SPEED</span>
                <span className="text-[#9d8f7c] text-[10px]">Presentation delay</span>
              </div>
              <div className="flex items-center gap-1 bg-[#0c0e12] border border-[#282a2e] rounded p-1">
                {[1, 2, 5, 999].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setPlaybackSpeed(s)}
                    className={`px-2 py-1 rounded text-xs cursor-pointer ${
                      playbackSpeed === s
                        ? 'bg-[#ffc665] text-[#281900] font-bold'
                        : 'text-[#d4c4b0] hover:bg-[#1e2024]'
                    }`}
                  >
                    {s === 999 ? 'MAX' : `${s}x`}
                  </button>
                ))}
              </div>
            </div>

            {/* Thinking Deadline */}
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <span className="text-[#e2e2e8]">AI BUDGET CAP</span>
                <span className="text-[#9d8f7c] text-[10px]">Wall-clock limit per decision</span>
              </div>
              <button
                type="button"
                onClick={() => setHasDeadline(!hasDeadline)}
                className={`px-3 py-1.5 rounded font-mono text-xs border cursor-pointer ${
                  hasDeadline
                    ? 'bg-[#10e7d2]/20 border-[#10e7d2] text-[#10e7d2]'
                    : 'bg-[#1e2024] border-[#282a2e] text-[#d4c4b0]'
                }`}
              >
                {hasDeadline ? '250ms CAP' : 'UNBOUNDED'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* STICKY BOTTOM ACTION BAR */}
      <div className="w-full bg-[#0c0e12] border border-[#282a2e] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 rounded-lg bg-[#1e2024] hover:bg-[#282a2e] border border-[#282a2e] text-[#e2e2e8] font-headline text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors"
        >
          <span className="material-symbols-outlined text-[18px]">arrow_back</span>
          BACK TO MENU
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleStart}
            className="px-8 py-2.5 rounded-lg bg-[#ffc665] hover:bg-[#fabc4d] text-[#281900] font-headline text-sm font-bold flex items-center gap-2 cursor-pointer transition-all shadow-[0_0_20px_rgba(255,198,101,0.35)]"
          >
            <span className="material-symbols-outlined text-[20px]">swords</span>
            START AUTONOMOUS MATCH
          </button>
        </div>
      </div>
    </div>
  );
};
