/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export const WallTileSvg: React.FC<{ x: number; y: number }> = ({ x, y }) => {
  // Deterministic variation based on cell coordinate
  const variant = (x * 7 + y * 13) % 4;

  return (
    <svg viewBox="0 0 64 64" className="w-full h-full select-none" preserveAspectRatio="none">
      <defs>
        <linearGradient id={`wall-grad-${x}-${y}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#3c3f47" />
          <stop offset="40%" stopColor="#282a30" />
          <stop offset="100%" stopColor="#181a1e" />
        </linearGradient>
        <linearGradient id={`wall-stone-${x}-${y}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4a4d56" />
          <stop offset="100%" stopColor="#23252a" />
        </linearGradient>
      </defs>

      {/* Base wall block with top bevel highlight */}
      <rect x="0" y="0" width="64" height="64" fill={`url(#wall-grad-${x}-${y})`} />
      <rect x="1" y="1" width="62" height="3" fill="#585c67" opacity="0.6" />
      <rect x="1" y="60" width="62" height="3" fill="#0d0e11" opacity="0.8" />

      {/* Detailed masonry pattern */}
      {variant === 0 && (
        <g stroke="#141518" strokeWidth="1.5" strokeLinecap="round">
          {/* Row 1 */}
          <rect x="2" y="3" width="28" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <rect x="32" y="3" width="30" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          {/* Row 2 */}
          <rect x="2" y="23" width="18" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <rect x="22" y="23" width="26" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <rect x="50" y="23" width="12" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          {/* Row 3 */}
          <rect x="2" y="43" width="32" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <rect x="36" y="43" width="26" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          {/* Stone cracks */}
          <path d="M 12 8 L 16 12 L 14 16" stroke="#1f2126" strokeWidth="1" fill="none" opacity="0.7" />
          <path d="M 40 48 L 45 52 L 48 50" stroke="#1f2126" strokeWidth="1" fill="none" opacity="0.7" />
        </g>
      )}

      {variant === 1 && (
        <g stroke="#141518" strokeWidth="1.5" strokeLinecap="round">
          <rect x="2" y="3" width="20" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <rect x="24" y="3" width="38" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <rect x="2" y="23" width="30" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <rect x="34" y="23" width="28" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <rect x="2" y="43" width="24" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <rect x="28" y="43" width="34" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <path d="M 38 28 L 42 34 L 46 32" stroke="#1f2126" strokeWidth="1" fill="none" opacity="0.6" />
        </g>
      )}

      {variant === 2 && (
        <g stroke="#141518" strokeWidth="1.5" strokeLinecap="round">
          <rect x="2" y="3" width="36" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <rect x="40" y="3" width="22" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <rect x="2" y="23" width="24" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <rect x="28" y="23" width="34" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <rect x="2" y="43" width="30" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <rect x="34" y="43" width="28" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          {/* Subtle moss patch */}
          <circle cx="50" cy="12" r="3" fill="#2d422a" opacity="0.6" />
          <circle cx="53" cy="14" r="2.5" fill="#395235" opacity="0.5" />
        </g>
      )}

      {variant === 3 && (
        <g stroke="#141518" strokeWidth="1.5" strokeLinecap="round">
          <rect x="2" y="3" width="30" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <rect x="34" y="3" width="28" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <rect x="2" y="23" width="34" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <rect x="38" y="23" width="24" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <rect x="2" y="43" width="22" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <rect x="26" y="43" width="36" height="18" fill={`url(#wall-stone-${x}-${y})`} rx="1" />
          <path d="M 10 48 L 15 54 L 12 58" stroke="#1f2126" strokeWidth="1" fill="none" opacity="0.6" />
        </g>
      )}

      {/* Outer block shadow */}
      <rect x="0" y="0" width="64" height="64" fill="none" stroke="#111215" strokeWidth="2" />
    </svg>
  );
};

export const FloorTileSvg: React.FC<{ x: number; y: number }> = ({ x, y }) => {
  const variant = (x * 11 + y * 19) % 3;

  return (
    <svg viewBox="0 0 64 64" className="w-full h-full select-none" preserveAspectRatio="none">
      <defs>
        <radialGradient id={`floor-grad-${x}-${y}`} cx="50%" cy="50%" r="70%">
          <stop offset="0%" stopColor="#1f2228" />
          <stop offset="100%" stopColor="#131519" />
        </radialGradient>
      </defs>

      {/* Flagstone background */}
      <rect x="0" y="0" width="64" height="64" fill={`url(#floor-grad-${x}-${y})`} />

      {/* Flagstone seams and stone tiles */}
      <g stroke="#0f1013" strokeWidth="1.2" opacity="0.65">
        <line x1="0" y1="32" x2="64" y2="32" />
        <line x1="32" y1="0" x2="32" y2="32" />
        <line x1="48" y1="32" x2="48" y2="64" />
        <line x1="16" y1="32" x2="16" y2="64" />
      </g>

      {/* Subtle stone highlights */}
      <rect x="1" y="1" width="30" height="30" fill="none" stroke="#2c3038" strokeWidth="0.8" opacity="0.4" />
      <rect x="33" y="1" width="30" height="30" fill="none" stroke="#2c3038" strokeWidth="0.8" opacity="0.4" />

      {/* Stone cracks or floor texture */}
      {variant === 0 && (
        <path d="M 8 10 L 14 14 L 12 18" stroke="#2a2e37" strokeWidth="0.8" fill="none" opacity="0.4" />
      )}
      {variant === 1 && (
        <path d="M 40 44 L 46 48 L 50 46" stroke="#2a2e37" strokeWidth="0.8" fill="none" opacity="0.4" />
      )}
    </svg>
  );
};

export const LockedDoorSvg: React.FC = () => {
  return (
    <svg viewBox="0 0 64 64" className="w-full h-full select-none">
      <defs>
        <linearGradient id="door-arch-grad" x1="0" y1="0" x2="0" y2="100%">
          <stop offset="0%" stopColor="#3d281a" />
          <stop offset="100%" stopColor="#1c1109" />
        </linearGradient>
        <linearGradient id="iron-stud" x1="0" y1="0" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#555861" />
          <stop offset="100%" stopColor="#25272c" />
        </linearGradient>
      </defs>

      {/* Stone Frame */}
      <rect x="4" y="4" width="56" height="56" rx="4" fill="#1b1c21" stroke="#373942" strokeWidth="2" />
      
      {/* Heavy Oak Wood Planks */}
      <path
        d="M 10 18 Q 32 8 54 18 L 54 58 L 10 58 Z"
        fill="url(#door-arch-grad)"
        stroke="#5a3d28"
        strokeWidth="1.5"
      />
      {/* Wood plank vertical lines */}
      <line x1="21" y1="16" x2="21" y2="58" stroke="#28170c" strokeWidth="1.5" />
      <line x1="32" y1="14" x2="32" y2="58" stroke="#28170c" strokeWidth="1.5" />
      <line x1="43" y1="16" x2="43" y2="58" stroke="#28170c" strokeWidth="1.5" />

      {/* Horizontal Iron Bands with Rivets */}
      <rect x="8" y="24" width="48" height="5" fill="url(#iron-stud)" stroke="#1a1b1f" strokeWidth="1" />
      <rect x="8" y="46" width="48" height="5" fill="url(#iron-stud)" stroke="#1a1b1f" strokeWidth="1" />
      {/* Rivets */}
      <circle cx="15" cy="26.5" r="1.5" fill="#888c96" />
      <circle cx="49" cy="26.5" r="1.5" fill="#888c96" />
      <circle cx="15" cy="48.5" r="1.5" fill="#888c96" />
      <circle cx="49" cy="48.5" r="1.5" fill="#888c96" />

      {/* Heavy Brass Padlock & Chains */}
      <g filter="drop-shadow(0px 2px 4px rgba(0,0,0,0.8))">
        {/* Shackle */}
        <path d="M 27 34 A 5 5 0 0 1 37 34 L 37 36 L 27 36 Z" fill="none" stroke="#e5a93c" strokeWidth="2.5" />
        {/* Lock Body */}
        <rect x="25" y="35" width="14" height="12" rx="2" fill="#c48a28" stroke="#ffe082" strokeWidth="1" />
        {/* Keyhole */}
        <circle cx="32" cy="39" r="1.5" fill="#281900" />
        <rect x="31.2" y="39" width="1.6" height="4" fill="#281900" />
      </g>
    </svg>
  );
};

export const OpenDoorSvg: React.FC = () => {
  return (
    <svg viewBox="0 0 64 64" className="w-full h-full select-none">
      {/* Stone Frame with open passage */}
      <rect x="4" y="4" width="56" height="56" rx="4" fill="#08090b" stroke="#10e7d2" strokeWidth="1.5" strokeOpacity="0.6" />
      
      {/* Open wooden door swung outward */}
      <path
        d="M 10 18 Q 18 14 26 16 L 26 58 L 10 58 Z"
        fill="#2a1a10"
        stroke="#4a301f"
        strokeWidth="1.5"
      />
      {/* Iron band */}
      <line x1="10" y1="28" x2="26" y2="28" stroke="#444850" strokeWidth="2" />
      <line x1="10" y1="46" x2="26" y2="46" stroke="#444850" strokeWidth="2" />

      {/* Passage glow indicator */}
      <path
        d="M 28 20 Q 40 16 52 20 L 52 58 L 28 58 Z"
        fill="#10e7d2"
        fillOpacity="0.12"
      />
      <circle cx="40" cy="40" r="8" fill="#10e7d2" fillOpacity="0.25" filter="blur(4px)" />
    </svg>
  );
};

export const ExitStairsSvg: React.FC = () => {
  return (
    <svg viewBox="0 0 64 64" className="w-full h-full select-none" filter="drop-shadow(0 0 10px rgba(16,231,210,0.75))">
      <defs>
        {/* Portal Gateway Celestial Glow */}
        <radialGradient id="portal-core" cx="50%" cy="45%" r="50%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="25%" stopColor="#a7f3d0" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#06b6d4" stopOpacity="0.85" />
          <stop offset="85%" stopColor="#0f172a" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#020617" stopOpacity="1" />
        </radialGradient>
        {/* Ancient Stone Gradient */}
        <linearGradient id="portal-stone" x1="0" y1="0" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="50%" stopColor="#334155" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
      </defs>

      {/* Stone Foundation Base */}
      <rect x="2" y="52" width="60" height="10" rx="2" fill="#1e293b" stroke="#475569" strokeWidth="1.2" />
      <line x1="2" y1="56" x2="62" y2="56" stroke="#0f172a" strokeWidth="1" />

      {/* Left Carved Stone Pillar */}
      <rect x="4" y="16" width="12" height="38" rx="2" fill="url(#portal-stone)" stroke="#64748b" strokeWidth="1.2" />
      {/* Pillar base & capital */}
      <rect x="2" y="14" width="16" height="5" rx="1" fill="#475569" stroke="#94a3b8" strokeWidth="0.8" />
      <rect x="2" y="48" width="16" height="5" rx="1" fill="#475569" stroke="#94a3b8" strokeWidth="0.8" />
      {/* Glowing Left Pillar Ancient Runes */}
      <path d="M 10 22 L 10 30 M 7 24 L 13 28 M 7 28 L 13 24" stroke="#22d3ee" strokeWidth="1.2" strokeLinecap="round" filter="drop-shadow(0 0 2px #22d3ee)" />
      <circle cx="10" cy="36" r="2" fill="#38bdf8" filter="drop-shadow(0 0 2px #38bdf8)" />
      <path d="M 8 42 L 12 42 M 10 40 L 10 46" stroke="#22d3ee" strokeWidth="1.2" strokeLinecap="round" />

      {/* Right Carved Stone Pillar */}
      <rect x="48" y="16" width="12" height="38" rx="2" fill="url(#portal-stone)" stroke="#64748b" strokeWidth="1.2" />
      {/* Pillar base & capital */}
      <rect x="46" y="14" width="16" height="5" rx="1" fill="#475569" stroke="#94a3b8" strokeWidth="0.8" />
      <rect x="46" y="48" width="16" height="5" rx="1" fill="#475569" stroke="#94a3b8" strokeWidth="0.8" />
      {/* Glowing Right Pillar Ancient Runes */}
      <path d="M 54 22 L 54 30 M 51 24 L 57 28 M 51 28 L 57 24" stroke="#22d3ee" strokeWidth="1.2" strokeLinecap="round" filter="drop-shadow(0 0 2px #22d3ee)" />
      <circle cx="54" cy="36" r="2" fill="#38bdf8" filter="drop-shadow(0 0 2px #38bdf8)" />
      <path d="M 52 42 L 56 42 M 54 40 L 54 46" stroke="#22d3ee" strokeWidth="1.2" strokeLinecap="round" />

      {/* Grand Arch Frame */}
      <path
        d="M 14 18 C 14 3 50 3 50 18 L 48 20 C 48 8 16 8 16 20 Z"
        fill="url(#portal-stone)"
        stroke="#94a3b8"
        strokeWidth="1.2"
      />
      {/* Keystone at arch apex */}
      <polygon points="32,2 38,7 36,13 28,13 26,7" fill="#64748b" stroke="#f1f5f9" strokeWidth="1" />
      {/* Keystone glowing eye/gem */}
      <polygon points="32,5 35,8 32,11 29,8" fill="#a7f3d0" stroke="#34d399" strokeWidth="0.8" filter="drop-shadow(0 0 4px #10b981)" />

      {/* Inner Portal Chamber Opening (Arched Doorway) */}
      <path
        d="M 16 52 L 16 22 C 16 10 48 10 48 22 L 48 52 Z"
        fill="url(#portal-core)"
      />

      {/* Mystical Vortex Energy Waves */}
      <ellipse cx="32" cy="27" rx="11" ry="14" fill="none" stroke="#67e8f9" strokeWidth="1.2" strokeDasharray="3 2" opacity="0.85" />
      <ellipse cx="32" cy="27" rx="6" ry="8" fill="none" stroke="#ffffff" strokeWidth="1.5" opacity="0.9" filter="drop-shadow(0 0 3px #ffffff)" />

      {/* Ascending Steps to the Portal Light */}
      {/* Step 3 (Top Step into portal) */}
      <polygon points="22,44 42,44 40,48 24,48" fill="#334155" stroke="#94a3b8" strokeWidth="0.8" />
      <line x1="22" y1="44" x2="42" y2="44" stroke="#a7f3d0" strokeWidth="1.2" filter="drop-shadow(0 0 2px #34d399)" />
      {/* Step 2 */}
      <polygon points="19,48 45,48 43,53 21,53" fill="#1e293b" stroke="#64748b" strokeWidth="0.8" />
      <line x1="19" y1="48" x2="45" y2="48" stroke="#38bdf8" strokeWidth="1" />
      {/* Step 1 (Threshold) */}
      <polygon points="16,53 48,53 46,58 18,58" fill="#0f172a" stroke="#475569" strokeWidth="0.8" />
      <line x1="16" y1="53" x2="48" y2="53" stroke="#22d3ee" strokeWidth="1.2" />

      {/* Shimmering Portal Stars / Embers */}
      <circle cx="28" cy="22" r="1.2" fill="#ffffff" filter="drop-shadow(0 0 2px #ffffff)" />
      <circle cx="36" cy="19" r="1" fill="#a7f3d0" />
      <circle cx="25" cy="33" r="1.2" fill="#38bdf8" />
      <circle cx="38" cy="32" r="1.5" fill="#ffffff" filter="drop-shadow(0 0 2px #ffffff)" />
      <circle cx="32" cy="37" r="1" fill="#67e8f9" />

      {/* Radiant Upward Escape Arrow / Exit Beacon */}
      <g filter="drop-shadow(0 0 4px #38bdf8)">
        <path
          d="M 32 15 L 25 24 L 29 24 L 29 33 L 35 33 L 35 24 L 39 24 Z"
          fill="#00f5d4"
          stroke="#ffffff"
          strokeWidth="1"
          opacity="0.95"
        />
      </g>
    </svg>
  );
};

export const HeroSpriteSvg: React.FC<{ isTurn?: boolean; armed?: boolean; className?: string }> = ({
  isTurn,
  armed = false,
  className,
}) => {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`w-full h-full select-none ${isTurn ? 'animate-pulse' : ''} ${className || ''}`}
      filter="drop-shadow(0 0 10px rgba(251,191,36,0.8))"
    >
      <defs>
        {/* Divine Hero Aura */}
        <radialGradient id="hero-aura-v2" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fef08a" stopOpacity="0.7" />
          <stop offset="60%" stopColor="#f59e0b" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#d97706" stopOpacity="0" />
        </radialGradient>
        {/* Polished Steel Armor */}
        <linearGradient id="hero-steel-v2" x1="0" y1="0" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="35%" stopColor="#e2e8f0" />
          <stop offset="70%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        {/* Radiant Knight Gold */}
        <linearGradient id="hero-gold-v2" x1="0" y1="0" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="40%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        {/* Royal Azure Cloak */}
        <linearGradient id="hero-cloak-v2" x1="0" y1="0" x2="0" y2="100%">
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="60%" stopColor="#1d4ed8" />
          <stop offset="100%" stopColor="#172554" />
        </linearGradient>
      </defs>

      {/* Luminous background holy halo aura */}
      <circle cx="32" cy="32" r="30" fill="url(#hero-aura-v2)" />

      {/* Dynamic Royal Blue Cloak with Gold Embroidered Border */}
      <path
        d="M 18 24 L 10 56 L 24 58 L 32 50 L 40 58 L 54 56 L 46 24 Z"
        fill="url(#hero-cloak-v2)"
        stroke="#1e3a8a"
        strokeWidth="1.5"
      />
      {/* Cloak gold trim */}
      <path
        d="M 10 56 L 24 58 L 32 50 L 40 58 L 54 56"
        fill="none"
        stroke="url(#hero-gold-v2)"
        strokeWidth="2"
      />

      {/* Heavy Plated Armored Legs & Sabatons */}
      <rect x="22" y="44" width="8" height="15" rx="3" fill="url(#hero-steel-v2)" stroke="#1e293b" strokeWidth="1.5" />
      <rect x="34" y="44" width="8" height="15" rx="3" fill="url(#hero-steel-v2)" stroke="#1e293b" strokeWidth="1.5" />
      {/* Golden knee-cops */}
      <circle cx="26" cy="46" r="3" fill="url(#hero-gold-v2)" stroke="#78350f" strokeWidth="0.8" />
      <circle cx="38" cy="46" r="3" fill="url(#hero-gold-v2)" stroke="#78350f" strokeWidth="0.8" />

      {/* Polished Silver Curass / Breastplate */}
      <path
        d="M 21 22 L 43 22 L 40 46 L 24 46 Z"
        fill="url(#hero-steel-v2)"
        stroke="#1e293b"
        strokeWidth="1.8"
      />
      {/* Specular White Breastplate Highlight */}
      <path d="M 24 24 L 30 24 L 28 42 L 25 42 Z" fill="#ffffff" opacity="0.6" />
      {/* Golden Lion/Sun Crest on Torso */}
      <circle cx="32" cy="33" r="5" fill="url(#hero-gold-v2)" stroke="#78350f" strokeWidth="0.8" />
      <polygon points="32,26 34,31 30,31" fill="#fef08a" />
      <polygon points="32,40 34,35 30,35" fill="#fef08a" />
      <polygon points="25,33 30,31 30,35" fill="#fef08a" />
      <polygon points="39,33 34,31 34,35" fill="#fef08a" />

      {/* Massive Golden Shoulder Pauldrons */}
      <g>
        <circle cx="17" cy="24" r="6" fill="url(#hero-gold-v2)" stroke="#78350f" strokeWidth="1.5" />
        <circle cx="17" cy="24" r="3" fill="url(#hero-steel-v2)" />
        <line x1="12" y1="24" x2="22" y2="24" stroke="#ffffff" strokeWidth="1" />
      </g>
      <g>
        <circle cx="47" cy="24" r="6" fill="url(#hero-gold-v2)" stroke="#78350f" strokeWidth="1.5" />
        <circle cx="47" cy="24" r="3" fill="url(#hero-steel-v2)" />
        <line x1="42" y1="24" x2="52" y2="24" stroke="#ffffff" strokeWidth="1" />
      </g>

      {/* Knight's Greathelm */}
      <path
        d="M 23 18 C 23 7 41 7 41 18 L 40 25 L 24 25 Z"
        fill="url(#hero-steel-v2)"
        stroke="#0f172a"
        strokeWidth="1.8"
      />
      {/* Golden Crown / Crest Wings on Helm */}
      <path
        d="M 23 15 L 26 8 L 32 14 L 38 8 L 41 15 Z"
        fill="url(#hero-gold-v2)"
        stroke="#78350f"
        strokeWidth="1.2"
      />
      <circle cx="32" cy="9" r="2.5" fill="#ef4444" stroke="#fef08a" strokeWidth="0.8" />

      {/* Piercing Glowing Cyan Visor T-Slit */}
      <path
        d="M 26 19 L 38 19 M 32 19 L 32 24"
        stroke="#00f5d4"
        strokeWidth="2.5"
        strokeLinecap="round"
        filter="drop-shadow(0 0 5px #00f5d4)"
      />
      <line x1="28" y1="19" x2="36" y2="19" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" />

      {/* Left Hand: High-Detail Heater Shield */}
      <g transform="translate(6, 22)">
        {/* Shield Outer Gold Rim */}
        <path
          d="M 0 0 L 15 0 C 15 14 7 24 7 24 C 7 24 0 14 0 0 Z"
          fill="url(#hero-gold-v2)"
          stroke="#451a03"
          strokeWidth="1.5"
        />
        {/* Shield Inner Royal Azure Plate */}
        <path
          d="M 2 2 L 13 2 C 13 13 7 21 7 21 C 7 21 2 13 2 2 Z"
          fill="url(#hero-cloak-v2)"
        />
        {/* Golden Sun Emblem on Shield */}
        <circle cx="7" cy="8" r="3" fill="#fef08a" stroke="#d97706" strokeWidth="0.8" />
        <polygon points="7,3 8,6 6,6" fill="#ffffff" />
        <polygon points="7,13 8,10 6,10" fill="#ffffff" />
        <polygon points="2,8 5,7 5,9" fill="#ffffff" />
        <polygon points="12,8 9,7 9,9" fill="#ffffff" />
        {/* Shield Rivets */}
        <circle cx="2" cy="1" r="0.7" fill="#ffffff" />
        <circle cx="13" cy="1" r="0.7" fill="#ffffff" />
      </g>

      {/* Broadsword appears only after the hero picks the weapon up */}
      {armed && (
      <g transform="translate(45, 6)">
        {/* Luminous Blade */}
        <polygon
          points="6,-2 10,26 2,26"
          fill="#f8fafc"
          stroke="#38bdf8"
          strokeWidth="1.2"
          filter="drop-shadow(0 0 6px #38bdf8)"
        />
        {/* Center Fuller Runic Glow */}
        <line x1="6" y1="2" x2="6" y2="24" stroke="#00f5d4" strokeWidth="1.5" />
        <line x1="6" y1="2" x2="6" y2="24" stroke="#ffffff" strokeWidth="0.8" />
        {/* Golden Winged Crossguard */}
        <path d="M -1 26 L 13 26 L 11 29 L 1 29 Z" fill="url(#hero-gold-v2)" stroke="#78350f" strokeWidth="1" />
        {/* Ruby gem in crossguard center */}
        <circle cx="6" cy="27.5" r="1.5" fill="#ef4444" stroke="#ffffff" strokeWidth="0.5" />
        {/* Leather Grip */}
        <rect x="4.5" y="29" width="3" height="6" rx="0.5" fill="#5c2d16" stroke="#2e1509" strokeWidth="0.6" />
        {/* Golden Pommel */}
        <circle cx="6" cy="36.5" r="2.5" fill="url(#hero-gold-v2)" stroke="#78350f" strokeWidth="0.8" />
      </g>
      )}
    </svg>
  );
};

export const MonsterSpriteSvg: React.FC<{ isTurn?: boolean; className?: string }> = ({ isTurn, className }) => {
  return (
    <svg
      viewBox="0 0 415 511"
      className={`w-full h-full select-none ${isTurn ? 'animate-pulse' : ''} ${className || ''}`}
      role="img"
      aria-label="Winged gargoyle"
    >
      <image href="/monster.png" x="0" y="0" width="415" height="511" />
    </svg>
  );
};

export const PotionSpriteSvg: React.FC = () => {
  return (
    <svg viewBox="0 0 64 64" className="w-full h-full select-none" filter="drop-shadow(0 0 6px rgba(255,179,175,0.7))">
      <defs>
        <radialGradient id="potion-liquid" cx="40%" cy="60%" r="60%">
          <stop offset="0%" stopColor="#ff4d6d" />
          <stop offset="50%" stopColor="#c9184a" />
          <stop offset="100%" stopColor="#590d22" />
        </radialGradient>
        <linearGradient id="glass-spec" x1="0" y1="0" x2="100%" y2="0">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Glass Bottle Shadow */}
      <ellipse cx="32" cy="54" rx="14" ry="4" fill="#000000" opacity="0.6" />

      {/* Cork Stopper */}
      <polygon points="28,14 36,14 35,10 29,10" fill="#a47148" stroke="#5a3d28" strokeWidth="1" />
      <rect x="27" y="14" width="10" height="3" rx="1" fill="#784d2a" />

      {/* Bottle Neck */}
      <rect x="29" y="17" width="6" height="8" fill="#a8dadc" fillOpacity="0.3" stroke="#e0f2fe" strokeWidth="1" />

      {/* Flask Glass Body */}
      <path
        d="M 29 25 C 29 25 16 34 16 45 C 16 53 23 56 32 56 C 41 56 48 53 48 45 C 48 34 35 25 35 25 Z"
        fill="#1e293b"
        fillOpacity="0.4"
        stroke="#e2e8f0"
        strokeWidth="1.5"
      />

      {/* Glowing Crimson Liquid */}
      <path
        d="M 18 45 C 18 36 26 31 32 31 C 38 31 46 36 46 45 C 46 52 40 54 32 54 C 24 54 18 52 18 45 Z"
        fill="url(#potion-liquid)"
      />

      {/* Bubbles */}
      <circle cx="28" cy="42" r="2" fill="#ff758f" />
      <circle cx="34" cy="48" r="2.5" fill="#ff758f" />
      <circle cx="37" cy="38" r="1.5" fill="#ff758f" />

      {/* Glass Curved Specular Highlight */}
      <path
        d="M 21 42 C 21 35 25 32 28 30"
        stroke="#ffffff"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
        opacity="0.8"
      />
    </svg>
  );
};

export const WeaponSpriteSvg: React.FC = () => {
  return (
    <svg viewBox="0 0 64 64" className="w-full h-full select-none" filter="drop-shadow(0 0 8px rgba(255,198,101,0.8))">
      <defs>
        <linearGradient id="blade-steel" x1="0" y1="0" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="50%" stopColor="#c5ccd9" />
          <stop offset="100%" stopColor="#717a8a" />
        </linearGradient>
        <linearGradient id="hilt-gold" x1="0" y1="0" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffe082" />
          <stop offset="100%" stopColor="#b28704" />
        </linearGradient>
      </defs>

      {/* Stone Weapon Pedestal Base */}
      <ellipse cx="32" cy="52" rx="16" ry="5" fill="#14161a" stroke="#282a30" strokeWidth="1" />

      {/* Diagonally Placed Runic Broadsword */}
      <g transform="translate(32, 32) rotate(-45) translate(-32, -32)">
        {/* Double-Edged Blade */}
        <polygon points="32,4 37,38 27,38" fill="url(#blade-steel)" stroke="#49505f" strokeWidth="1" />
        
        {/* Glowing Cyan Runic Inscription */}
        <line x1="32" y1="10" x2="32" y2="36" stroke="#10e7d2" strokeWidth="1.5" filter="drop-shadow(0 0 3px #10e7d2)" />

        {/* Ornate Gold Crossguard */}
        <path d="M 20 38 Q 32 36 44 38 L 43 42 Q 32 40 21 42 Z" fill="url(#hilt-gold)" stroke="#684700" strokeWidth="1" />
        <circle cx="21" cy="40" r="1.5" fill="#10e7d2" />
        <circle cx="43" cy="40" r="1.5" fill="#10e7d2" />

        {/* Leather-Wrapped Hilt */}
        <rect x="30" y="42" width="4" height="12" rx="1" fill="#42250d" stroke="#231205" strokeWidth="1" />
        <line x1="30" y1="45" x2="34" y2="45" stroke="#a47148" strokeWidth="1" />
        <line x1="30" y1="48" x2="34" y2="48" stroke="#a47148" strokeWidth="1" />
        <line x1="30" y1="51" x2="34" y2="51" stroke="#a47148" strokeWidth="1" />

        {/* Gold Pommel with Ruby */}
        <circle cx="32" cy="56" r="3.5" fill="url(#hilt-gold)" stroke="#684700" strokeWidth="1" />
        <circle cx="32" cy="56" r="1.8" fill="#e63946" />
      </g>
    </svg>
  );
};

export const KeySpriteSvg: React.FC = () => {
  return (
    <svg viewBox="0 0 64 64" className="w-full h-full select-none" filter="drop-shadow(0 0 6px rgba(255,198,101,0.8))">
      <defs>
        <linearGradient id="key-brass" x1="0" y1="0" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff3b0" />
          <stop offset="50%" stopColor="#e5a93c" />
          <stop offset="100%" stopColor="#8c5800" />
        </linearGradient>
      </defs>

      {/* Diagonal Ornate Skeleton Key */}
      <g transform="translate(32, 32) rotate(45) translate(-32, -32)">
        {/* Bow (Handle with clover cutout) */}
        <circle cx="32" cy="18" r="9" fill="url(#key-brass)" stroke="#5e3a00" strokeWidth="1.5" />
        <circle cx="32" cy="18" r="4.5" fill="#14171d" />

        {/* Fluted Shaft */}
        <rect x="30" y="27" width="4" height="24" rx="1" fill="url(#key-brass)" stroke="#5e3a00" strokeWidth="1" />

        {/* Detailed Teeth & Wards */}
        <rect x="34" y="42" width="7" height="3" fill="url(#key-brass)" stroke="#5e3a00" strokeWidth="1" />
        <rect x="34" y="47" width="9" height="3" fill="url(#key-brass)" stroke="#5e3a00" strokeWidth="1" />
        <rect x="37" y="45" width="4" height="2" fill="url(#key-brass)" />

        {/* Shimmer Sparkle */}
        <circle cx="28" cy="14" r="1.5" fill="#ffffff" />
      </g>
    </svg>
  );
};

export const TreasureSpriteSvg: React.FC = () => {
  return (
    <svg viewBox="0 0 64 64" className="w-full h-full select-none" filter="drop-shadow(0 0 10px rgba(255,198,101,0.9))">
      <defs>
        <linearGradient id="chest-wood" x1="0" y1="0" x2="0" y2="100%">
          <stop offset="0%" stopColor="#633917" />
          <stop offset="100%" stopColor="#301908" />
        </linearGradient>
        <linearGradient id="chest-gold" x1="0" y1="0" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffe680" />
          <stop offset="50%" stopColor="#ffc665" />
          <stop offset="100%" stopColor="#996c00" />
        </linearGradient>
      </defs>

      {/* Shadow */}
      <ellipse cx="32" cy="54" rx="20" ry="5" fill="#050608" opacity="0.8" />

      {/* Chest Base Box */}
      <rect x="12" y="28" width="40" height="24" rx="3" fill="url(#chest-wood)" stroke="#1a0c04" strokeWidth="1.5" />

      {/* Overflowing Gold Coins & Gems */}
      <g>
        <circle cx="20" cy="26" r="3" fill="url(#chest-gold)" />
        <circle cx="24" cy="24" r="3" fill="url(#chest-gold)" />
        <circle cx="29" cy="25" r="3.5" fill="url(#chest-gold)" />
        <circle cx="35" cy="24" r="3" fill="url(#chest-gold)" />
        <circle cx="41" cy="26" r="3.5" fill="url(#chest-gold)" />
        {/* Gems */}
        <polygon points="26,22 29,20 32,23 29,25" fill="#e63946" stroke="#ffffff" strokeWidth="0.5" />
        <polygon points="34,21 37,19 40,22 37,24" fill="#10e7d2" stroke="#ffffff" strokeWidth="0.5" />
      </g>

      {/* Arched Chest Lid (Open Backwards slightly) */}
      <path
        d="M 10 26 Q 32 14 54 26 L 52 29 Q 32 17 12 29 Z"
        fill="url(#chest-wood)"
        stroke="#1a0c04"
        strokeWidth="1.5"
      />

      {/* Gold Brackets & Metal Straps */}
      <rect x="18" y="28" width="5" height="24" fill="url(#chest-gold)" stroke="#523900" strokeWidth="0.8" />
      <rect x="41" y="28" width="5" height="24" fill="url(#chest-gold)" stroke="#523900" strokeWidth="0.8" />

      {/* Center Dragon Emblem Keyplate */}
      <rect x="28" y="34" width="8" height="10" rx="2" fill="url(#chest-gold)" stroke="#523900" strokeWidth="1" />
      <circle cx="32" cy="38" r="1.5" fill="#1b0e04" />
      <rect x="31.2" y="38" width="1.6" height="4" fill="#1b0e04" />

      {/* Shimmer Star */}
      <path
        d="M 28 14 Q 30 14 30 12 Q 30 14 32 14 Q 30 14 30 16 Q 30 14 28 14 Z"
        fill="#ffffff"
        filter="drop-shadow(0 0 3px #ffffff)"
      />
    </svg>
  );
};

export const LockedDoorTile = LockedDoorSvg;
export const OpenDoorTile = OpenDoorSvg;
export const ExitStairsTile = ExitStairsSvg;
