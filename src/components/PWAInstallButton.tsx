import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  return (
    <>
      {isInstallable ? (
        <button
          type="button"
          onClick={install}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 active:scale-[0.98] transition-transform whitespace-nowrap shrink-0 min-h-[44px]"
        >
          <Download className="w-4 h-4" />
          Установить на телефон
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800/90 px-4 py-2.5 text-sm font-semibold text-slate-100 hover:bg-slate-700 active:scale-[0.98] transition-transform whitespace-nowrap shrink-0 min-h-[44px]"
        >
          <Smartphone className="w-4 h-4 text-amber-400" />
          Установка на телефон (PWA)
        </button>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#161b22] p-6 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-xl font-bold tracking-wide text-white">
                Установка на Android и iPhone
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Закрыть"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm text-slate-300 leading-relaxed">
              {isIOS ? (
                <p>
                  1. Нажмите кнопку <strong className="text-white">Поделиться</strong> в нижней панели Safari.
                  <br />
                  2. Выберите <strong className="text-white">На экран «Домой»</strong> — игра запустится в полноэкранном режиме.
                </p>
              ) : (
                <>
                  <p>
                    <strong className="text-amber-400">Android (Chrome):</strong> откройте меню браузера (три точки) и нажмите{' '}
                    <strong className="text-white">«Установить приложение»</strong> или <strong className="text-white">«Добавить на гл. экран»</strong>.
                  </p>
                  <p className="text-xs text-slate-400">
                    Игра работает как полноэкранное PWA-приложение с сенсорным управлением и оффлайн-кэшированием — загрузка отдельного APK не требуется.
                  </p>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-lg bg-amber-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 min-h-[44px]"
            >
              Понятно
            </button>
          </div>
        </div>
      )}
    </>
  );
};
