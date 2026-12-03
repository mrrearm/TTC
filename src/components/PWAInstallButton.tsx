import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { isNativeAndroidApp } from '../lib/transport';
import { TTCIcon } from './TTCIcon';

interface PWAInstallButtonProps {
  compact?: boolean;
  onOpenBrandShowcase?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  onOpenBrandShowcase,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled || isNativeAndroidApp()) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    if (isIOS) {
      setShowGuide(true);
      return;
    }
    if (onOpenBrandShowcase) {
      onOpenBrandShowcase();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#00E5CC]/30 bg-[#00E5CC]/10 text-[#5CFCEB] hover:bg-[#00E5CC]/20 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#00E5CC] ${
          compact ? 'min-h-[40px] px-3 text-xs font-medium' : 'min-h-[44px] px-4 text-sm font-medium'
        }`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>{isInstallable ? 'Installa Tap To Chat' : isIOS ? 'Installa su iOS' : 'Installa offline'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pt-safe pb-safe backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#12151B] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <TTCIcon size={52} variant="artwork" />
                <div>
                  <h3 id="pwa-install-title" className="font-display text-lg font-semibold text-white">
                    Installa Tap To Chat
                  </h3>
                  <p className="text-xs text-slate-400">Funziona anche senza connessione internet</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Chiudi finestra installazione"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="mt-5 space-y-3 text-sm text-slate-300 leading-relaxed">
                <p>Per installare l’icona TTC sulla schermata Home del tuo iPhone o iPad:</p>
                <ol className="space-y-2 text-slate-300">
                  <li className="flex items-center gap-2.5">
                    <span className="font-mono text-xs text-[#00E5CC]">01.</span>
                    <span>
                      Tocca il pulsante <strong className="text-white inline-flex items-center gap-1">Condividi <Share className="h-3.5 w-3.5 inline" /></strong> nella barra di Safari.
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="font-mono text-xs text-[#00E5CC]">02.</span>
                    <span>
                      Scorri e seleziona <strong className="text-white">Aggiungi alla schermata Home</strong>.
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="font-mono text-xs text-[#00E5CC]">03.</span>
                    <span>Avvia l’app dall’icona TTC anche offline.</span>
                  </li>
                </ol>
              </div>
            ) : (
              <div className="mt-5 space-y-3 text-sm text-slate-300 leading-relaxed">
                <p>
                  Tap To Chat è pronta per l’installazione come app offline su entrambi i dispositivi vicini:
                </p>
                <ol className="space-y-2 text-slate-300">
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-xs text-[#00E5CC] pt-0.5">01.</span>
                    <span>Apri il menu del browser (Chrome, Edge o Brave) e seleziona <strong className="text-white">Installa app</strong> oppure clicca l’icona di installazione nella barra indirizzi.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-xs text-[#00E5CC] pt-0.5">02.</span>
                    <span>Ripeti sul secondo dispositivo: una volta installata, l’app si apre e cifra i messaggi senza rete internet.</span>
                  </li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl bg-[#00E5CC] px-4 py-2.5 text-sm font-semibold text-[#031B18] hover:bg-[#33F5E0] transition-colors cursor-pointer"
            >
              Ho capito
            </button>
          </div>
        </div>
      )}
    </>
  );
};
