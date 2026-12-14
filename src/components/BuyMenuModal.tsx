import React, { useState } from 'react';
import { Shield, X } from 'lucide-react';
import { CSGameEngine } from '../game/CSGameEngine';
import { HudSnapshot, WEAPONS, WeaponId } from '../game/types';

interface BuyMenuModalProps {
  open: boolean;
  onClose: () => void;
  engine: CSGameEngine | null;
  hud: HudSnapshot;
}

const BUYABLE_WEAPONS: WeaponId[] = ['ak47', 'm4a1s', 'awp', 'deagle', 'he_grenade'];

export const BuyMenuModal: React.FC<BuyMenuModalProps> = ({ open, onClose, engine, hud }) => {
  const [feedback, setFeedback] = useState<string>('');

  if (!open) return null;

  const handleBuy = (item: WeaponId | 'armor') => {
    if (!engine) return;
    const res = engine.buyItem(item);
    setFeedback(res.msg);
    if (res.ok) {
      setTimeout(() => setFeedback(''), 1400);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl rounded-xl border border-slate-700 bg-[#12171f] p-5 text-slate-100 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-white">
              Магазин снаряжения
            </h2>
            <p className="text-xs text-slate-400">
              {hud.buyZoneActive ? 'Зона закупки активна' : 'Доступно только рядом с базой'}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <span className="font-mono-num text-xl font-bold text-emerald-400">
              ${hud.money}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
              aria-label="Закрыть магазин"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {feedback && (
          <div className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-medium text-amber-300">
            {feedback}
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {BUYABLE_WEAPONS.map((wId) => {
            const w = WEAPONS[wId];
            const canAfford = hud.money >= w.price;
            const owned = hud.inventory[w.slot]?.id === wId;
            return (
              <button
                key={wId}
                type="button"
                onClick={() => handleBuy(wId)}
                disabled={!canAfford || !hud.buyZoneActive}
                className={`flex items-center justify-between rounded-lg border p-3.5 text-left transition-colors min-h-[64px] ${
                  owned
                    ? 'border-amber-500/60 bg-amber-500/10'
                    : canAfford && hud.buyZoneActive
                    ? 'border-slate-700 bg-slate-800/75 hover:border-amber-400 hover:bg-slate-800'
                    : 'border-slate-800 bg-slate-900/50 opacity-50 cursor-not-allowed'
                }`}
              >
                <div>
                  <div className="font-display text-lg font-semibold text-white">
                    {w.name}
                  </div>
                  <div className="text-xs text-slate-400">
                    Урон {w.damage} · Обойма {w.magSize || 1}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono-num text-base font-bold text-emerald-400">
                    ${w.price}
                  </div>
                  {owned && (
                    <span className="text-[11px] font-medium text-amber-400">В руках</span>
                  )}
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => handleBuy('armor')}
            disabled={hud.money < 650 || hud.armor >= 100 || !hud.buyZoneActive}
            className={`flex items-center justify-between rounded-lg border p-3.5 text-left transition-colors min-h-[64px] ${
              hud.armor >= 100
                ? 'border-sky-500/50 bg-sky-500/10'
                : hud.money >= 650 && hud.buyZoneActive
                ? 'border-slate-700 bg-slate-800/75 hover:border-sky-400 hover:bg-slate-800'
                : 'border-slate-800 bg-slate-900/50 opacity-50 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center gap-3">
              <Shield className="w-6 h-6 text-sky-400 shrink-0" />
              <div>
                <div className="font-display text-lg font-semibold text-white">
                  Кевляр + Шлем
                </div>
                <div className="text-xs text-slate-400">
                  Снижает урон по корпусу и голове
                </div>
              </div>
            </div>
            <div className="font-mono-num text-base font-bold text-emerald-400">
              $650
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
