/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface FooterProps {
  currentAlgorithm: 'MINIMAX' | 'MCTS';
  tacticalDistance: number;
  actionsTaken: number;
  actionLimit: number;
}

export const Footer: React.FC<FooterProps> = ({
  currentAlgorithm,
  tacticalDistance,
  actionsTaken,
  actionLimit,
}) => {
  return (
    <footer className="fixed bottom-0 left-0 w-full z-40 bg-[#0c0e12]/95 backdrop-blur-md border-t border-[#282a2e]/60 shadow-[0_-2px_12px_rgba(0,0,0,0.5)]">
      <div className="h-10 w-full px-4 sm:px-6 flex items-center justify-between gap-4 font-mono text-[11px] text-[#d4c4b0]/80">
        <span>
          Turn <strong className="text-[#e2e2e8]">{actionsTaken}</strong> / {actionLimit}
        </span>
        <span>
          {Number.isFinite(tacticalDistance) ? `${tacticalDistance} tiles apart` : 'Paths blocked'}
          <span className="text-[#504535] mx-2">·</span>
          <span className="text-[#e2e2e8]">{currentAlgorithm === 'MINIMAX' ? 'Closing in' : 'Searching'}</span>
        </span>
      </div>
    </footer>
  );
};
