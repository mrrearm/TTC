import { Capacitor, registerPlugin } from '@capacitor/core';
import type { EncryptedEnvelope } from '../types/chat';

// Tap To Chat custom Bluetooth Low Energy GATT Service & Characteristic UUIDs
export const TTC_BLE_SERVICE_UUID = '77c00001-b5a3-f393-e0a9-e50e24dcca9e';
export const TTC_BLE_TXRX_CHAR_UUID = '77c00002-b5a3-f393-e0a9-e50e24dcca9e';

export interface DiscoveredNativeBleDevice {
  id: string;
  name: string;
  rssi: number;
  bonded: boolean;
}

interface TtcBluetoothNativePlugin {
  getStatus(): Promise<{ supported: boolean; enabled: boolean; permissionsGranted: boolean }>;
  ensureReadyAndEnable(): Promise<{
    supported: boolean;
    enabled: boolean;
    permissionsGranted: boolean;
    message: string;
  }>;
  scanDevices(options?: { durationMs?: number }): Promise<{ devices: DiscoveredNativeBleDevice[] }>;
  openBluetoothSettings(): Promise<void>;
}

const TtcBluetooth = registerPlugin<TtcBluetoothNativePlugin>('TtcBluetooth');

export interface BleScanOutcome {
  status: 'connected' | 'discovered-many' | 'disabled' | 'permission-denied' | 'cancelled' | 'unsupported' | 'error';
  deviceId?: string;
  deviceName?: string;
  gattServiceActive?: boolean;
  discoveredDevices?: DiscoveredNativeBleDevice[];
  message: string;
}

interface NavigatorWithBluetooth extends Navigator {
  bluetooth?: {
    requestDevice: (options: {
      acceptAllDevices?: boolean;
      filters?: Array<{ services?: string[]; namePrefix?: string }>;
      optionalServices?: string[];
    }) => Promise<BluetoothDeviceLike>;
  };
}

interface BluetoothDeviceLike {
  id: string;
  name?: string;
  gatt?: {
    connected: boolean;
    connect: () => Promise<{
      getPrimaryService: (uuid: string) => Promise<{
        getCharacteristic: (uuid: string) => Promise<{
          writeValue?: (data: BufferSource) => Promise<void>;
        }>;
      }>;
    }>;
    disconnect: () => void;
  };
  addEventListener?: (event: string, cb: () => void) => void;
}

const activeBleDevices = new Map<string, BluetoothDeviceLike>();

export function isNativeAndroidApp(): boolean {
  return Capacitor.isNativePlatform();
}

export function isWebBluetoothSupported(): boolean {
  if (Capacitor.isNativePlatform()) {
    return true;
  }
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

export async function openSystemBluetoothSettings(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      await TtcBluetooth.openBluetoothSettings();
    } catch {
      // Ignore if plugin unavailable
    }
  }
}

export function rssiToDistanceLabel(rssi: number): string {
  if (rssi >= -48) return '~1,0 m';
  if (rssi >= -60) return '~2,5 m';
  if (rssi >= -72) return '~5,0 m';
  return '~9,0 m';
}

export async function scanNearbyBluetoothDevice(
  onDisconnect?: (deviceId: string) => void
): Promise<BleScanOutcome> {
  // 1. Native Android APK Path via Capacitor TtcBluetooth plugin
  if (Capacitor.isNativePlatform()) {
    try {
      const ready = await TtcBluetooth.ensureReadyAndEnable();
      if (!ready.supported) {
        return {
          status: 'unsupported',
          message: ready.message || 'Bluetooth non supportato su questo dispositivo Android.',
        };
      }
      if (!ready.permissionsGranted) {
        return {
          status: 'permission-denied',
          message:
            ready.message ||
            'Concedi i permessi "Dispositivi nelle vicinanze" ad Android per attivare e usare il Bluetooth.',
        };
      }
      if (!ready.enabled) {
        return {
          status: 'disabled',
          message:
            ready.message ||
            'Il Bluetooth è spento. Attivalo per rilevare i dispositivi vicini.',
        };
      }

      const { devices } = await TtcBluetooth.scanDevices({ durationMs: 4000 });
      if (!devices || devices.length === 0) {
        return {
          status: 'discovered-many',
          discoveredDevices: [],
          message:
            'Bluetooth attivo. Nessun altro dispositivo BLE rilevato nel raggio immediato: assicurati che sia visibile e riprova.',
        };
      }

      return {
        status: 'discovered-many',
        discoveredDevices: devices,
        message: `Bluetooth attivo · ${devices.length} ${
          devices.length === 1 ? 'dispositivo rilevato' : 'dispositivi rilevati'
        } nelle vicinanze.`,
      };
    } catch (err) {
      const msg = (err as Error).message || '';
      if (msg.includes('PERMISSIONS_REQUIRED')) {
        return {
          status: 'permission-denied',
          message: 'Permessi Bluetooth richiesti su Android. Tocca di nuovo o apri le Impostazioni Bluetooth.',
        };
      }
      if (msg.includes('BLUETOOTH_DISABLED')) {
        return {
          status: 'disabled',
          message: 'Bluetooth disattivato. Attivalo per avviare la scansione.',
        };
      }
      return {
        status: 'error',
        message: `Errore Bluetooth nativo: ${msg || 'riprova tra un istante.'}`,
      };
    }
  }

  // 2. Web Browser Path via Web Bluetooth API
  const nav = navigator as NavigatorWithBluetooth;
  if (!nav.bluetooth) {
    return {
      status: 'unsupported',
      message:
        'Web Bluetooth non è attivo in questo browser. Usa Chrome/Edge, l’APK Android oppure connettiti tramite Canale Locale / Codice Offline.',
    };
  }

  try {
    const device = await nav.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: [TTC_BLE_SERVICE_UUID, 'generic_access', 'device_information'],
    });

    let gattServiceActive = false;
    if (device.gatt) {
      try {
        const server = await device.gatt.connect();
        try {
          await server.getPrimaryService(TTC_BLE_SERVICE_UUID);
          gattServiceActive = true;
        } catch {
          gattServiceActive = false;
        }
      } catch {
        // Paired/selected but GATT connection declined by peripheral
      }
    }

    const deviceId = `ble-${device.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || crypto.randomUUID().slice(0, 8)}`;
    activeBleDevices.set(deviceId, device);

    if (device.addEventListener && onDisconnect) {
      device.addEventListener('gattserverdisconnected', () => {
        activeBleDevices.delete(deviceId);
        onDisconnect(deviceId);
      });
    }

    return {
      status: 'connected',
      deviceId,
      deviceName: device.name || 'Dispositivo Bluetooth BLE',
      gattServiceActive,
      message: gattServiceActive
        ? `Connesso a ${device.name || 'dispositivo'} tramite servizio GATT Tap To Chat.`
        : `Dispositivo Bluetooth "${device.name || 'Senza nome'}" abbinato in prossimità.`,
    };
  } catch (err) {
    const error = err as Error;
    if (error.name === 'NotFoundError' || /cancel/i.test(error.message)) {
      return {
        status: 'cancelled',
        message: 'Scansione Bluetooth annullata.',
      };
    }
    return {
      status: 'error',
      message:
        error.message ||
        'Impossibile avviare la scansione Bluetooth in questa finestra protetta. Usa il Radar Locale o il Codice Offline.',
    };
  }
}

export function disconnectBluetoothDevice(deviceId: string): void {
  const dev = activeBleDevices.get(deviceId);
  if (dev?.gatt?.connected) {
    try {
      dev.gatt.disconnect();
    } catch {
      // Ignore
    }
  }
  activeBleDevices.delete(deviceId);
}

/**
 * Local Zero-Internet Multi-Tab / Multi-Window Mesh via BroadcastChannel.
 * Lets two open Tap To Chat instances discover each other and perform real ECDH + AES-GCM messaging offline.
 */
export type LocalMeshPacket =
  | {
      type: 'ANNOUNCE';
      deviceId: string;
      displayName: string;
      deviceModel: string;
      publicKeyJwk: JsonWebKey;
      timestamp: number;
    }
  | {
      type: 'LEAVE';
      deviceId: string;
    }
  | {
      type: 'ENCRYPTED_MESSAGE';
      envelope: EncryptedEnvelope;
    }
  | {
      type: 'TYPING';
      fromId: string;
      toId: string;
      isTyping: boolean;
    }
  | {
      type: 'READ_ACK';
      fromId: string;
      toId: string;
      messageId: string;
    };

export class LocalProximityChannel {
  private channel: BroadcastChannel | null = null;
  private listener: ((packet: LocalMeshPacket) => void) | null = null;

  constructor(channelName = 'ttc-offline-proximity-v1') {
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(channelName);
      this.channel.onmessage = (event: MessageEvent<LocalMeshPacket>) => {
        if (this.listener && event.data) {
          this.listener(event.data);
        }
      };
    }
  }

  onPacket(cb: (packet: LocalMeshPacket) => void): void {
    this.listener = cb;
  }

  send(packet: LocalMeshPacket): void {
    try {
      this.channel?.postMessage(packet);
    } catch {
      // Ignore closed channel
    }
  }

  close(): void {
    try {
      this.channel?.close();
    } catch {
      // Ignore
    }
    this.channel = null;
  }
}

/**
 * Offline Zero-Server WebRTC DataChannel Pairing.
 * Uses iceServers: [] so peers connect strictly over local network / Wi-Fi Direct / hotspot via copy/QR SDP exchange.
 */
export interface OfflineRtcSession {
  peerConnection: RTCPeerConnection;
  dataChannel: RTCDataChannel | null;
  sendEnvelope: (envelope: EncryptedEnvelope) => boolean;
  close: () => void;
}

interface CompactSdpPayload {
  t: 'offer' | 'answer';
  id: string;
  n: string;
  m: string;
  k: JsonWebKey;
  s: string;
}

function waitForIceGathering(pc: RTCPeerConnection, timeoutMs = 1800): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, timeoutMs);
    const onState = () => {
      if (pc.iceGatheringState === 'complete') {
        clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', onState);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', onState);
  });
}

export async function createOfflineRtcOffer(
  profile: { deviceId: string; displayName: string; deviceModel: string },
  publicKeyJwk: JsonWebKey,
  callbacks: {
    onOpen: () => void;
    onEnvelope: (envelope: EncryptedEnvelope) => void;
    onClose: () => void;
  }
): Promise<{ code: string; session: OfflineRtcSession }> {
  const pc = new RTCPeerConnection({ iceServers: [] });
  const dc = pc.createDataChannel('ttc-e2ee', { ordered: true });

  dc.onopen = () => callbacks.onOpen();
  dc.onclose = () => callbacks.onClose();
  dc.onmessage = (ev) => {
    try {
      const parsed = JSON.parse(String(ev.data)) as EncryptedEnvelope;
      callbacks.onEnvelope(parsed);
    } catch {
      // Ignore malformed packet
    }
  };

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  await waitForIceGathering(pc);

  const payload: CompactSdpPayload = {
    t: 'offer',
    id: profile.deviceId,
    n: profile.displayName,
    m: profile.deviceModel,
    k: publicKeyJwk,
    s: pc.localDescription?.sdp || '',
  };

  const encoded = `TTC1:${btoa(unescape(encodeURIComponent(JSON.stringify(payload))))}`;

  return {
    code: encoded,
    session: {
      peerConnection: pc,
      dataChannel: dc,
      sendEnvelope: (envelope) => {
        if (dc.readyState === 'open') {
          dc.send(JSON.stringify(envelope));
          return true;
        }
        return false;
      },
      close: () => {
        dc.close();
        pc.close();
      },
    },
  };
}

export async function acceptOfflineRtcOffer(
  offerCode: string,
  profile: { deviceId: string; displayName: string; deviceModel: string },
  publicKeyJwk: JsonWebKey,
  callbacks: {
    onOpen: () => void;
    onEnvelope: (envelope: EncryptedEnvelope) => void;
    onClose: () => void;
  }
): Promise<{
  answerCode: string;
  remotePeer: { id: string; name: string; model: string; publicKeyJwk: JsonWebKey };
  session: OfflineRtcSession;
}> {
  const cleaned = offerCode.trim().replace(/^TTC1:/, '');
  const decoded = JSON.parse(decodeURIComponent(escape(atob(cleaned)))) as CompactSdpPayload;
  if (decoded.t !== 'offer' || !decoded.s || !decoded.k) {
    throw new Error('Codice di invito Tap To Chat non valido.');
  }

  const pc = new RTCPeerConnection({ iceServers: [] });
  let activeChannel: RTCDataChannel | null = null;

  pc.ondatachannel = (event) => {
    activeChannel = event.channel;
    activeChannel.onopen = () => callbacks.onOpen();
    activeChannel.onclose = () => callbacks.onClose();
    activeChannel.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.data)) as EncryptedEnvelope;
        callbacks.onEnvelope(parsed);
      } catch {
        // Ignore
      }
    };
  };

  await pc.setRemoteDescription({ type: 'offer', sdp: decoded.s });
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  await waitForIceGathering(pc);

  const answerPayload: CompactSdpPayload = {
    t: 'answer',
    id: profile.deviceId,
    n: profile.displayName,
    m: profile.deviceModel,
    k: publicKeyJwk,
    s: pc.localDescription?.sdp || '',
  };

  const answerCode = `TTC2:${btoa(unescape(encodeURIComponent(JSON.stringify(answerPayload))))}`;

  return {
    answerCode,
    remotePeer: {
      id: decoded.id,
      name: decoded.n,
      model: decoded.m,
      publicKeyJwk: decoded.k,
    },
    session: {
      peerConnection: pc,
      dataChannel: activeChannel,
      sendEnvelope: (envelope) => {
        if (activeChannel && activeChannel.readyState === 'open') {
          activeChannel.send(JSON.stringify(envelope));
          return true;
        }
        return false;
      },
      close: () => {
        activeChannel?.close();
        pc.close();
      },
    },
  };
}

export async function completeOfflineRtcAnswer(
  session: OfflineRtcSession,
  answerCode: string
): Promise<{ id: string; name: string; model: string; publicKeyJwk: JsonWebKey }> {
  const cleaned = answerCode.trim().replace(/^TTC2:/, '');
  const decoded = JSON.parse(decodeURIComponent(escape(atob(cleaned)))) as CompactSdpPayload;
  if (decoded.t !== 'answer' || !decoded.s || !decoded.k) {
    throw new Error('Codice di risposta Tap To Chat non valido.');
  }

  await session.peerConnection.setRemoteDescription({ type: 'answer', sdp: decoded.s });
  return {
    id: decoded.id,
    name: decoded.n,
    model: decoded.m,
    publicKeyJwk: decoded.k,
  };
}
