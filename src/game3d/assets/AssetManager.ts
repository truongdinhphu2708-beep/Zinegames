import * as THREE from 'three';
import {
  buildProceduralTextureSet,
  ProceduralTextureSet,
} from './textures/ProceduralTextures';
import {
  detectDevicePerfProfile,
  disposeObject3DDeep,
} from '../../utils/mobilePerf';

export interface RendererCapabilityProfile {
  isSoftwareGl: boolean;
  rendererName: string;
  maxAnisotropy: number;
}

/**
 * Probes actual WebGL GPU renderer string to distinguish software rasterizers
 * (SwiftShader / llvmpipe / WARP) from real GPU hardware without userAgent heuristics.
 */
export function detectSoftwareWebGL(): RendererCapabilityProfile {
  if (typeof document === 'undefined') {
    return { isSoftwareGl: false, rendererName: 'unknown', maxAnisotropy: 4 };
  }
  try {
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = 16;
    probeCanvas.height = 16;
    const gl =
      (probeCanvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (probeCanvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) {
      return { isSoftwareGl: true, rendererName: 'no-webgl', maxAnisotropy: 1 };
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = String(
      ext
        ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER) || ''
    );
    const isSoft = /SwiftShader|llvmpipe|Software|Microsoft Basic Render|WARP/i.test(
      rendererStr
    );
    const perfProfile = detectDevicePerfProfile(isSoft);
    const maxAniso = (() => {
      const aExt =
        gl.getExtension('EXT_texture_filter_anisotropic') ||
        gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
      if (!aExt) return 1;
      const hw = Number(gl.getParameter(aExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 2);
      return Math.max(1, Math.min(perfProfile.maxAnisotropy, hw));
    })();
    const lose = gl.getExtension('WEBGL_lose_context');
    lose?.loseContext();
    return {
      isSoftwareGl: isSoft,
      rendererName: rendererStr || 'webgl',
      maxAnisotropy: maxAniso,
    };
  } catch {
    return { isSoftwareGl: false, rendererName: 'fallback', maxAnisotropy: 1 };
  }
}

/**
 * Central asset cache & lifecycle manager for procedural PBR textures,
 * shared materials, and shared geometries so 3D city & traffic reuse GPU buffers cleanly.
 */
export class AssetManager {
  public readonly textures: ProceduralTextureSet;
  private readonly materials = new Map<string, THREE.Material>();
  private readonly geometries = new Map<string, THREE.BufferGeometry>();
  private readonly namedTextures = new Map<string, THREE.Texture>();
  private readonly extraTextures: THREE.Texture[] = [];

  constructor(maxAnisotropy: number) {
    this.textures = buildProceduralTextureSet(maxAnisotropy);
  }

  public getOrCreateTexture<T extends THREE.Texture>(key: string, factory: () => T): T {
    const existing = this.namedTextures.get(key);
    if (existing) return existing as T;
    const tex = factory();
    this.namedTextures.set(key, tex);
    return tex;
  }

  public getOrCreateMaterial<T extends THREE.Material>(key: string, factory: () => T): T {
    const existing = this.materials.get(key);
    if (existing) return existing as T;
    const mat = factory();
    this.materials.set(key, mat);
    return mat;
  }

  public getOrCreateGeometry<T extends THREE.BufferGeometry>(
    key: string,
    factory: () => T
  ): T {
    const existing = this.geometries.get(key);
    if (existing) return existing as T;
    const geo = factory();
    this.geometries.set(key, geo);
    return geo;
  }

  public registerTexture<T extends THREE.Texture>(tex: T): T {
    this.extraTextures.push(tex);
    return tex;
  }

  public disposeAll(): void {
    this.textures.dispose();
    for (const tex of this.namedTextures.values()) {
      tex.dispose();
    }
    this.namedTextures.clear();
    for (const tex of this.extraTextures) {
      tex.dispose();
    }
    this.extraTextures.length = 0;
    for (const mat of this.materials.values()) {
      mat.dispose();
    }
    this.materials.clear();
    for (const geo of this.geometries.values()) {
      geo.dispose();
    }
    this.geometries.clear();
  }
}

export function ensureUv2<T extends THREE.BufferGeometry>(geo: T): T {
  const uv = geo.getAttribute('uv');
  if (uv && !geo.getAttribute('uv2')) {
    geo.setAttribute('uv2', uv);
  }
  return geo;
}

export function disposeHierarchy(root: THREE.Object3D): void {
  disposeObject3DDeep(root);
}
