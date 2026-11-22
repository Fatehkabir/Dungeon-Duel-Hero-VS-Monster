/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { soundManager } from '../game/sound';

export type ScreenTab =
  | 'main-menu'
  | 'match-setup'
  | 'live-match'
  | 'results-and-telemetry'
  | 'code-and-architecture'
  | 'help-and-rules';

interface HeaderProps {
  currentTab: ScreenTab;
  onSelectTab: (tab: ScreenTab) => void;
  isSimulating: boolean;
  onOpenSettings: () => void;
  onExport: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  onSelectTab,
  isSimulating,
  onOpenSettings,
  isMuted,
  onToggleMute,
}) => {
  return (
    <header className="fixed top-0 left-0 w-full z-50 bg-[#0c0e12]/95 backdrop-blur-xl border-b border-[#282a2e]/60 shadow-[0_4px_24px_rgba(0,0,0,0.6)]">
      <div className="h-16 w-full px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Brand Lockup */}
        <div className="flex items-center gap-3 shrink-0 cursor-pointer" onClick={() => onSelectTab('main-menu')}>
          <img
            src="/app-icon.jpg"
            alt="Dungeon Duel"
            className="w-9 h-9 rounded-lg object-cover border border-[#ffc665]/50 shadow-[0_0_12px_rgba(255,198,101,0.25)]"
          />
          <div className="flex flex-col">
            <span className="font-headline text-lg sm:text-xl tracking-wider text-[#ffc665] font-bold">
              DUNGEON DUEL
            </span>
            <span className="font-mono text-[9px] tracking-widest text-[#d4c4b0]/70 uppercase">
              HERO AI VS MONSTER AI
            </span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="hidden lg:flex items-center gap-1.5" aria-label="Main Navigation">
          {[
            { id: 'main-menu', label: 'MENU' },
            { id: 'match-setup', label: 'SETUP' },
            { id: 'live-match', label: 'ARENA' },
            { id: 'help-and-rules', label: 'RULES' },
          ].map((tab) => {
            const isActive = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id as ScreenTab)}
                className={`px-3 py-1.5 rounded text-xs font-mono tracking-wider uppercase transition-all duration-150 cursor-pointer ${
                  isActive
                    ? 'bg-[#ffc665] text-[#281900] font-bold shadow-[0_0_12px_rgba(255,198,101,0.3)]'
                    : 'text-[#d4c4b0]/80 hover:text-[#e2e2e8] hover:bg-[#282a2e]/60'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Action cluster */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-1.5 bg-[#1a1c20] border border-[#282a2e] px-2.5 py-1 rounded">
            <span
              className={`w-2 h-2 rounded-full ${
                isSimulating ? 'bg-[#ffc665] animate-ping' : 'bg-[#10e7d2]'
              }`}
            />
            <span className="font-mono text-[10px] text-[#e2e2e8] uppercase tracking-wider font-semibold">
              {isSimulating ? 'IN MATCH' : 'READY'}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            className="w-8 h-8 rounded bg-[#1e2024] border border-[#282a2e] flex items-center justify-center text-[#d4c4b0] hover:bg-[#282a2e] hover:text-[#ffc665] transition-colors cursor-pointer"
            title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
          >
            <span className="material-symbols-outlined text-[18px]">
              {isMuted ? 'volume_off' : 'volume_up'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="w-8 h-8 rounded bg-[#1e2024] border border-[#282a2e] flex items-center justify-center text-[#d4c4b0] hover:bg-[#282a2e] hover:text-[#ffc665] transition-colors cursor-pointer"
            title="System Configuration"
          >
            <span className="material-symbols-outlined text-[18px]">tune</span>
          </button>
        </div>
      </div>
    </header>
  );
};
