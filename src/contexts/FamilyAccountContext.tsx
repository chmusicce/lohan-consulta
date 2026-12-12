import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  signInWithGooglePopup,
  signOutFirebase,
} from '../firebase';
import {
  createCloudChildAccount,
  deleteCloudChildAccount,
  deleteCloudEntry,
  detectCurrentDeviceDescriptor,
  ensureUserProfile,
  getOrCreateCurrentDeviceId,
  joinChildByInviteCode,
  MAX_DEVICES_PER_CHILD,
  registerDeviceSlot,
  removeDeviceSlot,
  removeFamilyMember,
  removeStaleMembership,
  rotateChildInviteCode,
  saveCloudEntry,
  subscribeChildAccount,
  subscribeChildDevices,
  subscribeChildEntries,
  subscribeChildMembers,
  subscribeUserMemberships,
  updateCloudChildAccount,
  type CloudChildAccount,
  type CloudChildDevice,
  type CloudChildEntry,
  type CloudChildMember,
  type CloudChildMembership,
  type CloudDeviceType,
} from '../utils/familySync';
import type { ChildProfile, TVAdaptationPack } from '../types';
import type { VisualRoutineState } from '../utils/storage';

interface FamilyAccountContextValue {
  authReady: boolean;
  user: User | null;
  authLoading: boolean;
  authError: string | null;
  memberships: CloudChildMembership[];
  cloudChildren: Record<string, CloudChildAccount>;
  activeCloudChildId: string | null;
  setActiveCloudChildId: (id: string | null) => void;
  activeChildDevices: CloudChildDevice[];
  activeChildMembers: CloudChildMember[];
  activeChildEntries: CloudChildEntry[];
  currentDeviceId: string;
  deviceLimitNotice: string | null;
  dismissDeviceLimitNotice: () => void;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  syncCreateChild: (
    profile: ChildProfile,
    routine: VisualRoutineState,
    tvAdaptation?: TVAdaptationPack
  ) => Promise<{ childId: string; inviteCode: string } | null>;
  syncUpdateChild: (
    childId: string,
    updates: Parameters<typeof updateCloudChildAccount>[1]
  ) => Promise<void>;
  syncDeleteChild: (childId: string) => Promise<void>;
  joinByCode: (
    code: string
  ) => Promise<{ ok: true; childId: string; childName: string } | { ok: false; error: string }>;
  rotateInvite: (childId: string) => Promise<string | null>;
  registerCurrentDevice: (
    childId: string
  ) => Promise<{ ok: true } | { ok: false; reason: string }>;
  registerCustomDevice: (
    childId: string,
    deviceName: string,
    deviceType: CloudDeviceType,
    platformLabel?: string
  ) => Promise<{ ok: true } | { ok: false; reason: string }>;
  removeDevice: (childId: string, deviceId: string) => Promise<void>;
  revokeMember: (childId: string, memberUid: string) => Promise<void>;
  upsertEntry: (
    childId: string,
    entry: Parameters<typeof saveCloudEntry>[2]
  ) => Promise<void>;
  removeEntry: (childId: string, entryId: string) => Promise<void>;
}

const FamilyAccountContext = createContext<FamilyAccountContextValue | null>(null);

export const FamilyAccountProvider: React.FC<{
  caregiverName: string;
  children: React.ReactNode;
}> = ({ caregiverName, children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [memberships, setMemberships] = useState<CloudChildMembership[]>([]);
  const [cloudChildren, setCloudChildren] = useState<Record<string, CloudChildAccount>>({});
  const [activeCloudChildId, setActiveCloudChildId] = useState<string | null>(null);
  const [activeChildDevices, setActiveChildDevices] = useState<CloudChildDevice[]>([]);
  const [activeChildMembers, setActiveChildMembers] = useState<CloudChildMember[]>([]);
  const [activeChildEntries, setActiveChildEntries] = useState<CloudChildEntry[]>([]);
  const [deviceLimitNotice, setDeviceLimitNotice] = useState<string | null>(null);

  const currentDeviceId = getOrCreateCurrentDeviceId();
  const autoRegisteredRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setMemberships([]);
        setCloudChildren({});
        setActiveCloudChildId(null);
        setActiveChildDevices([]);
        setActiveChildMembers([]);
        setActiveChildEntries([]);
        autoRegisteredRef.current.clear();
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    void ensureUserProfile(user, caregiverName);
  }, [authReady, user, caregiverName]);

  useEffect(() => {
    if (!authReady || !user) return;
    const unsub = subscribeUserMemberships(
      user.uid,
      (items) => {
        setMemberships(items);
        setActiveCloudChildId((curr) => {
          if (curr && items.some((m) => m.childId === curr)) return curr;
          return items[0]?.childId ?? null;
        });
      },
      () => {}
    );
    return unsub;
  }, [authReady, user]);

  // Subscribe to each child account document the user belongs to
  const membershipKey = memberships.map((m) => m.childId).sort().join(',');
  useEffect(() => {
    if (!authReady || !user || memberships.length === 0) {
      setCloudChildren({});
      return;
    }

    const unsubs: (() => void)[] = [];
    for (const m of memberships) {
      const childId = m.childId;
      const unsub = subscribeChildAccount(
        childId,
        (account) => {
          setCloudChildren((prev) => {
            if (!account) {
              const next = { ...prev };
              delete next[childId];
              return next;
            }
            return { ...prev, [childId]: account };
          });
        },
        () => {
          // Membership revoked by owner: clean up index doc gracefully
          void removeStaleMembership(user.uid, childId);
          setDeviceLimitNotice(
            `O acesso ao perfil "${m.childName}" foi encerrado pelo responsável.`
          );
        }
      );
      unsubs.push(unsub);
    }

    return () => {
      for (const u of unsubs) u();
    };
  }, [authReady, user, membershipKey]);

  // Subscribe to devices, members, and entries of the currently active child
  useEffect(() => {
    if (!authReady || !user || !activeCloudChildId) {
      setActiveChildDevices([]);
      setActiveChildMembers([]);
      setActiveChildEntries([]);
      return;
    }

    const unsubDevices = subscribeChildDevices(activeCloudChildId, setActiveChildDevices);
    const unsubMembers = subscribeChildMembers(activeCloudChildId, setActiveChildMembers);
    const unsubEntries = subscribeChildEntries(activeCloudChildId, setActiveChildEntries);

    return () => {
      unsubDevices();
      unsubMembers();
      unsubEntries();
    };
  }, [authReady, user, activeCloudChildId]);

  // Auto-register the current device (once per session & active child) up to 5 devices
  useEffect(() => {
    if (!authReady || !user || !activeCloudChildId) return;
    const activeDoc = cloudChildren[activeCloudChildId];
    if (!activeDoc) return;

    const sessionKey = `${user.uid}:${activeCloudChildId}`;
    if (autoRegisteredRef.current.has(sessionKey)) return;
    autoRegisteredRef.current.add(sessionKey);

    const desc = detectCurrentDeviceDescriptor();
    void registerDeviceSlot(activeCloudChildId, user, desc).then((res) => {
      if (!res.ok && res.reason === 'LIMIT_5_REACHED') {
        setDeviceLimitNotice(
          `A conta de ${activeDoc.name} já atingiu o limite de ${MAX_DEVICES_PER_CHILD} aparelhos. Abra "Conta e Aparelhos" para liberar uma vaga.`
        );
      }
    });
  }, [authReady, user, activeCloudChildId, cloudChildren]);

  const signIn = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('Login cancelado antes de concluir.');
      } else if (msg.includes('popup-blocked')) {
        setAuthError(
          'O navegador bloqueou a janela do Google. Permita pop-ups para entrar na sua conta.'
        );
      } else {
        setAuthError('Não foi possível entrar com o Google agora. Tente novamente.');
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await signOutFirebase();
    setDeviceLimitNotice(null);
  }, []);

  const syncCreateChild = useCallback(
    async (
      profile: ChildProfile,
      routine: VisualRoutineState,
      tvAdaptation?: TVAdaptationPack
    ) => {
      if (!user) return null;
      const created = await createCloudChildAccount(
        user,
        profile,
        routine,
        tvAdaptation
      );
      setActiveCloudChildId(created.childId);
      const desc = detectCurrentDeviceDescriptor();
      const slotRes = await registerDeviceSlot(created.childId, user, desc);
      if (slotRes.ok) {
        autoRegisteredRef.current.add(`${user.uid}:${created.childId}`);
      }
      return created;
    },
    [user]
  );

  const syncUpdateChild = useCallback(
    async (
      childId: string,
      updates: Parameters<typeof updateCloudChildAccount>[1]
    ) => {
      if (!user) return;
      await updateCloudChildAccount(childId, updates);
    },
    [user]
  );

  const syncDeleteChild = useCallback(
    async (childId: string) => {
      if (!user) return;
      const docData = cloudChildren[childId];
      await deleteCloudChildAccount(childId, user.uid, docData?.inviteCode);
    },
    [user, cloudChildren]
  );

  const joinByCode = useCallback(
    async (code: string) => {
      if (!user) {
        return {
          ok: false as const,
          error: 'Entre com sua conta Google primeiro para usar um código de família.',
        };
      }
      const res = await joinChildByInviteCode(user, code);
      if (res.ok) {
        setActiveCloudChildId(res.childId);
        const desc = detectCurrentDeviceDescriptor();
        const slotRes = await registerDeviceSlot(res.childId, user, desc);
        if (slotRes.ok) {
          autoRegisteredRef.current.add(`${user.uid}:${res.childId}`);
        } else {
          setDeviceLimitNotice(
            `Você entrou na família de ${res.childName}, mas este aparelho não ocupou vaga porque os ${MAX_DEVICES_PER_CHILD} aparelhos já estão preenchidos.`
          );
        }
      }
      return res;
    },
    [user]
  );

  const rotateInvite = useCallback(
    async (childId: string) => {
      if (!user) return null;
      const target = cloudChildren[childId];
      if (!target) return null;
      return rotateChildInviteCode(childId, target.name, target.inviteCode, user);
    },
    [user, cloudChildren]
  );

  const registerCurrentDevice = useCallback(
    async (childId: string) => {
      if (!user) return { ok: false, reason: 'NOT_SIGNED_IN' };
      const desc = detectCurrentDeviceDescriptor();
      return registerDeviceSlot(childId, user, desc);
    },
    [user]
  );

  const registerCustomDevice = useCallback(
    async (
      childId: string,
      deviceName: string,
      deviceType: CloudDeviceType,
      platformLabel = 'Adicionado pela família'
    ) => {
      if (!user) return { ok: false, reason: 'NOT_SIGNED_IN' };
      const customId = `custom_${deviceType}_${Date.now().toString(36)}`;
      return registerDeviceSlot(childId, user, {
        id: customId,
        deviceName,
        deviceType,
        platformLabel,
      });
    },
    [user]
  );

  const removeDevice = useCallback(
    async (childId: string, deviceId: string) => {
      if (!user) return;
      await removeDeviceSlot(childId, deviceId);
      setDeviceLimitNotice(null);
    },
    [user]
  );

  const revokeMember = useCallback(
    async (childId: string, memberUid: string) => {
      if (!user) return;
      await removeFamilyMember(childId, memberUid);
    },
    [user]
  );

  const upsertEntry = useCallback(
    async (childId: string, entry: Parameters<typeof saveCloudEntry>[2]) => {
      if (!user) return;
      await saveCloudEntry(childId, user, entry);
    },
    [user]
  );

  const removeEntry = useCallback(
    async (childId: string, entryId: string) => {
      if (!user) return;
      await deleteCloudEntry(childId, entryId);
    },
    [user]
  );

  return (
    <FamilyAccountContext.Provider
      value={{
        authReady,
        user,
        authLoading,
        authError,
        memberships,
        cloudChildren,
        activeCloudChildId,
        setActiveCloudChildId,
        activeChildDevices,
        activeChildMembers,
        activeChildEntries,
        currentDeviceId,
        deviceLimitNotice,
        dismissDeviceLimitNotice: () => setDeviceLimitNotice(null),
        signIn,
        signOut,
        syncCreateChild,
        syncUpdateChild,
        syncDeleteChild,
        joinByCode,
        rotateInvite,
        registerCurrentDevice,
        registerCustomDevice,
        removeDevice,
        revokeMember,
        upsertEntry,
        removeEntry,
      }}
    >
      {children}
    </FamilyAccountContext.Provider>
  );
};

export function useFamilyAccount(): FamilyAccountContextValue {
  const ctx = useContext(FamilyAccountContext);
  if (!ctx) {
    throw new Error('useFamilyAccount deve ser usado dentro de FamilyAccountProvider');
  }
  return ctx;
}
