import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export const APP_OWNER_EMAIL = 'fgeraldooliveira@gmail.com';
export const DEFAULT_OWNER_NAME = 'Chiquinho';
export const DEFAULT_OPTIMISM_TITLE = 'Mensagem de Otimismo para sua Família';
export const DEFAULT_OPTIMISM_MESSAGE =
  'Você não está sozinho nessa caminhada. Cada pequeno passo da sua criança é uma grande vitória — siga com fé, paciência e muito amor. Que o Senhor Jesus abençoe e fortaleça sua casa todos os dias. Amém!';

const DONATION_ATTRIBUTION_KEY = 'lohan_donation_attribution_v1';
const MY_DONOR_NAME_KEY = 'lohan_my_donor_name_v1';

export interface DonationAttribution {
  donorName: string;
  receivedAt: string;
  acknowledgedAntiScam: boolean;
}

export interface AppPublicConfig {
  id: 'public';
  ownerDisplayName: string;
  optimismTitle: string;
  optimismMessage: string;
  hasCustomSavedMessage?: boolean;
}

export function isAppOwnerUser(user: User | null): boolean {
  if (!user || !user.email) return false;
  return user.email.toLowerCase() === APP_OWNER_EMAIL && user.emailVerified === true;
}

export function sanitizeDisplayText(raw: string, maxLength = 80): string {
  return raw
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function normalizeForCompare(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatDonorDisplay(
  donorName: string,
  ownerName: string
): { isSelfOwner: boolean; displayLabel: string } {
  const cleanOwner = sanitizeDisplayText(ownerName, 80) || DEFAULT_OWNER_NAME;
  const cleanDonor = sanitizeDisplayText(donorName, 80);

  if (!cleanDonor || normalizeForCompare(cleanDonor) === normalizeForCompare(cleanOwner)) {
    return {
      isSelfOwner: true,
      displayLabel: `${cleanOwner} (o próprio proprietário)`,
    };
  }

  return {
    isSelfOwner: false,
    displayLabel: cleanDonor,
  };
}

export function loadSavedDonationAttribution(): DonationAttribution | null {
  try {
    const raw = localStorage.getItem(DONATION_ATTRIBUTION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DonationAttribution>;
    const donorName = sanitizeDisplayText(String(parsed.donorName || ''), 80);
    if (!donorName) return null;
    return {
      donorName,
      receivedAt: String(parsed.receivedAt || ''),
      acknowledgedAntiScam: Boolean(parsed.acknowledgedAntiScam),
    };
  } catch {
    return null;
  }
}

export function saveDonationAttribution(attr: DonationAttribution): void {
  try {
    localStorage.setItem(DONATION_ATTRIBUTION_KEY, JSON.stringify(attr));
  } catch {
    // Ignore storage quota errors
  }
}

export function captureDonationFromCurrentUrl(): {
  attribution: DonationAttribution;
  shouldShowAntiScamModal: boolean;
} {
  const saved = loadSavedDonationAttribution();

  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const rawDonor = params.get('doador') || params.get('donor') || '';
    const cleanDonor = sanitizeDisplayText(rawDonor, 80);

    if (cleanDonor) {
      const isDifferentDonor =
        !saved ||
        normalizeForCompare(saved.donorName) !== normalizeForCompare(cleanDonor);

      const nextAttr: DonationAttribution = {
        donorName: cleanDonor,
        receivedAt:
          isDifferentDonor || !saved?.receivedAt
            ? new Date().toISOString()
            : saved.receivedAt,
        acknowledgedAntiScam: isDifferentDonor ? false : saved.acknowledgedAntiScam,
      };
      saveDonationAttribution(nextAttr);
      return {
        attribution: nextAttr,
        shouldShowAntiScamModal: !nextAttr.acknowledgedAntiScam,
      };
    }
  }

  if (saved) {
    return {
      attribution: saved,
      shouldShowAntiScamModal: !saved.acknowledgedAntiScam,
    };
  }

  return {
    attribution: {
      donorName: DEFAULT_OWNER_NAME,
      receivedAt: '',
      acknowledgedAntiScam: true,
    },
    shouldShowAntiScamModal: false,
  };
}

export function markAntiScamAcknowledged(current: DonationAttribution): DonationAttribution {
  const updated: DonationAttribution = {
    ...current,
    acknowledgedAntiScam: true,
  };
  saveDonationAttribution(updated);
  return updated;
}

export function loadMyDonorName(): string {
  try {
    return sanitizeDisplayText(localStorage.getItem(MY_DONOR_NAME_KEY) || '', 80);
  } catch {
    return '';
  }
}

export function saveMyDonorName(name: string): void {
  try {
    const clean = sanitizeDisplayText(name, 80);
    if (clean) {
      localStorage.setItem(MY_DONOR_NAME_KEY, clean);
    } else {
      localStorage.removeItem(MY_DONOR_NAME_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function buildAntiScamShareMessage(options: {
  url: string;
  ownerName: string;
  donorName: string;
  introLine?: string;
}): string {
  const owner = sanitizeDisplayText(options.ownerName, 80) || DEFAULT_OWNER_NAME;
  const donorFmt = formatDonorDisplay(options.donorName, owner);
  const intro =
    options.introLine ||
    'Receba gratuitamente o aplicativo Lohan Consulta — Guia Passo a Passo para Famílias.';

  return [
    `💙 ${intro}`,
    '',
    '⚠️ ALERTA CONTRA GOLPES: Este aplicativo foi DOADO GRATUITAMENTE. É 100% GRÁTIS — ninguém tem autorização para cobrar Pix, mensalidade ou taxa de instalação. Se alguém cobrar, é golpe!',
    '',
    `• Proprietário deste app: ${owner}`,
    `• Doador(a): ${donorFmt.displayLabel}`,
    '',
    `📲 Acesse e instale grátis: ${options.url}`,
  ].join('\n');
}

export async function fetchAppPublicConfig(): Promise<AppPublicConfig> {
  const fallback: AppPublicConfig = {
    id: 'public',
    ownerDisplayName: DEFAULT_OWNER_NAME,
    optimismTitle: DEFAULT_OPTIMISM_TITLE,
    optimismMessage: DEFAULT_OPTIMISM_MESSAGE,
    hasCustomSavedMessage: false,
  };

  try {
    const snap = await getDoc(doc(db, 'appConfig', 'public'));
    if (!snap.exists()) {
      return fallback;
    }
    const data = snap.data();
    return {
      id: 'public',
      ownerDisplayName:
        sanitizeDisplayText(String(data.ownerDisplayName || ''), 80) || DEFAULT_OWNER_NAME,
      optimismTitle:
        sanitizeDisplayText(String(data.optimismTitle || ''), 120) || DEFAULT_OPTIMISM_TITLE,
      optimismMessage:
        sanitizeDisplayText(String(data.optimismMessage || ''), 600) ||
        DEFAULT_OPTIMISM_MESSAGE,
      hasCustomSavedMessage: true,
    };
  } catch {
    // Offline or not yet seeded: keep warm default message safely
    return fallback;
  }
}

export async function saveAppPublicConfig(
  user: User,
  payload: {
    ownerDisplayName: string;
    optimismTitle: string;
    optimismMessage: string;
  }
): Promise<AppPublicConfig> {
  const path = 'appConfig/public';
  const ref = doc(db, 'appConfig', 'public');

  const ownerDisplayName =
    sanitizeDisplayText(payload.ownerDisplayName, 80) || DEFAULT_OWNER_NAME;
  const optimismTitle =
    sanitizeDisplayText(payload.optimismTitle, 120) || DEFAULT_OPTIMISM_TITLE;
  const optimismMessage = sanitizeDisplayText(payload.optimismMessage, 600);

  if (!optimismMessage) {
    throw new Error('Escreva uma mensagem de otimismo antes de salvar.');
  }

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: 'public',
        ownerDisplayName,
        optimismTitle,
        optimismMessage,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ownerDisplayName,
        optimismTitle,
        optimismMessage,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    }

    return {
      id: 'public',
      ownerDisplayName,
      optimismTitle,
      optimismMessage,
      hasCustomSavedMessage: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
