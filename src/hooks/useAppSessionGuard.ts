import { useState, useEffect, useRef, useCallback } from 'react';
import type { User } from 'firebase/auth';
import {
  detectCurrentDeviceDescriptor,
  getOrCreateCurrentDeviceId,
} from '../utils/familySync';

export type SessionBlockReason =
  | 'residence_limit'
  | 'user_device_limit'
  | 'server_capacity'
  | 'paused_by_operator'
  | 'operator_disconnected'
  | null;

export interface SessionGuardState {
  blocked: boolean;
  reason: SessionBlockReason;
  message: string;
  activeDeviceLabel?: string;
  takeoverBusy: boolean;
  takeoverHere: () => Promise<void>;
  retryNow: () => Promise<void>;
}

const SESSION_ID_KEY = 'lohan_live_session_id_v1';

function getOrCreateTabSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(SESSION_ID_KEY);
    if (existing) return existing;
    const fresh = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(SESSION_ID_KEY, fresh);
    return fresh;
  } catch {
    return `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

export function useAppSessionGuard(options: {
  user: User | null;
  caregiverName: string;
  enabled: boolean;
}): SessionGuardState {
  const { user, caregiverName, enabled } = options;
  const [blocked, setBlocked] = useState(false);
  const [reason, setReason] = useState<SessionBlockReason>(null);
  const [message, setMessage] = useState('');
  const [activeDeviceLabel, setActiveDeviceLabel] = useState<string | undefined>(undefined);
  const [takeoverBusy, setTakeoverBusy] = useState(false);

  const sessionIdRef = useRef<string>(getOrCreateTabSessionId());
  const deviceDescRef = useRef(detectCurrentDeviceDescriptor());

  const sendHeartbeat = useCallback(
    async (forceTakeover = false) => {
      if (!enabled) return;
      try {
        let authHeader: Record<string, string> = {};
        if (user) {
          try {
            const token = await user.getIdToken();
            if (token) {
              authHeader = { Authorization: `Bearer ${token}` };
            }
          } catch {
            // Ignora falha transitória de token
          }
        }

        const resp = await fetch('/api/sessions/heartbeat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authHeader,
          },
          body: JSON.stringify({
            sessionId: sessionIdRef.current,
            deviceId: getOrCreateCurrentDeviceId(),
            userId: user?.uid || '',
            userLabel:
              user?.displayName ||
              caregiverName ||
              user?.email?.split('@')[0] ||
              'Família',
            deviceLabel: deviceDescRef.current.deviceName,
            forceTakeover,
          }),
        });

        if (!resp.ok) return;
        const data = (await resp.json()) as {
          allowed?: boolean;
          reason?: SessionBlockReason;
          message?: string;
          activeDeviceLabel?: string;
        };

        if (data.allowed) {
          setBlocked(false);
          setReason(null);
          setMessage('');
          setActiveDeviceLabel(undefined);
        } else {
          setBlocked(true);
          setReason(data.reason || 'residence_limit');
          setMessage(
            data.message ||
              'O limite de até 3 aparelhos conectados nesta residência foi atingido. Desconecte um aparelho ou assuma a conexão neste.'
          );
          setActiveDeviceLabel(data.activeDeviceLabel);
        }
      } catch {
        // Não bloqueia em caso de modo offline
      }
    },
    [enabled, user, caregiverName]
  );

  useEffect(() => {
    if (!enabled) return;

    void sendHeartbeat(false);
    const intervalId = window.setInterval(() => {
      void sendHeartbeat(false);
    }, 15_000);

    const handleBeforeUnload = () => {
      try {
        const blob = new Blob(
          [JSON.stringify({ sessionId: sessionIdRef.current })],
          { type: 'application/json' }
        );
        navigator.sendBeacon('/api/sessions/leave', blob);
      } catch {
        // Ignore
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [enabled, sendHeartbeat]);

  const takeoverHere = useCallback(async () => {
    setTakeoverBusy(true);
    try {
      await sendHeartbeat(true);
    } finally {
      setTakeoverBusy(false);
    }
  }, [sendHeartbeat]);

  const retryNow = useCallback(async () => {
    setTakeoverBusy(true);
    try {
      await sendHeartbeat(false);
    } finally {
      setTakeoverBusy(false);
    }
  }, [sendHeartbeat]);

  return {
    blocked,
    reason,
    message,
    activeDeviceLabel,
    takeoverBusy,
    takeoverHere,
    retryNow,
  };
}
