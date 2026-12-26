import { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { CustomMediaAsset } from '../types';
import { formatAtHandle } from './handleUtils';

const MEDIA_CACHE_KEY = 'zine_custom_media_cache_v1';
const MAX_STORED_DATA_URL_CHARS = 240_000;

export interface CompressedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  originalName: string;
}

function loadCachedMediaAssets(): CustomMediaAsset[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(MEDIA_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CustomMediaAsset[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCachedMediaAssets(items: CustomMediaAsset[]): void {
  if (typeof window === 'undefined') return;
  try {
    // Cache at most 8 recent thumbnails locally to keep memory and storage well under limits
    window.localStorage.setItem(MEDIA_CACHE_KEY, JSON.stringify(items.slice(0, 8)));
  } catch {
    // Ignore localStorage quota exceeded
  }
}

let inMemoryAssets: CustomMediaAsset[] = loadCachedMediaAssets();
let inMemoryMediaMap: Record<string, string> = Object.fromEntries(
  inMemoryAssets.map((a) => [a.id, a.dataUrl])
);
const mediaMapListeners = new Set<(map: Record<string, string>, list: CustomMediaAsset[]) => void>();

function updateMemoryStore(list: CustomMediaAsset[]): void {
  inMemoryAssets = list;
  inMemoryMediaMap = Object.fromEntries(list.map((a) => [a.id, a.dataUrl]));
  saveCachedMediaAssets(list);
  mediaMapListeners.forEach((cb) => cb(inMemoryMediaMap, inMemoryAssets));
}

export function getCustomMediaMap(): Record<string, string> {
  return inMemoryMediaMap;
}

export function getCachedCustomMediaList(): CustomMediaAsset[] {
  return inMemoryAssets;
}

export function resolveMediaSrc(
  url: string | null | undefined,
  customMap?: Record<string, string>
): string {
  const trimmed = (url ?? '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('media://')) {
    const id = trimmed.slice('media://'.length);
    const hit = customMap?.[id] ?? inMemoryMediaMap[id];
    if (hit) return hit;
    return '/assets/backgrounds/vn_saigon_fireworks.jpg';
  }
  return trimmed;
}

export function useCustomMediaMap(): Record<string, string> {
  const [map, setMap] = useState<Record<string, string>>(inMemoryMediaMap);
  useEffect(() => {
    setMap(inMemoryMediaMap);
    const handler = (nextMap: Record<string, string>) => setMap(nextMap);
    mediaMapListeners.add(handler);
    return () => {
      mediaMapListeners.delete(handler);
    };
  }, []);
  return map;
}

export function subscribeCustomMediaAssets(
  onChange: (assets: CustomMediaAsset[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'mediaLibrary';
  const q = query(collection(db, path), where('createdAtMs', '>=', 0), limit(25));
  const unsubscribe = onSnapshot(
    q,
    (snap) => {
      const list: CustomMediaAsset[] = snap.docs
        .map((d) => {
          const raw = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            name: typeof raw.name === 'string' ? raw.name.slice(0, 120) : 'Ảnh tải lên',
            category: typeof raw.category === 'string' ? raw.category.slice(0, 60) : 'Tải lên',
            dataUrl: typeof raw.dataUrl === 'string' ? raw.dataUrl : '',
            width: typeof raw.width === 'number' ? raw.width : 800,
            height: typeof raw.height === 'number' ? raw.height : 450,
            sizeBytes: typeof raw.sizeBytes === 'number' ? raw.sizeBytes : 0,
            createdBy: typeof raw.createdBy === 'string' ? raw.createdBy : '@dsphu',
            createdAtMs: typeof raw.createdAtMs === 'number' ? raw.createdAtMs : Date.now(),
          };
        })
        .filter((item) => item.dataUrl.startsWith('data:image/'))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      updateMemoryStore(list);
      onChange(list);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Already surfaced via optional handler; keep app stable offline
      }
    }
  );
  return unsubscribe;
}

function estimateBase64Bytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const b64 = dataUrl.slice(commaIdx + 1);
  return Math.floor((b64.length * 3) / 4);
}

export async function compressImageFileToDataUrl(
  file: File,
  options: { maxDimension?: number; maxDataUrlChars?: number } = {}
): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn tệp hình ảnh hợp lệ (PNG, JPG, WebP).');
  }

  const maxDimInitial = options.maxDimension ?? 1280;
  const maxChars = Math.min(options.maxDataUrlChars ?? 220_000, MAX_STORED_DATA_URL_CHARS);

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không thể đọc dữ liệu ảnh từ thiết bị.'));
      el.src = objectUrl;
    });

    const natW = Math.max(1, img.naturalWidth || img.width || 800);
    const natH = Math.max(1, img.naturalHeight || img.height || 600);

    const hasAlphaPng = file.type === 'image/png';
    const mimeCandidates = hasAlphaPng
      ? ['image/webp', 'image/png', 'image/jpeg']
      : ['image/webp', 'image/jpeg'];

    let scaleFactor = Math.min(1, maxDimInitial / Math.max(natW, natH));
    for (let pass = 0; pass < 4; pass++) {
      const targetW = Math.max(64, Math.round(natW * scaleFactor));
      const targetH = Math.max(64, Math.round(natH * scaleFactor));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Trình duyệt không hỗ trợ xử lý ảnh Canvas.');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, targetW, targetH);

      for (const mime of mimeCandidates) {
        const qualities = mime === 'image/png' ? [1] : [0.86, 0.74, 0.62, 0.5];
        for (const q of qualities) {
          const dataUrl = canvas.toDataURL(mime, q);
          // Validate strict Firestore regex format
          if (
            dataUrl.length <= maxChars &&
            /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)
          ) {
            return {
              dataUrl,
              width: targetW,
              height: targetH,
              sizeBytes: estimateBase64Bytes(dataUrl),
              originalName: file.name || 'image-upload',
            };
          }
        }
      }
      scaleFactor *= 0.72;
    }

    throw new Error('Ảnh quá lớn không thể nén xuống dưới giới hạn 240 KB.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadCustomMediaAsset(input: {
  name: string;
  category: string;
  compressed: CompressedImageResult;
  adminHandle: string;
}): Promise<CustomMediaAsset> {
  const id = `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `mediaLibrary/${id}`;
  const cleanName = (input.name.trim() || input.compressed.originalName || 'Ảnh tải lên').slice(0, 120);
  const cleanCategory = (input.category.trim() || 'Ảnh tải lên').slice(0, 60);
  const createdBy = formatAtHandle(input.adminHandle).slice(0, 80);
  const createdAtMs = Date.now();

  const docPayload = {
    id,
    name: cleanName,
    category: cleanCategory,
    dataUrl: input.compressed.dataUrl,
    width: Math.max(1, Math.min(4096, Math.round(input.compressed.width))),
    height: Math.max(1, Math.min(4096, Math.round(input.compressed.height))),
    sizeBytes: Math.max(1, Math.min(260_000, Math.round(input.compressed.sizeBytes))),
    createdBy,
    createdAtMs,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'mediaLibrary', id), docPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  const asset: CustomMediaAsset = {
    id,
    name: cleanName,
    category: cleanCategory,
    dataUrl: input.compressed.dataUrl,
    width: docPayload.width,
    height: docPayload.height,
    sizeBytes: docPayload.sizeBytes,
    createdBy,
    createdAtMs,
  };
  updateMemoryStore([asset, ...inMemoryAssets.filter((a) => a.id !== id)]);
  return asset;
}

export async function deleteCustomMediaAsset(mediaId: string): Promise<void> {
  const safeId = mediaId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  const path = `mediaLibrary/${safeId}`;
  try {
    await deleteDoc(doc(db, 'mediaLibrary', safeId));
    updateMemoryStore(inMemoryAssets.filter((a) => a.id !== safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
