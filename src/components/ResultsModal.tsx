/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { GameState } from '../game/models';

interface ResultsModalProps {
  finalState: GameState;
  onRematch: () => void;
  onConfigure: () => void;
  onExportJson: () => void;
  onExportTxt: () => void;
}

export const ResultsModal: React.FC<ResultsModalProps> = ({
  finalState,
  onRematch,
  onConfigure,
}) => {
  const [scrubIndex, setScrubIndex] = useState<number>(finalState.actionsTaken);
  const outcome = finalState.outcome;
  const isHeroWin = outcome?.outcome === 'HERO_WIN';
  const isMonsterWin = outcome?.outcome === 'MONSTER_WIN';
  const isDraw = outcome?.outcome === 'DRAW';

  const history = finalState.history || [];

  return (
    <div className="w-full max-w-[1560px] mx-auto px-4 sm:px-8 py-6 flex flex-col gap-6">
      {/* Victory Header / Resolution Banner */}
      <section
        className={`relative overflow-hidden rounded-xl border p-6 sm:p-8 shadow-2xl ${
          isHeroWin
            ? 'bg-[#1a1c20] border-[#ffc665]/60'
            : isMonsterWin
            ? 'bg-[#1a1c20] border-[#a4001b]/60'
            : 'bg-[#1a1c20] border-[#10e7d2]/60'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 relative z-10">
          <div className="flex flex-col gap-2 max-w-3xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded font-mono text-xs uppercase font-bold ${
                  isHeroWin
                    ? 'bg-[#ffc665] text-[#281900]'
                    : isMonsterWin
                    ? 'bg-[#a4001b] text-[#ffdad6]'
                    : 'bg-[#10e7d2] text-[#003731]'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">emoji_events</span>
                MATCH RESOLVED
              </span>
              <span className="font-mono text-xs text-[#10e7d2] bg-[#0c0e12] px-2.5 py-1 rounded border border-[#282a2e]">
                MAP: {finalState.mapId.toUpperCase()}
              </span>
              <span className="font-mono text-xs text-[#d4c4b0]/70 uppercase">
                {finalState.actionsTaken} TOTAL ACTIONS
              </span>
            </div>

            <h1
              className={`font-headline text-2xl sm:text-4xl font-black tracking-wide ${
                isHeroWin ? 'text-[#ffc665]' : isMonsterWin ? 'text-[#ffb3af]' : 'text-[#10e7d2]'
              }`}
            >
              {isHeroWin && 'HERO VICTORY: MISSION ACCOMPLISHED'}
              {isMonsterWin && 'MONSTER VICTORY: LAIR DEFENDED'}
              {isDraw && 'DRAW: STALEMATE REACHED'}
            </h1>

            <p className="font-body text-sm sm:text-base text-[#d4c4b0] leading-relaxed max-w-2xl">
              {outcome?.reason || 'The match has concluded.'}
            </p>
          </div>

          {/* Action CTAs */}
          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0 min-w-[240px]">
            <button
              type="button"
              onClick={onRematch}
              className="px-6 py-3 rounded-lg bg-[#ffc665] hover:bg-[#fabc4d] text-[#281900] font-headline text-sm font-bold flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(255,198,101,0.35)] cursor-pointer transition-all"
            >
              <span className="material-symbols-outlined text-[20px]">replay</span>
              REMATCH (SAME CONFIG)
            </button>

            <button
              type="button"
              onClick={onConfigure}
              className="px-4 py-2 rounded-lg bg-[#1e2024] hover:bg-[#282a2e] border border-[#282a2e] text-[#e2e2e8] font-mono text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]">tune</span>
              SETUP
            </button>
          </div>
        </div>

        {/* Quick Highlights Metrics Bar */}
        <div className="mt-6 pt-4 border-t border-[#282a2e] grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4 font-mono text-xs">
          <div className="flex flex-col">
            <span className="text-[#9d8f7c] text-[10px] uppercase">ACTIONS TAKEN</span>
            <span className="text-[#e2e2e8] font-bold text-sm">{finalState.actionsTaken} TURNS</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[#9d8f7c] text-[10px] uppercase">HERO FINAL HP</span>
            <span className="text-[#ffc665] font-bold text-sm">{finalState.hero.hp} / {finalState.hero.maxHp} HP</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[#9d8f7c] text-[10px] uppercase">MONSTER FINAL HP</span>
            <span className="text-[#ffb3af] font-bold text-sm">{finalState.monster.hp} / {finalState.monster.maxHp} HP</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[#9d8f7c] text-[10px] uppercase">TREASURE STATUS</span>
            <span className="text-[#10e7d2] font-bold text-sm">
              {finalState.inventory.hasTreasure ? 'RETRIEVED' : 'UNCLAIMED'}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[#9d8f7c] text-[10px] uppercase">POTIONS CONSUMED</span>
            <span className="text-[#e2e2e8] font-bold text-sm">
              {history.filter((h) => h.action.type === 'USE_POTION').length} USED · {finalState.inventory.potions} LEFT
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[#9d8f7c] text-[10px] uppercase">DOORS UNLOCKED</span>
            <span className="text-[#e2e2e8] font-bold text-sm">
              {finalState.tiles.flat().filter((t) => t === 'DOOR_OPEN').length} OPEN
            </span>
          </div>
        </div>
      </section>

      {/* Interactive Turn-by-Turn Replay Chronicle Scrubber */}
      <section className="bg-[#1a1c20] border border-[#282a2e] rounded-xl p-5 shadow-xl flex flex-col gap-4 font-mono text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[#282a2e]">
          <div>
            <h2 className="font-headline text-base font-bold text-[#e2e2e8]">
              Replay
            </h2>
            <span className="text-[#9d8f7c] text-[10px] uppercase">
              Drag to any turn
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="bg-[#0c0e12] border border-[#282a2e] px-3 py-1 rounded text-[#ffc665] font-bold">
              TURN {scrubIndex} / {finalState.actionsTaken}
            </span>
          </div>
        </div>

        {/* Range Slider */}
        <div className="flex flex-col gap-2">
          <input
            type="range"
            min={1}
            max={Math.max(1, finalState.actionsTaken)}
            value={scrubIndex}
            onChange={(e) => setScrubIndex(parseInt(e.target.value, 10))}
            className="w-full accent-[#ffc665] h-2 bg-[#0c0e12] rounded-lg cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-[#9d8f7c]">
            <span>TURN 01: SPAWN</span>
            <span>MID-GAME ENGAGEMENT</span>
            <span className="text-[#ffc665]">TURN {finalState.actionsTaken}: CONCLUSION</span>
          </div>
        </div>

        {/* Selected Turn Card */}
        {history.length > 0 && (
          <div className="bg-[#0c0e12] border border-[#282a2e] rounded-xl p-4 flex flex-col gap-2">
            {(() => {
              const item = history.find((h) => h.actionIndex === scrubIndex) || history[0];
              return (
                <>
                  <div className="flex items-center justify-between">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        item.actor === 'HERO' ? 'bg-[#ffc665]/20 text-[#ffc665]' : 'bg-[#a4001b]/30 text-[#ffb3af]'
                      }`}
                    >
                      TURN #{item.actionIndex} • {item.actor}
                    </span>
                    <span className="text-[#10e7d2]">
                      HERO AT ({item.heroPos.x}, {item.heroPos.y}) • MONSTER AT ({item.monsterPos.x}, {item.monsterPos.y})
                    </span>
                  </div>
                  <div className="text-sm font-sans text-[#e2e2e8]">{item.description}</div>
                </>
              );
            })()}
          </div>
        )}
      </section>
    </div>
  );
};
