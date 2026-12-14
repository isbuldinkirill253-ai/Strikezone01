import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { BuyMenuModal } from './components/BuyMenuModal';
import { GameHUD } from './components/GameHUD';
import { LobbyScreen } from './components/LobbyScreen';
import { TouchControls } from './components/TouchControls';
import { CSGameEngine } from './game/CSGameEngine';
import { RadarRect } from './game/mapBuilder';
import { soundEngine } from './game/soundEngine';
import { HudSnapshot, MatchSettings } from './game/types';

export default function App() {
  const [inGame, setInGame] = useState(false);
  const [settings, setSettings] = useState<MatchSettings>({
    mode: 'defusal',
    team: 'CT',
    difficulty: 'medium',
    sensitivity: 1.2,
    soundEnabled: true,
  });

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CSGameEngine | null>(null);
  const [radarRects, setRadarRects] = useState<RadarRect[]>([]);
  const [hud, setHud] = useState<HudSnapshot | null>(null);

  const [buyOpen, setBuyOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [webglError, setWebglError] = useState(false);

  // Mount & dispose 3D engine when entering/leaving match
  useEffect(() => {
    if (!inGame || !canvasMountRef.current) return;

    setWebglError(false);
    const engine = new CSGameEngine(
      canvasMountRef.current,
      settings,
      (snapshot) => setHud(snapshot),
      () => setWebglError(true)
    );
    engineRef.current = engine;
    setRadarRects(engine.getRadarRects());

    return () => {
      engine.dispose();
      engineRef.current = null;
      setHud(null);
    };
    // Intentionally start/teardown only on inGame toggle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inGame]);

  // Keyboard shortcuts for Buy Menu (B) and Scoreboard (Tab) and Pause (Escape)
  useEffect(() => {
    if (!inGame) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyB') {
        setBuyOpen((prev) => {
          const next = !prev;
          engineRef.current?.setPaused(next || pauseOpen);
          return next;
        });
      } else if (e.code === 'Tab') {
        e.preventDefault();
        setScoreboardOpen(true);
      } else if (e.code === 'KeyP') {
        setPauseOpen((prev) => {
          const next = !prev;
          engineRef.current?.setPaused(next || buyOpen);
          return next;
        });
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        setScoreboardOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [inGame, buyOpen, pauseOpen]);

  const handleStartMatch = () => {
    soundEngine.unlock();
    setBuyOpen(false);
    setPauseOpen(false);
    setScoreboardOpen(false);
    setInGame(true);
  };

  const handleOpenBuy = () => {
    setBuyOpen(true);
    engineRef.current?.setPaused(true);
  };

  const handleCloseBuy = () => {
    setBuyOpen(false);
    engineRef.current?.setPaused(pauseOpen);
  };

  const handleOpenPause = () => {
    setPauseOpen(true);
    engineRef.current?.setPaused(true);
  };

  const handleClosePause = () => {
    setPauseOpen(false);
    engineRef.current?.setPaused(buyOpen);
  };

  const handleExitLobby = () => {
    setPauseOpen(false);
    setBuyOpen(false);
    setInGame(false);
  };

  if (!inGame) {
    return (
      <LobbyScreen
        settings={settings}
        onChangeSettings={(next) => {
          setSettings(next);
          soundEngine.enabled = next.soundEnabled;
        }}
        onStartMatch={handleStartMatch}
      />
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0d1117]">
      {/* Isolated WebGL Mount Container */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d1117] p-6 text-center">
          <div className="max-w-sm rounded-xl border border-slate-700 bg-[#161b22] p-6">
            <h2 className="font-display text-xl font-bold text-white">Контекст 3D потерян</h2>
            <p className="mt-2 text-sm text-slate-300">
              Перезапустите матч для восстановления графики.
            </p>
            <button
              type="button"
              onClick={handleExitLobby}
              className="mt-4 w-full rounded-lg bg-amber-500 py-2.5 text-sm font-bold text-slate-950"
            >
              Вернуться в меню
            </button>
          </div>
        </div>
      )}

      {hud && (
        <>
          <TouchControls engine={engineRef.current} hud={hud} />

          <GameHUD
            hud={hud}
            radarRects={radarRects}
            engine={engineRef.current}
            onOpenBuy={handleOpenBuy}
            onOpenPause={handleOpenPause}
            onToggleScoreboard={() => setScoreboardOpen((p) => !p)}
            showScoreboard={scoreboardOpen}
            onRestartMatch={() => engineRef.current?.restartMatch()}
            onExitLobby={handleExitLobby}
          />

          <BuyMenuModal
            open={buyOpen}
            onClose={handleCloseBuy}
            engine={engineRef.current}
            hud={hud}
          />
        </>
      )}

      {/* Pause & Settings Modal */}
      {pauseOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-700 bg-[#12171f] p-5 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="font-display text-2xl font-bold text-white">Пауза</h2>
              <button
                type="button"
                onClick={handleClosePause}
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                aria-label="Продолжить"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <div className="flex justify-between text-xs text-slate-400 mb-1">
                  <span>Чувствительность</span>
                  <span className="font-mono-num text-white">{settings.sensitivity.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.5}
                  step={0.1}
                  value={settings.sensitivity}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setSettings((s) => ({ ...s, sensitivity: val }));
                    engineRef.current?.setSensitivity(val);
                  }}
                  className="w-full accent-amber-500"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  const next = !settings.soundEnabled;
                  setSettings((s) => ({ ...s, soundEnabled: next }));
                  engineRef.current?.setSoundEnabled(next);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 py-2.5 text-sm font-semibold text-white min-h-[44px]"
              >
                {settings.soundEnabled ? (
                  <>
                    <Volume2 className="w-4 h-4 text-emerald-400" /> Звук включён
                  </>
                ) : (
                  <>
                    <VolumeX className="w-4 h-4 text-slate-400" /> Звук выключен
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleClosePause}
                className="w-full rounded-lg bg-amber-500 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 min-h-[44px]"
              >
                Продолжить игру
              </button>

              <button
                type="button"
                onClick={() => {
                  handleClosePause();
                  engineRef.current?.restartMatch();
                }}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 min-h-[44px]"
              >
                Перезапустить матч
              </button>

              <button
                type="button"
                onClick={handleExitLobby}
                className="w-full rounded-lg border border-red-900/60 bg-red-950/40 py-2.5 text-sm font-semibold text-red-300 hover:bg-red-900/50 min-h-[44px]"
              >
                Выйти в главное меню
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
