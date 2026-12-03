import type { ChatMessage, LocalProfile } from '../types/chat';

const DB_NAME = 'tap-to-chat-offline-db';
const DB_VERSION = 1;
const STORE_MESSAGES = 'messages';
const PROFILE_KEY = 'ttc_local_profile_v1';
const VERIFIED_PEERS_KEY = 'ttc_verified_peers_v1';
const DELETED_PEERS_KEY = 'ttc_deleted_peers_v1';
const DEMO_SEEDED_KEY = 'ttc_demo_seeded_v1';

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_MESSAGES)) {
        const store = db.createObjectStore(STORE_MESSAGES, { keyPath: 'id' });
        store.createIndex('peerId', 'peerId', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

export function loadLocalProfile(): LocalProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      return JSON.parse(raw) as LocalProfile;
    }
  } catch {
    // Ignore storage error
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  let model = 'Dispositivo Locale';
  if (/iPhone/i.test(ua)) model = 'iPhone';
  else if (/iPad/i.test(ua)) model = 'iPad';
  else if (/Android/i.test(ua)) model = 'Android';
  else if (/Mac/i.test(ua)) model = 'MacBook';
  else if (/Windows/i.test(ua)) model = 'Windows PC';
  else if (/Linux/i.test(ua)) model = 'Linux';

  const randomTag = Math.floor(100 + Math.random() * 900);
  const profile: LocalProfile = {
    deviceId: `ttc-${crypto.randomUUID().slice(0, 8)}`,
    displayName: `Utente ${randomTag}`,
    deviceModel: model,
    discoverable: true,
    showEncryptionMeta: true,
  };

  saveLocalProfile(profile);
  return profile;
}

export function saveLocalProfile(profile: LocalProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage error
  }
}

export function loadVerifiedPeerIds(): Set<string> {
  try {
    const raw = localStorage.getItem(VERIFIED_PEERS_KEY);
    if (raw) {
      return new Set(JSON.parse(raw) as string[]);
    }
  } catch {
    // Ignore
  }
  return new Set();
}

export function saveVerifiedPeerIds(ids: Set<string>): void {
  try {
    localStorage.setItem(VERIFIED_PEERS_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore
  }
}

export function loadDeletedPeerIds(): Set<string> {
  try {
    const raw = localStorage.getItem(DELETED_PEERS_KEY);
    if (raw) {
      return new Set(JSON.parse(raw) as string[]);
    }
  } catch {
    // Ignore
  }
  return new Set();
}

export function saveDeletedPeerIds(ids: Set<string>): void {
  try {
    localStorage.setItem(DELETED_PEERS_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore
  }
}

export function hasSeededInitialDemo(): boolean {
  try {
    return localStorage.getItem(DEMO_SEEDED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markInitialDemoSeeded(): void {
  try {
    localStorage.setItem(DEMO_SEEDED_KEY, '1');
  } catch {
    // Ignore
  }
}

export async function saveMessageOffline(message: ChatMessage): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_MESSAGES, 'readwrite');
      tx.objectStore(STORE_MESSAGES).put(message);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadAllMessagesOffline(): Promise<Record<string, ChatMessage[]>> {
  const db = await openDatabase();
  if (!db) return {};
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_MESSAGES, 'readonly');
      const req = tx.objectStore(STORE_MESSAGES).getAll();
      req.onsuccess = () => {
        const grouped: Record<string, ChatMessage[]> = {};
        const items = (req.result as ChatMessage[]) || [];
        items.sort((a, b) => a.timestamp - b.timestamp);
        for (const msg of items) {
          if (!grouped[msg.peerId]) grouped[msg.peerId] = [];
          grouped[msg.peerId].push(msg);
        }
        resolve(grouped);
      };
      req.onerror = () => resolve({});
    } catch {
      resolve({});
    }
  });
}

export async function clearPeerMessagesOffline(peerId: string): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_MESSAGES, 'readwrite');
      const store = tx.objectStore(STORE_MESSAGES);
      const index = store.index('peerId');
      const req = index.getAllKeys(peerId);
      req.onsuccess = () => {
        for (const key of req.result) {
          store.delete(key);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
