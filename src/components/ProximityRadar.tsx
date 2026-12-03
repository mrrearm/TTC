import React from 'react';
import { Bluetooth, BluetoothSearching, Link2, Lock, Radio, ShieldCheck, Smartphone } from 'lucide-react';
import type { PeerDevice } from '../types/chat';
import { isNativeAndroidApp } from '../lib/transport';

interface ProximityRadarProps {
  peers: PeerDevice[];
  isScanning: boolean;
  bleSupported: boolean;
  scanNotice: string | null;
  needsBleSettings?: boolean;
  myDeviceName: string;
  myFingerprint: string;
  onScanBluetooth: () => void;
  onOpenBluetoothSettings?: () => void;
  onSelectPeer: (peerId: string) => void;
  onOpenOfflinePairing: () => void;
  onOpenSecondDeviceTip: () => void;
}

function getTransportLabel(transport: PeerDevice['transport']): string {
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

export const ProximityRadar: React.FC<ProximityRadarProps> = ({
  peers,
  isScanning,
  bleSupported,
  scanNotice,
  needsBleSettings = false,
  myDeviceName,
  myFingerprint,
  onScanBluetooth,
  onOpenBluetoothSettings,
  onSelectPeer,
  onOpenOfflinePairing,
  onOpenSecondDeviceTip,
}) => {
  const isNativeApk = isNativeAndroidApp();
  // Position discovered peers smoothly around the radar circumference
  const radarPositions = [
    { x: 24, y: 27 },
    { x: 75, y: 31 },
    { x: 73, y: 72 },
    { x: 25, y: 70 },
    { x: 50, y: 17 },
  ];

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-[#090B0E] px-5 py-6 sm:px-8 lg:px-10">
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-between gap-8">
        {/* Top Heading */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium text-[#00E5CC]">Radar Bluetooth di prossimità</p>
            <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Tocca un dispositivo vicino per chattare
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-slate-400">
              Nessun server, nessuna connessione internet. Seleziona un contatto nel raggio Bluetooth per avviare uno scambio chiavi ECDH P-256.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onScanBluetooth}
              disabled={isScanning}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#00E5CC] px-4 py-2.5 text-sm font-semibold text-[#031B18] hover:bg-[#33F5E0] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00E5CC]"
            >
              {isScanning ? (
                <BluetoothSearching className="h-4 w-4 animate-pulse" />
              ) : (
                <Bluetooth className="h-4 w-4" />
              )}
              <span>{isScanning ? 'Scansione Bluetooth...' : 'Scansiona Bluetooth'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenOfflinePairing}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-[#12151B] px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-[#00E5CC]/40 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Link2 className="h-4 w-4 text-[#00E5CC]" />
              <span>Abbina con Codice / QR</span>
            </button>
          </div>
        </div>

        {scanNotice && (
          <div className="rounded-xl border border-[#00E5CC]/25 bg-[#12151B] px-4 py-3 text-sm text-slate-200 flex flex-wrap items-center justify-between gap-3">
            <span>{scanNotice}</span>
            {needsBleSettings && onOpenBluetoothSettings ? (
              <button
                type="button"
                onClick={onOpenBluetoothSettings}
                className="text-xs font-semibold text-[#00E5CC] hover:text-[#5CFCEB] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Apri impostazioni Bluetooth
              </button>
            ) : (
              !bleSupported &&
                !isNativeApk && (
                  <button
                    type="button"
                    onClick={onOpenSecondDeviceTip}
                    className="text-xs font-medium text-[#00E5CC] hover:text-[#5CFCEB] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Testa con 2 schede
                  </button>
                )
            )}
          </div>
        )}

        {/* Interactive Proximity Radar Canvas */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 relative flex min-h-[340px] sm:min-h-[380px] items-center justify-center overflow-hidden rounded-2xl border border-white/[0.07] bg-[#12151B] p-6">
            {/* Concentric Static Rings */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-[290px] w-[290px] sm:h-[330px] sm:w-[330px] rounded-full border border-white/[0.05]" />
              <div className="absolute h-[205px] w-[205px] sm:h-[235px] sm:w-[235px] rounded-full border border-white/[0.07]" />
              <div className="absolute h-[120px] w-[120px] sm:h-[140px] sm:w-[140px] rounded-full border border-[#00E5CC]/20" />
              {/* Expanding Aqua Splash Pulses */}
              <div className="animate-radar-ring absolute h-[320px] w-[320px] rounded-full border border-[#00E5CC]/35" />
              <div className="animate-radar-ring-delayed absolute h-[320px] w-[320px] rounded-full border border-[#00E5CC]/25" />
              <div className="animate-radar-ring-delayed-2 absolute h-[320px] w-[320px] rounded-full border border-[#00E5CC]/15" />
            </div>

            {/* Center Node = This Device */}
            <div className="relative z-10 flex flex-col items-center text-center">
              <button
                type="button"
                onClick={onScanBluetooth}
                aria-label="Avvia scansione Bluetooth nelle vicinanze"
                className="group flex h-20 w-20 items-center justify-center rounded-full border border-[#00E5CC]/50 bg-[#090B0E] shadow-[0_0_40px_rgba(0,229,204,0.18)] hover:border-[#00E5CC] active:scale-95 transition-transform cursor-pointer"
              >
                <Radio className="h-8 w-8 text-[#00E5CC] group-hover:scale-105 transition-transform" />
              </button>
              <span className="mt-2.5 text-xs font-semibold text-white">{myDeviceName}</span>
              <span className="font-mono text-[11px] tabular-nums text-slate-400">
                {myFingerprint.slice(0, 9)}
              </span>
            </div>

            {/* Discovered Peer Nodes on Radar */}
            {peers.slice(0, 5).map((peer, idx) => {
              const pos = radarPositions[idx % radarPositions.length];
              return (
                <button
                  key={peer.id}
                  type="button"
                  onClick={() => onSelectPeer(peer.id)}
                  style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                  className="group absolute z-20 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00E5CC] rounded-xl p-1"
                >
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-full border text-sm font-semibold transition-transform group-hover:scale-110 ${
                      peer.connected
                        ? 'border-[#00E5CC] bg-[#00E5CC]/15 text-[#5CFCEB]'
                        : 'border-white/15 bg-[#1A1F28] text-slate-200 group-hover:border-[#00E5CC]/60'
                    }`}
                  >
                    {peer.initials}
                  </div>
                  <span className="mt-1.5 max-w-[110px] truncate rounded-md bg-[#090B0E]/90 px-2 py-0.5 text-xs font-medium text-white">
                    {peer.name}
                  </span>
                  <span className="font-mono text-[10px] tabular-nums text-slate-400">
                    {peer.distanceLabel} · {peer.rssi} dBm
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Panel: Discovered Devices List */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#12151B] p-5">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                <h2 className="font-display text-base font-semibold text-white">
                  Dispositivi nel raggio
                </h2>
                <span className="font-mono text-xs tabular-nums text-slate-400">
                  {peers.length} {peers.length === 1 ? 'trovato' : 'trovati'}
                </span>
              </div>

              <div className="mt-2 divide-y divide-white/[0.06]">
                {peers.map((peer) => (
                  <button
                    key={peer.id}
                    type="button"
                    onClick={() => onSelectPeer(peer.id)}
                    className="flex w-full min-h-[64px] items-center justify-between gap-3 py-3 text-left hover:bg-white/[0.03] -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1A1F28] border border-white/10 text-xs font-semibold text-[#5CFCEB]">
                        {peer.initials}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-semibold text-white">
                            {peer.name}
                          </span>
                          {peer.verified && (
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#00E5CC]" aria-label="Contatto verificato" />
                          )}
                        </div>
                        <p className="truncate text-xs text-slate-400">
                          {peer.deviceModel} · {getTransportLabel(peer.transport)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="block font-mono text-xs tabular-nums text-[#00E5CC]">
                        {peer.distanceLabel}
                      </span>
                      <span className="block font-mono text-[11px] tabular-nums text-slate-500">
                        {peer.rssi} dBm
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-white/[0.06] space-y-3">
              <div className="flex items-start gap-2.5 text-xs text-slate-400 leading-relaxed">
                <Lock className="h-4 w-4 text-[#00E5CC] shrink-0 mt-0.5" />
                <span>
                  Ogni sessione genera chiavi effimere ECDH P-256 con cifratura AES-256-GCM. Foto, video e documenti vengono cifrati sul dispositivo prima dell’invio.
                </span>
              </div>
              {!isNativeApk && (
                <button
                  type="button"
                  onClick={onOpenSecondDeviceTip}
                  className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#1A1F28] px-3 py-2 text-xs font-medium text-slate-200 hover:border-[#00E5CC]/40 hover:text-white transition-colors cursor-pointer"
                >
                  <Smartphone className="h-3.5 w-3.5 text-[#00E5CC]" />
                  <span>Prova connessione reale tra due schede</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
