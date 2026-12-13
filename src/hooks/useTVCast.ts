import { useState, useEffect, useRef, useCallback } from 'react';
import type {
  SpecialistVoiceKey,
  TVAdaptationPack,
  TVConsultationState,
} from '../types';
import type { VisualRoutineState } from '../utils/storage';
import type { PhoneDeviceInfo, TVDeviceInfo } from '../utils/tvDevice';
import {
  checkPublicShareStatus,
  getCurrentOrigin,
  getPublicShareOrigin,
  isPrivateDevOrigin,
} from '../utils/shareUrl';

export const DEFAULT_TV_ROOM = 'DIRETO';

export interface TVSyncTimer {
  totalTimerSecs: number;
  remainingSecs: number;
  timerRunning: boolean;
  updatedAt?: number;
}

export interface TVRemoteSpeakEvent {
  id: string;
  text: string;
  specialistKey?: SpecialistVoiceKey;
  label?: string;
  nonce: number;
}

export interface TVSyncState {
  roomCode: string;
  childName: string;
  tvSection: 'caa' | 'rotina' | 'estimulos' | 'consulta';
  routine: VisualRoutineState;
  adaptation: TVAdaptationPack | null;
  consultation: TVConsultationState | null;
  timer: TVSyncTimer;
  tvDevice: TVDeviceInfo | null;
  phoneDevice?: PhoneDeviceInfo | null;
  lastSpeak: TVRemoteSpeakEvent | null;
  tvCount: number;
  phoneCount: number;
}

export interface TVSyncPayload {
  childName?: string;
  tvSection?: 'caa' | 'rotina' | 'estimulos' | 'consulta';
  routine?: VisualRoutineState;
  adaptation?: TVAdaptationPack | null;
  consultation?: TVConsultationState | null;
  timer?: TVSyncTimer;
}

interface UseTVCastOptions {
  roomCode?: string;
  role: 'phone' | 'tv';
  enabled: boolean;
  onRemoteState?: (state: TVSyncState) => void;
  onRemoteSpeak?: (speak: TVRemoteSpeakEvent) => void;
  onRemoteCameraFrame?: (frame: string, ts: number) => void;
}

export function useTVCast({
  roomCode = DEFAULT_TV_ROOM,
  role,
  enabled,
  onRemoteState,
  onRemoteSpeak,
  onRemoteCameraFrame,
}: UseTVCastOptions) {
  const [connected, setConnected] = useState(false);
  const [presence, setPresence] = useState<{ tvCount: number; phoneCount: number }>({
    tvCount: 0,
    phoneCount: 0,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const hubOriginRef = useRef<string>(getCurrentOrigin());
  const onRemoteStateRef = useRef(onRemoteState);
  const onRemoteSpeakRef = useRef(onRemoteSpeak);
  const onRemoteCameraFrameRef = useRef(onRemoteCameraFrame);
  const lastSeenSpeakNonceRef = useRef<number>(0);
  const frameInFlightRef = useRef<boolean>(false);
  const clientIdRef = useRef<string>(
    `${role}_${Math.random().toString(36).slice(2, 10)}`
  );

  useEffect(() => {
    onRemoteStateRef.current = onRemoteState;
  }, [onRemoteState]);

  useEffect(() => {
    onRemoteSpeakRef.current = onRemoteSpeak;
  }, [onRemoteSpeak]);

  useEffect(() => {
    onRemoteCameraFrameRef.current = onRemoteCameraFrame;
  }, [onRemoteCameraFrame]);

  useEffect(() => {
    if (!enabled) return;

    let disposed = false;
    let pollId: number | null = null;
    const resolvedRoom = roomCode || DEFAULT_TV_ROOM;

    const connectToHub = (hubOrigin: string) => {
      if (disposed) return;
      hubOriginRef.current = hubOrigin;

      const parsedOrigin = new URL(hubOrigin);
      const wsProto = parsedOrigin.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${wsProto}//${parsedOrigin.host}/ws/tv-cast?room=${encodeURIComponent(
        resolvedRoom
      )}&role=${role}`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) return;
        setConnected(true);
        if (role === 'tv') {
          ws.send(JSON.stringify({ event: 'tv:request_sync' }));
        }
      };

      ws.onmessage = (evt) => {
        if (disposed) return;
        try {
          const parsed = JSON.parse(String(evt.data)) as {
            event?: string;
            payload?: unknown;
          };

          if (parsed.event === 'room:state' && parsed.payload) {
            const st = parsed.payload as TVSyncState;
            setPresence({ tvCount: st.tvCount ?? 0, phoneCount: st.phoneCount ?? 0 });
            if (st.lastSpeak?.nonce && st.lastSpeak.nonce > lastSeenSpeakNonceRef.current) {
              lastSeenSpeakNonceRef.current = st.lastSpeak.nonce;
            }
            onRemoteStateRef.current?.(st);
          } else if (parsed.event === 'room:presence' && parsed.payload) {
            const p = parsed.payload as { tvCount: number; phoneCount: number };
            setPresence({ tvCount: p.tvCount ?? 0, phoneCount: p.phoneCount ?? 0 });
          } else if (parsed.event === 'room:speak' && parsed.payload) {
            const sp = parsed.payload as TVRemoteSpeakEvent;
            if (sp.nonce > lastSeenSpeakNonceRef.current) {
              lastSeenSpeakNonceRef.current = sp.nonce;
              onRemoteSpeakRef.current?.(sp);
            }
          } else if (parsed.event === 'room:camera_frame' && parsed.payload) {
            const cf = parsed.payload as { frame?: string; ts?: number };
            if (typeof cf.frame === 'string' && cf.frame.startsWith('data:image/')) {
              onRemoteCameraFrameRef.current?.(cf.frame, Number(cf.ts || Date.now()));
            }
          }
        } catch {
          // Ignore invalid JSON
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        reconnectTimerRef.current = window.setTimeout(
          () => connectToHub(hubOriginRef.current),
          2000
        );
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    const runHttpPoll = async () => {
      if (disposed) return;
      try {
        const idParam = role === 'tv' ? 'tvId' : 'phoneId';
        const res = await fetch(
          `${hubOriginRef.current}/api/tv-cast/state?room=${encodeURIComponent(
            resolvedRoom
          )}&role=${role}&${idParam}=${encodeURIComponent(clientIdRef.current)}`,
          { mode: 'cors', cache: 'no-store' }
        );
        if (!res.ok) return;
        setConnected(true);
        const st = (await res.json()) as TVSyncState;
        setPresence({ tvCount: st.tvCount ?? 0, phoneCount: st.phoneCount ?? 0 });
        onRemoteStateRef.current?.(st);
        if (
          role === 'tv' &&
          st.lastSpeak &&
          st.lastSpeak.nonce > lastSeenSpeakNonceRef.current
        ) {
          lastSeenSpeakNonceRef.current = st.lastSpeak.nonce;
          onRemoteSpeakRef.current?.(st.lastSpeak);
        }
      } catch {
        // Ignora erro transitório de rede
      }
    };

    const startSync = async () => {
      let chosenOrigin = getCurrentOrigin();
      if (isPrivateDevOrigin()) {
        const status = await checkPublicShareStatus();
        if (status === 'live') {
          chosenOrigin = getPublicShareOrigin();
        }
      }
      if (disposed) return;

      connectToHub(chosenOrigin);
      void runHttpPoll();

      pollId = window.setInterval(
        () => void runHttpPoll(),
        role === 'tv' ? 1600 : 2500
      );
    };

    void startSync();

    return () => {
      disposed = true;
      if (pollId !== null) {
        window.clearInterval(pollId);
      }
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setConnected(false);
    };
  }, [enabled, roomCode, role]);

  const sendStateToTV = useCallback(
    async (payload: TVSyncPayload, forceHttp = false) => {
      const resolvedRoom = roomCode || DEFAULT_TV_ROOM;
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            event: 'phone:sync_state',
            payload,
          })
        );
        if (!forceHttp) return true;
      }

      try {
        const res = await fetch(`${hubOriginRef.current}/api/tv-cast/sync`, {
          method: 'POST',
          mode: 'cors',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            roomCode: resolvedRoom,
            ...(role === 'phone' ? { phoneId: clientIdRef.current } : {}),
            ...payload,
          }),
        });
        return res.ok;
      } catch {
        return false;
      }
    },
    [roomCode, role]
  );

  const sendSpeakToTV = useCallback(
    async (
      id: string,
      text: string,
      options?: { specialistKey?: SpecialistVoiceKey; label?: string }
    ) => {
      const resolvedRoom = roomCode || DEFAULT_TV_ROOM;
      const payload = {
        id,
        text,
        specialistKey: options?.specialistKey,
        label: options?.label,
      };
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            event: 'phone:speak',
            payload,
          })
        );
        return;
      }

      try {
        await fetch(`${hubOriginRef.current}/api/tv-cast/speak`, {
          method: 'POST',
          mode: 'cors',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomCode: resolvedRoom, ...payload }),
        });
      } catch {
        // Ignora erro de rede
      }
    },
    [roomCode]
  );

  const sendCameraFrameToTV = useCallback(
    (frameDataUrl: string) => {
      if (!frameDataUrl) return;
      const resolvedRoom = roomCode || DEFAULT_TV_ROOM;
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 65_536) {
        try {
          ws.send(
            JSON.stringify({
              event: 'phone:camera_frame',
              payload: { frame: frameDataUrl },
            })
          );
          return;
        } catch {
          // Fallback para HTTP abaixo
        }
      }

      if (frameInFlightRef.current) return;
      frameInFlightRef.current = true;
      void fetch(`${hubOriginRef.current}/api/tv-cast/frame`, {
        method: 'POST',
        mode: 'cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomCode: resolvedRoom,
          phoneId: clientIdRef.current,
          frame: frameDataUrl,
        }),
      })
        .catch(() => {})
        .finally(() => {
          frameInFlightRef.current = false;
        });
    },
    [roomCode]
  );

  const discoverNearbyTV = useCallback(async (): Promise<{
    found: boolean;
    roomCode: string | null;
    tvDevice: TVDeviceInfo | null;
  }> => {
    try {
      const res = await fetch(`${hubOriginRef.current}/api/tv-cast/nearby-tv`, {
        mode: 'cors',
        cache: 'no-store',
      });
      if (!res.ok) return { found: false, roomCode: null, tvDevice: null };
      const data = (await res.json()) as {
        found?: boolean;
        roomCode?: string | null;
        tvDevice?: TVDeviceInfo | null;
      };
      return {
        found: Boolean(data.found && data.roomCode),
        roomCode: data.roomCode || null,
        tvDevice: data.tvDevice || null,
      };
    } catch {
      return { found: false, roomCode: null, tvDevice: null };
    }
  }, []);

  const registerTVDevice = useCallback(
    async (tvDevice: TVDeviceInfo) => {
      const resolvedRoom = roomCode || DEFAULT_TV_ROOM;
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            event: 'tv:register_device',
            payload: { tvDevice },
          })
        );
      }
      try {
        await fetch(`${hubOriginRef.current}/api/tv-cast/confirm-tv`, {
          method: 'POST',
          mode: 'cors',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomCode: resolvedRoom, tvDevice }),
        });
      } catch {
        // Ignora erro de rede
      }
    },
    [roomCode]
  );

  const confirmTVDevice = useCallback(
    async (tvDevice: TVDeviceInfo) => {
      const resolvedRoom = roomCode || DEFAULT_TV_ROOM;
      const confirmed: TVDeviceInfo = {
        ...tvDevice,
        confirmedByUser: true,
        confirmedAt: new Date().toISOString(),
      };
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            event: 'phone:confirm_tv',
            payload: { tvDevice: confirmed },
          })
        );
      }
      try {
        const res = await fetch(`${hubOriginRef.current}/api/tv-cast/confirm-tv`, {
          method: 'POST',
          mode: 'cors',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomCode: resolvedRoom, tvDevice: confirmed }),
        });
        return res.ok ? confirmed : null;
      } catch {
        return confirmed;
      }
    },
    [roomCode]
  );

  const registerPhoneDevice = useCallback(
    async (phoneDevice: PhoneDeviceInfo) => {
      const resolvedRoom = roomCode || DEFAULT_TV_ROOM;
      const payloadDevice: PhoneDeviceInfo = {
        ...phoneDevice,
        connectedAt: phoneDevice.connectedAt || new Date().toISOString(),
      };
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            event: 'phone:register_device',
            payload: { phoneDevice: payloadDevice },
          })
        );
      }
      try {
        await fetch(`${hubOriginRef.current}/api/tv-cast/register-phone`, {
          method: 'POST',
          mode: 'cors',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomCode: resolvedRoom, phoneDevice: payloadDevice }),
        });
      } catch {
        // Ignora erro de rede
      }
    },
    [roomCode]
  );

  return {
    connected,
    tvCount: presence.tvCount,
    phoneCount: presence.phoneCount,
    sendStateToTV,
    sendSpeakToTV,
    sendCameraFrameToTV,
    discoverNearbyTV,
    registerTVDevice,
    confirmTVDevice,
    registerPhoneDevice,
  };
}
