import React from 'react';
import { Bomb, Crosshair, Play, Shield, Smartphone, Swords, Volume2, VolumeX } from 'lucide-react';
import { BotDifficulty, GameMode, MatchSettings, Team } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface LobbyScreenProps {
  settings: MatchSettings;
  onChangeSettings: (next: MatchSettings) => void;
  onStartMatch: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  settings,
  onChangeSettings,
  onStartMatch,
}) => {
  const setMode = (mode: GameMode) => onChangeSettings({ ...settings, mode });
  const setTeam = (team: Team) => onChangeSettings({ ...settings, team });
  const setDifficulty = (difficulty: BotDifficulty) => onChangeSettings({ ...settings, difficulty });

  return (
    <div className="relative flex min-h-full w-full flex-col justify-between overflow-y-auto bg-[#0d1117] text-slate-100 p-4 sm:p-8">
      {/* Subtle tactical backdrop accent */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top_right,rgba(245,158,11,0.12),transparent_48%),radial-gradient(circle_at_bottom_left,rgba(56,189,248,0.1),transparent_45%)]" />

      <header className="relative z-10 mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500 text-slate-950">
            <Crosshair className="w-6 h-6" />
          </div>
          <span className="font-display text-2xl font-bold tracking-wider text-white whitespace-nowrap">
            STRIKEZONE GO
          </span>
        </div>

        <PWAInstallButton />
      </header>

      <main className="relative z-10 mx-auto my-6 grid w-full max-w-5xl grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Hero Column */}
        <section className="lg:col-span-6 space-y-5">
          <div>
            <p className="text-xs font-semibold tracking-wider text-amber-400">
              КАРТА: ПУСТЫННЫЙ СЕКТОР (DUST)
            </p>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold leading-tight text-white">
              Тактический 3D-шутер на телефон и ПК
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              Закладывайте и разминируйте бомбу C4 на точках A и B, закупайте AK-47, M4A1-S или AWP с оптикой и сражайтесь против тактических ботов с удобным управлением двумя большими пальцами.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="rounded-xl border border-slate-800 bg-[#161b22] p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Smartphone className="w-4 h-4 text-amber-400" />
                Для телефона (Android / iOS)
              </div>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                Джойстик движения слева, обзор и стрельба с наведением справа. Устанавливается на экран телефона как PWA-приложение.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#161b22] p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Crosshair className="w-4 h-4 text-sky-400" />
                Поддержка ПК
              </div>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                Клик по экрану захватывает мышь: WASD, Пробел, R, B (магазин), E (C4) и 1–5 для смены оружия.
              </p>
            </div>
          </div>
        </section>

        {/* Right Match Configurator Card */}
        <section className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#161b22] p-5 sm:p-6 space-y-5 shadow-xl">
          {/* Mode */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-2">
              Режим игры
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setMode('defusal')}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-3 text-sm font-semibold transition-colors min-h-[48px] ${
                  settings.mode === 'defusal'
                    ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                    : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Bomb className="w-4 h-4" />
                Закладка бомбы
              </button>
              <button
                type="button"
                onClick={() => setMode('deathmatch')}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-3 text-sm font-semibold transition-colors min-h-[48px] ${
                  settings.mode === 'deathmatch'
                    ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                    : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Swords className="w-4 h-4" />
                Бой насмерть
              </button>
            </div>
          </div>

          {/* Side */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-2">
              Команда
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setTeam('CT')}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-3 text-sm font-semibold transition-colors min-h-[48px] ${
                  settings.team === 'CT'
                    ? 'border-sky-400 bg-sky-500/15 text-sky-300'
                    : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Shield className="w-4 h-4" />
                Спецназ (CT)
              </button>
              <button
                type="button"
                onClick={() => setTeam('T')}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-3 text-sm font-semibold transition-colors min-h-[48px] ${
                  settings.team === 'T'
                    ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                    : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Bomb className="w-4 h-4" />
                Террористы (T)
              </button>
            </div>
          </div>

          {/* Difficulty */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-2">
              Сложность ботов
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['easy', 'Новичок'],
                  ['medium', 'Боец'],
                  ['hard', 'Элита'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setDifficulty(val)}
                  className={`rounded-lg border py-2.5 text-xs font-semibold transition-colors min-h-[44px] ${
                    settings.difficulty === val
                      ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                      : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Sensitivity & Audio */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-4">
            <div className="flex-1 min-w-[180px]">
              <div className="flex justify-between text-xs text-slate-400 mb-1">
                <span>Чувствительность обзора</span>
                <span className="font-mono-num text-white">{settings.sensitivity.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.5}
                step={0.1}
                value={settings.sensitivity}
                onChange={(e) =>
                  onChangeSettings({ ...settings, sensitivity: parseFloat(e.target.value) })
                }
                className="w-full accent-amber-500"
              />
            </div>

            <button
              type="button"
              onClick={() =>
                onChangeSettings({ ...settings, soundEnabled: !settings.soundEnabled })
              }
              className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 min-h-[44px]"
            >
              {settings.soundEnabled ? (
                <>
                  <Volume2 className="w-4 h-4 text-emerald-400" /> Звук вкл
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4 text-slate-500" /> Звук выкл
                </>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={onStartMatch}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3.5 font-display text-xl font-bold tracking-wider text-slate-950 shadow-lg hover:bg-amber-400 active:scale-[0.99] transition-transform min-h-[52px]"
          >
            <Play className="w-5 h-5 fill-current" />
            В БОЙ
          </button>
        </section>
      </main>

      <footer className="relative z-10 mx-auto w-full max-w-5xl border-t border-slate-800/80 pt-3 text-center text-xs text-slate-500">
        StrikeZone GO · Тактический 3D-шутер с оффлайн-поддержкой PWA
      </footer>
    </div>
  );
};
