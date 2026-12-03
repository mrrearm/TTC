import React, { useState } from 'react';
import { Check, Download, KeyRound, Radio, Trash2, X } from 'lucide-react';
import { TTCIcon } from './TTCIcon';
import { TTC_ICON_ARTWORK } from '../lib/demoPeers';
import type { LocalProfile } from '../types/chat';

interface BrandSettingsModalProps {
  profile: LocalProfile;
  myFingerprint: string;
  demoPeerCount?: number;
  onRemoveDemoPeers?: () => void;
  onUpdateProfile: (next: LocalProfile) => void;
  onClose: () => void;
}

export const BrandSettingsModal: React.FC<BrandSettingsModalProps> = ({
  profile,
  myFingerprint,
  demoPeerCount = 0,
  onRemoveDemoPeers,
  onUpdateProfile,
  onClose,
}) => {
  const [nameInput, setNameInput] = useState(profile.displayName);
  const [modelInput, setModelInput] = useState(profile.deviceModel);
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      ...profile,
      displayName: nameInput.trim() || profile.displayName,
      deviceModel: modelInput.trim() || profile.deviceModel,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pt-safe pb-safe backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ttc-settings-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#12151B] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.07] px-6 py-4">
          <h3 id="ttc-settings-title" className="font-display text-lg font-semibold text-white">
            Identità Dispositivo e Icona TTC
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi impostazioni"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[78vh] overflow-y-auto p-6 space-y-6">
          {/* TTC App Icon Showcase */}
          <div className="flex flex-col sm:flex-row items-center gap-5 rounded-2xl border border-white/[0.07] bg-[#090B0E] p-5">
            <div className="flex items-center gap-3 shrink-0">
              <TTCIcon size={84} variant="artwork" />
              <TTCIcon size={64} variant="vector" />
            </div>
            <div className="space-y-2 text-center sm:text-left">
              <h4 className="font-display text-base font-semibold text-white">
                Tap To Chat · Monogramma TTC
              </h4>
              <p className="text-xs leading-relaxed text-slate-400">
                Icona dedicata in nero ossidiana, grigio grafite e Aqua Splash con onde di prossimità Bluetooth.
              </p>
              <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
                <a
                  href="/icon.svg"
                  download="tap-to-chat-ttc-icon.svg"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#1A1F28] px-3 text-xs font-medium text-slate-200 hover:border-[#00E5CC]/40 hover:text-white transition-colors"
                >
                  <Download className="h-3.5 w-3.5 text-[#00E5CC]" />
                  <span>Scarica SVG</span>
                </a>
                <a
                  href={TTC_ICON_ARTWORK}
                  download="tap-to-chat-ttc-icon.jpg"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#1A1F28] px-3 text-xs font-medium text-slate-200 hover:border-[#00E5CC]/40 hover:text-white transition-colors"
                >
                  <Download className="h-3.5 w-3.5 text-[#00E5CC]" />
                  <span>Scarica HD</span>
                </a>
              </div>
            </div>
          </div>

          {/* Device Identity Form */}
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Nome visibile via Bluetooth
                </label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  maxLength={28}
                  className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B0E] px-3.5 text-sm text-white focus:border-[#00E5CC]/60 focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Modello dispositivo
                </label>
                <input
                  type="text"
                  value={modelInput}
                  onChange={(e) => setModelInput(e.target.value)}
                  maxLength={28}
                  className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B0E] px-3.5 text-sm text-white focus:border-[#00E5CC]/60 focus:outline-none"
                />
              </div>
            </div>

            {/* Toggles */}
            <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.07] bg-[#090B0E]">
              <label className="flex min-h-[56px] items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                <div className="flex items-center gap-3">
                  <Radio className="h-4 w-4 text-[#00E5CC] shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-white">Visibile ai dispositivi vicini</p>
                    <p className="text-xs text-slate-400">Trasmette il segnale locale TTC in prossimità</p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={profile.discoverable}
                  onChange={(e) =>
                    onUpdateProfile({ ...profile, discoverable: e.target.checked })
                  }
                  className="h-5 w-5 accent-[#00E5CC] cursor-pointer"
                />
              </label>

              <label className="flex min-h-[56px] items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                <div className="flex items-center gap-3">
                  <KeyRound className="h-4 w-4 text-[#00E5CC] shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-white">Mostra ispettore AES-256</p>
                    <p className="text-xs text-slate-400">Consente di verificare IV e pacchetto cifrato per ogni messaggio</p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={profile.showEncryptionMeta}
                  onChange={(e) =>
                    onUpdateProfile({ ...profile, showEncryptionMeta: e.target.checked })
                  }
                  className="h-5 w-5 accent-[#00E5CC] cursor-pointer"
                />
              </label>
            </div>

            {/* Public Key Fingerprint */}
            <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#090B0E] px-4 py-3 text-xs">
              <span className="text-slate-400">Chiave pubblica ECDH P-256</span>
              <span className="font-mono tabular-nums text-[#5CFCEB]">{myFingerprint}</span>
            </div>

            <button
              type="submit"
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#00E5CC] px-4 py-2.5 text-sm font-semibold text-[#031B18] hover:bg-[#33F5E0] transition-colors cursor-pointer"
            >
              {saved ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Profilo salvato in locale</span>
                </>
              ) : (
                <span>Salva impostazioni dispositivo</span>
              )}
            </button>

            {demoPeerCount > 0 && onRemoveDemoPeers && (
              <button
                type="button"
                onClick={onRemoveDemoPeers}
                className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-2 text-xs font-medium text-red-300 hover:bg-red-500/20 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Elimina tutte le chat di esempio ({demoPeerCount})</span>
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};
