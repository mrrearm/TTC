import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Link2, Radio, Smartphone, X } from 'lucide-react';
import {
  acceptOfflineRtcOffer,
  completeOfflineRtcAnswer,
  createOfflineRtcOffer,
  isNativeAndroidApp,
  type OfflineRtcSession,
} from '../lib/transport';
import type { EncryptedEnvelope, LocalProfile } from '../types/chat';

interface OfflinePairingModalProps {
  initialTab?: 'create' | 'join' | 'tabs';
  profile: LocalProfile;
  publicKeyJwk: JsonWebKey | null;
  onClose: () => void;
  onRtcConnected: (
    remotePeer: { id: string; name: string; model: string; publicKeyJwk: JsonWebKey },
    session: OfflineRtcSession
  ) => void;
  onIncomingRtcEnvelope: (envelope: EncryptedEnvelope) => void;
}

export const OfflinePairingModal: React.FC<OfflinePairingModalProps> = ({
  initialTab = 'create',
  profile,
  publicKeyJwk,
  onClose,
  onRtcConnected,
  onIncomingRtcEnvelope,
}) => {
  const isNativeApk = isNativeAndroidApp();
  const [tab, setTab] = useState<'create' | 'join' | 'tabs'>(
    isNativeApk && initialTab === 'tabs' ? 'create' : initialTab
  );
  const [offerCode, setOfferCode] = useState('');
  const [offerQr, setOfferQr] = useState<string | null>(null);
  const [pendingSession, setPendingSession] = useState<OfflineRtcSession | null>(null);
  const [remoteAnswerInput, setRemoteAnswerInput] = useState('');

  const [incomingOfferInput, setIncomingOfferInput] = useState('');
  const [generatedAnswer, setGeneratedAnswer] = useState('');

  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!offerCode) {
      setOfferQr(null);
      return;
    }
    // Render QR only if payload size fits comfortably in QR capacity
    if (offerCode.length <= 2400) {
      QRCode.toDataURL(offerCode, {
        width: 180,
        margin: 1,
        errorCorrectionLevel: 'L',
        color: { dark: '#00E5CC', light: '#090B0E' },
      })
        .then(setOfferQr)
        .catch(() => setOfferQr(null));
    } else {
      setOfferQr(null);
    }
  }, [offerCode]);

  const copyText = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setErrorMessage('Copia manuale richiesta: seleziona il codice nel riquadro.');
    }
  };

  const handleGenerateOffer = async () => {
    if (!publicKeyJwk) return;
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      let connectedPeer: { id: string; name: string; model: string; publicKeyJwk: JsonWebKey } | null = null;
      const { code, session } = await createOfflineRtcOffer(profile, publicKeyJwk, {
        onOpen: () => {
          if (connectedPeer) {
            onRtcConnected(connectedPeer, session);
            onClose();
          }
        },
        onEnvelope: onIncomingRtcEnvelope,
        onClose: () => {},
      });
      setOfferCode(code);
      setPendingSession(session);
      setStatusMessage(
        'Codice invito pronto. Invialo al dispositivo vicino e incolla qui sotto il suo codice di risposta.'
      );

      // Attach reference helper via closure when user finalizes
      (session as OfflineRtcSession & { __setPeer?: (p: typeof connectedPeer) => void }).__setPeer = (
        p
      ) => {
        connectedPeer = p;
      };
    } catch (e) {
      setErrorMessage((e as Error).message || 'Errore creazione invito offline.');
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteAnswer = async () => {
    if (!pendingSession || !remoteAnswerInput.trim()) return;
    setBusy(true);
    setErrorMessage(null);
    try {
      const peer = await completeOfflineRtcAnswer(pendingSession, remoteAnswerInput);
      const setter = (
        pendingSession as OfflineRtcSession & {
          __setPeer?: (p: typeof peer) => void;
        }
      ).__setPeer;
      setter?.(peer);
      onRtcConnected(peer, pendingSession);
      setStatusMessage(`Connesso a ${peer.name} in modalità P2P offline!`);
      setTimeout(() => onClose(), 700);
    } catch (e) {
      setErrorMessage((e as Error).message || 'Codice di risposta non valido.');
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptOffer = async () => {
    if (!publicKeyJwk || !incomingOfferInput.trim()) return;
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const { answerCode, remotePeer, session } = await acceptOfflineRtcOffer(
        incomingOfferInput,
        profile,
        publicKeyJwk,
        {
          onOpen: () => {
            onRtcConnected(remotePeer, session);
            onClose();
          },
          onEnvelope: onIncomingRtcEnvelope,
          onClose: () => {},
        }
      );
      setGeneratedAnswer(answerCode);
      onRtcConnected(remotePeer, session);
      setStatusMessage(
        `Risposta generata per ${remotePeer.name}. Consegna questo codice all'altro dispositivo per aprire il tunnel.`
      );
    } catch (e) {
      setErrorMessage((e as Error).message || 'Codice invito non riconosciuto.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pt-safe pb-safe backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="offline-pairing-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#12151B] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.07] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Link2 className="h-5 w-5 text-[#00E5CC]" />
            <h3 id="offline-pairing-title" className="font-display text-lg font-semibold text-white">
              Abbinamento Diretto Senza Internet
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi abbinamento"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-6 pt-4">
          <div
            className={`grid ${isNativeApk ? 'grid-cols-2' : 'grid-cols-3'} gap-1 rounded-xl bg-[#090B0E] p-1 border border-white/[0.06]`}
          >
            <button
              type="button"
              onClick={() => setTab('create')}
              className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                tab === 'create' ? 'bg-[#1A1F28] text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Crea Invito
            </button>
            <button
              type="button"
              onClick={() => setTab('join')}
              className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                tab === 'join' ? 'bg-[#1A1F28] text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Accetta Invito
            </button>
            {!isNativeApk && (
              <button
                type="button"
                onClick={() => setTab('tabs')}
                className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  tab === 'tabs' ? 'bg-[#1A1F28] text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Test 2 Schede
              </button>
            )}
          </div>
        </div>

        <div className="p-6 space-y-4 max-h-[72vh] overflow-y-auto">
          {errorMessage && (
            <div className="rounded-xl border border-red-500/30 bg-red-950/30 px-4 py-2.5 text-xs text-red-200">
              {errorMessage}
            </div>
          )}
          {statusMessage && (
            <div className="rounded-xl border border-[#00E5CC]/30 bg-[#00E5CC]/10 px-4 py-2.5 text-xs text-[#5CFCEB]">
              {statusMessage}
            </div>
          )}

          {tab === 'create' && (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-400">
                Crea un tunnel P2P crittografato diretto tra due dispositivi sulla stessa rete locale o hotspot senza alcun server internet.
              </p>

              {!offerCode ? (
                <button
                  type="button"
                  onClick={handleGenerateOffer}
                  disabled={busy}
                  className="w-full min-h-[44px] rounded-xl bg-[#00E5CC] px-4 py-2.5 text-sm font-semibold text-[#031B18] hover:bg-[#33F5E0] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {busy ? 'Generazione chiavi locali...' : 'Genera Codice di Invito Offline'}
                </button>
              ) : (
                <>
                  {offerQr && (
                    <div className="flex justify-center rounded-xl border border-white/[0.07] bg-[#090B0E] p-3">
                      <img src={offerQr} alt="QR Invito Offline" className="h-44 w-44" />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-300">
                      <span>01. Condividi questo codice invito</span>
                      <button
                        type="button"
                        onClick={() => copyText(offerCode)}
                        className="inline-flex items-center gap-1 text-[#00E5CC] hover:text-[#5CFCEB] cursor-pointer"
                      >
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copied ? 'Copiato' : 'Copia'}</span>
                      </button>
                    </div>
                    <textarea
                      readOnly
                      rows={3}
                      value={offerCode}
                      className="w-full rounded-xl border border-white/10 bg-[#090B0E] p-3 font-mono text-[11px] text-slate-300 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs text-slate-300">
                      02. Incolla qui il codice di risposta (TTC2:...)
                    </label>
                    <textarea
                      rows={3}
                      value={remoteAnswerInput}
                      onChange={(e) => setRemoteAnswerInput(e.target.value)}
                      placeholder="TTC2:..."
                      className="w-full rounded-xl border border-white/10 bg-[#090B0E] p-3 font-mono text-[11px] text-white placeholder:text-slate-600 focus:border-[#00E5CC]/60 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleCompleteAnswer}
                      disabled={busy || !remoteAnswerInput.trim()}
                      className="w-full min-h-[44px] rounded-xl bg-[#00E5CC] px-4 py-2.5 text-sm font-semibold text-[#031B18] hover:bg-[#33F5E0] disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      Completa Abbinamento Crittografato
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'join' && (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-400">
                Incolla il codice invito <span className="font-mono text-slate-300">TTC1:...</span> generato dal dispositivo vicino per rispondere con la tua chiave pubblica ECDH.
              </p>

              <textarea
                rows={4}
                value={incomingOfferInput}
                onChange={(e) => setIncomingOfferInput(e.target.value)}
                placeholder="Incolla qui il codice TTC1:..."
                className="w-full rounded-xl border border-white/10 bg-[#090B0E] p-3 font-mono text-[11px] text-white placeholder:text-slate-600 focus:border-[#00E5CC]/60 focus:outline-none"
              />

              <button
                type="button"
                onClick={handleAcceptOffer}
                disabled={busy || !incomingOfferInput.trim()}
                className="w-full min-h-[44px] rounded-xl bg-[#00E5CC] px-4 py-2.5 text-sm font-semibold text-[#031B18] hover:bg-[#33F5E0] disabled:opacity-40 transition-colors cursor-pointer"
              >
                {busy ? 'Elaborazione chiavi...' : 'Genera Codice di Risposta'}
              </button>

              {generatedAnswer && (
                <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>Invia questa risposta all’altro dispositivo</span>
                    <button
                      type="button"
                      onClick={() => copyText(generatedAnswer)}
                      className="inline-flex items-center gap-1 text-[#00E5CC] hover:text-[#5CFCEB] cursor-pointer"
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copied ? 'Copiato' : 'Copia'}</span>
                    </button>
                  </div>
                  <textarea
                    readOnly
                    rows={3}
                    value={generatedAnswer}
                    className="w-full rounded-xl border border-white/10 bg-[#090B0E] p-3 font-mono text-[11px] text-slate-300 focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}

          {!isNativeApk && tab === 'tabs' && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-[#00E5CC]/20 bg-[#090B0E] p-4">
                <Radio className="h-5 w-5 text-[#00E5CC] shrink-0 mt-0.5" />
                <div className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                  <p className="font-semibold text-white">
                    Scoperta automatica attiva senza internet
                  </p>
                  <p>
                    Duplica questa scheda del browser: le due istanze di <strong className="text-white">Tap To Chat</strong> si riconosceranno automaticamente in 2 secondi sul canale locale offline, eseguiranno un vero scambio chiavi <span className="font-mono text-[#5CFCEB]">ECDH P-256</span> e potrai inviare messaggi, foto, video e file realmente cifrati tra una scheda e l’altra.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.06] bg-[#1A1F28] p-4 space-y-2 text-xs text-slate-300">
                <div className="flex items-center gap-2 text-white font-medium">
                  <Smartphone className="h-4 w-4 text-[#00E5CC]" />
                  <span>Come provare subito</span>
                </div>
                <ol className="space-y-1.5 text-slate-400">
                  <li>01. Apri l’URL di Tap To Chat in una seconda scheda del browser.</li>
                  <li>02. Torna sul Radar: vedrai apparire l’altro dispositivo con etichetta Canale Locale.</li>
                  <li>03. Confronta il Codice di Sicurezza a 60 cifre: sarà identico su entrambe le schede.</li>
                </ol>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
