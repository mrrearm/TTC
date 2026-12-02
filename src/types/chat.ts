export type TransportMode = 'bluetooth' | 'local-channel' | 'webrtc-offline' | 'demo-nearby';

export type MessageKind = 'text' | 'image' | 'video' | 'file' | 'system';

export type MessageStatus = 'encrypting' | 'sending' | 'delivered' | 'read' | 'failed';

export interface AttachmentPayload {
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string;
  chunksTotal: number;
  chunksTransferred: number;
  durationSec?: number;
}

export interface ChatMessage {
  id: string;
  peerId: string;
  sender: 'me' | 'peer' | 'system';
  kind: MessageKind;
  text?: string;
  attachment?: AttachmentPayload;
  timestamp: number;
  encrypted: boolean;
  algorithm?: 'ECDH P-256 + AES-256-GCM';
  cipherPreview?: string;
  ivPreview?: string;
  payloadBytes?: number;
  status: MessageStatus;
  transferProgress?: number;
  transferSpeedKbps?: number;
}

export interface PeerDevice {
  id: string;
  name: string;
  deviceModel: string;
  transport: TransportMode;
  rssi: number;
  distanceLabel: string;
  publicKeyJwk: JsonWebKey | null;
  safetyNumber: string;
  shortFingerprint: string;
  verified: boolean;
  connected: boolean;
  isTyping?: boolean;
  lastSeen: number;
  unreadCount: number;
  initials: string;
  accentHue: 'aqua' | 'slate' | 'teal';
  keyRotatedAt: number;
  gattServiceActive?: boolean;
}

export interface LocalProfile {
  deviceId: string;
  displayName: string;
  deviceModel: string;
  discoverable: boolean;
  showEncryptionMeta: boolean;
}

export interface EncryptedEnvelope {
  id: string;
  fromId: string;
  toId: string;
  iv: string;
  ciphertext: string;
  timestamp: number;
}

export interface DecryptedMessageBody {
  kind: Exclude<MessageKind, 'system'>;
  text?: string;
  attachment?: AttachmentPayload;
}
