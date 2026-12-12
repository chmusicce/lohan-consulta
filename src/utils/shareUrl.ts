const FALLBACK_PUBLIC_ORIGIN =
  'https://ais-pre-sb44glebnsrpnjuzkiift7-280342665303.us-east1.run.app';

const CUSTOM_PUBLISHED_ORIGIN_KEY = 'lohan_published_origin_v1';

export type PublicShareStatus = 'checking' | 'live' | 'unpublished' | 'unknown';

export interface ShareUrlParams {
  tab?: string;
  video?: string;
  tv?: string;
  controle?: string;
  doador?: string;
}

export function isPrivateDevOrigin(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.origin.includes('://ais-dev-');
}

export function isPreviewOrigin(): boolean {
  if (typeof window === 'undefined') return false;
  const origin = window.location.origin;
  return (
    origin.includes('://ais-dev-') ||
    origin.includes('://ais-pre-') ||
    origin.includes('://localhost') ||
    origin.includes('://127.0.0.1')
  );
}

export function isPublishedProductionOrigin(): boolean {
  if (typeof window === 'undefined') return false;
  return !isPreviewOrigin() && window.location.origin.startsWith('https://');
}

export function normalizeOriginUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.origin.includes('://ais-dev-')) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export function loadCustomPublishedOrigin(): string | null {
  try {
    const raw = localStorage.getItem(CUSTOM_PUBLISHED_ORIGIN_KEY);
    if (!raw) return null;
    return normalizeOriginUrl(raw);
  } catch {
    return null;
  }
}

export function saveCustomPublishedOrigin(raw: string): string | null {
  try {
    if (!raw.trim()) {
      localStorage.removeItem(CUSTOM_PUBLISHED_ORIGIN_KEY);
      return null;
    }
    const normalized = normalizeOriginUrl(raw);
    if (!normalized) return null;
    localStorage.setItem(CUSTOM_PUBLISHED_ORIGIN_KEY, normalized);
    return normalized;
  } catch {
    return null;
  }
}

/**
 * Retorna a origem pública correta para compartilhamento:
 * 1) Se o app já estiver aberto no endereço publicado (Cloud Run / domínio próprio), usa ele.
 * 2) Se o usuário salvou o endereço publicado manualmente dentro da prévia, usa ele.
 * 3) Caso contrário, tenta o endereço ais-pre-* (que só abre após compartilhamento/publicação).
 */
export function getPublicShareOrigin(): string {
  if (typeof window === 'undefined') {
    return FALLBACK_PUBLIC_ORIGIN;
  }
  const origin = window.location.origin;
  if (isPublishedProductionOrigin()) {
    return origin;
  }
  const custom = loadCustomPublishedOrigin();
  if (custom) {
    return custom;
  }
  if (origin.includes('://ais-dev-')) {
    return origin.replace('://ais-dev-', '://ais-pre-');
  }
  return origin;
}

export function getCurrentOrigin(): string {
  if (typeof window === 'undefined') {
    return FALLBACK_PUBLIC_ORIGIN;
  }
  return window.location.origin;
}

export function buildAppUrlForOrigin(
  baseOrigin: string,
  params?: ShareUrlParams
): string {
  const url = new URL(baseOrigin);
  if (params?.tab) url.searchParams.set('tab', params.tab);
  if (params?.video) url.searchParams.set('video', params.video);
  if (params?.tv) url.searchParams.set('tv', params.tv);
  if (params?.controle) url.searchParams.set('controle', params.controle);
  if (params?.doador && params.doador.trim()) {
    url.searchParams.set('doador', params.doador.trim().slice(0, 80));
  }
  return url.toString();
}

export function buildTvAppUrlForOrigin(
  baseOrigin: string,
  roomCode?: string
): string {
  const url = new URL('/tv-app', baseOrigin);
  if (roomCode && roomCode !== 'DIRETO') {
    url.searchParams.set('tv', roomCode);
  }
  return url.toString();
}

export function buildPublicAppUrl(params?: ShareUrlParams): string {
  return buildAppUrlForOrigin(getPublicShareOrigin(), params);
}

export async function checkPublicShareStatus(): Promise<
  'live' | 'unpublished' | 'unknown'
> {
  if (typeof window === 'undefined') return 'unknown';
  if (isPublishedProductionOrigin()) {
    return 'live';
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'unknown';
  }

  const targetOrigin = getPublicShareOrigin();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(`${targetOrigin}/api/health`, {
      method: 'GET',
      mode: 'cors',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) {
      return isPrivateDevOrigin() ? 'unpublished' : 'unknown';
    }
    const data = (await res.json().catch(() => null)) as { ok?: boolean } | null;
    if (data?.ok) return 'live';
    return isPrivateDevOrigin() ? 'unpublished' : 'unknown';
  } catch {
    return isPrivateDevOrigin() ? 'unpublished' : 'unknown';
  } finally {
    window.clearTimeout(timer);
  }
}
