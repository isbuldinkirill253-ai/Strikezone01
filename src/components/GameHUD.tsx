import React, { useEffect, useRef } from 'react';
import { Bomb, Heart, Pause, Shield, ShoppingCart, Skull, Trophy } from 'lucide-react';
import { CSGameEngine } from '../game/CSGameEngine';
import { RadarRect } from '../game/mapBuilder';
import { HudSnapshot, WEAPONS } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  radarRects: RadarRect[];
  engine: CSGameEngine | null;
  onOpenBuy: () => void;
  onOpenPause: () => void;
  onToggleScoreboard: () => void;
  showScoreboard: boolean;
  onRestartMatch: () => void;
  onExitLobby: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  radarRects,
  engine,
  onOpenBuy,
  onOpenPause,
  onToggleScoreboard,
  showScoreboard,
  onRestartMatch,
  onExitLobby,
}) => {
  const radarCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = radarCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 112;
    ctx.clearRect(0, 0, size, size);

    // Dark tactical radar background
    ctx.fillStyle = 'rgba(13, 17, 23, 0.86)';
    ctx.fillRect(0, 0, size, size);

    const mapExtent = 44; // -44..44
    const scale = size / (mapExtent * 2);
    const toPx = (wx: number, wz: number) => ({
      x: (wx + mapExtent) * scale,
      y: (wz + mapExtent) * scale,
    });

    // Map blocks
    for (const r of radarRects) {
      const topLeft = toPx(r.x - r.w / 2, r.z - r.d / 2);
      ctx.fillStyle = r.kind === 'wall' ? '#475569' : '#785a3a';
      ctx.fillRect(topLeft.x, topLeft.y, Math.max(2, r.w * scale), Math.max(2, r.d * scale));
    }

    // Bomb site markers A & B
    const siteA = toPx(25, -18);
    const siteB = toPx(-24, -20);
    ctx.font = 'bold 10px Oswald, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(239, 68, 68, 0.9)';
    ctx.fillText('A', siteA.x, siteA.y);
    ctx.fillText('B', siteB.x, siteB.y);

    // Planted C4 marker
    if (hud.bombPlantedPos) {
      const bp = toPx(hud.bombPlantedPos.x, hud.bombPlantedPos.z);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Actors
    for (const actor of hud.radarActors) {
      if (!actor.alive) continue;
      if (!actor.isPlayer && !actor.spotted) continue;
      const p = toPx(actor.x, actor.z);

      if (actor.isPlayer) {
        // Player FOV cone
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(-hud.playerYaw);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-9, -18);
        ctx.lineTo(9, -18);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = actor.team === hud.team ? '#38bdf8' : '#ef4444';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [hud, radarRects]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const curItem = hud.inventory[
    (WEAPONS[hud.currentWeapon].slot) as 1 | 2 | 3 | 4 | 5
  ];
  const curCfg = WEAPONS[hud.currentWeapon];
  const slots: (1 | 2 | 3 | 4 | 5)[] = [1, 2, 3, 4, 5];

  return (
    <div className="pointer-events-none fixed inset-0 z-30">
      {/* Damage Vignette */}
      {hud.damageFlash > 0 && (
        <div
          className="fixed inset-0 pointer-events-none border-[18px] border-red-600/80"
          style={{ opacity: hud.damageFlash }}
        />
      )}

      {/* AWP Sniper Scope Overlay */}
      {hud.isScoped && hud.playerAlive && (
        <div className="fixed inset-0 pointer-events-none flex items-center justify-center">
          <div className="relative h-full w-full flex items-center justify-center">
            <div className="absolute inset-0 border-[min(22vw,22vh)] border-black/95 rounded-full" />
            <div className="absolute inset-x-0 top-1/2 h-[1.5px] bg-black/90" />
            <div className="absolute inset-y-0 left-1/2 w-[1.5px] bg-black/90" />
            <div className="h-2 w-2 rounded-full bg-red-500 z-10" />
          </div>
        </div>
      )}

      {/* Dynamic Crosshair */}
      {!hud.isScoped && hud.playerAlive && hud.phase !== 'match_end' && (
        <div className="fixed inset-0 pointer-events-none flex items-center justify-center">
          <div className="relative flex items-center justify-center">
            <div className="h-[3px] w-[3px] rounded-full bg-emerald-400" />
            <div
              className="absolute w-[2px] h-2.5 bg-emerald-400 shadow-[0_0_2px_rgba(0,0,0,0.9)]"
              style={{ transform: `translateY(-${hud.crosshairSpread + 5}px)` }}
            />
            <div
              className="absolute w-[2px] h-2.5 bg-emerald-400 shadow-[0_0_2px_rgba(0,0,0,0.9)]"
              style={{ transform: `translateY(${hud.crosshairSpread + 5}px)` }}
            />
            <div
              className="absolute h-[2px] w-2.5 bg-emerald-400 shadow-[0_0_2px_rgba(0,0,0,0.9)]"
              style={{ transform: `translateX(-${hud.crosshairSpread + 5}px)` }}
            />
            <div
              className="absolute h-[2px] w-2.5 bg-emerald-400 shadow-[0_0_2px_rgba(0,0,0,0.9)]"
              style={{ transform: `translateX(${hud.crosshairSpread + 5}px)` }}
            />

            {/* Hitmarker */}
            {hud.hitMarker !== 'none' && (
              <div
                className={`absolute h-7 w-7 rotate-45 ${
                  hud.hitMarker === 'head' ? 'text-amber-400' : 'text-white'
                }`}
              >
                <span className="absolute left-1/2 top-0 h-2.5 w-[2px] -translate-x-1/2 bg-current" />
                <span className="absolute left-1/2 bottom-0 h-2.5 w-[2px] -translate-x-1/2 bg-current" />
                <span className="absolute top-1/2 left-0 w-2.5 h-[2px] -translate-y-1/2 bg-current" />
                <span className="absolute top-1/2 right-0 w-2.5 h-[2px] -translate-y-1/2 bg-current" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Plant / Defuse / Reload Progress Bar */}
      {(hud.plantDefuseProgress > 0 || hud.isReloading) && hud.playerAlive && (
        <div className="fixed left-1/2 top-[58%] -translate-x-1/2 flex flex-col items-center gap-1.5">
          <div className="text-xs font-semibold text-white bg-black/70 px-2.5 py-0.5 rounded">
            {hud.plantDefuseProgress > 0
              ? hud.canPlantHere
                ? `Закладка C4 на точку ${hud.canPlantHere}...`
                : 'Разминирование C4...'
              : 'Перезарядка...'}
          </div>
          <div className="h-2 w-44 overflow-hidden rounded-full bg-black/75 border border-white/20">
            <div
              className={`h-full transition-none ${
                hud.plantDefuseProgress > 0 ? 'bg-red-500' : 'bg-amber-400'
              }`}
              style={{
                width: `${Math.round(
                  (hud.plantDefuseProgress > 0 ? hud.plantDefuseProgress : hud.reloadProgress) * 100
                )}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* TOP HUD ROW */}
      <div className="flex items-start justify-between p-2.5 sm:p-3.5">
        {/* Top-Left: Radar Minimap */}
        <div className="flex flex-col gap-1">
          <div className="overflow-hidden rounded-lg border border-white/20 shadow-lg">
            <canvas ref={radarCanvasRef} width={112} height={112} className="block h-[88px] w-[88px] sm:h-[112px] sm:w-[112px]" />
          </div>
        </div>

        {/* Top-Center: Scoreboard & Round Timer */}
        <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-white/15 bg-[#0d1117]/85 px-3 py-1.5 shadow-lg">
          <button
            type="button"
            onClick={onToggleScoreboard}
            className="flex items-center gap-3 text-left"
          >
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-sky-400">CT</span>
              <span className="font-mono-num text-lg font-bold text-white">{hud.ctScore}</span>
              <span className="text-[10px] text-slate-400">({hud.ctAlive})</span>
            </div>

            <div className="flex flex-col items-center px-2 border-x border-white/10">
              {hud.bombTimeRemaining !== null ? (
                <div className="flex items-center gap-1 text-red-400 font-mono-num text-base font-bold">
                  <Bomb className="w-3.5 h-3.5" />
                  <span>{hud.bombTimeRemaining}с</span>
                </div>
              ) : (
                <span className="font-mono-num text-base font-bold text-amber-400">
                  {formatTimer(hud.timeRemaining)}
                </span>
              )}
              <span className="text-[10px] text-slate-400">
                {hud.mode === 'deathmatch' ? 'DM' : `Раунд ${hud.roundNumber}`}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-slate-400">({hud.tAlive})</span>
              <span className="font-mono-num text-lg font-bold text-white">{hud.tScore}</span>
              <span className="text-[11px] font-bold text-amber-400">T</span>
            </div>
          </button>
        </div>

        {/* Top-Right: Actions & Killfeed */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-2">
            {hud.buyZoneActive && hud.playerAlive && (
              <button
                type="button"
                onClick={onOpenBuy}
                className="flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/90 px-3 py-2 text-xs font-bold text-slate-950 shadow active:scale-95 min-h-[40px]"
              >
                <ShoppingCart className="w-4 h-4" />
                <span className="hidden sm:inline">Магазин</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleScoreboard}
              className="flex items-center justify-center rounded-lg border border-white/15 bg-[#0d1117]/85 px-2.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 min-h-[40px]"
              aria-label="Счёт"
            >
              <Trophy className="w-4 h-4 text-amber-400" />
            </button>
            <button
              type="button"
              onClick={onOpenPause}
              className="flex items-center justify-center rounded-lg border border-white/15 bg-[#0d1117]/85 px-2.5 py-2 text-slate-200 hover:bg-slate-800 min-h-[40px] min-w-[40px]"
              aria-label="Пауза"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Compact Killfeed */}
          <div className="flex flex-col items-end gap-1">
            {hud.killfeed.map((k) => (
              <div
                key={k.id}
                className="flex items-center gap-1.5 rounded bg-[#0d1117]/80 border border-white/10 px-2 py-0.5 text-[11px]"
              >
                <span className={k.killerTeam === 'CT' ? 'text-sky-400 font-semibold' : 'text-amber-400 font-semibold'}>
                  {k.killerName}
                </span>
                <span className="text-slate-400">[{WEAPONS[k.weapon].shortName}]</span>
                {k.headshot && <Skull className="w-3 h-3 text-red-400" />}
                <span className={k.victimTeam === 'CT' ? 'text-sky-400 font-semibold' : 'text-amber-400 font-semibold'}>
                  {k.victimName}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Desktop Pointer Lock hint */}
      {!hud.pointerLocked && hud.playerAlive && hud.phase !== 'match_end' && (
        <div className="hidden md:flex fixed top-16 left-1/2 -translate-x-1/2 rounded bg-black/70 px-3 py-1 text-[11px] text-slate-300 border border-white/10">
          Кликните по экрану для управления мышью · WASD ход · R перезарядка · B магазин · 1-5 оружие
        </div>
      )}

      {/* Spectator / Respawn Banner when Dead */}
      {!hud.playerAlive && hud.phase !== 'round_end' && hud.phase !== 'match_end' && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 rounded-lg border border-red-500/40 bg-[#0d1117]/90 px-4 py-2 text-center shadow-lg">
          <div className="text-sm font-bold text-red-400">Вы погибли</div>
          <div className="text-xs text-slate-300">
            {hud.mode === 'deathmatch'
              ? `Возрождение через ${hud.respawnIn}с`
              : 'Наблюдение за раундом'}
          </div>
        </div>
      )}

      {/* BOTTOM HUD BAR */}
      <div className="fixed bottom-0 left-0 right-0 flex items-end justify-between p-2.5 sm:p-4">
        {/* Bottom-Left: HP, Armor, Money */}
        <div className="flex items-center gap-3 rounded-lg border border-white/15 bg-[#0d1117]/85 px-3 py-2 shadow-lg">
          <div className="flex items-center gap-1.5">
            <Heart className={`w-4 h-4 ${hud.hp <= 25 ? 'text-red-500' : 'text-emerald-400'}`} />
            <span className={`font-mono-num text-xl font-bold ${hud.hp <= 25 ? 'text-red-400' : 'text-white'}`}>
              {hud.hp}
            </span>
          </div>
          <div className="flex items-center gap-1.5 border-l border-white/10 pl-3">
            <Shield className="w-4 h-4 text-sky-400" />
            <span className="font-mono-num text-base font-bold text-slate-200">{hud.armor}</span>
          </div>
          <div className="border-l border-white/10 pl-3 font-mono-num text-base font-bold text-emerald-400">
            ${hud.money}
          </div>
        </div>

        {/* Bottom-Right: Weapon Switcher & Ammo */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1">
            {slots.map((slot) => {
              const item = hud.inventory[slot];
              if (!item) return null;
              const active = WEAPONS[hud.currentWeapon].slot === slot;
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => engine?.selectSlot(slot)}
                  className={`rounded px-2.5 py-1.5 text-xs font-semibold transition-colors min-h-[34px] ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-[#0d1117]/80 text-slate-300 border border-white/15 hover:bg-slate-800'
                  }`}
                >
                  {WEAPONS[item.id].shortName}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-white/15 bg-[#0d1117]/85 px-3 py-1.5 shadow-lg">
            <span className="text-xs font-semibold text-slate-300">{curCfg.name}</span>
            {curCfg.magSize > 0 && curItem && (
              <span className="font-mono-num text-lg font-bold text-white border-l border-white/10 pl-2">
                {curItem.mag} <span className="text-xs text-slate-400">/ {curItem.reserve}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Round End Banner */}
      {hud.phase === 'round_end' && hud.roundWinner && (
        <div className="fixed inset-x-0 top-24 flex justify-center px-4">
          <div
            className={`rounded-xl border px-6 py-3 text-center shadow-2xl ${
              hud.roundWinner === 'CT'
                ? 'border-sky-400/60 bg-[#0c1a2e]/95'
                : 'border-amber-400/60 bg-[#23190b]/95'
            }`}
          >
            <div className="font-display text-2xl font-bold tracking-wide text-white">
              {hud.roundWinner === 'CT' ? 'Победа Спецназа (CT)' : 'Победа Террористов (T)'}
            </div>
            <div className="text-xs text-slate-300 mt-0.5">{hud.roundEndReason}</div>
          </div>
        </div>
      )}

      {/* Match End Modal */}
      {hud.phase === 'match_end' && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-[#12171f] p-6 text-center shadow-2xl">
            <Trophy className="mx-auto w-10 h-10 text-amber-400" />
            <h2 className="mt-2 font-display text-3xl font-bold text-white">
              {hud.matchWinner === hud.team ? 'Победа в матче!' : 'Матч завершён'}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Счёт: CT {hud.ctScore} — {hud.tScore} T
            </p>
            <div className="mt-5 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={onRestartMatch}
                className="flex-1 rounded-lg bg-amber-500 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 min-h-[44px]"
              >
                Сыграть ещё раз
              </button>
              <button
                type="button"
                onClick={onExitLobby}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-800 py-3 text-sm font-semibold text-white hover:bg-slate-700 min-h-[44px]"
              >
                В главное меню
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Scoreboard Overlay */}
      {showScoreboard && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-xl rounded-xl border border-slate-700 bg-[#12171f] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-xl font-bold text-white">
                Таблица матча · CT {hud.ctScore} : {hud.tScore} T
              </h3>
              <button
                type="button"
                onClick={onToggleScoreboard}
                className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                Закрыть
              </button>
            </div>
            <div className="mt-3 divide-y divide-slate-800/80">
              {hud.scoreboard.map((row) => (
                <div key={row.id} className="flex items-center justify-between py-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-7 text-xs font-bold ${
                        row.team === 'CT' ? 'text-sky-400' : 'text-amber-400'
                      }`}
                    >
                      {row.team}
                    </span>
                    <span className={row.isPlayer ? 'font-bold text-white' : 'text-slate-300'}>
                      {row.name}
                    </span>
                    {!row.alive && <span className="text-[11px] text-red-400">(убит)</span>}
                  </div>
                  <div className="font-mono-num text-xs text-slate-300">
                    {row.kills} / {row.deaths}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
