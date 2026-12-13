import type { ChildProfile } from '../types';

const CHILD_REF_PHOTOS_KEY = 'lohan_child_ref_photos_v1';

type ReferencePhotoMap = Record<string, string>;

function readPhotoMap(): ReferencePhotoMap {
  try {
    const raw = localStorage.getItem(CHILD_REF_PHOTOS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object') {
      return parsed as ReferencePhotoMap;
    }
    return {};
  } catch {
    return {};
  }
}

function writePhotoMap(map: ReferencePhotoMap): void {
  try {
    localStorage.setItem(CHILD_REF_PHOTOS_KEY, JSON.stringify(map));
  } catch {
    // Se exceder cota do navegador, mantém apenas os 4 registros mais recentes
    const keys = Object.keys(map).slice(-4);
    const trimmed: ReferencePhotoMap = {};
    for (const k of keys) trimmed[k] = map[k];
    try {
      localStorage.setItem(CHILD_REF_PHOTOS_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignora erro de cota
    }
  }
}

export function loadChildReferencePhoto(childId: string | undefined): string | null {
  if (!childId) return null;
  const map = readPhotoMap();
  return typeof map[childId] === 'string' && map[childId].startsWith('data:image/')
    ? map[childId]
    : null;
}

export function saveChildReferencePhoto(childId: string, dataUrl: string | null): void {
  if (!childId) return;
  const map = readPhotoMap();
  if (!dataUrl) {
    delete map[childId];
  } else {
    map[childId] = dataUrl;
  }
  writePhotoMap(map);
}

export interface RegisteredChildFaceRef {
  id: string;
  name: string;
  age: string;
  photoDataUrl: string;
}

export function listRegisteredChildFaceReferences(
  profiles: ChildProfile[],
  maxItems = 4
): RegisteredChildFaceRef[] {
  const map = readPhotoMap();
  const list: RegisteredChildFaceRef[] = [];
  for (const p of profiles) {
    const photo = map[p.id];
    if (photo && photo.startsWith('data:image/')) {
      list.push({
        id: p.id,
        name: p.name,
        age: p.age,
        photoDataUrl: photo,
      });
    }
    if (list.length >= maxItems) break;
  }
  return list;
}

export function compressImageFileToFacePhoto(
  file: File,
  maxSize = 360,
  quality = 0.8
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem inválido.'));
      img.onload = () => {
        try {
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Falha ao processar a foto.'));
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Erro ao comprimir foto.'));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
