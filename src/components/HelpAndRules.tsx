/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { calculateDamage } from '../game/rules';

export const HelpAndRules: React.FC = () => {
  // Combat Calculator State
  const [hasWeapon, setHasWeapon] = useState<boolean>(true);
  const [monsterDef, setMonsterDef] = useState<number>(5);
  const [monsterHp, setMonsterHp] = useState<number>(120);

  const heroAtk = 10 + (hasWeapon ? 15 : 0);
  const deliveredDmg = calculateDamage(heroAtk, monsterDef);
  const hitsToKill = Math.ceil(monsterHp / deliveredDmg);

  return (
    <div className="w-full px-4 sm:px-8 py-6 max-w-[1560px] mx-auto flex flex-col gap-6">
      {/* Title Banner */}
      <div className="relative w-full rounded-xl overflow-hidden bg-[#0c0e12] p-6 sm:p-8 shadow-xl border border-[#282a2e] flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5 max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-[#ffc665]/20 text-[#ffc665] font-mono text-[10px] uppercase font-bold">
              TOME OF DOCTRINE
            </span>
            <span className="text-[#d4c4b0]/70 font-mono text-xs">SPECIFICATION & PROOFS</span>
          </div>
          <h1 className="font-headline text-2xl sm:text-4xl text-[#ffc665] font-black tracking-wide">
            RULES & AI ARCHITECTURE
          </h1>
          <p className="font-body text-xs sm:text-sm text-[#d4c4b0]/80 leading-relaxed">
            Tactical treatise, adversarial state space rules, damage equations, and heuristics specification for the 10×10 deterministic dungeon matrix.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Rules & Taxonomy (8 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          {/* Section 1: Objectives & Win States */}
          <div className="rounded-xl bg-[#1a1c20] border border-[#282a2e] p-5 shadow-xl flex flex-col gap-4">
            <div className="flex items-center gap-2 pb-2 border-b border-[#282a2e]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ffc665]" />
              <h2 className="font-headline text-base text-[#ffc665] font-bold uppercase">
                01 / TACTICAL OBJECTIVES & WIN CONDITIONS
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-[#0c0e12] border border-[#ffc665]/30 rounded-xl p-4 flex flex-col gap-2">
                <span className="font-headline text-sm font-bold text-[#ffc665]">HERO WIN CONDITIONS</span>
                <ul className="space-y-1.5 font-body text-xs text-[#d4c4b0]">
                  <li className="flex items-start gap-1.5">
                    <span className="text-[#10e7d2] font-mono">1.</span>
                    <span><strong>Extraction Escape:</strong> Retrieve the Required Treasure and reach the Exit Stairs.</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <span className="text-[#10e7d2] font-mono">2.</span>
                    <span><strong>Martial Dominance:</strong> Reduce Monster HP to 0 in combat.</span>
                  </li>
                </ul>
              </div>

              <div className="bg-[#0c0e12] border border-[#a4001b]/40 rounded-xl p-4 flex flex-col gap-2">
                <span className="font-headline text-sm font-bold text-[#ffb3af]">MONSTER WIN CONDITIONS</span>
                <ul className="space-y-1.5 font-body text-xs text-[#d4c4b0]">
                  <li className="flex items-start gap-1.5">
                    <span className="text-[#ffb3af] font-mono">1.</span>
                    <span><strong>Lair Defense:</strong> Reduce Hero HP to 0 through interception and melee attacks.</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <span className="text-[#ffb3af] font-mono">2.</span>
                    <span>Monster cannot escape, cannot collect items, and cannot win via treasure.</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Section 2: Action Taxonomy */}
          <div className="rounded-xl bg-[#1a1c20] border border-[#282a2e] p-5 shadow-xl flex flex-col gap-4">
            <div className="flex items-center gap-2 pb-2 border-b border-[#282a2e]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10e7d2]" />
              <h2 className="font-headline text-base text-[#10e7d2] font-bold uppercase">
                02 / LEGAL ACTIONS TAXONOMY (1 TURN = 1 ACTION)
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono text-xs">
              <div className="bg-[#0c0e12] border border-[#282a2e] p-3 rounded-lg flex flex-col gap-1">
                <span className="text-[#10e7d2] font-bold">MOVE (N, S, E, W)</span>
                <span className="text-[#d4c4b0] font-sans text-xs">
                  Orthogonal step. Blocked by walls, locked doors, and opponent.
                </span>
              </div>
              <div className="bg-[#0c0e12] border border-[#282a2e] p-3 rounded-lg flex flex-col gap-1">
                <span className="text-[#ffc665] font-bold">PICK_UP</span>
                <span className="text-[#d4c4b0] font-sans text-xs">
                  Consumes 1 action on item tile. Weapons, potions, keys, treasure.
                </span>
              </div>
              <div className="bg-[#0c0e12] border border-[#282a2e] p-3 rounded-lg flex flex-col gap-1">
                <span className="text-[#ffb3af] font-bold">ATTACK</span>
                <span className="text-[#d4c4b0] font-sans text-xs">
                  Requires orthogonal adjacency. Deals max(1, ATK - DEF).
                </span>
              </div>
              <div className="bg-[#0c0e12] border border-[#282a2e] p-3 rounded-lg flex flex-col gap-1">
                <span className="text-[#10e7d2] font-bold">USE_POTION</span>
                <span className="text-[#d4c4b0] font-sans text-xs">
                  Restores +30 HP up to max 100. Legal only when injured.
                </span>
              </div>
              <div className="bg-[#0c0e12] border border-[#282a2e] p-3 rounded-lg flex flex-col gap-1">
                <span className="text-[#ffc665] font-bold">OPEN_DOOR</span>
                <span className="text-[#d4c4b0] font-sans text-xs">
                  Consumes 1 carried key. Unlocks adjacent door.
                </span>
              </div>
              <div className="bg-[#0c0e12] border border-[#282a2e] p-3 rounded-lg flex flex-col gap-1">
                <span className="text-[#9d8f7c] font-bold">WAIT</span>
                <span className="text-[#d4c4b0] font-sans text-xs">
                  Passes active turn without movement or item consumption.
                </span>
              </div>
              <div className="bg-[#0c0e12] border border-[#282a2e] p-3 rounded-lg flex flex-col gap-1">
                <span className="text-[#10e7d2] font-bold">RESTING RECOVERY</span>
                <span className="text-[#d4c4b0] font-sans text-xs">
                  An agent that ends its action out of melee range (not orthogonally adjacent) regains 2 HP.
                  Hurt agents (at or below 35% HP) break contact and keep away until they reach 60% HP.
                </span>
              </div>
            </div>
          </div>

          {/* Section 3: Dual-Mode AI Pipeline */}
          <div className="rounded-xl bg-[#1a1c20] border border-[#282a2e] p-5 shadow-xl flex flex-col gap-4">
            <div className="flex items-center gap-2 pb-2 border-b border-[#282a2e]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ffc665]" />
              <h2 className="font-headline text-base text-[#ffc665] font-bold uppercase">
                03 / ADVERSARIAL AI PIPELINE
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
              <div className="bg-[#0c0e12] border border-[#282a2e] p-3.5 rounded-lg flex flex-col gap-2">
                <span className="text-[#10e7d2] font-bold">1. BFS NAVIGATION</span>
                <p className="font-sans text-xs text-[#d4c4b0] leading-relaxed">
                  Computes unweighted shortest paths and topological geodesic distances around pillars and obstacles. Adjacent characters equal distance 1.
                </p>
              </div>

              <div className="bg-[#0c0e12] border border-[#ffb3af]/40 rounded-lg p-3.5 flex flex-col gap-2">
                <span className="text-[#ffb3af] font-bold">2. MINIMAX (DIST ≤ 3)</span>
                <p className="font-sans text-xs text-[#d4c4b0] leading-relaxed">
                  Alternating adversarial search with alpha-beta pruning, move ordering, and iterative deepening (Depths 2, 4, 6) for close-quarters combat.
                </p>
              </div>

              <div className="bg-[#0c0e12] border border-[#ffc665]/40 rounded-lg p-3.5 flex flex-col gap-2">
                <span className="text-[#ffc665] font-bold">3. MCTS (DIST &gt; 3)</span>
                <p className="font-sans text-xs text-[#d4c4b0] leading-relaxed">
                  Monte Carlo Tree Search with UCT selection, adversarial reward orientation, and BFS-guided heuristic rollouts (100, 500, 2000 iterations).
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Interactive Widgets & Reference (4 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          {/* Combat Damage Calculator Widget */}
          <div className="rounded-xl bg-[#1a1c20] border border-[#ffc665]/40 p-5 shadow-xl flex flex-col gap-4 font-mono text-xs">
            <div className="flex items-center gap-2 pb-2 border-b border-[#282a2e]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ffc665]" />
              <h2 className="font-headline text-base text-[#ffc665] font-bold uppercase">
                COMBAT CALCULATOR
              </h2>
            </div>
            <p className="font-sans text-xs text-[#d4c4b0]/80">
              Formula: <code className="text-[#ffc665] bg-[#0c0e12] px-1.5 py-0.5 rounded">max(1, ATK - DEF)</code>
            </p>

            <div className="bg-[#0c0e12] border border-[#282a2e] rounded-lg p-3.5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-[#d4c4b0]">Hero Weapon Equipped (+15 ATK)</span>
                <input
                  type="checkbox"
                  checked={hasWeapon}
                  onChange={(e) => setHasWeapon(e.target.checked)}
                  className="w-4 h-4 accent-[#ffc665] cursor-pointer"
                />
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex justify-between">
                  <span className="text-[#d4c4b0]">Monster DEF</span>
                  <span className="text-[#10e7d2] font-bold">{monsterDef} DEF</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={25}
                  value={monsterDef}
                  onChange={(e) => setMonsterDef(parseInt(e.target.value, 10))}
                  className="w-full accent-[#10e7d2] cursor-pointer"
                />
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex justify-between">
                  <span className="text-[#d4c4b0]">Monster Health Pool</span>
                  <span className="text-[#ffb3af] font-bold">{monsterHp} HP</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={120}
                  step={5}
                  value={monsterHp}
                  onChange={(e) => setMonsterHp(parseInt(e.target.value, 10))}
                  className="w-full accent-[#ffb3af] cursor-pointer"
                />
              </div>

              {/* Output Readout */}
              <div className="mt-2 p-3 bg-[#1e2024] border border-[#282a2e] rounded-lg flex flex-col gap-2">
                <div className="flex justify-between items-center">
                  <span className="text-[#9d8f7c]">DELIVERED DAMAGE:</span>
                  <span className="font-headline text-lg font-bold text-[#ffc665]">{deliveredDmg} DMG</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[#9d8f7c]">HITS TO SLAY:</span>
                  <span className="font-headline text-lg font-bold text-[#10e7d2]">{hitsToKill} HITS</span>
                </div>
              </div>
            </div>
          </div>

          {/* Controls & Hotkeys Table */}
          <div className="rounded-xl bg-[#1a1c20] border border-[#282a2e] p-5 shadow-xl flex flex-col gap-3 font-mono text-xs">
            <div className="flex items-center gap-2 pb-2 border-b border-[#282a2e]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10e7d2]" />
              <h2 className="font-headline text-base text-[#e2e2e8] font-bold uppercase">
                KEYBOARD SHORTCUTS
              </h2>
            </div>
            <div className="flex flex-col gap-1.5">
              {[
                { label: 'Pause / Resume Simulation', key: 'SPACE' },
                { label: 'Step 1 Action (While Paused)', key: 'N' },
                { label: 'Reset / Restart Match', key: 'R' },
                { label: 'Toggle BFS Path Overlay', key: 'P' },
                { label: 'Toggle AI Diagnostics', key: 'D' },
              ].map((item, idx) => (
                <div key={idx} className="flex items-center justify-between p-2 bg-[#0c0e12] border border-[#282a2e] rounded">
                  <span className="text-[#d4c4b0] text-[11px]">{item.label}</span>
                  <kbd className="px-2 py-0.5 rounded bg-[#1e2024] border border-[#282a2e] text-[#ffc665] font-bold">
                    {item.key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
