import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { formatBytes, formatClock } from '../lib/demoPeers';
import type { ChatMessage, PeerDevice } from '../types/chat';

interface SecurityDrawerProps {
  peer: PeerDevice;
  messages: ChatMessage[];
  onClose: () => void;
  onToggleVerified: () => void;
  onRotateKeys: () => void;
  onClearHistory: () => void;
}

export const SecurityDrawer: React.FC<SecurityDrawerProps> = ({
  peer,
  messages,
  onClose,
  onToggleVerified,
  onRotateKeys,
  onClearHistory,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'security' | 'media'>('security');
  const [confirmClear, setConfirmClear] = useState(false);

  const mediaMessages = messages.filter(
    (m) => (m.kind === 'image' || m.kind === 'video' || m.kind === 'file') && m.attachment
  );

  useEffect(() => {
    const payload = `TTC-VERIFY:${peer.id}:${peer.shortFingerprint}:${peer.safetyNumber.replace(/\s+/g, '')}`;
    QRCode.toDataURL(payload, {
      width: 176,
      margin: 1,
      color: {
        dark: '#00E5CC',
        light: '#090B0E',
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(null));
  }, [peer.id, peer.safetyNumber, peer.shortFingerprint]);

  const safetyBlocks = peer.safetyNumber.split(' ');

  return (
    <aside className="flex h-full w-full lg:w-[340px] shrink-0 flex-col border-l border-white/[0.07] bg-[#12151B]">
      {/* Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.07] px-5">
        <h3 className="font-display text-base font-semibold text-white">Sicurezza e Media</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Chiudi pannello sicurezza"
          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Segmented Filter Tabs */}
      <div className="px-5 pt-4">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#090B0E] p-1 border border-white/[0.06]">
          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'security'
                ? 'bg-[#1A1F28] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Crittografia E2E
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('media')}
            className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'media'
                ? 'bg-[#1A1F28] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Media e File ({mediaMessages.length})
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
        {activeTab === 'security' ? (
          <>
            {/* Peer Summary */}
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#00E5CC]/35 bg-[#1A1F28] text-sm font-semibold text-[#5CFCEB]">
                {peer.initials}
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-base font-semibold text-white">
                  {peer.name}
                </p>
                <p className="text-xs text-slate-400 truncate">
                  {peer.deviceModel} · {peer.distanceLabel}
                </p>
              </div>
            </div>

            {/* Verification QR + Safety Number */}
            <div className="space-y-4 border-t border-white/[0.06] pt-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">Codice di Sicurezza</span>
                <span className="font-mono text-xs text-[#00E5CC] tabular-nums">
                  {peer.shortFingerprint}
                </span>
              </div>

              {qrDataUrl && (
                <div className="flex justify-center rounded-2xl border border-white/[0.07] bg-[#090B0E] p-4">
                  <img
                    src={qrDataUrl}
                    alt="QR Code verifica sicurezza E2E"
                    className="h-40 w-40 rounded-lg"
                  />
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/[0.06] bg-[#090B0E] p-3.5 text-center font-mono text-xs tabular-nums text-slate-200">
                {safetyBlocks.map((block, i) => (
                  <span key={`${block}-${i}`}>{block}</span>
                ))}
              </div>

              <p className="text-xs leading-relaxed text-slate-400">
                Confronta questi 60 numeri dal vivo con <strong className="text-slate-200">{peer.name}</strong>: se coincidono, la connessione Bluetooth è protetta da intercettazioni.
              </p>

              <button
                type="button"
                onClick={onToggleVerified}
                className={`flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                  peer.verified
                    ? 'border border-[#00E5CC]/35 bg-[#00E5CC]/12 text-[#5CFCEB] hover:bg-[#00E5CC]/20'
                    : 'bg-[#00E5CC] text-[#031B18] hover:bg-[#33F5E0]'
                }`}
              >
                {peer.verified ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Identità Verificata</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    <span>Conferma Identità</span>
                  </>
                )}
              </button>
            </div>

            {/* Session Cryptography Details */}
            <div className="space-y-2.5 border-t border-white/[0.06] pt-5 text-xs">
              <p className="font-medium text-slate-300">Parametri di sessione</p>
              <div className="flex justify-between py-1 text-slate-400">
                <span>Scambio chiavi</span>
                <span className="font-mono text-slate-200">ECDH P-256</span>
              </div>
              <div className="flex justify-between py-1 text-slate-400">
                <span>Cifratura dati</span>
                <span className="font-mono text-slate-200">AES-256-GCM</span>
              </div>
              <div className="flex justify-between py-1 text-slate-400">
                <span>Archivio cloud</span>
                <span className="text-slate-200">Nessuno (Solo locale)</span>
              </div>
              <div className="flex justify-between py-1 text-slate-400">
                <span>Ultima rotazione</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {formatClock(peer.keyRotatedAt)}
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-2.5 border-t border-white/[0.06] pt-5">
              <button
                type="button"
                onClick={onRotateKeys}
                className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#1A1F28] px-4 py-2 text-xs font-medium text-slate-200 hover:border-[#00E5CC]/40 hover:text-white transition-colors cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5 text-[#00E5CC]" />
                <span>Rigenera chiavi di sessione</span>
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-2 text-xs font-medium text-red-300 hover:bg-red-500/15 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Elimina chat dal dispositivo</span>
                </button>
              ) : (
                <div className="rounded-xl border border-red-500/30 bg-red-950/30 p-3 space-y-2">
                  <p className="text-xs text-red-200">
                    Eliminare tutti i messaggi e file locali con {peer.name}?
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="min-h-[36px] rounded-lg border border-white/10 bg-[#1A1F28] text-xs text-slate-300 cursor-pointer"
                    >
                      Annulla
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClearHistory();
                        setConfirmClear(false);
                      }}
                      className="min-h-[36px] rounded-lg bg-red-600 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                    >
                      Elimina
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="space-y-3">
            {mediaMessages.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.06] bg-[#090B0E] px-4 py-10 text-center">
                <KeyRound className="mx-auto h-7 w-7 text-slate-600" />
                <p className="mt-3 text-sm font-medium text-slate-300">Nessun media condiviso</p>
                <p className="mt-1 text-xs text-slate-500">
                  Foto, video e documenti scambiati in questa chat compariranno qui.
                </p>
              </div>
            ) : (
              mediaMessages.map((msg) => {
                const att = msg.attachment!;
                return (
                  <div
                    key={msg.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#090B0E] p-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {msg.kind === 'image' ? (
                        <img
                          src={att.dataUrl}
                          alt={att.name}
                          referrerPolicy="no-referrer"
                          className="h-11 w-11 rounded-lg object-cover shrink-0"
                        />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#1A1F28] text-[#00E5CC]">
                          {msg.kind === 'video' ? (
                            <Film className="h-5 w-5" />
                          ) : msg.kind === 'file' ? (
                            <FileText className="h-5 w-5" />
                          ) : (
                            <ImageIcon className="h-5 w-5" />
                          )}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-white">{att.name}</p>
                        <p className="font-mono text-[11px] tabular-nums text-slate-500">
                          {formatBytes(att.size)} · {formatClock(msg.timestamp)}
                        </p>
                      </div>
                    </div>
                    <a
                      href={att.dataUrl}
                      download={att.name}
                      aria-label={`Scarica ${att.name}`}
                      className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg text-[#00E5CC] hover:bg-white/5"
                    >
                      <Download className="h-4 w-4" />
                    </a>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
