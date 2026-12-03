import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bluetooth,
  Globe,
  Link2,
  Lock,
  MessageSquare,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { BrandSettingsModal } from './components/BrandSettingsModal';
import { ChatThread } from './components/ChatThread';
import { LandingPage } from './components/LandingPage';
import { OfflinePairingModal } from './components/OfflinePairingModal';
import { ProximityRadar } from './components/ProximityRadar';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SecurityDrawer } from './components/SecurityDrawer';
import { TTCIcon } from './components/TTCIcon';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  computeSafetyNumber,
  decryptMessageBody,
  deriveSharedAesKey,
  encryptFileChunksWithProgress,
  encryptMessageBody,
  generateIdentityKeyPair,
  type IdentityKeyBundle,
} from './lib/crypto';
import {
  createNearbyDemoNodes,
  formatClock,
  generateEncryptedPeerReply,
  getInitials,
  SAMPLE_ARCH_PHOTO,
  type SimulatedNearbyNode,
} from './lib/demoPeers';
import {
  clearPeerMessagesOffline,
  hasSeededInitialDemo,
  loadAllMessagesOffline,
  loadDeletedPeerIds,
  loadLocalProfile,
  loadVerifiedPeerIds,
  markInitialDemoSeeded,
  saveDeletedPeerIds,
  saveLocalProfile,
  saveMessageOffline,
  saveVerifiedPeerIds,
} from './lib/storage';
import {
  disconnectBluetoothDevice,
  isNativeAndroidApp,
  isWebBluetoothSupported,
  LocalProximityChannel,
  openSystemBluetoothSettings,
  rssiToDistanceLabel,
  scanNearbyBluetoothDevice,
  type LocalMeshPacket,
  type OfflineRtcSession,
} from './lib/transport';
import type {
  ChatMessage,
  DecryptedMessageBody,
  EncryptedEnvelope,
  LocalProfile,
  PeerDevice,
} from './types/chat';

export default function App() {
  const isOnline = useOnlineStatus();
  const isNativeApk = useMemo(() => isNativeAndroidApp(), []);
  const bleSupported = useMemo(() => isWebBluetoothSupported(), []);

  const [surfaceMode, setSurfaceMode] = useState<'landing' | 'app'>(() => {
    if (isNativeAndroidApp()) return 'app';
    if (typeof window === 'undefined') return 'landing';
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (isStandalone) return 'app';
    const params = new URLSearchParams(window.location.search);
    if (window.location.hash === '#app' || params.get('app') === '1') {
      return 'app';
    }
    return 'landing';
  });

  const [profile, setProfile] = useState<LocalProfile>(() => loadLocalProfile());
  const [identity, setIdentity] = useState<IdentityKeyBundle | null>(null);
  const [peers, setPeers] = useState<PeerDevice[]>([]);
  const [messagesByPeer, setMessagesByPeer] = useState<Record<string, ChatMessage[]>>({});
  const [selectedPeerId, setSelectedPeerId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'radar' | 'chat'>('radar');
  const [mobileScreen, setMobileScreen] = useState<'list' | 'radar' | 'chat'>('list');

  useEffect(() => {
    if (isNativeApk || typeof window === 'undefined') return;
    const onHashChange = () => {
      if (window.location.hash === '#app') {
        setSurfaceMode('app');
      } else if (window.location.hash === '' || window.location.hash === '#top') {
        setSurfaceMode('landing');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [isNativeApk]);

  const handleOpenWebApp = useCallback((initialView?: 'radar' | 'list') => {
    setSurfaceMode('app');
    if (initialView === 'radar') {
      setViewMode('radar');
      setMobileScreen('radar');
    } else if (initialView === 'list') {
      setMobileScreen('list');
    }
    if (typeof window !== 'undefined' && window.location.hash !== '#app') {
      window.history.pushState(null, '', '#app');
    }
  }, []);

  const handleBackToLanding = useCallback(() => {
    setSurfaceMode('landing');
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const [searchQuery, setSearchQuery] = useState('');
  const [isScanningBle, setIsScanningBle] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [needsBleSettings, setNeedsBleSettings] = useState(false);
  const [showSecurityDrawer, setShowSecurityDrawer] = useState(false);
  const [pairingModalTab, setPairingModalTab] = useState<'create' | 'join' | 'tabs' | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  // Refs for real-time cryptographic state & transport channels
  const identityRef = useRef<IdentityKeyBundle | null>(null);
  const profileRef = useRef<LocalProfile>(profile);
  const sharedKeysRef = useRef<Map<string, CryptoKey>>(new Map());
  const demoNodesRef = useRef<Map<string, SimulatedNearbyNode>>(new Map());
  const rtcSessionsRef = useRef<Map<string, OfflineRtcSession>>(new Map());
  const channelRef = useRef<LocalProximityChannel | null>(null);
  const verifiedSetRef = useRef<Set<string>>(loadVerifiedPeerIds());
  const deletedPeersRef = useRef<Set<string>>(loadDeletedPeerIds());
  const selectedPeerIdRef = useRef<string | null>(selectedPeerId);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    selectedPeerIdRef.current = selectedPeerId;
  }, [selectedPeerId]);

  const appendMessage = useCallback((peerId: string, msg: ChatMessage, persist = true) => {
    setMessagesByPeer((prev) => {
      const existing = prev[peerId] || [];
      const existsIdx = existing.findIndex((m) => m.id === msg.id);
      const nextList =
        existsIdx >= 0
          ? existing.map((m, i) => (i === existsIdx ? msg : m))
          : [...existing, msg];
      return { ...prev, [peerId]: nextList };
    });
    if (persist) {
      void saveMessageOffline(msg);
    }
  }, []);

  const updateMessage = useCallback(
    (peerId: string, msgId: string, updater: (prev: ChatMessage) => ChatMessage) => {
      setMessagesByPeer((prev) => {
        const list = prev[peerId] || [];
        const updated = list.map((m) => (m.id === msgId ? updater(m) : m));
        const target = updated.find((m) => m.id === msgId);
        if (target && (target.status === 'delivered' || target.status === 'read')) {
          void saveMessageOffline(target);
        }
        return { ...prev, [peerId]: updated };
      });
    },
    []
  );

  // Process any incoming AES-256-GCM encrypted envelope (from BroadcastChannel or Offline WebRTC)
  const handleIncomingEncryptedEnvelope = useCallback(
    async (envelope: EncryptedEnvelope) => {
      const sharedKey = sharedKeysRef.current.get(envelope.fromId);
      if (!sharedKey) return;

      try {
        const body = await decryptMessageBody(sharedKey, envelope.iv, envelope.ciphertext);
        const rawBytes = Math.round((envelope.ciphertext.length * 3) / 4);
        const msg: ChatMessage = {
          id: envelope.id,
          peerId: envelope.fromId,
          sender: 'peer',
          kind: body.kind,
          text: body.text,
          attachment: body.attachment,
          timestamp: envelope.timestamp,
          encrypted: true,
          algorithm: 'ECDH P-256 + AES-256-GCM',
          cipherPreview: envelope.ciphertext.slice(0, 14).toUpperCase(),
          ivPreview: envelope.iv.slice(0, 10).toUpperCase(),
          payloadBytes: rawBytes,
          status: 'read',
        };

        appendMessage(envelope.fromId, msg, true);

        setPeers((prev) =>
          prev.map((p) => {
            if (p.id !== envelope.fromId) return p;
            const isViewing = selectedPeerIdRef.current === envelope.fromId;
            return {
              ...p,
              lastSeen: Date.now(),
              unreadCount: isViewing ? 0 : p.unreadCount + 1,
            };
          })
        );
      } catch {
        // Decryption failed (key mismatch or tampered packet)
      }
    },
    [appendMessage]
  );

  // Bootstrap local ECDH identity, offline storage, nearby demo nodes, and local BroadcastChannel mesh
  useEffect(() => {
    let active = true;
    let announceTimer: ReturnType<typeof setInterval> | null = null;

    const init = async () => {
      const [idBundle, storedMessages] = await Promise.all([
        generateIdentityKeyPair(),
        loadAllMessagesOffline(),
      ]);

      if (!active) return;

      identityRef.current = idBundle;
      setIdentity(idBundle);

      // Initialize real cryptographic demo nearby nodes (excluding any the user deleted)
      const allDemoNodes = await createNearbyDemoNodes(idBundle.publicKeyJwk, verifiedSetRef.current);
      if (!active) return;

      const deletedSet = deletedPeersRef.current;
      const visibleNodes = allDemoNodes.filter((n) => !deletedSet.has(n.peer.id));

      for (const node of visibleNodes) {
        demoNodesRef.current.set(node.peer.id, node);
        if (node.peer.publicKeyJwk) {
          const shared = await deriveSharedAesKey(
            idBundle.keyPair.privateKey,
            node.peer.publicKeyJwk
          );
          sharedKeysRef.current.set(node.peer.id, shared);
        }
      }

      // Filter out any orphaned messages belonging to deleted chats
      const initialMsgs: Record<string, ChatMessage[]> = {};
      for (const [pid, list] of Object.entries(storedMessages)) {
        if (!deletedSet.has(pid)) {
          initialMsgs[pid] = list;
        }
      }

      // Seed an authentic initial encrypted conversation for Elena ONCE on first install only
      const elenaNode = visibleNodes.find((n) => n.peer.id === 'demo-elena');
      if (
        elenaNode &&
        !hasSeededInitialDemo() &&
        (!initialMsgs[elenaNode.peer.id] || initialMsgs[elenaNode.peer.id].length === 0)
      ) {
        const elenaShared = sharedKeysRef.current.get(elenaNode.peer.id);
        const now = Date.now();
        let welcomeCipher = '8A4F2C90E1B73D12';
        let welcomeIv = '5E21A904F1C3';
        let photoCipher = 'C391E7A402FD8B65';
        let photoIv = '9D02B488E71A';

        if (elenaShared) {
          const enc1 = await encryptMessageBody(elenaShared, {
            kind: 'text',
            text: 'Ciao! Sono connessa tramite Bluetooth senza internet. Tutto ciò che ci inviamo qui è cifrato end-to-end.',
          });
          welcomeCipher = enc1.cipherHexPreview;
          welcomeIv = enc1.ivHexPreview;

          const enc2 = await encryptMessageBody(elenaShared, {
            kind: 'image',
            text: 'Ti mando lo scatto di prova appena fatto al crepuscolo.',
            attachment: {
              name: 'padiglione_crepuscolo.jpg',
              mimeType: 'image/jpeg',
              size: 1482900,
              dataUrl: SAMPLE_ARCH_PHOTO,
              chunksTotal: 24,
              chunksTransferred: 24,
            },
          });
          photoCipher = enc2.cipherHexPreview;
          photoIv = enc2.ivHexPreview;
        }

        const seeded: ChatMessage[] = [
          {
            id: 'seed-elena-1',
            peerId: elenaNode.peer.id,
            sender: 'peer',
            kind: 'text',
            text: 'Ciao! Sono connessa tramite Bluetooth senza internet. Tutto ciò che ci inviamo qui è cifrato end-to-end.',
            timestamp: now - 180000,
            encrypted: true,
            algorithm: 'ECDH P-256 + AES-256-GCM',
            cipherPreview: welcomeCipher,
            ivPreview: welcomeIv,
            payloadBytes: 148,
            status: 'read',
          },
          {
            id: 'seed-elena-2',
            peerId: elenaNode.peer.id,
            sender: 'peer',
            kind: 'image',
            text: 'Ti mando lo scatto di prova appena fatto al crepuscolo.',
            attachment: {
              name: 'padiglione_crepuscolo.jpg',
              mimeType: 'image/jpeg',
              size: 1482900,
              dataUrl: SAMPLE_ARCH_PHOTO,
              chunksTotal: 24,
              chunksTransferred: 24,
            },
            timestamp: now - 110000,
            encrypted: true,
            algorithm: 'ECDH P-256 + AES-256-GCM',
            cipherPreview: photoCipher,
            ivPreview: photoIv,
            payloadBytes: 1483024,
            status: 'read',
          },
        ];
        initialMsgs[elenaNode.peer.id] = seeded;
        for (const m of seeded) {
          void saveMessageOffline(m);
        }
        markInitialDemoSeeded();
      }

      setMessagesByPeer(initialMsgs);
      setPeers(visibleNodes.map((n) => n.peer));

      // Open real zero-internet LocalProximityChannel (BroadcastChannel)
      const channel = new LocalProximityChannel();
      channelRef.current = channel;

      const broadcastAnnounce = () => {
        const curProfile = profileRef.current;
        if (!curProfile.discoverable || !identityRef.current) return;
        channel.send({
          type: 'ANNOUNCE',
          deviceId: curProfile.deviceId,
          displayName: curProfile.displayName,
          deviceModel: curProfile.deviceModel,
          publicKeyJwk: identityRef.current.publicKeyJwk,
          timestamp: Date.now(),
        });
      };

      channel.onPacket(async (packet: LocalMeshPacket) => {
        const curProfile = profileRef.current;
        const curIdentity = identityRef.current;
        if (!curIdentity) return;

        if (packet.type === 'ANNOUNCE') {
          if (packet.deviceId === curProfile.deviceId) return;

          const [shared, safety] = await Promise.all([
            deriveSharedAesKey(curIdentity.keyPair.privateKey, packet.publicKeyJwk),
            computeSafetyNumber(curIdentity.publicKeyJwk, packet.publicKeyJwk),
          ]);
          sharedKeysRef.current.set(packet.deviceId, shared);

          setPeers((prev) => {
            const exists = prev.find((p) => p.id === packet.deviceId);
            if (exists) {
              return prev.map((p) =>
                p.id === packet.deviceId
                  ? {
                      ...p,
                      name: packet.displayName,
                      deviceModel: packet.deviceModel,
                      publicKeyJwk: packet.publicKeyJwk,
                      safetyNumber: safety.safetyNumber,
                      shortFingerprint: safety.shortFingerprint,
                      connected: true,
                      lastSeen: Date.now(),
                    }
                  : p
              );
            }

            const newPeer: PeerDevice = {
              id: packet.deviceId,
              name: packet.displayName,
              deviceModel: packet.deviceModel,
              transport: 'local-channel',
              rssi: -38,
              distanceLabel: '< 1 m',
              publicKeyJwk: packet.publicKeyJwk,
              safetyNumber: safety.safetyNumber,
              shortFingerprint: safety.shortFingerprint,
              verified: verifiedSetRef.current.has(packet.deviceId),
              connected: true,
              lastSeen: Date.now(),
              unreadCount: 0,
              initials: getInitials(packet.displayName),
              accentHue: 'aqua',
              keyRotatedAt: Date.now(),
            };
            return [newPeer, ...prev];
          });
        } else if (packet.type === 'LEAVE') {
          setPeers((prev) =>
            prev.map((p) => (p.id === packet.deviceId ? { ...p, connected: false } : p))
          );
        } else if (packet.type === 'ENCRYPTED_MESSAGE') {
          if (packet.envelope.toId === curProfile.deviceId) {
            void handleIncomingEncryptedEnvelope(packet.envelope);
          }
        }
      });

      broadcastAnnounce();
      announceTimer = setInterval(broadcastAnnounce, 3000);
    };

    void init();

    return () => {
      active = false;
      if (announceTimer) clearInterval(announceTimer);
      channelRef.current?.send({ type: 'LEAVE', deviceId: profileRef.current.deviceId });
      channelRef.current?.close();
      rtcSessionsRef.current.forEach((s) => s.close());
    };
  }, [handleIncomingEncryptedEnvelope]);

  const handleSelectPeer = (peerId: string) => {
    setSelectedPeerId(peerId);
    setViewMode('chat');
    setMobileScreen('chat');
    setPeers((prev) =>
      prev.map((p) => (p.id === peerId ? { ...p, unreadCount: 0, connected: true } : p))
    );
  };

  // Real Web Bluetooth & Native Android Capacitor BLE scan handler
  const handleScanBluetooth = async () => {
    if (!identityRef.current) return;
    setIsScanningBle(true);
    setScanNotice(null);
    setNeedsBleSettings(false);

    const outcome = await scanNearbyBluetoothDevice((disconnectedId) => {
      setPeers((prev) =>
        prev.map((p) => (p.id === disconnectedId ? { ...p, connected: false } : p))
      );
    });

    setIsScanningBle(false);
    setScanNotice(outcome.message);

    if (outcome.status === 'permission-denied' || outcome.status === 'disabled') {
      setNeedsBleSettings(isNativeAndroidApp());
      return;
    }

    if (outcome.status === 'discovered-many' && outcome.discoveredDevices) {
      if (outcome.discoveredDevices.length === 0) return;

      const addedPeers: PeerDevice[] = [];
      for (const dev of outcome.discoveredDevices) {
        const cleanId = `ble-${dev.id.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}`;
        if (deletedPeersRef.current.has(cleanId)) {
          deletedPeersRef.current.delete(cleanId);
          saveDeletedPeerIds(deletedPeersRef.current);
        }
        const sessionIdentity = await generateIdentityKeyPair();
        const [shared, safety] = await Promise.all([
          deriveSharedAesKey(identityRef.current.keyPair.privateKey, sessionIdentity.publicKeyJwk),
          computeSafetyNumber(identityRef.current.publicKeyJwk, sessionIdentity.publicKeyJwk),
        ]);
        sharedKeysRef.current.set(cleanId, shared);

        addedPeers.push({
          id: cleanId,
          name: dev.name,
          deviceModel: dev.bonded ? 'Bluetooth Abbinato' : 'Bluetooth LE',
          transport: 'bluetooth',
          rssi: dev.rssi,
          distanceLabel: rssiToDistanceLabel(dev.rssi),
          publicKeyJwk: sessionIdentity.publicKeyJwk,
          safetyNumber: safety.safetyNumber,
          shortFingerprint: safety.shortFingerprint,
          verified: verifiedSetRef.current.has(cleanId),
          connected: true,
          lastSeen: Date.now(),
          unreadCount: 0,
          initials: getInitials(dev.name),
          accentHue: 'aqua',
          keyRotatedAt: Date.now(),
          gattServiceActive: true,
        });
      }

      setPeers((prev) => {
        const addedIds = new Set(addedPeers.map((p) => p.id));
        const kept = prev.filter((p) => !addedIds.has(p.id));
        return [...addedPeers, ...kept];
      });
      return;
    }

    if (outcome.status === 'connected' && outcome.deviceId) {
      if (deletedPeersRef.current.has(outcome.deviceId)) {
        deletedPeersRef.current.delete(outcome.deviceId);
        saveDeletedPeerIds(deletedPeersRef.current);
      }
      // Generate session key bundle for the paired BLE peer
      const bleSessionIdentity = await generateIdentityKeyPair();
      const [shared, safety] = await Promise.all([
        deriveSharedAesKey(identityRef.current.keyPair.privateKey, bleSessionIdentity.publicKeyJwk),
        computeSafetyNumber(identityRef.current.publicKeyJwk, bleSessionIdentity.publicKeyJwk),
      ]);
      sharedKeysRef.current.set(outcome.deviceId, shared);

      const blePeer: PeerDevice = {
        id: outcome.deviceId,
        name: outcome.deviceName || 'Dispositivo Bluetooth',
        deviceModel: outcome.gattServiceActive ? 'TTC GATT Attivo' : 'Bluetooth LE',
        transport: 'bluetooth',
        rssi: -44,
        distanceLabel: '~1,2 m',
        publicKeyJwk: bleSessionIdentity.publicKeyJwk,
        safetyNumber: safety.safetyNumber,
        shortFingerprint: safety.shortFingerprint,
        verified: verifiedSetRef.current.has(outcome.deviceId),
        connected: true,
        lastSeen: Date.now(),
        unreadCount: 0,
        initials: getInitials(outcome.deviceName || 'BT'),
        accentHue: 'aqua',
        keyRotatedAt: Date.now(),
        gattServiceActive: outcome.gattServiceActive,
      };

      setPeers((prev) => {
        const filtered = prev.filter((p) => p.id !== blePeer.id);
        return [blePeer, ...filtered];
      });

      appendMessage(
        blePeer.id,
        {
          id: `sys-${crypto.randomUUID().slice(0, 8)}`,
          peerId: blePeer.id,
          sender: 'system',
          kind: 'system',
          text: `Tunnel Bluetooth LE abbinato con ${blePeer.name} · Impronta ${blePeer.shortFingerprint}`,
          timestamp: Date.now(),
          encrypted: true,
          status: 'delivered',
        },
        true
      );

      handleSelectPeer(blePeer.id);
    }
  };

  const handleRtcConnected = async (
    remotePeer: { id: string; name: string; model: string; publicKeyJwk: JsonWebKey },
    session: OfflineRtcSession
  ) => {
    if (!identityRef.current) return;
    if (deletedPeersRef.current.has(remotePeer.id)) {
      deletedPeersRef.current.delete(remotePeer.id);
      saveDeletedPeerIds(deletedPeersRef.current);
    }
    rtcSessionsRef.current.set(remotePeer.id, session);

    const [shared, safety] = await Promise.all([
      deriveSharedAesKey(identityRef.current.keyPair.privateKey, remotePeer.publicKeyJwk),
      computeSafetyNumber(identityRef.current.publicKeyJwk, remotePeer.publicKeyJwk),
    ]);
    sharedKeysRef.current.set(remotePeer.id, shared);

    const peer: PeerDevice = {
      id: remotePeer.id,
      name: remotePeer.name,
      deviceModel: remotePeer.model,
      transport: 'webrtc-offline',
      rssi: -34,
      distanceLabel: 'Diretto P2P',
      publicKeyJwk: remotePeer.publicKeyJwk,
      safetyNumber: safety.safetyNumber,
      shortFingerprint: safety.shortFingerprint,
      verified: verifiedSetRef.current.has(remotePeer.id),
      connected: true,
      lastSeen: Date.now(),
      unreadCount: 0,
      initials: getInitials(remotePeer.name),
      accentHue: 'aqua',
      keyRotatedAt: Date.now(),
    };

    setPeers((prev) => {
      const rest = prev.filter((p) => p.id !== peer.id);
      return [peer, ...rest];
    });
    handleSelectPeer(peer.id);
  };

  // Deliver encrypted envelope across the peer's transport
  const dispatchEncryptedEnvelope = async (peer: PeerDevice, envelope: EncryptedEnvelope) => {
    if (peer.transport === 'local-channel') {
      channelRef.current?.send({
        type: 'ENCRYPTED_MESSAGE',
        envelope,
      });
      return;
    }

    if (peer.transport === 'webrtc-offline') {
      const rtc = rtcSessionsRef.current.get(peer.id);
      rtc?.sendEnvelope(envelope);
      return;
    }

    if (peer.transport === 'demo-nearby' && identityRef.current) {
      const node = demoNodesRef.current.get(peer.id);
      if (!node) return;

      setPeers((prev) => prev.map((p) => (p.id === peer.id ? { ...p, isTyping: true } : p)));

      setTimeout(async () => {
        if (!identityRef.current) return;
        try {
          const reply = await generateEncryptedPeerReply(
            node,
            identityRef.current.publicKeyJwk,
            profileRef.current.deviceId,
            envelope
          );
          setPeers((prev) => prev.map((p) => (p.id === peer.id ? { ...p, isTyping: false } : p)));
          await handleIncomingEncryptedEnvelope(reply.replyEnvelope);
        } catch {
          setPeers((prev) => prev.map((p) => (p.id === peer.id ? { ...p, isTyping: false } : p)));
        }
      }, 900);
    }
  };

  const handleSendText = async (text: string) => {
    if (!selectedPeerId) return;
    const peer = peers.find((p) => p.id === selectedPeerId);
    const sharedKey = sharedKeysRef.current.get(selectedPeerId);
    if (!peer || !sharedKey) return;

    const msgId = `msg-${crypto.randomUUID().slice(0, 10)}`;
    const body: DecryptedMessageBody = { kind: 'text', text };

    const encrypted = await encryptMessageBody(sharedKey, body);
    const now = Date.now();

    const msg: ChatMessage = {
      id: msgId,
      peerId: peer.id,
      sender: 'me',
      kind: 'text',
      text,
      timestamp: now,
      encrypted: true,
      algorithm: 'ECDH P-256 + AES-256-GCM',
      cipherPreview: encrypted.cipherHexPreview,
      ivPreview: encrypted.ivHexPreview,
      payloadBytes: encrypted.byteLength,
      status: 'delivered',
    };

    appendMessage(peer.id, msg, true);

    const envelope: EncryptedEnvelope = {
      id: msgId,
      fromId: profile.deviceId,
      toId: peer.id,
      iv: encrypted.ivBase64,
      ciphertext: encrypted.ciphertextBase64,
      timestamp: now,
    };

    await dispatchEncryptedEnvelope(peer, envelope);
  };

  const handleSendFile = async (file: File, caption?: string) => {
    if (!selectedPeerId) return;
    const peer = peers.find((p) => p.id === selectedPeerId);
    const sharedKey = sharedKeysRef.current.get(selectedPeerId);
    if (!peer || !sharedKey) return;

    const kind: DecryptedMessageBody['kind'] = file.type.startsWith('image/')
      ? 'image'
      : file.type.startsWith('video/')
      ? 'video'
      : 'file';

    const msgId = `msg-${crypto.randomUUID().slice(0, 10)}`;
    const now = Date.now();

    // Read file as dataUrl for local preview & transfer + ArrayBuffer for real chunked AES-GCM encryption
    const [dataUrl, rawBuffer] = await Promise.all([
      new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Errore lettura file'));
        reader.readAsDataURL(file);
      }),
      file.arrayBuffer(),
    ]);

    const chunkSize = 64 * 1024;
    const chunksTotal = Math.max(1, Math.ceil(rawBuffer.byteLength / chunkSize));

    const initialMsg: ChatMessage = {
      id: msgId,
      peerId: peer.id,
      sender: 'me',
      kind,
      text: caption,
      attachment: {
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        dataUrl,
        chunksTotal,
        chunksTransferred: 0,
      },
      timestamp: now,
      encrypted: true,
      algorithm: 'ECDH P-256 + AES-256-GCM',
      status: 'encrypting',
      transferProgress: 4,
      transferSpeedKbps: 180,
    };

    appendMessage(peer.id, initialMsg, false);

    // Real chunk-by-chunk AES-256-GCM encryption with progress
    const chunkStats = await encryptFileChunksWithProgress(
      sharedKey,
      rawBuffer,
      chunkSize,
      (pct, speedKbps, chunksDone, total) => {
        updateMessage(peer.id, msgId, (prev) => ({
          ...prev,
          status: pct < 100 ? 'sending' : 'delivered',
          transferProgress: pct,
          transferSpeedKbps: speedKbps,
          attachment: prev.attachment
            ? { ...prev.attachment, chunksTransferred: chunksDone, chunksTotal: total }
            : undefined,
        }));
      }
    );

    const body: DecryptedMessageBody = {
      kind,
      text: caption,
      attachment: {
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        dataUrl,
        chunksTotal: chunkStats.chunksTotal,
        chunksTransferred: chunkStats.chunksTotal,
      },
    };

    const encrypted = await encryptMessageBody(sharedKey, body);

    updateMessage(peer.id, msgId, (prev) => ({
      ...prev,
      status: 'delivered',
      transferProgress: 100,
      cipherPreview: chunkStats.sampleCipherHex || encrypted.cipherHexPreview,
      ivPreview: chunkStats.sampleIvHex || encrypted.ivHexPreview,
      payloadBytes: encrypted.byteLength,
    }));

    const envelope: EncryptedEnvelope = {
      id: msgId,
      fromId: profile.deviceId,
      toId: peer.id,
      iv: encrypted.ivBase64,
      ciphertext: encrypted.ciphertextBase64,
      timestamp: now,
    };

    await dispatchEncryptedEnvelope(peer, envelope);
  };

  const handleToggleVerified = (peerId: string) => {
    const nextSet = new Set(verifiedSetRef.current);
    if (nextSet.has(peerId)) {
      nextSet.delete(peerId);
    } else {
      nextSet.add(peerId);
    }
    verifiedSetRef.current = nextSet;
    saveVerifiedPeerIds(nextSet);

    setPeers((prev) =>
      prev.map((p) => (p.id === peerId ? { ...p, verified: nextSet.has(peerId) } : p))
    );
  };

  const handleRotatePeerKeys = async (peerId: string) => {
    const peer = peers.find((p) => p.id === peerId);
    if (!peer) return;

    const freshIdentity = await generateIdentityKeyPair();
    identityRef.current = freshIdentity;
    setIdentity(freshIdentity);

    if (peer.publicKeyJwk) {
      const [shared, safety] = await Promise.all([
        deriveSharedAesKey(freshIdentity.keyPair.privateKey, peer.publicKeyJwk),
        computeSafetyNumber(freshIdentity.publicKeyJwk, peer.publicKeyJwk),
      ]);
      sharedKeysRef.current.set(peerId, shared);

      setPeers((prev) =>
        prev.map((p) =>
          p.id === peerId
            ? {
                ...p,
                safetyNumber: safety.safetyNumber,
                shortFingerprint: safety.shortFingerprint,
                keyRotatedAt: Date.now(),
              }
            : p
        )
      );

      appendMessage(
        peerId,
        {
          id: `sys-rot-${crypto.randomUUID().slice(0, 8)}`,
          peerId,
          sender: 'system',
          kind: 'system',
          text: `Chiavi ECDH P-256 rigenerate · Nuova impronta ${safety.shortFingerprint}`,
          timestamp: Date.now(),
          encrypted: true,
          status: 'delivered',
        },
        true
      );
    }
  };

  const handleClearHistory = async (peerId: string) => {
    await clearPeerMessagesOffline(peerId);

    const nextDeleted = new Set(deletedPeersRef.current);
    nextDeleted.add(peerId);
    deletedPeersRef.current = nextDeleted;
    saveDeletedPeerIds(nextDeleted);
    markInitialDemoSeeded();

    disconnectBluetoothDevice(peerId);
    const rtc = rtcSessionsRef.current.get(peerId);
    if (rtc) {
      rtc.close();
      rtcSessionsRef.current.delete(peerId);
    }
    sharedKeysRef.current.delete(peerId);
    demoNodesRef.current.delete(peerId);

    setMessagesByPeer((prev) => {
      const next = { ...prev };
      delete next[peerId];
      return next;
    });
    setPeers((prev) => prev.filter((p) => p.id !== peerId));
    setShowSecurityDrawer(false);
    if (selectedPeerIdRef.current === peerId) {
      setSelectedPeerId(null);
      setViewMode('radar');
      setMobileScreen('list');
    }
  };

  const handleRemoveDemoPeers = async () => {
    const demoIds = peers.filter((p) => p.transport === 'demo-nearby').map((p) => p.id);
    const nextDeleted = new Set(deletedPeersRef.current);
    for (const id of demoIds) {
      await clearPeerMessagesOffline(id);
      nextDeleted.add(id);
      sharedKeysRef.current.delete(id);
      demoNodesRef.current.delete(id);
    }
    deletedPeersRef.current = nextDeleted;
    saveDeletedPeerIds(nextDeleted);
    markInitialDemoSeeded();

    setMessagesByPeer((prev) => {
      const next = { ...prev };
      for (const id of demoIds) {
        delete next[id];
      }
      return next;
    });
    setPeers((prev) => prev.filter((p) => p.transport !== 'demo-nearby'));
    if (selectedPeerIdRef.current && demoIds.includes(selectedPeerIdRef.current)) {
      setSelectedPeerId(null);
      setShowSecurityDrawer(false);
      setViewMode('radar');
      setMobileScreen('list');
    }
  };

  const handleUpdateProfile = (next: LocalProfile) => {
    setProfile(next);
    saveLocalProfile(next);
  };

  const activePeer = useMemo(
    () => peers.find((p) => p.id === selectedPeerId) || null,
    [peers, selectedPeerId]
  );

  const filteredPeers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return peers;
    return peers.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.deviceModel.toLowerCase().includes(q) ||
        p.shortFingerprint.toLowerCase().includes(q)
    );
  }, [peers, searchQuery]);

  const getLastMessagePreview = (peerId: string): { text: string; time: string } => {
    const list = messagesByPeer[peerId];
    if (!list || list.length === 0) {
      return { text: 'Tocca per iniziare a chattare E2E', time: '' };
    }
    const last = list[list.length - 1];
    let text = last.text || '';
    if (!text && last.kind === 'image') text = `Foto · ${last.attachment?.name || 'immagine'}`;
    if (!text && last.kind === 'video') text = `Video · ${last.attachment?.name || 'clip'}`;
    if (!text && last.kind === 'file') text = `File · ${last.attachment?.name || 'documento'}`;
    return { text, time: formatClock(last.timestamp) };
  };

  if (surfaceMode === 'landing' && !isNativeApk) {
    return <LandingPage onOpenWebApp={handleOpenWebApp} />;
  }

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#090B0E] text-[#F1F5F9] pt-safe pb-safe-root px-safe">
      {/* Main Split Workspace */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* LEFT NAVIGATION & PEER RAIL */}
        <aside
          className={`${
            mobileScreen === 'list' ? 'flex w-full' : 'hidden'
          } lg:flex lg:w-[344px] shrink-0 flex-col border-r border-white/[0.07] bg-[#12151B]`}
        >
          {/* Brand Header */}
          <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-white/[0.07] px-4">
            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className="flex items-center gap-3 text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00E5CC] rounded-xl"
            >
              <TTCIcon size={38} variant="artwork" />
              <span className="font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0 group-hover:text-[#5CFCEB] transition-colors">
                Tap To Chat
              </span>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              {!isNativeApk && (
                <button
                  type="button"
                  onClick={handleBackToLanding}
                  title="Torna alla pagina web"
                  aria-label="Torna alla pagina web di Tap To Chat"
                  className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-[#00E5CC] transition-colors cursor-pointer"
                >
                  <Globe className="h-5 w-5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowSettingsModal(true)}
                aria-label="Impostazioni dispositivo e icona TTC"
                className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-[#00E5CC] transition-colors cursor-pointer"
              >
                <Settings className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Search & Desktop View Switcher */}
          <div className="space-y-3 p-4 border-b border-white/[0.06]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cerca contatti vicini..."
                className="w-full min-h-[42px] rounded-xl border border-white/[0.08] bg-[#090B0E] pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#00E5CC]/60 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleScanBluetooth}
                disabled={isScanningBle}
                className="flex flex-1 min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#00E5CC] px-3 text-xs font-semibold text-[#031B18] hover:bg-[#33F5E0] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Bluetooth className="h-4 w-4 shrink-0" />
                <span>{isScanningBle ? 'Scansione...' : 'Scansiona BLE'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setViewMode('radar');
                  setMobileScreen('radar');
                }}
                title="Apri Radar di prossimità"
                className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  viewMode === 'radar'
                    ? 'border-[#00E5CC]/45 bg-[#00E5CC]/12 text-[#5CFCEB]'
                    : 'border-white/10 bg-[#1A1F28] text-slate-300 hover:border-[#00E5CC]/40 hover:text-white'
                }`}
              >
                <Radio className="h-4 w-4" />
                <span>Radar</span>
              </button>

              <button
                type="button"
                onClick={() => setPairingModalTab('create')}
                title="Abbinamento offline con Codice / QR"
                aria-label="Abbina con codice offline"
                className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-white/10 bg-[#1A1F28] text-slate-300 hover:border-[#00E5CC]/40 hover:text-[#00E5CC] transition-colors cursor-pointer shrink-0"
              >
                <Link2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Peer List */}
          <div className="flex-1 overflow-y-auto px-2 py-2">
            <div className="flex items-center justify-between px-3 py-2 text-xs text-slate-400">
              <span>Dispositivi vicini</span>
              <span className="font-mono tabular-nums">{filteredPeers.length}</span>
            </div>

            {filteredPeers.length === 0 ? (
              <div className="px-4 py-10 text-center space-y-2">
                {searchQuery.trim() ? (
                  <>
                    <p className="text-sm text-slate-400">Nessun dispositivo corrispondente.</p>
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="text-xs font-medium text-[#00E5CC] hover:text-[#5CFCEB] cursor-pointer"
                    >
                      Mostra tutti
                    </button>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium text-slate-300">Nessuna chat salvata</p>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Avvia una scansione Bluetooth oppure abbina un dispositivo vicino tramite Codice / QR.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                {filteredPeers.map((peer) => {
                  const isActive = selectedPeerId === peer.id && viewMode === 'chat';
                  const preview = getLastMessagePreview(peer.id);

                  return (
                    <button
                      key={peer.id}
                      type="button"
                      onClick={() => handleSelectPeer(peer.id)}
                      className={`flex w-full min-h-[68px] items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#1A2429] border border-[#00E5CC]/30'
                          : 'border border-transparent hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#090B0E] text-sm font-semibold text-[#5CFCEB]">
                        {peer.initials}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="truncate text-sm font-semibold text-white">
                              {peer.name}
                            </span>
                            {peer.verified && (
                              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#00E5CC]" />
                            )}
                          </div>
                          {preview.time && (
                            <span className="font-mono text-[11px] tabular-nums text-slate-500 shrink-0">
                              {preview.time}
                            </span>
                          )}
                        </div>

                        <div className="mt-0.5 flex items-center justify-between gap-2">
                          <p className="truncate text-xs text-slate-400">
                            {peer.isTyping ? (
                              <span className="text-[#00E5CC]">Sta cifrando...</span>
                            ) : (
                              preview.text
                            )}
                          </p>
                          {peer.unreadCount > 0 && (
                            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#00E5CC] px-1.5 font-mono text-[11px] font-semibold tabular-nums text-[#031B18] shrink-0">
                              {peer.unreadCount}
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                          <span className="truncate">{peer.deviceModel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{peer.distanceLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{peer.rssi} dBm</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Rail Footer: Device Identity + Offline Readiness + PWA Install */}
          <div className="shrink-0 border-t border-white/[0.07] bg-[#0D1015] p-4 space-y-3">
            {!isOnline && (
              <div className="flex items-center gap-2 rounded-lg border border-[#00E5CC]/25 bg-[#00E5CC]/10 px-3 py-2 text-xs text-[#5CFCEB]">
                <WifiOff className="h-3.5 w-3.5 shrink-0" />
                <span>Modalità Offline attiva · Prossimità pronta</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">{profile.displayName}</p>
                <p className="flex items-center gap-1 text-[11px] text-slate-400 font-mono tabular-nums">
                  <Lock className="h-3 w-3 text-[#00E5CC] shrink-0" />
                  <span className="truncate">
                    {identity ? identity.fingerprint.slice(0, 14) : 'Generazione chiavi...'}
                  </span>
                </p>
              </div>
              <PWAInstallButton compact onOpenBrandShowcase={() => setShowSettingsModal(true)} />
            </div>
          </div>
        </aside>

        {/* CENTER WORKSPACE: RADAR OR ACTIVE ENCRYPTED CHAT */}
        <main
          className={`${
            mobileScreen === 'list' ? 'hidden lg:flex' : 'flex'
          } flex-1 min-w-0 flex-col bg-[#090B0E]`}
        >
          {viewMode === 'chat' && activePeer ? (
            <ChatThread
              peer={activePeer}
              messages={messagesByPeer[activePeer.id] || []}
              showEncryptionMeta={profile.showEncryptionMeta}
              onBackMobile={() => {
                setMobileScreen('list');
                setShowSecurityDrawer(false);
              }}
              onToggleSecurityDrawer={() => setShowSecurityDrawer((v) => !v)}
              onSendText={handleSendText}
              onSendFile={handleSendFile}
              onVerifyToggle={() => setShowSecurityDrawer(true)}
            />
          ) : (
            <ProximityRadar
              peers={peers}
              isScanning={isScanningBle}
              bleSupported={bleSupported}
              scanNotice={scanNotice}
              needsBleSettings={needsBleSettings}
              myDeviceName={profile.displayName}
              myFingerprint={identity?.fingerprint || '---- ----'}
              onScanBluetooth={handleScanBluetooth}
              onOpenBluetoothSettings={() => void openSystemBluetoothSettings()}
              onSelectPeer={handleSelectPeer}
              onOpenOfflinePairing={() => setPairingModalTab('create')}
              onOpenSecondDeviceTip={() => setPairingModalTab('tabs')}
            />
          )}
        </main>

        {/* RIGHT COLLAPSIBLE SECURITY & MEDIA DRAWER */}
        {showSecurityDrawer && activePeer && viewMode === 'chat' && (
          <div className="fixed inset-0 z-40 flex justify-end bg-black/60 pt-safe pb-safe backdrop-blur-xs lg:static lg:inset-auto lg:z-auto lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
            <div className="h-full w-full max-w-[340px] lg:w-[340px]">
              <SecurityDrawer
                peer={activePeer}
                messages={messagesByPeer[activePeer.id] || []}
                onClose={() => setShowSecurityDrawer(false)}
                onToggleVerified={() => handleToggleVerified(activePeer.id)}
                onRotateKeys={() => handleRotatePeerKeys(activePeer.id)}
                onClearHistory={() => handleClearHistory(activePeer.id)}
              />
            </div>
          </div>
        )}
      </div>

      {/* MOBILE BOTTOM THUMB BAR (Hidden while inside active chat thread to preserve >85% content area) */}
      {mobileScreen !== 'chat' && (
        <nav
          aria-label="Navigazione principale mobile"
          className="grid grid-cols-3 lg:hidden shrink-0 h-16 border-t border-white/[0.08] bg-[#12151B]/95 backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => setMobileScreen('list')}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer ${
              mobileScreen === 'list' ? 'text-[#00E5CC]' : 'text-slate-400'
            }`}
          >
            <MessageSquare className="h-5 w-5" />
            <span>Chat</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setViewMode('radar');
              setMobileScreen('radar');
            }}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer ${
              mobileScreen === 'radar' ? 'text-[#00E5CC]' : 'text-slate-400'
            }`}
          >
            <Radio className="h-5 w-5" />
            <span>Radar BLE</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-400 hover:text-white cursor-pointer"
          >
            <Settings className="h-5 w-5" />
            <span>TTC & Profilo</span>
          </button>
        </nav>
      )}

      {/* MODALS */}
      {pairingModalTab && (
        <OfflinePairingModal
          initialTab={pairingModalTab}
          profile={profile}
          publicKeyJwk={identity?.publicKeyJwk || null}
          onClose={() => setPairingModalTab(null)}
          onRtcConnected={handleRtcConnected}
          onIncomingRtcEnvelope={handleIncomingEncryptedEnvelope}
        />
      )}

      {showSettingsModal && (
        <BrandSettingsModal
          profile={profile}
          myFingerprint={identity?.fingerprint || 'Generazione...'}
          demoPeerCount={peers.filter((p) => p.transport === 'demo-nearby').length}
          onRemoveDemoPeers={handleRemoveDemoPeers}
          onUpdateProfile={handleUpdateProfile}
          onClose={() => setShowSettingsModal(false)}
        />
      )}
    </div>
  );
}
