import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bluetooth,
  Check,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  Radio,
  ShieldCheck,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import heroDevicesImg from '../assets/images/hero_tap_to_chat_devices_1796267575097.jpg';
import e2eeVaultImg from '../assets/images/e2ee_privacy_vault_1796267575018.jpg';
import { TTCIcon } from './TTCIcon';
import { PWAInstallButton } from './PWAInstallButton';

interface LandingPageProps {
  onOpenWebApp: (initialView?: 'radar' | 'list') => void;
}

type MediaSpecKey = 'text' | 'image' | 'video' | 'file';

const MEDIA_SPECS: Record<
  MediaSpecKey,
  {
    label: string;
    title: string;
    summary: string;
    encryption: string;
    transport: string;
    storage: string;
  }
> = {
  text: {
    label: 'Messaggi',
    title: 'Testo istantaneo con IV unico per pacchetto',
    summary:
      'Ogni messaggio genera un vettore di inizializzazione casuale da 96 bit e viene autenticato con tag GCM prima di lasciare il dispositivo.',
    encryption: 'AES-256-GCM · IV 96-bit',
    transport: 'Bluetooth LE / P2P Locale',
    storage: 'IndexedDB offline locale',
  },
  image: {
    label: 'Immagini',
    title: 'Foto ad alta qualità senza compressione cloud',
    summary:
      'Le immagini vengono suddivise in blocchi binari cifrati direttamente sul telefono, senza mai transitare su server esterni.',
    encryption: 'Cifratura a blocchi AES-256',
    transport: 'Trasferimento progressivo',
    storage: 'Archivio locale cifrato',
  },
  video: {
    label: 'Video',
    title: 'Clip video scambiate direttamente tra dispositivi',
    summary:
      'Condividi video girati sul posto anche in assenza totale di campo telefonico o Wi-Fi, con barra di avanzamento cifrata.',
    encryption: 'Stream chunked AES-GCM',
    transport: 'Canale diretto di prossimità',
    storage: 'Riproduzione locale offline',
  },
  file: {
    label: 'File',
    title: 'PDF, archivi e documenti riservati',
    summary:
      'Trasferisci documenti di lavoro, biglietti o chiavi tecniche al dispositivo accanto con verifica crittografica dell’integrità.',
    encryption: 'Auth Tag 128-bit GCM',
    transport: 'Zero limiti di account',
    storage: 'Download diretto sul device',
  },
};

function resolveGithubReleaseApkUrl(): { apkUrl: string | null; releasesUrl: string | null } {
  const envRepo = (import.meta.env.VITE_GITHUB_REPO as string | undefined)?.trim();
  if (envRepo && envRepo.includes('/')) {
    return {
      apkUrl: `https://github.com/${envRepo}/releases/latest/download/TapToChat-debug.apk`,
      releasesUrl: `https://github.com/${envRepo}/releases`,
    };
  }

  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host.endsWith('.github.io')) {
      const owner = host.replace(/\.github\.io$/, '');
      const segments = window.location.pathname.split('/').filter(Boolean);
      const repo = segments[0] || `${owner}.github.io`;
      return {
        apkUrl: `https://github.com/${owner}/${repo}/releases/latest/download/TapToChat-debug.apk`,
        releasesUrl: `https://github.com/${owner}/${repo}/releases`,
      };
    }
  }

  return { apkUrl: null, releasesUrl: null };
}

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenWebApp }) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [vaultImgFailed, setVaultImgFailed] = useState(false);
  const [activeMedia, setActiveMedia] = useState<MediaSpecKey>('text');
  const [showApkGuide, setShowApkGuide] = useState(false);

  const { apkUrl, releasesUrl } = useMemo(() => resolveGithubReleaseApkUrl(), []);
  const currentSpec = MEDIA_SPECS[activeMedia];

  const handleDownloadApk = () => {
    if (apkUrl) {
      const link = document.createElement('a');
      link.href = apkUrl;
      link.download = 'TapToChat-debug.apk';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }
    setShowApkGuide(true);
  };

  return (
    <div className="min-h-[100dvh] bg-[#090B0E] text-[#F1F5F9] selection:bg-[#00E5CC]/30 selection:text-white">
      {/* TOP BAR CONTRACT: Exact 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#090B0E]/90 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-6 lg:px-8">
          {/* Zone 1: Brand wordmark (single line, no subtitle or badge) */}
          <a
            href="#top"
            className="flex items-center gap-3 font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00E5CC] rounded-lg"
          >
            <TTCIcon size={34} variant="artwork" />
            <span>Tap To Chat</span>
          </a>

          {/* Zone 2: 4 concise single-line text nav links */}
          <nav
            aria-label="Navigazione principale"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
          >
            <a
              href="#funzionalita"
              className="hover:text-white hover:underline underline-offset-4 decoration-[#00E5CC] transition-colors whitespace-nowrap shrink-0"
            >
              Funzionalità
            </a>
            <a
              href="#sicurezza"
              className="hover:text-white hover:underline underline-offset-4 decoration-[#00E5CC] transition-colors whitespace-nowrap shrink-0"
            >
              Sicurezza
            </a>
            <a
              href="#come-funziona"
              className="hover:text-white hover:underline underline-offset-4 decoration-[#00E5CC] transition-colors whitespace-nowrap shrink-0"
            >
              Come funziona
            </a>
            <a
              href="#scarica"
              className="hover:text-white hover:underline underline-offset-4 decoration-[#00E5CC] transition-colors whitespace-nowrap shrink-0"
            >
              Scarica APK
            </a>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onOpenWebApp('radar')}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#00E5CC] px-4 py-2 text-xs sm:text-sm font-semibold text-[#031B18] hover:bg-[#33F5E0] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00E5CC]"
            >
              <span>Apri Web App</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* HERO SECTION: 2-column balanced split + full-width 4-column spec strip below */}
        <section className="mx-auto max-w-[1200px] px-6 pt-12 pb-16 lg:px-8 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#00E5CC]">
                <span>Bluetooth LE</span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span>Crittografia End-to-End</span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span>Zero Internet</span>
              </div>

              <h1
                className="mt-4 font-display font-semibold tracking-tight text-white"
                style={{
                  fontSize: 'clamp(2.25rem, 4.1vw, 3.6rem)',
                  lineHeight: 1.08,
                  textWrap: 'balance',
                }}
              >
                Messaggi e file privati con chi ti è vicino, senza rete.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300">
                Tap To Chat connette due dispositivi vicini tramite Bluetooth e canali locali diretti. Scambia testo, immagini, video e file con cifratura reale ECDH P-256 e AES-256-GCM, senza SIM, Wi-Fi o server centrali.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onOpenWebApp('radar')}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl bg-[#00E5CC] px-6 py-3 text-sm font-semibold text-[#031B18] hover:bg-[#33F5E0] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00E5CC]"
                >
                  <Radio className="h-4 w-4 shrink-0" />
                  <span>Avvia Tap To Chat</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadApk}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl border border-white/15 bg-[#12151B] px-6 py-3 text-sm font-medium text-white hover:border-[#00E5CC]/50 hover:text-[#5CFCEB] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00E5CC]"
                >
                  <Download className="h-4 w-4 shrink-0 text-[#00E5CC]" />
                  <span>Scarica APK Android</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[280px] sm:min-h-[360px] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#12151B]">
                {!heroImgFailed ? (
                  <img
                    src={heroDevicesImg}
                    alt="Due smartphone vicini collegati tramite segnale di prossimità Bluetooth Tap To Chat"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-4 bg-gradient-to-br from-[#161B24] via-[#0F141B] to-[#090B0E] p-8 text-center">
                    <TTCIcon size={88} variant="vector" />
                    <p className="font-display text-lg font-semibold text-white">Tap To Chat</p>
                    <p className="text-xs text-slate-400">Comunicazione diretta Bluetooth LE cifrata</p>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#090B0E]/90 via-[#090B0E]/40 to-transparent px-6 pt-14 pb-5">
                  <div className="flex items-center justify-between gap-4 text-xs text-slate-300">
                    <span>Prossimità diretta Bluetooth LE</span>
                    <span className="font-mono tabular-nums text-[#00E5CC]">ECDH P-256 · AES-256-GCM</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width 4-column cryptographic proof strip */}
          <div className="mt-14 grid grid-cols-2 gap-x-8 gap-y-6 border-t border-white/[0.08] pt-8 lg:grid-cols-4">
            <div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-white">0 Server</p>
              <p className="mt-1 text-xs text-slate-400">Nessun account, numero di telefono o cloud</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-white">ECDH P-256</p>
              <p className="mt-1 text-xs text-slate-400">Scambio chiavi effimero tra dispositivi vicini</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-white">AES-256-GCM</p>
              <p className="mt-1 text-xs text-slate-400">Cifratura autenticata per chat, foto, video e file</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-white">60 Cifre</p>
              <p className="mt-1 text-xs text-slate-400">Codice di sicurezza verificabile di persona</p>
            </div>
          </div>
        </section>

        {/* SECTION 1: CAPABILITIES (Asymmetric Bento Grid) */}
        <section id="funzionalita" className="border-t border-white/[0.07] bg-[#0C0F14]">
          <div className="mx-auto max-w-[1200px] px-6 py-20 lg:px-8 lg:py-24">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#00E5CC]">Funzionalità</p>
              <h2
                className="mt-2 font-display text-2xl font-semibold tracking-tight text-white sm:text-4xl"
                style={{ textWrap: 'balance' }}
              >
                Progettata per comunicare quando la rete non c’è o la privacy viene prima di tutto.
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Marquee Card 01 (col-span-7) with interactive media spec selector */}
              <div className="lg:col-span-7 rounded-2xl border border-white/[0.08] bg-[#12151B] p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <h3 className="font-display text-xl font-semibold text-white">
                    01. Testo, immagini, video e file cifrati sul dispositivo
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
                    Ogni allegato viene cifrato localmente prima della trasmissione. Seleziona un formato per vedere come viene protetto da Tap To Chat.
                  </p>

                  {/* Interactive segmented control (functional buttons) */}
                  <div className="mt-6 inline-flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.07] bg-[#090B0E] p-1">
                    {(
                      [
                        { id: 'text', icon: MessageSquare, label: 'Messaggi' },
                        { id: 'image', icon: ImageIcon, label: 'Immagini' },
                        { id: 'video', icon: Film, label: 'Video' },
                        { id: 'file', icon: FileText, label: 'File' },
                      ] as const
                    ).map((item) => {
                      const Icon = item.icon;
                      const active = activeMedia === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveMedia(item.id)}
                          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-[#1A212B] text-[#00E5CC]'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-6 border-t border-white/[0.07] pt-5">
                  <p className="text-sm font-semibold text-white">{currentSpec.title}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                    {currentSpec.summary}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-xs text-slate-300">
                    <span className="text-[#00E5CC]">{currentSpec.encryption}</span>
                    <span aria-hidden="true" className="text-slate-600">
                      /
                    </span>
                    <span>{currentSpec.transport}</span>
                    <span aria-hidden="true" className="text-slate-600">
                      /
                    </span>
                    <span>{currentSpec.storage}</span>
                  </div>
                </div>
              </div>

              {/* Card 02 (col-span-5) */}
              <div className="lg:col-span-5 rounded-2xl border border-white/[0.08] bg-[#12151B] p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <WifiOff className="h-6 w-6 text-[#00E5CC]" />
                  <h3 className="mt-5 font-display text-xl font-semibold text-white">
                    02. Funziona senza connessione internet
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
                    In aereo, in montagna, ai concerti, in metropolitana o in situazioni di emergenza: basta avere Tap To Chat installata su entrambi i dispositivi vicini per iniziare a scambiare messaggi e media.
                  </p>
                </div>
                <div className="mt-8 border-t border-white/[0.07] pt-4 text-xs text-slate-400 flex items-center justify-between">
                  <span>Archiviazione conversazioni</span>
                  <span className="font-mono text-slate-200">100% sul dispositivo</span>
                </div>
              </div>

              {/* Card 03 (col-span-5) */}
              <div className="lg:col-span-5 rounded-2xl border border-white/[0.08] bg-[#12151B] p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <Bluetooth className="h-6 w-6 text-[#00E5CC]" />
                  <h3 className="mt-5 font-display text-xl font-semibold text-white">
                    03. Radar Bluetooth e abbinamento QR
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
                    Individua i dispositivi nel raggio d’azione sul radar di prossimità con stima della distanza in tempo reale, oppure crea un tunnel P2P offline scambiando un codice QR senza alcun server.
                  </p>
                </div>
                <div className="mt-8 border-t border-white/[0.07] pt-4 text-xs text-slate-400 flex items-center justify-between">
                  <span>Permessi Android 12+</span>
                  <span className="font-mono text-slate-200">Bluetooth LE nativo</span>
                </div>
              </div>

              {/* Card 04 (col-span-7) */}
              <div className="lg:col-span-7 rounded-2xl border border-white/[0.08] bg-[#12151B] p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <ShieldCheck className="h-6 w-6 text-[#00E5CC]" />
                  <h3 className="mt-5 font-display text-xl font-semibold text-white">
                    04. Controllo totale delle chiavi di sessione
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
                    Verifica il Codice di Sicurezza a 60 cifre confrontandolo sullo schermo del tuo contatto, rigenera le chiavi crittografiche ECDH con un tocco in qualsiasi momento ed elimina la cronologia locale senza lasciare tracce.
                  </p>
                </div>
                <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-white/[0.07] pt-5 text-xs">
                  <div>
                    <p className="font-mono text-[#00E5CC]">Rotazione istantanea</p>
                    <p className="mt-1 text-slate-400">Nuova coppia ECDH P-256 in 1 tocco</p>
                  </div>
                  <div>
                    <p className="font-mono text-[#00E5CC]">Verifica visiva</p>
                    <p className="mt-1 text-slate-400">Impronta SHA-256 a 60 cifre</p>
                  </div>
                  <div>
                    <p className="font-mono text-[#00E5CC]">Zero metadati</p>
                    <p className="mt-1 text-slate-400">Nessun registro esterno di contatti</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: CRYPTOGRAPHY & PRIVACY PROOF */}
        <section id="sicurezza" className="border-t border-white/[0.07] bg-[#090B0E]">
          <div className="mx-auto max-w-[1200px] px-6 py-20 lg:px-8 lg:py-24">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12 items-stretch">
              <div className="lg:col-span-5">
                <div className="h-full min-h-[280px] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#12151B]">
                  {!vaultImgFailed ? (
                    <img
                      src={e2eeVaultImg}
                      alt="Architettura di sicurezza hardware e crittografia end-to-end Tap To Chat"
                      referrerPolicy="no-referrer"
                      onError={() => setVaultImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 p-8 text-center">
                      <Lock className="h-10 w-10 text-[#00E5CC]" />
                      <p className="font-display text-lg font-semibold text-white">
                        Crittografia Locale E2E
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col justify-center">
                <p className="text-xs font-medium text-[#00E5CC]">Architettura di sicurezza</p>
                <h2
                  className="mt-2 font-display text-2xl font-semibold tracking-tight text-white sm:text-4xl"
                  style={{ textWrap: 'balance' }}
                >
                  Crittografia reale eseguita interamente dentro il tuo dispositivo.
                </h2>
                <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-300">
                  Le chiavi private non escono mai dal dispositivo. Tap To Chat utilizza la Web Crypto API nativa per negoziare un segreto condiviso tra i due telefoni vicini e cifrare ogni pacchetto prima dell’invio.
                </p>

                <dl className="mt-8 divide-y divide-white/[0.07] border-y border-white/[0.07]">
                  <div className="grid grid-cols-1 gap-1 py-4 sm:grid-cols-12 sm:gap-4">
                    <dt className="sm:col-span-4 font-mono text-xs font-medium text-[#00E5CC]">
                      Accordo chiavi
                    </dt>
                    <dd className="sm:col-span-8 text-sm text-slate-300">
                      Elliptic Curve Diffie-Hellman su curva NIST P-256 con derivazione di chiave condivisa simmetrica.
                    </dd>
                  </div>
                  <div className="grid grid-cols-1 gap-1 py-4 sm:grid-cols-12 sm:gap-4">
                    <dt className="sm:col-span-4 font-mono text-xs font-medium text-[#00E5CC]">
                      Cifratura autenticata
                    </dt>
                    <dd className="sm:col-span-8 text-sm text-slate-300">
                      AES-256-GCM con vettore di inizializzazione (IV) da 96 bit generato casualmente per ogni singolo messaggio o allegato.
                    </dd>
                  </div>
                  <div className="grid grid-cols-1 gap-1 py-4 sm:grid-cols-12 sm:gap-4">
                    <dt className="sm:col-span-4 font-mono text-xs font-medium text-[#00E5CC]">
                      Verifica identità
                    </dt>
                    <dd className="sm:col-span-8 text-sm text-slate-300">
                      Impronta crittografica SHA-256 deterministica a 60 cifre identica su entrambi i dispositivi per prevenire intercettazioni.
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: HOW IT WORKS */}
        <section id="come-funziona" className="border-t border-white/[0.07] bg-[#0C0F14]">
          <div className="mx-auto max-w-[1200px] px-6 py-20 lg:px-8 lg:py-24">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#00E5CC]">Come funziona</p>
              <h2
                className="mt-2 font-display text-2xl font-semibold tracking-tight text-white sm:text-4xl"
                style={{ textWrap: 'balance' }}
              >
                Tre passaggi per iniziare a comunicare senza rete.
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3">
              <div className="border-t border-white/15 pt-6">
                <span className="font-mono text-sm font-semibold tabular-nums text-[#00E5CC]">
                  01.
                </span>
                <h3 className="mt-3 font-display text-lg font-semibold text-white">
                  Installa sui due dispositivi
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  Installa l’APK Android oppure aggiungi la Web App alla schermata Home su entrambi i telefoni. Non serve creare alcun profilo online.
                </p>
              </div>

              <div className="border-t border-white/15 pt-6">
                <span className="font-mono text-sm font-semibold tabular-nums text-[#00E5CC]">
                  02.
                </span>
                <h3 className="mt-3 font-display text-lg font-semibold text-white">
                  Scansiona sul Radar Bluetooth
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  Avvia la scansione Bluetooth di prossimità o abbina i dispositivi con Codice / QR offline per negoziare le chiavi ECDH P-256.
                </p>
              </div>

              <div className="border-t border-white/15 pt-6">
                <span className="font-mono text-sm font-semibold tabular-nums text-[#00E5CC]">
                  03.
                </span>
                <h3 className="mt-3 font-display text-lg font-semibold text-white">
                  Chatta e invia media protetti
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  Confronta le 60 cifre del Codice di Sicurezza e scambia liberamente testo, immagini, video e file cifrati end-to-end.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: DOWNLOAD APK & LAUNCH WEB APP */}
        <section id="scarica" className="border-t border-white/[0.07] bg-[#090B0E]">
          <div className="mx-auto max-w-[1200px] px-6 py-20 lg:px-8 lg:py-24">
            <div className="rounded-2xl border border-white/[0.08] bg-[#12151B] p-8 sm:p-10 lg:p-12">
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-8 flex flex-col sm:flex-row sm:items-center gap-6">
                  <TTCIcon size={88} variant="artwork" className="shrink-0" />
                  <div>
                    <p className="text-xs font-medium text-[#00E5CC]">
                      Android APK · Web App Offline
                    </p>
                    <h2
                      className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl"
                      style={{ textWrap: 'balance' }}
                    >
                      Porta Tap To Chat sui tuoi dispositivi.
                    </h2>
                    <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-400">
                      Scarica l’app nativa Android con gestione completa dei permessi Bluetooth LE oppure apri subito la versione Web App direttamente dal browser.
                    </p>
                  </div>
                </div>

                <div className="lg:col-span-4 flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={handleDownloadApk}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#00E5CC] px-5 py-3 text-sm font-semibold text-[#031B18] hover:bg-[#33F5E0] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00E5CC]"
                  >
                    <Download className="h-4 w-4 shrink-0" />
                    <span>Scarica APK Android</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenWebApp('radar')}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl border border-white/15 bg-[#090B0E] px-5 py-3 text-sm font-medium text-white hover:border-[#00E5CC]/50 hover:text-[#5CFCEB] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Smartphone className="h-4 w-4 shrink-0 text-[#00E5CC]" />
                    <span>Apri Web App nel Browser</span>
                  </button>

                  <div className="flex justify-center pt-1">
                    <PWAInstallButton compact />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* QUIET FOOTER */}
      <footer className="border-t border-white/[0.07] bg-[#090B0E] pb-safe">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-6 py-10 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <div className="flex items-center gap-3">
            <TTCIcon size={28} variant="vector" />
            <div>
              <p className="font-display text-sm font-semibold text-white">Tap To Chat</p>
              <p className="text-xs text-slate-500">
                Messaggistica Bluetooth offline con crittografia end-to-end
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
            <a href="#funzionalita" className="hover:text-white transition-colors">
              Funzionalità
            </a>
            <a href="#sicurezza" className="hover:text-white transition-colors">
              Sicurezza
            </a>
            <a href="#come-funziona" className="hover:text-white transition-colors">
              Come funziona
            </a>
            {releasesUrl && (
              <a
                href={releasesUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#00E5CC] transition-colors"
              >
                GitHub Releases
              </a>
            )}
            <button
              type="button"
              onClick={() => onOpenWebApp('radar')}
              className="text-[#00E5CC] hover:text-[#5CFCEB] transition-colors cursor-pointer"
            >
              Apri Web App
            </button>
          </div>
        </div>
      </footer>

      {/* APK DOWNLOAD GUIDE MODAL (Shown when hosted outside GitHub Pages without VITE_GITHUB_REPO) */}
      {showApkGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pt-safe pb-safe backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="apk-guide-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#12151B] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <TTCIcon size={44} variant="artwork" />
                <div>
                  <h3 id="apk-guide-title" className="font-display text-lg font-semibold text-white">
                    Scarica APK da GitHub
                  </h3>
                  <p className="text-xs text-slate-400">Compilazione automatica su GitHub Actions</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowApkGuide(false)}
                aria-label="Chiudi guida APK"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ol className="mt-5 space-y-3 text-sm text-slate-300 leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs text-[#00E5CC] pt-0.5">01.</span>
                <span>
                  Apri il tuo repository su GitHub nella sezione <strong className="text-white">Releases</strong> o <strong className="text-white">Actions</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs text-[#00E5CC] pt-0.5">02.</span>
                <span>
                  Scarica il file <span className="font-mono text-xs text-[#5CFCEB]">TapToChat-debug.apk</span> sul dispositivo Android.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs text-[#00E5CC] pt-0.5">03.</span>
                <span>
                  Quando pubblichi questo sito su <strong className="text-white">GitHub Pages</strong>, questo pulsante avvierà il download diretto dell’ultima APK automaticamente.
                </span>
              </li>
            </ol>

            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowApkGuide(false);
                  onOpenWebApp('radar');
                }}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#00E5CC] px-4 py-2.5 text-sm font-semibold text-[#031B18] hover:bg-[#33F5E0] transition-colors cursor-pointer"
              >
                <Check className="h-4 w-4" />
                <span>Prova la Web App</span>
              </button>
              <button
                type="button"
                onClick={() => setShowApkGuide(false)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/10 bg-[#090B0E] px-4 py-2.5 text-sm font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                Chiudi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
