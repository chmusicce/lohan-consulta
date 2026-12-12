import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  ChildProfile,
  InitialGuide,
  SpeechLevel,
  SupportLevel,
  TVAdaptationPack,
} from '../types';
import type { VisualRoutineState } from './storage';
import { loadSavedPhoneSender } from './tvDevice';

export const MAX_DEVICES_PER_CHILD = 5;

const LOCAL_DEVICE_ID_KEY = 'lohan_cloud_device_id_v1';

export type CloudDeviceType = 'phone' | 'tv' | 'tablet' | 'computer';

export interface CloudChildMembership {
  childId: string;
  userId: string;
  childName: string;
  role: 'owner' | 'family';
}

export interface CloudChildAccount {
  id: string;
  ownerId: string;
  name: string;
  age: string;
  supportLevel: SupportLevel;
  speechLevel: SpeechLevel;
  behaviors: string[];
  behaviorNotes: string;
  hyperfocuses: string;
  sensoryTriggers: string;
  diagnosesAndMeds: string;
  maxDevices: number;
  deviceCount: number;
  inviteCode: string;
  routineNowTitle: string;
  routineNextTitle: string;
  initialGuide?: InitialGuide;
  tvAdaptation?: TVAdaptationPack;
  tvRoomCode?: string;
}

export interface CloudChildDevice {
  id: string;
  childId: string;
  registeredByUid: string;
  deviceName: string;
  deviceType: CloudDeviceType;
  platformLabel: string;
  lastSeenAtMs: number;
}

export interface CloudChildMember {
  uid: string;
  displayName: string;
  role: 'owner' | 'family';
}

export interface CloudChildEntry {
  id: string;
  childId: string;
  kind: 'trail' | 'crisis' | 'analysis' | 'attendant';
  authorUid: string;
  title: string;
  summary?: string;
  data: Record<string, unknown>;
}

export function sanitizeFirestoreId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `${fallbackPrefix}_${Date.now()}`;
}

export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

export function getOrCreateCurrentDeviceId(): string {
  try {
    const saved = localStorage.getItem(LOCAL_DEVICE_ID_KEY);
    if (saved && /^[a-zA-Z0-9_-]{4,120}$/.test(saved)) {
      return saved;
    }
    const fresh = `dev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(LOCAL_DEVICE_ID_KEY, fresh);
    return fresh;
  } catch {
    return `dev_${Date.now()}`;
  }
}

export function detectCurrentDeviceDescriptor(): {
  id: string;
  deviceName: string;
  deviceType: CloudDeviceType;
  platformLabel: string;
} {
  const id = getOrCreateCurrentDeviceId();
  const savedSender = loadSavedPhoneSender();
  if (typeof navigator === 'undefined') {
    return {
      id,
      deviceName: 'Aparelho Principal',
      deviceType: 'phone',
      platformLabel: 'Web',
    };
  }
  const ua = navigator.userAgent.toLowerCase();
  const isTV =
    ua.includes('smart-tv') ||
    ua.includes('tizen') ||
    ua.includes('web0s') ||
    ua.includes('webos') ||
    ua.includes('bravia');
  const isTablet = ua.includes('ipad') || (ua.includes('android') && !ua.includes('mobile'));
  const isPhone = ua.includes('iphone') || ua.includes('android') || ua.includes('mobile');

  let deviceType: CloudDeviceType = 'computer';
  if (isTV) deviceType = 'tv';
  else if (isTablet) deviceType = 'tablet';
  else if (isPhone) deviceType = 'phone';

  let deviceName = savedSender?.modelLabel?.trim() || '';
  if (!deviceName) {
    if (ua.includes('moto') || ua.includes('motorola')) {
      deviceName = 'Celular Motorola';
    } else if (ua.includes('samsung') || ua.includes('sm-')) {
      deviceName = isTV ? 'Smart TV Samsung' : 'Celular Samsung';
    } else if (ua.includes('iphone')) {
      deviceName = 'iPhone';
    } else if (ua.includes('ipad')) {
      deviceName = 'iPad';
    } else if (ua.includes('android')) {
      deviceName = isTablet ? 'Tablet Android' : 'Celular Android';
    } else if (ua.includes('windows')) {
      deviceName = 'Computador Windows';
    } else if (ua.includes('macintosh')) {
      deviceName = 'Computador Mac';
    } else {
      deviceName = 'Navegador Web';
    }
  }

  let platformLabel = 'Navegador';
  if (ua.includes('android')) platformLabel = 'Android';
  else if (ua.includes('iphone') || ua.includes('ipad')) platformLabel = 'iOS';
  else if (ua.includes('tizen')) platformLabel = 'Samsung Tizen';
  else if (ua.includes('windows')) platformLabel = 'Windows';
  else if (ua.includes('mac')) platformLabel = 'macOS';

  return {
    id,
    deviceName: deviceName.slice(0, 80),
    deviceType,
    platformLabel: platformLabel.slice(0, 80),
  };
}

export function generateInviteCode(childName: string): string {
  const letters = childName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 3)
    .padEnd(3, 'F');
  const suffix = String(Math.floor(1000 + Math.random() * 9000));
  return `${letters}${suffix}`;
}

export async function ensureUserProfile(
  user: User,
  caregiverName: string
): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Familiar').slice(0, 100);
    const email = (user.email || '').slice(0, 160);
    const cleanCaregiver = (caregiverName || displayName).slice(0, 80);

    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        caregiverName: cleanCaregiver,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = snap.data();
      if (
        existing.displayName !== displayName ||
        existing.email !== email ||
        (cleanCaregiver && existing.caregiverName !== cleanCaregiver)
      ) {
        await updateDoc(ref, {
          displayName,
          email,
          caregiverName: cleanCaregiver,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function registerDeviceSlot(
  childId: string,
  user: User,
  device: {
    id: string;
    deviceName: string;
    deviceType: CloudDeviceType;
    platformLabel: string;
  }
): Promise<{ ok: true } | { ok: false; reason: 'LIMIT_5_REACHED' }> {
  const safeChildId = sanitizeFirestoreId(childId, 'child');
  const safeDeviceId = sanitizeFirestoreId(device.id, 'dev');
  const devicePath = `childAccounts/${safeChildId}/devices/${safeDeviceId}`;
  const childRef = doc(db, 'childAccounts', safeChildId);
  const deviceRef = doc(db, 'childAccounts', safeChildId, 'devices', safeDeviceId);

  try {
    const [childSnap, deviceSnap] = await Promise.all([
      getDoc(childRef),
      getDoc(deviceRef),
    ]);

    if (!childSnap.exists()) {
      throw new Error('Conta da criança não encontrada.');
    }

    if (deviceSnap.exists()) {
      await updateDoc(deviceRef, {
        deviceName: device.deviceName.trim().slice(0, 80) || 'Aparelho',
        deviceType: device.deviceType,
        platformLabel: device.platformLabel.slice(0, 80),
        lastSeenAt: serverTimestamp(),
      });
      return { ok: true };
    }

    const currentCount = Number(childSnap.data()?.deviceCount ?? 0);
    if (currentCount >= MAX_DEVICES_PER_CHILD) {
      return { ok: false, reason: 'LIMIT_5_REACHED' };
    }

    const batch = writeBatch(db);
    batch.set(deviceRef, {
      id: safeDeviceId,
      childId: safeChildId,
      registeredByUid: user.uid,
      deviceName: device.deviceName.trim().slice(0, 80) || 'Aparelho',
      deviceType: device.deviceType,
      platformLabel: device.platformLabel.slice(0, 80),
      lastSeenAt: serverTimestamp(),
      createdAt: serverTimestamp(),
    });
    batch.update(childRef, {
      deviceCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, devicePath);
  }
}

export async function removeDeviceSlot(
  childId: string,
  deviceId: string
): Promise<void> {
  const safeChildId = sanitizeFirestoreId(childId, 'child');
  const safeDeviceId = sanitizeFirestoreId(deviceId, 'dev');
  const path = `childAccounts/${safeChildId}/devices/${safeDeviceId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'childAccounts', safeChildId, 'devices', safeDeviceId));
    batch.update(doc(db, 'childAccounts', safeChildId), {
      deviceCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCloudChildAccount(
  user: User,
  profile: ChildProfile,
  routine: VisualRoutineState,
  tvAdaptation?: TVAdaptationPack
): Promise<{ childId: string; inviteCode: string }> {
  const safeChildId = sanitizeFirestoreId(profile.id, 'child');
  const inviteCode = generateInviteCode(profile.name);
  const path = `childAccounts/${safeChildId}`;

  try {
    const batch = writeBatch(db);
    const childPayload: Record<string, unknown> = {
      id: safeChildId,
      ownerId: user.uid,
      name: profile.name.trim().slice(0, 80),
      age: (profile.age || 'Não informada').slice(0, 40),
      supportLevel: profile.supportLevel,
      speechLevel: profile.speechLevel,
      behaviors: (profile.behaviors || []).slice(0, 12).map((b) => String(b).slice(0, 100)),
      behaviorNotes: (profile.behaviorNotes || '').slice(0, 2000),
      hyperfocuses: (profile.hyperfocuses || '').slice(0, 400),
      sensoryTriggers: (profile.sensoryTriggers || '').slice(0, 400),
      diagnosesAndMeds: (profile.diagnosesAndMeds || '').slice(0, 500),
      maxDevices: MAX_DEVICES_PER_CHILD,
      deviceCount: 0,
      inviteCode,
      routineNowTitle: (routine.nowTitle || 'Brincar').slice(0, 120),
      routineNextTitle: (routine.nextTitle || 'Tomar banho').slice(0, 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (profile.initialGuide) {
      childPayload.initialGuide = stripUndefinedDeep(profile.initialGuide);
    }
    if (tvAdaptation) {
      childPayload.tvAdaptation = stripUndefinedDeep(tvAdaptation);
    }

    batch.set(doc(db, 'childAccounts', safeChildId), childPayload);
    batch.set(doc(db, 'childAccounts', safeChildId, 'members', user.uid), {
      uid: user.uid,
      displayName: (user.displayName || user.email?.split('@')[0] || 'Responsável').slice(0, 100),
      role: 'owner',
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', user.uid, 'memberships', safeChildId), {
      childId: safeChildId,
      userId: user.uid,
      childName: profile.name.trim().slice(0, 80),
      role: 'owner',
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'invites', inviteCode), {
      code: inviteCode,
      childId: safeChildId,
      ownerId: user.uid,
      childName: profile.name.trim().slice(0, 80),
      active: true,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return { childId: safeChildId, inviteCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudChildAccount(
  childId: string,
  updates: {
    name?: string;
    age?: string;
    supportLevel?: SupportLevel;
    speechLevel?: SpeechLevel;
    behaviors?: string[];
    behaviorNotes?: string;
    hyperfocuses?: string;
    sensoryTriggers?: string;
    diagnosesAndMeds?: string;
    routineNowTitle?: string;
    routineNextTitle?: string;
    initialGuide?: InitialGuide;
    tvAdaptation?: TVAdaptationPack;
    tvRoomCode?: string;
  }
): Promise<void> {
  const safeChildId = sanitizeFirestoreId(childId, 'child');
  const path = `childAccounts/${safeChildId}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) clean.name = updates.name.trim().slice(0, 80);
  if (updates.age !== undefined) clean.age = updates.age.slice(0, 40);
  if (updates.supportLevel !== undefined) clean.supportLevel = updates.supportLevel;
  if (updates.speechLevel !== undefined) clean.speechLevel = updates.speechLevel;
  if (updates.behaviors !== undefined) {
    clean.behaviors = updates.behaviors.slice(0, 12).map((b) => String(b).slice(0, 100));
  }
  if (updates.behaviorNotes !== undefined) clean.behaviorNotes = updates.behaviorNotes.slice(0, 2000);
  if (updates.hyperfocuses !== undefined) clean.hyperfocuses = updates.hyperfocuses.slice(0, 400);
  if (updates.sensoryTriggers !== undefined) clean.sensoryTriggers = updates.sensoryTriggers.slice(0, 400);
  if (updates.diagnosesAndMeds !== undefined) clean.diagnosesAndMeds = updates.diagnosesAndMeds.slice(0, 500);
  if (updates.routineNowTitle !== undefined) clean.routineNowTitle = updates.routineNowTitle.slice(0, 120);
  if (updates.routineNextTitle !== undefined) clean.routineNextTitle = updates.routineNextTitle.slice(0, 120);
  if (updates.initialGuide !== undefined) clean.initialGuide = stripUndefinedDeep(updates.initialGuide);
  if (updates.tvAdaptation !== undefined) clean.tvAdaptation = stripUndefinedDeep(updates.tvAdaptation);
  if (updates.tvRoomCode !== undefined) clean.tvRoomCode = updates.tvRoomCode.slice(0, 16);

  try {
    await updateDoc(doc(db, 'childAccounts', safeChildId), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function rotateChildInviteCode(
  childId: string,
  childName: string,
  oldCode: string,
  user: User
): Promise<string> {
  const safeChildId = sanitizeFirestoreId(childId, 'child');
  const newCode = generateInviteCode(childName);
  const path = `invites/${newCode}`;
  try {
    const batch = writeBatch(db);
    if (oldCode && /^[a-zA-Z0-9_-]{6,12}$/.test(oldCode)) {
      batch.update(doc(db, 'invites', oldCode), { active: false });
    }
    batch.set(doc(db, 'invites', newCode), {
      code: newCode,
      childId: safeChildId,
      ownerId: user.uid,
      childName: childName.trim().slice(0, 80),
      active: true,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'childAccounts', safeChildId), {
      inviteCode: newCode,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return newCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function joinChildByInviteCode(
  user: User,
  rawCode: string
): Promise<
  | { ok: true; childId: string; childName: string }
  | { ok: false; error: string }
> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (code.length < 6 || code.length > 12) {
    return { ok: false, error: 'Digite um código de família válido (ex: LOH4829).' };
  }
  const path = `invites/${code}`;
  try {
    const inviteSnap = await getDoc(doc(db, 'invites', code));
    if (!inviteSnap.exists()) {
      return { ok: false, error: 'Código não encontrado. Confira com quem compartilhou.' };
    }
    const invite = inviteSnap.data() as {
      childId: string;
      childName: string;
      active: boolean;
    };
    if (!invite.active) {
      return { ok: false, error: 'Este código foi substituído por um novo código na conta.' };
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'childAccounts', invite.childId, 'members', user.uid), {
      uid: user.uid,
      displayName: (user.displayName || user.email?.split('@')[0] || 'Familiar').slice(0, 100),
      role: 'family',
      inviteCode: code,
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', user.uid, 'memberships', invite.childId), {
      childId: invite.childId,
      userId: user.uid,
      childName: (invite.childName || 'Criança').slice(0, 80),
      role: 'family',
      joinedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      ok: true,
      childId: invite.childId,
      childName: invite.childName,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeFamilyMember(
  childId: string,
  memberUid: string
): Promise<void> {
  const safeChildId = sanitizeFirestoreId(childId, 'child');
  const safeUid = sanitizeFirestoreId(memberUid, 'uid');
  const path = `childAccounts/${safeChildId}/members/${safeUid}`;
  try {
    await deleteDoc(doc(db, 'childAccounts', safeChildId, 'members', safeUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function removeStaleMembership(
  userUid: string,
  childId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', userUid, 'memberships', childId));
  } catch {
    // Ignore cleanup errors
  }
}

export async function deleteCloudChildAccount(
  childId: string,
  ownerUid: string,
  inviteCode?: string
): Promise<void> {
  const safeChildId = sanitizeFirestoreId(childId, 'child');
  const path = `childAccounts/${safeChildId}`;
  try {
    const [devicesSnap, entriesSnap, membersSnap] = await Promise.all([
      getDocs(query(collection(db, 'childAccounts', safeChildId, 'devices'), limit(20))),
      getDocs(query(collection(db, 'childAccounts', safeChildId, 'entries'), limit(100))),
      getDocs(query(collection(db, 'childAccounts', safeChildId, 'members'), limit(30))),
    ]);

    for (const d of devicesSnap.docs) {
      await removeDeviceSlot(safeChildId, d.id);
    }
    for (const e of entriesSnap.docs) {
      await deleteDoc(e.ref);
    }
    for (const m of membersSnap.docs) {
      if (m.id !== ownerUid) {
        await deleteDoc(m.ref);
      }
    }
    if (inviteCode) {
      await deleteDoc(doc(db, 'invites', inviteCode)).catch(() => {});
    }
    await deleteDoc(doc(db, 'users', ownerUid, 'memberships', safeChildId));
    await deleteDoc(doc(db, 'childAccounts', safeChildId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudEntry(
  childId: string,
  user: User,
  entry: {
    id: string;
    kind: 'trail' | 'crisis' | 'analysis' | 'attendant';
    title: string;
    summary?: string;
    data: Record<string, unknown>;
  }
): Promise<void> {
  const safeChildId = sanitizeFirestoreId(childId, 'child');
  const safeEntryId = sanitizeFirestoreId(entry.id, entry.kind);
  const path = `childAccounts/${safeChildId}/entries/${safeEntryId}`;
  try {
    const ref = doc(db, 'childAccounts', safeChildId, 'entries', safeEntryId);
    const snap = await getDoc(ref);
    const cleanData = stripUndefinedDeep(entry.data);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeEntryId,
        childId: safeChildId,
        kind: entry.kind,
        authorUid: user.uid,
        title: entry.title.slice(0, 200),
        ...(entry.summary ? { summary: entry.summary.slice(0, 2000) } : {}),
        data: cleanData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: entry.title.slice(0, 200),
        ...(entry.summary ? { summary: entry.summary.slice(0, 2000) } : {}),
        data: cleanData,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudEntry(
  childId: string,
  entryId: string
): Promise<void> {
  const safeChildId = sanitizeFirestoreId(childId, 'child');
  const safeEntryId = sanitizeFirestoreId(entryId, 'entry');
  const path = `childAccounts/${safeChildId}/entries/${safeEntryId}`;
  try {
    await deleteDoc(doc(db, 'childAccounts', safeChildId, 'entries', safeEntryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeUserMemberships(
  uid: string,
  onData: (items: CloudChildMembership[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = `users/${uid}/memberships`;
  const q = query(collection(db, 'users', uid, 'memberships'), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const items: CloudChildMembership[] = snap.docs.map((d) => {
        const raw = d.data();
        return {
          childId: String(raw.childId || d.id),
          userId: String(raw.userId || uid),
          childName: String(raw.childName || 'Criança'),
          role: raw.role === 'owner' ? 'owner' : 'family',
        };
      });
      onData(items);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeChildAccount(
  childId: string,
  onData: (account: CloudChildAccount | null) => void,
  onRevoked: () => void
): Unsubscribe {
  const ref = doc(db, 'childAccounts', childId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        id: String(d.id || snap.id),
        ownerId: String(d.ownerId || ''),
        name: String(d.name || ''),
        age: String(d.age || ''),
        supportLevel: (Number(d.supportLevel) as SupportLevel) || 2,
        speechLevel: (d.speechLevel as SpeechLevel) || 'Sons/Sílabas',
        behaviors: Array.isArray(d.behaviors) ? d.behaviors.map(String) : [],
        behaviorNotes: String(d.behaviorNotes || ''),
        hyperfocuses: String(d.hyperfocuses || ''),
        sensoryTriggers: String(d.sensoryTriggers || ''),
        diagnosesAndMeds: String(d.diagnosesAndMeds || ''),
        maxDevices: Number(d.maxDevices ?? 5),
        deviceCount: Number(d.deviceCount ?? 0),
        inviteCode: String(d.inviteCode || ''),
        routineNowTitle: String(d.routineNowTitle || 'Brincar'),
        routineNextTitle: String(d.routineNextTitle || 'Tomar banho'),
        initialGuide: d.initialGuide as InitialGuide | undefined,
        tvAdaptation: d.tvAdaptation as TVAdaptationPack | undefined,
        tvRoomCode: typeof d.tvRoomCode === 'string' ? d.tvRoomCode : undefined,
      });
    },
    (error) => {
      if (error.message.includes('Missing or insufficient permissions')) {
        onRevoked();
        return;
      }
      handleFirestoreError(error, OperationType.GET, `childAccounts/${childId}`);
    }
  );
}

export function subscribeChildDevices(
  childId: string,
  onData: (devices: CloudChildDevice[]) => void
): Unsubscribe {
  const path = `childAccounts/${childId}/devices`;
  const q = query(collection(db, 'childAccounts', childId, 'devices'), limit(10));
  return onSnapshot(
    q,
    (snap) => {
      const items: CloudChildDevice[] = snap.docs.map((d) => {
        const raw = d.data();
        const ts = raw.lastSeenAt as { toMillis?: () => number } | undefined;
        return {
          id: String(raw.id || d.id),
          childId: String(raw.childId || childId),
          registeredByUid: String(raw.registeredByUid || ''),
          deviceName: String(raw.deviceName || 'Aparelho'),
          deviceType: (raw.deviceType as CloudDeviceType) || 'phone',
          platformLabel: String(raw.platformLabel || ''),
          lastSeenAtMs: ts?.toMillis ? ts.toMillis() : Date.now(),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeChildMembers(
  childId: string,
  onData: (members: CloudChildMember[]) => void
): Unsubscribe {
  const path = `childAccounts/${childId}/members`;
  const q = query(collection(db, 'childAccounts', childId, 'members'), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const items: CloudChildMember[] = snap.docs.map((d) => {
        const raw = d.data();
        return {
          uid: String(raw.uid || d.id),
          displayName: String(raw.displayName || 'Familiar'),
          role: raw.role === 'owner' ? 'owner' : 'family',
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeChildEntries(
  childId: string,
  onData: (entries: CloudChildEntry[]) => void
): Unsubscribe {
  const path = `childAccounts/${childId}/entries`;
  const q = query(collection(db, 'childAccounts', childId, 'entries'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const items: CloudChildEntry[] = snap.docs.map((d) => {
        const raw = d.data();
        return {
          id: String(raw.id || d.id),
          childId: String(raw.childId || childId),
          kind: (raw.kind as CloudChildEntry['kind']) || 'trail',
          authorUid: String(raw.authorUid || ''),
          title: String(raw.title || ''),
          summary: typeof raw.summary === 'string' ? raw.summary : undefined,
          data: (raw.data as Record<string, unknown>) || {},
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}
