/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ScreenTab } from './Header';
import { HeroSpriteSvg, MonsterSpriteSvg } from './DungeonSprites';

interface MainMenuProps {
  onSelectTab: (tab: ScreenTab) => void;
  onOpenSettings: () => void;
  onStartDefaultMatch: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  onSelectTab,
  onOpenSettings,
  onStartDefaultMatch,
}) => {
  return (
    <div className="relative w-full overflow-hidden px-4 sm:px-8 py-8 md:py-12">
      {/* Ambient background glows */}
      <div className="absolute -top-32 left-1/4 w-96 h-96 rounded-full bg-[#ffc665]/10 blur-[130px] pointer-events-none" />
      <div className="absolute top-1/3 -right-24 w-80 h-80 rounded-full bg-[#a4001b]/20 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-10 left-10 w-96 h-96 rounded-full bg-[#10e7d2]/10 blur-[140px] pointer-events-none" />

      <div className="max-w-[1100px] mx-auto flex flex-col gap-8 relative z-10">
        {/* Hero Title Section */}
        <div className="relative flex flex-col items-center justify-center text-center py-6 sm:py-10">
          <img
            src="/app-icon.jpg"
            alt="Dungeon Duel app icon"
            className="w-40 h-40 sm:w-56 sm:h-56 rounded-[28px] object-cover border border-[#c4c8d0]/40 shadow-[0_18px_50px_rgba(0,0,0,0.55),0_0_32px_rgba(255,198,101,0.18)] mb-5"
          />
          <h1 className="font-headline text-4xl sm:text-6xl text-[#ffc665] font-black tracking-widest uppercase select-none drop-shadow-[0_8px_32px_rgba(255,198,101,0.25)]">
            DUNGEON DUEL
          </h1>
          <p className="font-body text-sm text-[#d4c4b0] max-w-md mt-3">
            A knight and a winged beast take turns in a locked dungeon. Find the sword, the key, and the relic before the monster catches you.
          </p>
        </div>

        {/* Core Interactive Zone: Split Bento Architecture */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Side: Action Control Monolith (5 cols) */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* Primary Engagement Button */}
            <button
              type="button"
              onClick={() => onSelectTab('match-setup')}
              className="group relative overflow-hidden p-6 rounded-xl bg-gradient-to-br from-[#e5a93c] via-[#ffc665] to-[#fabc4d] text-[#432c00] shadow-[0_12px_32px_rgba(229,169,60,0.25)] transition-all duration-200 hover:scale-[1.01] hover:shadow-[0_16px_48px_rgba(255,198,101,0.35)] flex items-center justify-between text-left cursor-pointer border border-[#ffdead]/40"
            >
              <div className="relative z-10 flex flex-col gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#5e4000] font-bold">
                  PRIMARY ENGAGEMENT
                </span>
                <span className="font-headline text-2xl font-black tracking-wider text-[#281900] flex items-center gap-2">
                  START NEW MATCH
                  <span className="material-symbols-outlined text-[24px] transition-transform duration-200 group-hover:translate-x-1">
                    play_arrow
                  </span>
                </span>
                <span className="font-body text-xs text-[#5e4000] max-w-sm">
                  Pick a dungeon, set the difficulty, and watch the duel
                </span>
              </div>
              <div className="w-14 h-14 rounded-lg bg-[#432c00]/10 flex items-center justify-center shrink-0 border border-[#432c00]/15">
                <span className="material-symbols-outlined text-[36px] text-[#432c00]">swords</span>
              </div>
              <div className="absolute -right-8 -bottom-8 w-32 h-32 bg-white/20 rounded-full blur-xl pointer-events-none group-hover:scale-150 transition-transform duration-300" />
            </button>

            {/* Navigation Options List */}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onSelectTab('help-and-rules')}
                className="group p-4 rounded-xl bg-[#1a1c20] hover:bg-[#282a2e] border border-[#282a2e] hover:border-[#ffc665]/40 transition-all duration-150 flex items-center justify-between shadow-md text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#1e2024] border border-[#282a2e] flex items-center justify-center text-[#ffc665] group-hover:bg-[#ffc665]/20 transition-colors">
                    <span className="material-symbols-outlined text-[22px]">menu_book</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-headline text-base text-[#e2e2e8] group-hover:text-[#ffc665] transition-colors font-bold">
                      RULES
                    </span>
                    <span className="font-body text-xs text-[#d4c4b0]/70">
                      How combat, keys, and the exit work
                    </span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-[#9d8f7c] group-hover:text-[#ffc665] transition-colors text-[20px]">
                  chevron_right
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                className="group p-4 rounded-xl bg-[#1a1c20] hover:bg-[#282a2e] border border-[#282a2e] transition-all duration-150 flex items-center justify-between shadow-md text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#1e2024] border border-[#282a2e] flex items-center justify-center text-[#d4c4b0] group-hover:text-[#ffc665] transition-colors">
                    <span className="material-symbols-outlined text-[22px]">tune</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-headline text-base text-[#e2e2e8] group-hover:text-[#ffc665] transition-colors font-bold">
                      SETTINGS
                    </span>
                    <span className="font-body text-xs text-[#d4c4b0]/70">
                      Sound and display
                    </span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-[#9d8f7c] text-[20px]">tune</span>
              </button>
            </div>

          </div>

          {/* Right Side: AI Duelist Dossier & Engine Highlights (7 cols) */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Hero Dossier Card */}
              <div className="relative overflow-hidden rounded-xl bg-[#1a1c20] border border-[#ffc665]/30 p-5 flex flex-col justify-between shadow-xl">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="font-headline text-sm font-bold text-[#ffc665]">HERO</span>
                  </div>

                  <div className="h-28 w-full rounded-lg bg-gradient-to-br from-[#1e293b] to-[#0c0e12] border border-[#282a2e] flex items-center justify-center">
                    <div className="w-24 h-24">
                      <HeroSpriteSvg armed={false} />
                    </div>
                  </div>

                  <p className="font-body text-xs text-[#d4c4b0]/80 leading-relaxed">
                    Starts with a shield and no sword. He has to find the weapon, then the key and the relic.
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#282a2e] font-mono text-xs text-[#e2e2e8]">
                  100 HP · 10 ATK · 25 with the sword · 2 DEF
                </div>
              </div>

              {/* Monster Dossier Card */}
              <div className="relative overflow-hidden rounded-xl bg-[#1a1c20] border border-[#7e22ce]/50 p-5 flex flex-col justify-between shadow-xl">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="font-headline text-sm font-bold text-[#d8b4fe]">MONSTER</span>
                  </div>

                  <div className="h-40 w-full rounded-lg bg-gradient-to-br from-[#3b0764] to-[#0c0e12] border border-[#6b21a8]/50 flex items-center justify-center">
                    <div className="h-36 w-36">
                      <MonsterSpriteSvg />
                    </div>
                  </div>

                  <p className="font-body text-xs text-[#d4c4b0]/80 leading-relaxed">
                    A purple winged hunter. It cannot pick up gear, so it closes in and claws.
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#282a2e] font-mono text-xs text-[#e9d5ff]">
                  120 HP · 15 ATK · 5 DEF
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};
