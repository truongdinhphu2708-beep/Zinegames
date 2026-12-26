import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';

export type QualityTier = 'low' | 'medium' | 'high';

export const TARGET_MOBILE_FPS = 30;
export const TARGET_FRAME_INTERVAL_MS = 1000 / TARGET_MOBILE_FPS;
export const MAX_RENDERER_PIXEL_RATIO = 1.0;

export interface DevicePerfProfile {
  tier: QualityTier;
  isMobile: boolean;
  isAndroid: boolean;
  isSoftwareGl: boolean;
  maxPixelRatio: number;
  targetFps: number;
  frameIntervalMs: number;
  enableShadows: boolean;
  shadowMapSize: number;
  enablePostProcess: boolean;
  maxAnisotropy: number;
  enableAntialias: boolean;
}

const GLTF_CACHE = new Map<string, Promise<GLTF>>();
let sharedGltfLoader: GLTFLoader | null = null;

function isMobileOrAndroid(): { isMobile: boolean; isAndroid: boolean } {
  if (typeof navigator === 'undefined') {
    return { isMobile: false, isAndroid: false };
  }
  const ua = navigator.userAgent || '';
  const isAndroid = /Android/i.test(ua);
  const isMobile =
    isAndroid ||
    /iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(ua) ||
    (typeof window !== 'undefined' && window.innerWidth <= 900 && 'ontouchstart' in window);
  return { isMobile, isAndroid };
}

/**
 * Automatic LOW / MEDIUM / HIGH performance tier detection based on real device hardware hints.
 */
export function detectDevicePerfProfile(isSoftwareGl = false): DevicePerfProfile {
  const { isMobile, isAndroid } = isMobileOrAndroid();
  const cores =
    typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
      ? navigator.hardwareConcurrency
      : 4;
  const memGb =
    typeof navigator !== 'undefined' &&
    typeof (navigator as Navigator & { deviceMemory?: number }).deviceMemory === 'number'
      ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4
      : 4;

  let tier: QualityTier = 'high';
  if (isSoftwareGl || memGb <= 3 || cores <= 4 || (isAndroid && memGb <= 4)) {
    tier = 'low';
  } else if (isMobile || memGb <= 6 || cores <= 6) {
    tier = 'medium';
  }

  return buildProfileForTier(tier, isMobile, isAndroid, isSoftwareGl);
}

export function buildProfileForTier(
  tier: QualityTier,
  isMobile?: boolean,
  isAndroid?: boolean,
  isSoftwareGl = false
): DevicePerfProfile {
  const mob = isMobile !== undefined && isAndroid !== undefined ? { isMobile, isAndroid } : isMobileOrAndroid();
  const effectiveTier: QualityTier = isSoftwareGl ? 'low' : tier;

  const enableShadows = !isSoftwareGl && effectiveTier !== 'low';
  const shadowMapSize = effectiveTier === 'high' ? 1024 : effectiveTier === 'medium' ? 512 : 0;
  const enablePostProcess = !isSoftwareGl && !mob.isMobile && effectiveTier === 'high';
  const maxAnisotropy = effectiveTier === 'high' ? 4 : effectiveTier === 'medium' ? 2 : 1;
  const enableAntialias = !isSoftwareGl && !mob.isMobile && effectiveTier === 'high';

  return {
    tier: effectiveTier,
    isMobile: mob.isMobile,
    isAndroid: mob.isAndroid,
    isSoftwareGl,
    maxPixelRatio: MAX_RENDERER_PIXEL_RATIO,
    targetFps: TARGET_MOBILE_FPS,
    frameIntervalMs: TARGET_FRAME_INTERVAL_MS,
    enableShadows,
    shadowMapSize,
    enablePostProcess,
    maxAnisotropy,
    enableAntialias,
  };
}

/**
 * Strictly caps renderer pixel ratio at 1.0 to minimize fill-rate, heat, and RAM on mobile GPUs.
 */
export function getCappedPixelRatio(requestedScale = 1): number {
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  return Math.max(0.65, Math.min(dpr, MAX_RENDERER_PIXEL_RATIO, requestedScale));
}

/**
 * Only resizes WebGL renderer (and camera projection) if dimensions actually changed.
 */
export function resizeRendererIfChanged(
  renderer: THREE.WebGLRenderer,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  lastSize: { width: number; height: number }
): boolean {
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));
  if (lastSize.width === w && lastSize.height === h) {
    return false;
  }
  lastSize.width = w;
  lastSize.height = h;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = `${w}px`;
  renderer.domElement.style.height = `${h}px`;
  return true;
}

/**
 * Runtime adaptive tier controller that monitors sustained frame times and downgrades quality
 * (high -> medium -> low) automatically if a device cannot sustain smooth playback.
 */
export function createAdaptiveQualityController(
  initialTier: QualityTier,
  onDowngrade: (nextTier: QualityTier) => void
) {
  let currentTier: QualityTier = initialTier;
  let slowFrames = 0;
  let sampleCount = 0;
  let lastChangeMs = 0;

  return {
    getTier: () => currentTier,
    setTier: (tier: QualityTier) => {
      currentTier = tier;
      slowFrames = 0;
      sampleCount = 0;
    },
    recordFrameMs: (frameMs: number, nowMs: number) => {
      if (currentTier === 'low') return;
      // Ignore tab-switch spikes
      if (frameMs > 250 || frameMs < 2) return;
      sampleCount += 1;
      if (frameMs > 46) {
        slowFrames += 1;
      }
      if (sampleCount >= 45) {
        const shouldDrop = slowFrames >= 22 && nowMs - lastChangeMs > 4000;
        slowFrames = 0;
        sampleCount = 0;
        if (shouldDrop) {
          lastChangeMs = nowMs;
          const next: QualityTier = currentTier === 'high' ? 'medium' : 'low';
          currentTier = next;
          onDowngrade(next);
        }
      }
    },
  };
}

/**
 * Binds document.visibilitychange to cleanly pause/resume WebGL animation loops when tab is hidden.
 */
export function bindVisibilityPause(
  onPause: () => void,
  onResume: () => void
): () => void {
  if (typeof document === 'undefined') return () => {};
  const handler = () => {
    if (document.hidden) {
      onPause();
    } else {
      onResume();
    }
  };
  document.addEventListener('visibilitychange', handler);
  return () => document.removeEventListener('visibilitychange', handler);
}

const TEXTURE_SLOTS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'bumpMap',
  'alphaMap',
  'envMap',
  'lightMap',
  'specularMap',
] as const;

export function disposeMaterialDeep(
  mat: THREE.Material,
  disposedTextures: Set<THREE.Texture>
): void {
  if ((mat as { userData?: { shared?: boolean; cachedShared?: boolean } }).userData?.shared) {
    return;
  }
  const rec = mat as unknown as Record<string, unknown>;
  for (const slot of TEXTURE_SLOTS) {
    const tex = rec[slot];
    if (tex instanceof THREE.Texture && !disposedTextures.has(tex)) {
      const ud = tex.userData as { shared?: boolean; cachedShared?: boolean } | undefined;
      if (!ud?.shared && !ud?.cachedShared) {
        disposedTextures.add(tex);
        tex.dispose();
      }
    }
  }
  mat.dispose();
}

/**
 * Recursively disposes geometries, materials, and non-shared PBR texture maps from a Three.js tree.
 */
export function disposeObject3DDeep(root: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const disposedTextures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
      const ud = mesh.geometry.userData as { shared?: boolean } | undefined;
      if (!ud?.shared) {
        disposedGeos.add(mesh.geometry);
        mesh.geometry.dispose();
      }
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m && !disposedMats.has(m)) {
          disposedMats.add(m);
          disposeMaterialDeep(m, disposedTextures);
        }
      }
    }
  });
}

/**
 * Properly disposes a WebGLRenderer and releases its GPU context immediately on Android.
 */
export function releaseWebGLRenderer(renderer: THREE.WebGLRenderer): void {
  try {
    renderer.renderLists?.dispose?.();
    renderer.dispose();
    renderer.forceContextLoss();
  } catch {
    // Ignore errors when context was already lost
  }
}

/**
 * Loads GLB/GLTF models with promise deduplication so duplicate requests share one download/parse.
 */
export function loadCachedGltf(key: string, url: string): Promise<GLTF> {
  const existing = GLTF_CACHE.get(key);
  if (existing) return existing;

  if (!sharedGltfLoader) {
    sharedGltfLoader = new GLTFLoader();
  }

  const promise = new Promise<GLTF>((resolve, reject) => {
    sharedGltfLoader!.load(
      url,
      (gltf) => resolve(gltf),
      undefined,
      (err) => {
        GLTF_CACHE.delete(key);
        reject(err);
      }
    );
  });

  GLTF_CACHE.set(key, promise);
  return promise;
}

export function evictCachedGltf(key: string): void {
  GLTF_CACHE.delete(key);
}

/**
 * Clones a cached GLTF scene safely for reuse without reloading from disk/network.
 */
export function cloneGltfScene(gltf: GLTF): THREE.Object3D {
  return gltf.scene.clone(true);
}
