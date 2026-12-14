import React, { useRef, useState } from 'react';
import { ArrowUp, Bomb, Crosshair, RotateCw, ShieldAlert } from 'lucide-react';
import { CSGameEngine } from '../game/CSGameEngine';
import { HudSnapshot, WEAPONS } from '../game/types';

interface TouchControlsProps {
  engine: CSGameEngine | null;
  hud: HudSnapshot;
}

export const TouchControls: React.FC<TouchControlsProps> = ({ engine, hud }) => {
  // Left Joystick state
  const joyTouchId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0, active: false });

  // Right Look area state
  const lookTouchId = useRef<number | null>(null);
  const lastLookPos = useRef({ x: 0, y: 0 });

  // Fire button touch tracking (supports aim-drag while holding fire!)
  const fireTouchId = useRef<number | null>(null);
  const lastFirePos = useRef({ x: 0, y: 0 });

  const MAX_JOY_RADIUS = 46;

  // Left Thumb Zone Handlers
  const onJoyTouchStart = (e: React.TouchEvent) => {
    if (joyTouchId.current !== null) return;
    const t = e.changedTouches[0];
    joyTouchId.current = t.identifier;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    joyOrigin.current = { x: cx, y: cy };
    updateJoystick(t.clientX, t.clientY);
  };

  const onJoyTouchMove = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId.current) {
        updateJoystick(t.clientX, t.clientY);
      }
    }
  };

  const onJoyTouchEnd = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId.current) {
        joyTouchId.current = null;
        setJoyKnob({ x: 0, y: 0, active: false });
        engine?.setMoveInput(0, 0, false);
      }
    }
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const dx = clientX - joyOrigin.current.x;
    const dy = clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, MAX_JOY_RADIUS);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setJoyKnob({ x: kx, y: ky, active: true });
    const normX = kx / MAX_JOY_RADIUS;
    const normY = -ky / MAX_JOY_RADIUS;
    engine?.setMoveInput(normX, normY, dist > MAX_JOY_RADIUS * 0.8);
  };

  // Right Look Zone Handlers
  const onLookTouchStart = (e: React.TouchEvent) => {
    if (lookTouchId.current !== null) return;
    const t = e.changedTouches[0];
    lookTouchId.current = t.identifier;
    lastLookPos.current = { x: t.clientX, y: t.clientY };
  };

  const onLookTouchMove = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId.current) {
        const dx = t.clientX - lastLookPos.current.x;
        const dy = t.clientY - lastLookPos.current.y;
        lastLookPos.current = { x: t.clientX, y: t.clientY };
        engine?.addLookDelta(dx * 1.45, dy * 1.45);
      }
    }
  };

  const onLookTouchEnd = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId.current) {
        lookTouchId.current = null;
      }
    }
  };

  // Fire button Handlers (drag-aim while shooting!)
  const onFireTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    const t = e.changedTouches[0];
    fireTouchId.current = t.identifier;
    lastFirePos.current = { x: t.clientX, y: t.clientY };
    engine?.setFiring(true);
  };

  const onFireTouchMove = (e: React.TouchEvent) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === fireTouchId.current) {
        const dx = t.clientX - lastFirePos.current.x;
        const dy = t.clientY - lastFirePos.current.y;
        lastFirePos.current = { x: t.clientX, y: t.clientY };
        engine?.addLookDelta(dx * 1.2, dy * 1.2);
      }
    }
  };

  const onFireTouchEnd = (e: React.TouchEvent) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === fireTouchId.current) {
        fireTouchId.current = null;
        engine?.setFiring(false);
      }
    }
  };

  if (!hud.playerAlive || hud.phase === 'match_end') return null;

  const hasScope = WEAPONS[hud.currentWeapon].hasScope;
  const showBombAction = hud.canPlantHere !== null || hud.canDefuseHere;

  return (
    <div className="pointer-events-none fixed inset-0 z-20">
      {/* Right-half Look Surface (captures touch drag for aiming; click locks mouse on desktop) */}
      <div
        className="pointer-events-auto absolute top-14 bottom-20 right-0 left-1/2 touch-control"
        onTouchStart={onLookTouchStart}
        onTouchMove={onLookTouchMove}
        onTouchEnd={onLookTouchEnd}
        onTouchCancel={onLookTouchEnd}
        onClick={() => {
          if (!hud.pointerLocked) {
            engine?.requestPointerLock();
          }
        }}
      />

      {/* Left Virtual Joystick */}
      <div
        className="pointer-events-auto absolute bottom-20 left-5 h-32 w-32 flex items-center justify-center touch-control"
        onTouchStart={onJoyTouchStart}
        onTouchMove={onJoyTouchMove}
        onTouchEnd={onJoyTouchEnd}
        onTouchCancel={onJoyTouchEnd}
      >
        <div className="h-28 w-28 rounded-full border-2 border-white/20 bg-black/35 flex items-center justify-center">
          <div
            className="h-12 w-12 rounded-full bg-amber-400/85 border-2 border-white shadow-lg transition-transform duration-75"
            style={{
              transform: `translate(${joyKnob.x}px, ${joyKnob.y}px) scale(${joyKnob.active ? 1.08 : 1})`,
            }}
          />
        </div>
      </div>

      {/* Right Thumb Action Cluster */}
      <div className="pointer-events-auto absolute bottom-20 right-5 flex flex-col items-end gap-3 touch-control">
        {/* Contextual C4 Plant / Defuse Hold Button */}
        {showBombAction && (
          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              engine?.setPlantDefuseHolding(true);
            }}
            onTouchEnd={(e) => {
              e.stopPropagation();
              engine?.setPlantDefuseHolding(false);
            }}
            onMouseDown={() => engine?.setPlantDefuseHolding(true)}
            onMouseUp={() => engine?.setPlantDefuseHolding(false)}
            className="flex items-center gap-2 rounded-xl border-2 border-red-400 bg-red-600/90 px-4 py-3 text-sm font-bold text-white shadow-lg active:scale-95 min-h-[48px]"
          >
            <Bomb className="w-5 h-5" />
            {hud.canPlantHere ? `Заложить C4 (${hud.canPlantHere})` : 'Разминировать C4'}
          </button>
        )}

        <div className="flex items-end gap-3">
          {/* Secondary utility arc: Jump, Crouch, Reload, Scope */}
          <div className="flex flex-col items-end gap-2.5">
            {hasScope && (
              <button
                type="button"
                onTouchStart={(e) => {
                  e.stopPropagation();
                  engine?.toggleScope();
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  engine?.toggleScope();
                }}
                className={`flex h-12 w-12 items-center justify-center rounded-full border text-white active:scale-95 ${
                  hud.isScoped
                    ? 'border-amber-400 bg-amber-500/85 text-slate-950'
                    : 'border-white/25 bg-black/50'
                }`}
                aria-label="Прицел"
              >
                <Crosshair className="w-5 h-5" />
              </button>
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onTouchStart={(e) => {
                  e.stopPropagation();
                  engine?.triggerReload();
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  engine?.triggerReload();
                }}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white active:scale-95"
                aria-label="Перезарядка"
              >
                <RotateCw className="w-5 h-5" />
              </button>

              <button
                type="button"
                onTouchStart={(e) => {
                  e.stopPropagation();
                  engine?.toggleCrouch();
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  engine?.toggleCrouch();
                }}
                className={`flex h-12 w-12 items-center justify-center rounded-full border text-xs font-bold active:scale-95 ${
                  hud.isCrouching
                    ? 'border-amber-400 bg-amber-500/80 text-slate-950'
                    : 'border-white/25 bg-black/50 text-white'
                }`}
                aria-label="Присед"
              >
                <ShieldAlert className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Primary Jump + Fire Column */}
          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              onTouchStart={(e) => {
                e.stopPropagation();
                engine?.triggerJump();
              }}
              onClick={(e) => {
                e.stopPropagation();
                engine?.triggerJump();
              }}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white active:scale-95"
              aria-label="Прыжок"
            >
              <ArrowUp className="w-5 h-5" />
            </button>

            {/* Primary Fire Button */}
            <button
              type="button"
              onTouchStart={onFireTouchStart}
              onTouchMove={onFireTouchMove}
              onTouchEnd={onFireTouchEnd}
              onTouchCancel={onFireTouchEnd}
              onMouseDown={(e) => {
                e.stopPropagation();
                engine?.setFiring(true);
              }}
              onMouseUp={(e) => {
                e.stopPropagation();
                engine?.setFiring(false);
              }}
              className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-amber-300 bg-amber-500/85 text-slate-950 shadow-xl active:scale-95 font-display text-sm font-bold tracking-wider"
              aria-label="Огонь"
            >
              ОГОНЬ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
