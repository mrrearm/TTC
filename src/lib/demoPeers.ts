import {
  computeSafetyNumber,
  decryptMessageBody,
  deriveSharedAesKey,
  encryptMessageBody,
  generateIdentityKeyPair,
  type IdentityKeyBundle,
} from './crypto';
import type { DecryptedMessageBody, EncryptedEnvelope, PeerDevice } from '../types/chat';

import ttcIconArtwork from '../assets/images/ttc_app_icon_1796244551501.jpg';
import sampleArchPhoto from '../assets/images/sample_architecture_photo_1796244554403.jpg';
import sampleMountainPhoto from '../assets/images/sample_mountain_photo_1796244555963.jpg';

export const TTC_ICON_ARTWORK = ttcIconArtwork;
export const SAMPLE_ARCH_PHOTO = sampleArchPhoto;
export const SAMPLE_MOUNTAIN_PHOTO = sampleMountainPhoto;

export interface SimulatedNearbyNode {
  peer: PeerDevice;
  identity: IdentityKeyBundle;
  replyIndex: number;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatClock(ts: number): string {
  return new Date(ts).toLocaleTimeString('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export async function createNearbyDemoNodes(
  myPublicKeyJwk: JsonWebKey,
  verifiedIds: Set<string>
): Promise<SimulatedNearbyNode[]> {
  const [elenaId, marcoId] = await Promise.all([
    generateIdentityKeyPair(),
    generateIdentityKeyPair(),
  ]);

  const [elenaSafety, marcoSafety] = await Promise.all([
    computeSafetyNumber(myPublicKeyJwk, elenaId.publicKeyJwk),
    computeSafetyNumber(myPublicKeyJwk, marcoId.publicKeyJwk),
  ]);

  const now = Date.now();

  return [
    {
      identity: elenaId,
      replyIndex: 0,
      peer: {
        id: 'nearby-elena',
        name: 'Elena Rossi',
        deviceModel: 'iPhone 16 Pro',
        transport: 'demo-nearby',
        rssi: -46,
        distanceLabel: '~1,8 m',
        publicKeyJwk: elenaId.publicKeyJwk,
        safetyNumber: elenaSafety.safetyNumber,
        shortFingerprint: elenaSafety.shortFingerprint,
        verified: verifiedIds.has('nearby-elena'),
        connected: true,
        lastSeen: now,
        unreadCount: 1,
        initials: 'ER',
        accentHue: 'aqua',
        keyRotatedAt: now,
      },
    },
    {
      identity: marcoId,
      replyIndex: 0,
      peer: {
        id: 'nearby-marco',
        name: 'Marco Conti',
        deviceModel: 'Pixel 9 Pro',
        transport: 'demo-nearby',
        rssi: -62,
        distanceLabel: '~4,5 m',
        publicKeyJwk: marcoId.publicKeyJwk,
        safetyNumber: marcoSafety.safetyNumber,
        shortFingerprint: marcoSafety.shortFingerprint,
        verified: verifiedIds.has('nearby-marco'),
        connected: false,
        lastSeen: now - 15000,
        unreadCount: 0,
        initials: 'MC',
        accentHue: 'teal',
        keyRotatedAt: now,
      },
    },
  ];
}

/**
 * Generates an authentic AES-256-GCM encrypted reply from a local simulated nearby node
 * after genuinely decrypting the user's incoming encrypted envelope.
 */
export async function generateEncryptedPeerReply(
  node: SimulatedNearbyNode,
  myPublicKeyJwk: JsonWebKey,
  myDeviceId: string,
  incomingEnvelope: EncryptedEnvelope
): Promise<{
  replyEnvelope: EncryptedEnvelope;
  cipherPreview: string;
  ivPreview: string;
  byteLength: number;
  decryptedIncomingKind: DecryptedMessageBody['kind'];
}> {
  const peerSharedKey = await deriveSharedAesKey(node.identity.keyPair.privateKey, myPublicKeyJwk);
  const incoming = await decryptMessageBody(
    peerSharedKey,
    incomingEnvelope.iv,
    incomingEnvelope.ciphertext
  );

  let replyBody: DecryptedMessageBody;
  const lower = (incoming.text || '').toLowerCase();

  if (incoming.kind === 'image') {
    replyBody = {
      kind: 'text',
      text: `Immagine "${incoming.attachment?.name || 'foto'}" ricevuta e decifrata correttamente via canale crittografato (${formatBytes(incoming.attachment?.size || 0)}). Nitidissima!`,
    };
  } else if (incoming.kind === 'video') {
    replyBody = {
      kind: 'text',
      text: `Video "${incoming.attachment?.name || 'clip'}" trasferito a pacchetti senza internet. Tutto verificato con AES-256-GCM.`,
    };
  } else if (incoming.kind === 'file') {
    replyBody = {
      kind: 'text',
      text: `File "${incoming.attachment?.name || 'documento'}" ricevuto integro (${formatBytes(incoming.attachment?.size || 0)}). Lo salvo in locale.`,
    };
  } else if (lower.includes('foto') || lower.includes('immagin') || lower.includes('scatto')) {
    const photoUrl = node.peer.id === 'nearby-elena' ? SAMPLE_ARCH_PHOTO : SAMPLE_MOUNTAIN_PHOTO;
    const photoName =
      node.peer.id === 'nearby-elena' ? 'padiglione_crepuscolo.jpg' : 'dolomiti_lago_sera.jpg';
    replyBody = {
      kind: 'image',
      text: 'Eccoti lo scatto in alta qualità, inviato direttamente offline!',
      attachment: {
        name: photoName,
        mimeType: 'image/jpeg',
        size: 1482900,
        dataUrl: photoUrl,
        chunksTotal: 24,
        chunksTransferred: 24,
      },
    };
  } else if (lower.includes('chiav') || lower.includes('sicur') || lower.includes('codic')) {
    replyBody = {
      kind: 'text',
      text: `Il mio codice di sicurezza coincide: ${node.peer.shortFingerprint}. Nessun server intermedio, solo il nostro tunnel diretto.`,
    };
  } else {
    const replies =
      node.peer.id === 'nearby-elena'
        ? [
            'Ricevuto in locale! Anche in modalità aereo la consegna è istantanea. Se vuoi mandami una foto o un file.',
            'Perfetto, tutto cifrato end-to-end. Prova a scrivermi "foto" se vuoi ricevere uno scatto di prova dal mio dispositivo.',
            'Ottimo segnale Bluetooth (-46 dBm). La conversazione resta salvata solo sul dispositivo.',
          ]
        : [
            'Ciao! Segnale agganciato in prossimità senza Wi-Fi né rete mobile.',
            'Ricevuto e decifrato. Puoi trascinare qui immagini, video o documenti PDF per testarli subito.',
            'Confermo: crittografia ECDH P-256 attiva. Scrivimi "foto" se vuoi vedere uno scatto dalle Dolomiti.',
          ];
    replyBody = {
      kind: 'text',
      text: replies[node.replyIndex % replies.length],
    };
    node.replyIndex += 1;
  }

  const encrypted = await encryptMessageBody(peerSharedKey, replyBody);
  const replyEnvelope: EncryptedEnvelope = {
    id: `msg-${crypto.randomUUID().slice(0, 10)}`,
    fromId: node.peer.id,
    toId: myDeviceId,
    iv: encrypted.ivBase64,
    ciphertext: encrypted.ciphertextBase64,
    timestamp: Date.now(),
  };

  return {
    replyEnvelope,
    cipherPreview: encrypted.cipherHexPreview,
    ivPreview: encrypted.ivHexPreview,
    byteLength: encrypted.byteLength,
    decryptedIncomingKind: incoming.kind,
  };
}
