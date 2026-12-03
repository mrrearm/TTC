import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  Lock,
  PanelRight,
  Paperclip,
  Plus,
  Send,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { formatBytes, formatClock } from '../lib/demoPeers';
import type { ChatMessage, PeerDevice } from '../types/chat';

interface ChatThreadProps {
  peer: PeerDevice;
  messages: ChatMessage[];
  showEncryptionMeta: boolean;
  onBackMobile: () => void;
  onToggleSecurityDrawer: () => void;
  onSendText: (text: string) => void;
  onSendFile: (file: File, caption?: string) => void;
  onVerifyToggle: () => void;
}

function transportText(transport: PeerDevice['transport']): string {
  switch (transport) {
    case 'bluetooth':
      return 'Bluetooth LE';
    case 'local-channel':
      return 'Canale Locale';
    case 'webrtc-offline':
      return 'P2P Offline';
    case 'demo-nearby':
      return 'Prossimità BLE';
  }
}

export const ChatThread: React.FC<ChatThreadProps> = ({
  peer,
  messages,
  showEncryptionMeta,
  onBackMobile,
  onToggleSecurityDrawer,
  onSendText,
  onSendFile,
  onVerifyToggle,
}) => {
  const [hasDraft, setHasDraft] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; name: string } | null>(null);
  const [inspectedMsgId, setInspectedMsgId] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const syncTextareaHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  };

  const resetComposerInput = () => {
    const el = textareaRef.current;
    if (el) {
      el.value = '';
      el.style.height = 'auto';
    }
    setHasDraft(false);
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, peer.id, peer.isTyping]);

  useEffect(() => {
    setShowAttachMenu(false);
  }, [peer.id]);

  useEffect(() => {
    if (!pendingFile) {
      setPendingPreviewUrl(null);
      return;
    }
    if (pendingFile.type.startsWith('image/') || pendingFile.type.startsWith('video/')) {
      const url = URL.createObjectURL(pendingFile);
      setPendingPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setPendingPreviewUrl(null);
  }, [pendingFile]);

  const handleSend = () => {
    const rawValue = textareaRef.current?.value ?? '';
    const trimmed = rawValue.trim();

    if (pendingFile) {
      onSendFile(pendingFile, trimmed || undefined);
      setPendingFile(null);
      setShowAttachMenu(false);
      resetComposerInput();
      return;
    }

    if (!trimmed) return;
    onSendText(trimmed);
    setShowAttachMenu(false);
    resetComposerInput();
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPendingFile(file);
      setShowAttachMenu(false);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setPendingFile(file);
      setShowAttachMenu(false);
    }
  };

  const handleComposerInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
    const value = e.currentTarget.value;
    setHasDraft(value.trim().length > 0);
    syncTextareaHeight();
  };

  const triggerDownload = (url: string, name: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      className="relative flex h-full flex-col bg-[#090B0E]"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={handleDrop}
    >
      {/* Drag-and-drop overlay */}
      {isDragging && (
        <div className="pointer-events-none absolute inset-3 z-40 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#00E5CC] bg-[#090B0E]/92 backdrop-blur-sm">
          <Upload className="h-10 w-10 text-[#00E5CC]" />
          <p className="mt-3 font-display text-lg font-semibold text-white">
            Rilascia per cifrare e inviare
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Immagini, video e documenti protetti con AES-256-GCM
          </p>
        </div>
      )}

      {/* Active Chat Header */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-white/[0.07] bg-[#12151B]/95 px-4 sm:px-6 backdrop-blur-md">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label="Torna all'elenco contatti"
            className="flex lg:hidden min-h-[44px] min-w-[44px] -ml-2 items-center justify-center rounded-xl text-slate-300 hover:bg-white/5 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#00E5CC]/35 bg-[#1A1F28] text-sm font-semibold text-[#5CFCEB]">
            {peer.initials}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate font-display text-base font-semibold text-white">
                {peer.name}
              </h2>
              {peer.verified && (
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#00E5CC]" aria-label="Identità verificata" />
              )}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-400 truncate">
              <span>{transportText(peer.transport)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{peer.rssi} dBm</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#00E5CC] whitespace-nowrap">
                {peer.isTyping ? 'Sta scrivendo...' : 'Crittografia E2E'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onVerifyToggle}
            title={peer.verified ? 'Identità verificata' : 'Verifica codice di sicurezza'}
            className={`hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              peer.verified
                ? 'border-[#00E5CC]/30 bg-[#00E5CC]/10 text-[#5CFCEB]'
                : 'border-white/10 bg-[#1A1F28] text-slate-300 hover:border-[#00E5CC]/40 hover:text-white'
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{peer.verified ? 'Verificato' : 'Verifica chiavi'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleSecurityDrawer}
            aria-label="Apri dettagli crittografia e media"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-300 hover:bg-white/5 hover:text-[#00E5CC] transition-colors cursor-pointer"
          >
            <PanelRight className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Message Stream */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 space-y-3.5">
        {/* Session E2EE notice */}
        <div className="mx-auto max-w-lg rounded-xl border border-white/[0.06] bg-[#12151B] px-4 py-3 text-center">
          <p className="text-xs text-slate-300 leading-relaxed">
            <Lock className="mr-1.5 inline h-3.5 w-3.5 text-[#00E5CC] -mt-0.5" />
            I messaggi, le foto, i video e i file inviati a <strong className="text-white">{peer.name}</strong> sono cifrati end-to-end con chiave condivisa ECDH P-256. Impronta{' '}
            <span className="font-mono tabular-nums text-[#5CFCEB]">{peer.shortFingerprint}</span>.
          </p>
        </div>

        {messages.map((msg) => {
          if (msg.sender === 'system') {
            return (
              <div key={msg.id} className="flex justify-center py-1">
                <span className="text-xs text-slate-500 text-center max-w-md">
                  {msg.text} · <span className="font-mono tabular-nums">{formatClock(msg.timestamp)}</span>
                </span>
              </div>
            );
          }

          const isMe = msg.sender === 'me';
          const isInspected = inspectedMsgId === msg.id;

          return (
            <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[86%] sm:max-w-[70%] rounded-2xl px-4 py-3 ${
                  isMe
                    ? 'bg-[#0E2827] border border-[#00E5CC]/25 text-slate-100 rounded-br-md'
                    : 'bg-[#151A22] border border-white/[0.07] text-slate-100 rounded-bl-md'
                }`}
              >
                {/* Image attachment */}
                {msg.kind === 'image' && msg.attachment && (
                  <div className="mb-2 overflow-hidden rounded-xl border border-white/10 bg-[#090B0E]">
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxImage({
                          url: msg.attachment!.dataUrl,
                          name: msg.attachment!.name,
                        })
                      }
                      className="block w-full cursor-pointer text-left group relative"
                    >
                      <img
                        src={msg.attachment.dataUrl}
                        alt={msg.attachment.name}
                        referrerPolicy="no-referrer"
                        className="max-h-72 w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                      />
                    </button>
                    <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-slate-400">
                      <span className="truncate">{msg.attachment.name}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono tabular-nums">
                          {formatBytes(msg.attachment.size)}
                        </span>
                        <button
                          type="button"
                          onClick={() => triggerDownload(msg.attachment!.dataUrl, msg.attachment!.name)}
                          aria-label={`Scarica ${msg.attachment.name}`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/10 text-[#00E5CC] cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Video attachment */}
                {msg.kind === 'video' && msg.attachment && (
                  <div className="mb-2 overflow-hidden rounded-xl border border-white/10 bg-[#090B0E]">
                    <video
                      src={msg.attachment.dataUrl}
                      controls
                      playsInline
                      className="max-h-72 w-full bg-black"
                    />
                    <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-slate-400">
                      <span className="truncate">{msg.attachment.name}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono tabular-nums">
                          {formatBytes(msg.attachment.size)}
                        </span>
                        <button
                          type="button"
                          onClick={() => triggerDownload(msg.attachment!.dataUrl, msg.attachment!.name)}
                          aria-label={`Scarica ${msg.attachment.name}`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/10 text-[#00E5CC] cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Generic File attachment */}
                {msg.kind === 'file' && msg.attachment && (
                  <div className="mb-2 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0E13] px-3.5 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#00E5CC]/12 text-[#00E5CC]">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">
                          {msg.attachment.name}
                        </p>
                        <p className="font-mono text-[11px] tabular-nums text-slate-400">
                          {formatBytes(msg.attachment.size)} · {msg.attachment.chunksTotal} pacchetti cifrati
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => triggerDownload(msg.attachment!.dataUrl, msg.attachment!.name)}
                      aria-label={`Scarica file ${msg.attachment.name}`}
                      className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#1A1F28] text-[#00E5CC] hover:border-[#00E5CC]/50 transition-colors cursor-pointer"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                  </div>
                )}

                {/* Chunked encryption & transfer progress bar */}
                {typeof msg.transferProgress === 'number' && msg.transferProgress < 100 && (
                  <div className="mb-2 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#5CFCEB]">
                      <span>Cifratura e invio pacchetti...</span>
                      <span>
                        {msg.transferProgress}%
                        {msg.transferSpeedKbps ? ` · ${msg.transferSpeedKbps} KB/s` : ''}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/50">
                      <div
                        className="h-full bg-[#00E5CC] transition-all duration-150"
                        style={{ width: `${msg.transferProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Message text */}
                {msg.text && (
                  <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-slate-100">
                    {msg.text}
                  </p>
                )}

                {/* Footer metadata row (clean unboxed text) */}
                <div className="mt-1.5 flex items-center justify-end gap-2 text-[11px] text-slate-400">
                  {showEncryptionMeta && msg.cipherPreview && (
                    <button
                      type="button"
                      onClick={() => setInspectedMsgId(isInspected ? null : msg.id)}
                      className="font-mono text-[10px] text-slate-400 hover:text-[#00E5CC] transition-colors cursor-pointer"
                      title="Ispeziona pacchetto AES-256-GCM"
                    >
                      AES-256
                    </button>
                  )}
                  <span className="font-mono tabular-nums">{formatClock(msg.timestamp)}</span>
                  {isMe && (
                    <span className="text-[#00E5CC]" aria-label={msg.status}>
                      {msg.status === 'read' || msg.status === 'delivered' ? (
                        <CheckCheck className="h-3.5 w-3.5" />
                      ) : (
                        <Check className="h-3.5 w-3.5 opacity-60" />
                      )}
                    </span>
                  )}
                </div>

                {/* Expandable Real Cipher Inspector */}
                {isInspected && msg.cipherPreview && (
                  <div className="mt-2.5 rounded-lg border border-[#00E5CC]/20 bg-[#090B0E] p-2.5 font-mono text-[11px] text-slate-300 space-y-1">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Algoritmo</span>
                      <span className="text-[#5CFCEB]">ECDH P-256 + AES-256-GCM</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">IV (96-bit)</span>
                      <span className="tabular-nums">{msg.ivPreview}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Ciphertext</span>
                      <span className="tabular-nums">{msg.cipherPreview}...</span>
                    </div>
                    {msg.payloadBytes && (
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Dimensione cifrata</span>
                        <span className="tabular-nums">{formatBytes(msg.payloadBytes)}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {peer.isTyping && (
          <div className="flex items-start">
            <div className="rounded-2xl rounded-bl-md border border-white/[0.07] bg-[#151A22] px-4 py-3 text-xs text-slate-400">
              {peer.name} sta cifrando una risposta...
            </div>
          </div>
        )}
      </div>

      {/* Pending File Preview */}
      {pendingFile && (
        <div className="border-t border-white/[0.07] bg-[#12151B] px-4 py-3 sm:px-6">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#00E5CC]/30 bg-[#1A1F28] p-2.5">
            <div className="flex items-center gap-3 min-w-0">
              {pendingPreviewUrl && pendingFile.type.startsWith('image/') ? (
                <img
                  src={pendingPreviewUrl}
                  alt={pendingFile.name}
                  className="h-12 w-12 rounded-lg object-cover shrink-0"
                />
              ) : pendingPreviewUrl && pendingFile.type.startsWith('video/') ? (
                <video
                  src={pendingPreviewUrl}
                  className="h-12 w-12 rounded-lg object-cover shrink-0 bg-black"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#00E5CC]/12 text-[#00E5CC]">
                  <FileText className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">{pendingFile.name}</p>
                <p className="font-mono text-xs tabular-nums text-slate-400">
                  {formatBytes(pendingFile.size)} · Pronto per cifratura E2E
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPendingFile(null)}
              aria-label="Rimuovi allegato"
              className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Composer Footer */}
      <div className="shrink-0 border-t border-white/[0.07] bg-[#12151B] px-3 py-2.5 sm:px-5 sm:py-3">
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          onChange={handleFilePicked}
          className="hidden"
        />
        <input
          ref={videoInputRef}
          type="file"
          accept="video/*"
          onChange={handleFilePicked}
          className="hidden"
        />
        <input
          ref={fileInputRef}
          type="file"
          onChange={handleFilePicked}
          className="hidden"
        />

        {/* Compact Mobile Attachment Tray (opens cleanly above input so textarea stays wide) */}
        {showAttachMenu && (
          <div className="mb-2.5 grid grid-cols-3 gap-2 sm:hidden">
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#1A1F28] px-3 text-xs font-medium text-slate-200 active:bg-[#232A36] cursor-pointer"
            >
              <ImageIcon className="h-4 w-4 text-[#00E5CC] shrink-0" />
              <span>Immagine</span>
            </button>
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#1A1F28] px-3 text-xs font-medium text-slate-200 active:bg-[#232A36] cursor-pointer"
            >
              <Film className="h-4 w-4 text-[#00E5CC] shrink-0" />
              <span>Video</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#1A1F28] px-3 text-xs font-medium text-slate-200 active:bg-[#232A36] cursor-pointer"
            >
              <Paperclip className="h-4 w-4 text-[#00E5CC] shrink-0" />
              <span>File</span>
            </button>
          </div>
        )}

        <div className="flex items-end gap-2">
          {/* Mobile single compact attach toggle (leaves full width for message box) */}
          <button
            type="button"
            onClick={() => setShowAttachMenu((v) => !v)}
            title="Allega immagine, video o file"
            aria-label="Allega immagine, video o file"
            aria-expanded={showAttachMenu}
            className={`flex sm:hidden min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
              showAttachMenu
                ? 'border-[#00E5CC]/50 bg-[#00E5CC]/15 text-[#00E5CC]'
                : 'border-white/10 bg-[#1A1F28] text-slate-300'
            }`}
          >
            {showAttachMenu ? <X className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
          </button>

          {/* Desktop direct attachment buttons */}
          <div className="hidden sm:flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              title="Invia immagine"
              aria-label="Allega immagine"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-[#00E5CC] transition-colors cursor-pointer"
            >
              <ImageIcon className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              title="Invia video"
              aria-label="Allega video"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-[#00E5CC] transition-colors cursor-pointer"
            >
              <Film className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Invia file o documento"
              aria-label="Allega file"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-[#00E5CC] transition-colors cursor-pointer"
            >
              <Paperclip className="h-5 w-5" />
            </button>
          </div>

          {/* Uncontrolled IME-safe auto-growing textarea (Enter inserts newline, never sends) */}
          <div className="flex-1 min-w-0">
            <textarea
              ref={textareaRef}
              rows={1}
              defaultValue=""
              onInput={handleComposerInput}
              onFocus={() => {
                setShowAttachMenu(false);
                setTimeout(() => {
                  if (scrollRef.current) {
                    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
                  }
                }, 150);
              }}
              enterKeyHint="enter"
              autoCapitalize="sentences"
              autoCorrect="on"
              spellCheck
              placeholder={
                pendingFile
                  ? 'Aggiungi una didascalia cifrata...'
                  : 'Scrivi un messaggio...'
              }
              className="block w-full resize-none overflow-y-auto rounded-xl border border-white/12 bg-[#1A1F28] px-3.5 py-2.5 text-[16px] leading-snug text-white placeholder:text-slate-500 focus:border-[#00E5CC]/60 focus:outline-none min-h-[44px] max-h-36"
            />
          </div>

          {/* Send CTA (only this button sends the message) */}
          <button
            type="button"
            onClick={handleSend}
            disabled={!hasDraft && !pendingFile}
            aria-label="Invia messaggio crittografato"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-[#00E5CC] text-[#031B18] hover:bg-[#33F5E0] disabled:bg-[#1A1F28] disabled:text-slate-600 transition-colors cursor-pointer"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Fullscreen Image Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/92 p-4 pt-safe pb-safe backdrop-blur-sm"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="mb-3 flex w-full max-w-4xl items-center justify-between gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="truncate text-sm font-medium text-white">{lightboxImage.name}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => triggerDownload(lightboxImage.url, lightboxImage.name)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#00E5CC] px-3.5 text-xs font-semibold text-[#031B18] hover:bg-[#33F5E0] cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>Salva</span>
              </button>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                aria-label="Chiudi anteprima"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
          <img
            src={lightboxImage.url}
            alt={lightboxImage.name}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-full rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
