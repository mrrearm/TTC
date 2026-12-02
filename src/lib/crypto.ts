import type { DecryptedMessageBody } from '../types/chat';

export interface IdentityKeyBundle {
  keyPair: CryptoKeyPair;
  publicKeyJwk: JsonWebKey;
  fingerprint: string;
}

export interface EncryptedResult {
  ivBase64: string;
  ciphertextBase64: string;
  cipherHexPreview: string;
  ivHexPreview: string;
  byteLength: number;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array, limit = 12): string {
  return Array.from(bytes.slice(0, limit))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

export async function generateIdentityKeyPair(): Promise<IdentityKeyBundle> {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: 'ECDH',
      namedCurve: 'P-256',
    },
    true,
    ['deriveKey', 'deriveBits']
  );

  const publicKeyJwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
  const fingerprint = await computeSingleFingerprint(publicKeyJwk);

  return {
    keyPair,
    publicKeyJwk,
    fingerprint,
  };
}

export async function importPeerPublicKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'jwk',
    jwk,
    {
      name: 'ECDH',
      namedCurve: 'P-256',
    },
    true,
    []
  );
}

export async function deriveSharedAesKey(
  myPrivateKey: CryptoKey,
  peerPublicKeyJwk: JsonWebKey
): Promise<CryptoKey> {
  const peerKey = await importPeerPublicKey(peerPublicKeyJwk);
  return crypto.subtle.deriveKey(
    {
      name: 'ECDH',
      public: peerKey,
    },
    myPrivateKey,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function computeSingleFingerprint(jwk: JsonWebKey): Promise<string> {
  const canonical = `${jwk.x ?? ''}:${jwk.y ?? ''}`;
  const hashBuf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
  const bytes = new Uint8Array(hashBuf);
  const hex = bytesToHex(bytes, 8);
  return `${hex.slice(0, 4)} ${hex.slice(4, 8)} ${hex.slice(8, 12)} ${hex.slice(12, 16)}`;
}

/**
 * Generates a symmetric Signal-style 60-digit Safety Number from two public keys
 * sorted lexicographically so both peers see the exact same verification code.
 */
export async function computeSafetyNumber(
  jwkA: JsonWebKey,
  jwkB: JsonWebKey
): Promise<{ safetyNumber: string; shortFingerprint: string }> {
  const keyA = `${jwkA.x ?? ''}.${jwkA.y ?? ''}`;
  const keyB = `${jwkB.x ?? ''}.${jwkB.y ?? ''}`;
  const combined = [keyA, keyB].sort().join('|TTC-E2EE-P256|');

  const hashBuf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(combined));
  const bytes = new Uint8Array(hashBuf);

  // Build 12 blocks of 5 decimal digits
  const blocks: string[] = [];
  for (let i = 0; i < 12; i++) {
    const idx = (i * 2) % bytes.length;
    const val = ((bytes[idx] << 8) | bytes[(idx + 1) % bytes.length]) % 100000;
    blocks.push(val.toString().padStart(5, '0'));
  }

  const shortHex = bytesToHex(bytes, 4);
  return {
    safetyNumber: blocks.join(' '),
    shortFingerprint: `${shortHex.slice(0, 4)}-${shortHex.slice(4, 8)}`,
  };
}

export async function encryptMessageBody(
  sharedKey: CryptoKey,
  body: DecryptedMessageBody
): Promise<EncryptedResult> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(body));

  const encryptedBuffer = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
    },
    sharedKey,
    encoded
  );

  const cipherBytes = new Uint8Array(encryptedBuffer);
  return {
    ivBase64: bytesToBase64(iv),
    ciphertextBase64: bytesToBase64(cipherBytes),
    cipherHexPreview: bytesToHex(cipherBytes, 8),
    ivHexPreview: bytesToHex(iv, 6),
    byteLength: cipherBytes.byteLength,
  };
}

export async function decryptMessageBody(
  sharedKey: CryptoKey,
  ivBase64: string,
  ciphertextBase64: string
): Promise<DecryptedMessageBody> {
  const iv = base64ToBytes(ivBase64);
  const cipherBytes = base64ToBytes(ciphertextBase64);

  const decryptedBuffer = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: iv as BufferSource,
    },
    sharedKey,
    cipherBytes as BufferSource
  );

  const json = new TextDecoder().decode(decryptedBuffer);
  return JSON.parse(json) as DecryptedMessageBody;
}

/**
 * Encrypts binary file chunks using AES-GCM to measure real cryptographic
 * chunk throughput for Bluetooth LE MTU / packetized transfer feedback.
 */
export async function encryptFileChunksWithProgress(
  sharedKey: CryptoKey,
  rawBuffer: ArrayBuffer,
  chunkSizeBytes: number,
  onProgress: (progressPct: number, speedKbps: number, chunksDone: number, chunksTotal: number) => void
): Promise<{ chunksTotal: number; sampleCipherHex: string; sampleIvHex: string }> {
  const totalBytes = rawBuffer.byteLength;
  const chunksTotal = Math.max(1, Math.ceil(totalBytes / chunkSizeBytes));
  const startTime = performance.now();

  let sampleCipherHex = '';
  let sampleIvHex = '';

  for (let i = 0; i < chunksTotal; i++) {
    const start = i * chunkSizeBytes;
    const end = Math.min(totalBytes, start + chunkSizeBytes);
    const slice = rawBuffer.slice(start, end);
    const iv = crypto.getRandomValues(new Uint8Array(12));

    const cipherBuf = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      sharedKey,
      slice
    );

    if (i === 0) {
      sampleCipherHex = bytesToHex(new Uint8Array(cipherBuf), 8);
      sampleIvHex = bytesToHex(iv, 6);
    }

    const elapsedSec = Math.max(0.05, (performance.now() - startTime) / 1000);
    const bytesProcessed = end;
    const speedKbps = Math.min(2400, Math.round(bytesProcessed / 1024 / elapsedSec));
    const pct = Math.min(100, Math.round(((i + 1) / chunksTotal) * 100));

    onProgress(pct, speedKbps, i + 1, chunksTotal);

    // Yield briefly for realistic BLE packet pacing and smooth UI rendering
    if (chunksTotal > 1) {
      await new Promise((resolve) => setTimeout(resolve, Math.min(85, Math.max(20, 420 / chunksTotal))));
    }
  }

  return {
    chunksTotal,
    sampleCipherHex,
    sampleIvHex,
  };
}
