/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Header, ScreenTab } from './components/Header';
import { Footer } from './components/Footer';
import { MainMenu } from './components/MainMenu';
import { MatchSetup } from './components/MatchSetup';
import { LiveMatch } from './components/LiveMatch';
import { ResultsModal } from './components/ResultsModal';
import { HelpAndRules } from './components/HelpAndRules';
import { CodeArchitecture } from './components/CodeArchitecture';
import { SettingsModal } from './components/SettingsModal';
import { Difficulty, GameState, MapDefinition } from './game/models';
import { generateProceduralMap, MAP_BALANCED_CRYPT, PRESET_MAPS } from './game/maps';
import { soundManager } from './game/sound';
import { getTacticalDistance } from './game/bfs';

export default function App() {
  const [currentTab, setCurrentTab] = useState<ScreenTab>('main-menu');
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Match Configuration State
  const [heroDifficulty, setHeroDifficulty] = useState<Difficulty>('medium');
  const [monsterDifficulty, setMonsterDifficulty] = useState<Difficulty>('medium');
  const [currentMapId, setCurrentMapId] = useState<string>('balanced_crypt');
  const [customSeed, setCustomSeed] = useState<string>('0x9F41C');
  const [actionLimit, setActionLimit] = useState<number>(300);
  const [matchSpeed, setMatchSpeed] = useState<number>(2);
  const [deadlineMs, setDeadlineMs] = useState<number | undefined>(250);
  const [matchInstance, setMatchInstance] = useState<number>(0);

  // Active Game State
  const [activeGameState, setActiveGameState] = useState<GameState>(() => {
    const mapDef = MAP_BALANCED_CRYPT;
    return {
      mapId: mapDef.id,
      width: mapDef.width,
      height: mapDef.height,
      tiles: mapDef.tiles.map((r) => [...r]),
      items: mapDef.items.map((i) => ({ type: i.type, pos: { ...i.pos } })),
      hero: {
        actor: 'HERO',
        hp: 100,
        maxHp: 100,
        baseAttack: 10,
        defense: 2,
        pos: { ...mapDef.heroSpawn },
      },
      monster: {
        actor: 'MONSTER',
        hp: 120,
        maxHp: 120,
        baseAttack: 15,
        defense: 5,
        pos: { ...mapDef.monsterSpawn },
      },
      inventory: {
        hasWeapon: false,
        potions: 0,
        keys: 0,
        hasTreasure: false,
      },
      activeActor: 'HERO',
      actionsTaken: 0,
      actionLimit: 300,
      outcome: null,
      history: [],
    };
  });

  const [finalState, setFinalState] = useState<GameState | null>(null);

  // Check for ?autostart=1 query param (Ultra Mode testability requirement)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setCurrentTab('live-match');
    }
  }, []);

  // Helper to build initial game state from map definition
  const initializeGameState = (
    mapDef: MapDefinition,
    limit: number
  ): GameState => {
    return {
      mapId: mapDef.id,
      width: mapDef.width,
      height: mapDef.height,
      tiles: mapDef.tiles.map((r) => [...r]),
      items: mapDef.items.map((i) => ({ type: i.type, pos: { ...i.pos } })),
      hero: {
        actor: 'HERO',
        hp: 100,
        maxHp: 100,
        baseAttack: 10,
        defense: 2,
        pos: { ...mapDef.heroSpawn },
      },
      monster: {
        actor: 'MONSTER',
        hp: 120,
        maxHp: 120,
        baseAttack: 15,
        defense: 5,
        pos: { ...mapDef.monsterSpawn },
      },
      inventory: {
        hasWeapon: false,
        potions: 0,
        keys: 0,
        hasTreasure: false,
      },
      activeActor: 'HERO',
      actionsTaken: 0,
      actionLimit: limit,
      outcome: null,
      history: [],
    };
  };

  const startMatch = (config: {
    heroDifficulty: Difficulty;
    monsterDifficulty: Difficulty;
    mapId: string;
    customSeed: string;
    actionLimit: number;
    speed: number;
    deadlineMs?: number;
  }) => {
    setHeroDifficulty(config.heroDifficulty);
    setMonsterDifficulty(config.monsterDifficulty);
    setCurrentMapId(config.mapId);
    setCustomSeed(config.customSeed);
    setActionLimit(config.actionLimit);
    setMatchSpeed(config.speed);
    setDeadlineMs(config.deadlineMs);

    let mapDef = PRESET_MAPS[config.mapId] || MAP_BALANCED_CRYPT;
    if (config.mapId === 'procedural') {
      mapDef = generateProceduralMap(config.customSeed);
    }

    const newState = initializeGameState(mapDef, config.actionLimit);
    setActiveGameState(newState);
    setFinalState(null);
    setMatchInstance((n) => n + 1);
    setCurrentTab('live-match');
  };

  const handleMatchComplete = (state: GameState) => {
    setActiveGameState(state);
    setFinalState(state);
    setCurrentTab('results-and-telemetry');
  };

  const handleLiveState = (state: GameState) => {
    setActiveGameState(state);
  };

  const handleRestart = () => {
    let mapDef = PRESET_MAPS[currentMapId] || MAP_BALANCED_CRYPT;
    if (currentMapId === 'procedural') {
      mapDef = generateProceduralMap(customSeed);
    }
    const newState = initializeGameState(mapDef, actionLimit);
    setActiveGameState(newState);
    setFinalState(null);
    setMatchInstance((n) => n + 1);
    setCurrentTab('live-match');
  };

  const toggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    soundManager.setMuted(nextMuted);
  };

  const exportJsonLog = () => {
    const targetState = finalState || activeGameState;
    const jsonStr = JSON.stringify(targetState, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dungeon_duel_match_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportTxtLog = () => {
    const targetState = finalState || activeGameState;
    const lines = [
      '========================================',
      'DUNGEON DUEL: MATCH ACTION LOG',
      `MAP: ${targetState.mapId} | TURNS: ${targetState.actionsTaken}`,
      '========================================',
      '',
    ];
    targetState.history.forEach((h) => {
      lines.push(`[${h.actionIndex.toString().padStart(3, '0')}] ${h.actor}: ${h.description}`);
    });
    lines.push('');
    lines.push(`RESOLUTION: ${targetState.outcome?.reason || 'IN PROGRESS'}`);
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dungeon_duel_log_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tacticalDistance = getTacticalDistance(activeGameState);

  return (
    <div className="min-h-screen bg-[#111317] text-[#e2e2e8] flex flex-col font-body">
      {/* Global Header */}
      <Header
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        isSimulating={currentTab === 'live-match' && activeGameState.outcome === null}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onExport={exportJsonLog}
        isMuted={isMuted}
        onToggleMute={toggleMute}
      />

      {/* Screen Viewport Router */}
      <main className="flex-1 w-full pt-16 pb-24">
        {currentTab === 'main-menu' && (
          <MainMenu
            onSelectTab={setCurrentTab}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onStartDefaultMatch={() =>
              startMatch({
                heroDifficulty,
                monsterDifficulty,
                mapId: currentMapId,
                customSeed,
                actionLimit,
                speed: matchSpeed,
                deadlineMs,
              })
            }
          />
        )}

        {currentTab === 'match-setup' && (
          <MatchSetup
            onStartMatch={startMatch}
            onBack={() => setCurrentTab('main-menu')}
            onRunHeadlessBenchmark={() => setCurrentTab('code-and-architecture')}
          />
        )}

        {currentTab === 'live-match' && (
          <LiveMatch
            key={`match-${matchInstance}`}
            initialState={activeGameState}
            heroDifficulty={heroDifficulty}
            monsterDifficulty={monsterDifficulty}
            thinkingDeadlineMs={deadlineMs}
            initialSpeed={matchSpeed}
            onMatchComplete={handleMatchComplete}
            onStateChange={handleLiveState}
            onRestart={handleRestart}
            onConfigure={() => setCurrentTab('match-setup')}
          />
        )}

        {currentTab === 'results-and-telemetry' && (
          <ResultsModal
            finalState={finalState || activeGameState}
            onRematch={handleRestart}
            onConfigure={() => setCurrentTab('match-setup')}
            onExportJson={exportJsonLog}
            onExportTxt={exportTxtLog}
          />
        )}

        {currentTab === 'help-and-rules' && <HelpAndRules />}

        {currentTab === 'code-and-architecture' && <CodeArchitecture />}
      </main>

      {/* System Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        isMuted={isMuted}
        onToggleMute={toggleMute}
      />

      {currentTab === 'live-match' && (
        <Footer
          currentAlgorithm={tacticalDistance <= 3 ? 'MINIMAX' : 'MCTS'}
          tacticalDistance={tacticalDistance}
          actionsTaken={activeGameState.actionsTaken}
          actionLimit={activeGameState.actionLimit}
        />
      )}
    </div>
  );
}
