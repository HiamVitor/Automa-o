import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        title="Instalar App no Celular / Desktop"
        className={`w-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold ${
          compact ? 'p-2.5 justify-center' : 'py-2.5 px-3 justify-center gap-2'
        } rounded-xl transition shadow-lg shadow-emerald-600/20 flex items-center cursor-pointer`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        {!compact && <span className="whitespace-nowrap">Instalar App</span>}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Instalar no iPhone / iPad"
          className={`w-full bg-slate-800 hover:bg-slate-700 text-emerald-400 text-xs font-semibold ${
            compact ? 'p-2.5 justify-center' : 'py-2.5 px-3 justify-center gap-2'
          } rounded-xl border border-slate-700/60 transition flex items-center cursor-pointer`}
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          {!compact && <span className="whitespace-nowrap">Instalar no iOS</span>}
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-800 p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Instalar no iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                1. Toque no botão <strong>Compartilhar</strong> na barra do Safari.
                <br />
                2. Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2.5 text-xs font-semibold text-white cursor-pointer"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
