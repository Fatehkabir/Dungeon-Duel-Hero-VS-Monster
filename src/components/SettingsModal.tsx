/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  isMuted,
  onToggleMute,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#1a1c20] border border-[#ffc665]/40 w-full max-w-xl rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col font-mono text-xs">
        {/* Modal Header */}
        <div className="bg-[#1e2024] p-4 border-b border-[#282a2e] flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#ffc665]">
            <span className="material-symbols-outlined text-[20px]">tune</span>
            <span className="font-headline text-base tracking-wider font-bold">SETTINGS</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded bg-[#282a2e] hover:bg-[#333539] flex items-center justify-center text-[#d4c4b0] hover:text-[#e2e2e8] transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <span className="font-headline text-sm text-[#e2e2e8] font-bold">Sound</span>
              <span className="font-body text-xs text-[#d4c4b0]/70">Steps, attacks, and potions</span>
            </div>
            <button
              type="button"
              onClick={onToggleMute}
              className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer ${
                isMuted
                  ? 'bg-[#a4001b]/20 border-[#a4001b] text-[#ffb3af]'
                  : 'bg-[#10e7d2]/20 border-[#10e7d2] text-[#10e7d2]'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">
                {isMuted ? 'volume_off' : 'volume_up'}
              </span>
              {isMuted ? 'MUTED' : 'ENABLED'}
            </button>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="bg-[#1e2024] p-4 border-t border-[#282a2e] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 bg-[#ffc665] hover:bg-[#fabc4d] text-[#281900] rounded-lg font-headline text-xs font-bold uppercase transition-colors cursor-pointer"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
};
