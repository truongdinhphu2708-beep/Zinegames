import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  animateLowPolyCharacter,
  buildLowPolyCharacter,
  LOWPOLY_NPC_STYLES,
  LowPolyCharacterRig,
} from '../lowpoly/buildLowPolyCharacters';
import { buildLowPolyVehicle, LowPolyVehicleRig } from '../lowpoly/buildLowPolyVehicles';
import {
  makeFlatGroundSheet,
  makeFlatMat,
  makeFlatPrism,
  makeFlatRing,
  makeSemiRealMat,
} from '../lowpoly/lowPolyGeo';
import { DrivableVehicleKind } from '../types';
import {
  bindVisibilityPause,
  cloneGltfScene,
  detectDevicePerfProfile,
  disposeObject3DDeep,
  getCappedPixelRatio,
  loadCachedGltf,
  releaseWebGLRenderer,
  resizeRendererIfChanged,
  TARGET_FRAME_INTERVAL_MS,
} from '../../utils/mobilePerf';

export interface Interactive3DViewerProps {
  onClose: () => void;
  initialModelId?: ModelPresetId;
}

export type ModelPresetId = 'gt_coupe' | 'taxi' | 'police' | 'motorbike' | 'character' | 'custom';

interface ModelPreset {
  id: Exclude<ModelPresetId, 'custom'>;
  label: string;
  subtitle: string;
  vehicleKind?: DrivableVehicleKind;
}

const MODEL_PRESETS: ModelPreset[] = [
  { id: 'gt_coupe', label: 'GT Coupe', subtitle: 'Sedan thể thao DSPHU', vehicleKind: 'sedan' },
  { id: 'taxi', label: 'Taxi Comfort', subtitle: 'Xe taxi đô thị cổ điển', vehicleKind: 'taxi' },
  { id: 'police', label: 'Xe Cảnh Sát', subtitle: 'Xe tuần tra đèn chớp LED', vehicleKind: 'police' },
  { id: 'motorbike', label: 'Honda Wave', subtitle: 'Xe máy đường phố nhỏ gọn', vehicleKind: 'motorbike' },
  { id: 'character', label: 'Nhân Vật 3D', subtitle: 'Mô hình người đi bộ đô thị' },
];

const PAINT_SWATCHES = [
  { hex: 0xecebe6, label: 'Trắng Ngọc' },
  { hex: 0x20252d, label: 'Đen Bóng' },
  { hex: 0x3b5878, label: 'Xanh Dương' },
  { hex: 0x992b2b, label: 'Đỏ Đô' },
  { hex: 0x2e5948, label: 'Xanh Lục' },
  { hex: 0x6b7078, label: 'Xám Titan' },
];

interface InspectedPart {
  title: string;
  detail: string;
  mesh: THREE.Mesh;
}

function classifyMeshPart(mesh: THREE.Mesh, modelId: ModelPresetId): { title: string; detail: string } {
  if (modelId === 'custom') {
    const cleanName = mesh.name.trim() || 'Bộ phận mô hình';
    const triCount = mesh.geometry.index
      ? Math.floor(mesh.geometry.index.count / 3)
      : Math.floor((mesh.geometry.attributes.position?.count ?? 0) / 3);
    return {
      title: cleanName,
      detail: `Chi tiết từ tệp GLB/GLTF • ${triCount.toLocaleString('vi-VN')} tam giác hình học`,
    };
  }
  if (modelId === 'character') {
    return {
      title: 'Khớp & Trang phục 3D',
      detail: 'Tỷ lệ đô thị hiện đại, hỗ trợ đổi trang phục và hoạt ảnh đi bộ / chạy tự nhiên.',
    };
  }

  const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const std = mat as THREE.MeshStandardMaterial | undefined;
  const col = std?.color?.getHex?.() ?? 0;
  const rough = std?.roughness ?? 0.5;
  const metal = std?.metalness ?? 0;
  const em = std?.emissiveIntensity ?? 0;
  const pos = new THREE.Vector3();
  mesh.getWorldPosition(pos);

  if (em > 0.35 && pos.z > 1.2) {
    return {
      title: 'Dải đèn hậu LED',
      detail: 'Phát sáng cường độ cao khi phanh và chạy ban đêm trong thành phố.',
    };
  }
  if (em > 0.35 && pos.z < -1.0) {
    return {
      title: 'Cụm đèn pha LED',
      detail: 'Đèn chiếu sáng góc rộng tích hợp dải định vị ban ngày.',
    };
  }
  if (std?.map) {
    return {
      title: 'Biển số / Bảng hiệu',
      detail: 'Texture canvas độ phân giải cao gắn trực tiếp trên bề mặt xe.',
    };
  }
  if (pos.y < 0.55 && Math.abs(pos.x) > 0.42) {
    return {
      title: 'Bánh xe & Mâm 5 chấu',
      detail: 'Lốp cao su nhám kết hợp vành hợp kim phay xước, hỗ trợ đánh lái & quay tốc độ thực.',
    };
  }
  if (rough < 0.25 && pos.y > 0.72) {
    return {
      title: 'Kính cabin phản chiếu',
      detail: 'Vật liệu kính bóng tối màu phản xạ môi trường RoomEnvironment 360°.',
    };
  }
  if (metal > 0.65 && pos.z > 1.5 && pos.y < 0.55) {
    return {
      title: 'Ống xả & Bộ khuếch tán',
      detail: 'Chi tiết kim loại cản sau tối ưu khí động học.',
    };
  }
  if (col === 0x1e2228 || col === 0x17191d) {
    return {
      title: 'Cản & Viền khí động học',
      detail: 'Chất liệu composite mờ tăng độ tương phản và chiều sâu cho thân xe.',
    };
  }
  return {
    title: 'Thân vỏ sculpted 3D',
    detail: 'Cấu trúc ExtrudeGeometry vuốt mượt với lớp sơn bán thực tế phản chiếu ánh sáng.',
  };
}

function disposeObjectTree(obj: THREE.Object3D, _skipSharedGeos: boolean): void {
  disposeObject3DDeep(obj);
}

export const Interactive3DViewer: React.FC<Interactive3DViewerProps> = ({
  onClose,
  initialModelId = 'gt_coupe',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [modelId, setModelId] = useState<ModelPresetId>(initialModelId);
  const [paintHex, setPaintHex] = useState<number>(PAINT_SWATCHES[0].hex);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [loadingLabel, setLoadingLabel] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [customFileName, setCustomFileName] = useState<string | null>(null);
  const [inspected, setInspected] = useState<{ title: string; detail: string } | null>(null);
  const [animClipsCount, setAnimClipsCount] = useState<number>(0);

  // Refs synced with Three.js engine closure
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const engineRef = useRef<{
    loadPreset: (id: Exclude<ModelPresetId, 'custom'>) => void;
    loadCustomGlb: (file: File) => void;
    setPaintColor: (hex: number) => void;
    resetCamera: () => void;
    setAutoRotate: (enabled: boolean) => void;
    clearHighlight: () => void;
  } | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        probe.width = 16;
        probe.height = 16;
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    const perf = detectDevicePerfProfile(isSoftwareGl);

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: perf.enableAntialias,
        powerPreference: 'default',
      });
    } catch {
      setErrorMsg('Trình duyệt hoặc thiết bị không hỗ trợ WebGL để hiển thị mô hình 3D.');
      return;
    }

    const width = Math.max(1, mount.clientWidth);
    const height = Math.max(1, mount.clientHeight);
    const lastSize = { width, height };
    renderer.setPixelRatio(getCappedPixelRatio(1.0));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = `${width}px`;
    renderer.domElement.style.height = `${height}px`;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = perf.enableShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c1118);
    scene.fog = new THREE.FogExp2(0x0c1118, 0.032);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    const defaultCamPos = new THREE.Vector3(4.8, 2.55, 5.2);
    const defaultTarget = new THREE.Vector3(0, 0.72, 0);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.enablePan = false;
    controls.minDistance = 2.0;
    controls.maxDistance = 16.0;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 1.15;
    controls.target.copy(defaultTarget);
    controls.update();

    // Studio RoomEnvironment PBR reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Studio 3-point lighting rig
    const hemi = new THREE.HemisphereLight(0xdce9f7, 0x1e2530, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.4);
    keyLight.position.set(6, 9, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 28;
    const sc = 5.5;
    keyLight.shadow.camera.left = -sc;
    keyLight.shadow.camera.right = sc;
    keyLight.shadow.camera.top = sc;
    keyLight.shadow.camera.bottom = -sc;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7cc4ff, 1.15);
    rimLight.position.set(-7, 4.5, -6);
    scene.add(rimLight);

    // Zero-primitive studio turntable stage
    const stageGroup = new THREE.Group();
    const floorGeo = makeFlatGroundSheet(56, 56);
    const floorMat = makeFlatMat(0x0f151e, { roughness: 0.92, metalness: 0.08 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.24;
    floor.receiveShadow = true;
    stageGroup.add(floor);

    const plinthGeo = makeFlatPrism(3.3, 3.52, 0.24, 48);
    const plinthMat = makeSemiRealMat(0x1b2330, { roughness: 0.56, metalness: 0.28 });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.12;
    plinth.receiveShadow = true;
    stageGroup.add(plinth);

    const ringGeo = makeFlatRing(3.32, 0.042, 48);
    const ringMat = makeSemiRealMat(0xd4a84f, {
      roughness: 0.35,
      metalness: 0.72,
      emissive: 0x6b4f15,
      emissiveIntensity: 0.4,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = -0.005;
    stageGroup.add(ring);
    scene.add(stageGroup);

    // Dynamic active model container & state
    const modelSlot = new THREE.Group();
    scene.add(modelSlot);

    let currentModelId: ModelPresetId = initialModelId;
    let currentVehicleRig: LowPolyVehicleRig | null = null;
    let currentCharRig: LowPolyCharacterRig | null = null;
    let currentPaintMats: THREE.MeshStandardMaterial[] = [];
    let currentMixer: THREE.AnimationMixer | null = null;
    let currentObjectUrl: string | null = null;
    let highlightedPart: { mesh: THREE.Mesh; prevEmissive: number; prevIntensity: number } | null = null;
    let needsRender = true;
    let isDisposed = false;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const requestRender = () => {
      needsRender = true;
    };

    const clearHighlight = () => {
      if (highlightedPart) {
        const std = highlightedPart.mesh.material as THREE.MeshStandardMaterial;
        if (std?.emissive) {
          std.emissive.setHex(highlightedPart.prevEmissive);
          std.emissiveIntensity = highlightedPart.prevIntensity;
        }
        highlightedPart = null;
        requestRender();
      }
    };

    const clearCurrentModel = () => {
      clearHighlight();
      setInspected(null);
      if (currentMixer) {
        currentMixer.stopAllAction();
        currentMixer = null;
      }
      setAnimClipsCount(0);
      while (modelSlot.children.length > 0) {
        const child = modelSlot.children[0];
        modelSlot.remove(child);
        disposeObjectTree(child, currentModelId === 'character');
      }
      currentVehicleRig = null;
      currentCharRig = null;
      currentPaintMats = [];
      if (currentObjectUrl) {
        URL.revokeObjectURL(currentObjectUrl);
        currentObjectUrl = null;
      }
    };

    const collectPaintMaterials = (root: THREE.Object3D, baseHex: number) => {
      const mats = new Set<THREE.MeshStandardMaterial>();
      root.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const m = obj.material as THREE.MeshStandardMaterial;
        if (!m || !m.color || m.map) return;
        if (m.color.getHex() === baseHex) {
          mats.add(m);
        }
      });
      return Array.from(mats);
    };

    const setPaintColor = (hex: number) => {
      for (const m of currentPaintMats) {
        m.color.setHex(hex);
        m.needsUpdate = true;
      }
      requestRender();
    };

    const fitCameraToObject = (obj: THREE.Object3D) => {
      const box = new THREE.Box3().setFromObject(obj);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const maxDim = Math.max(size.x, size.y, size.z, 1.8);
      const dist = Math.max(3.1, maxDim * 1.45);
      controls.target.set(0, Math.max(0.55, size.y * 0.48), 0);
      camera.position.set(dist * 0.72, Math.max(1.5, dist * 0.42), dist * 0.78);
      defaultTarget.copy(controls.target);
      defaultCamPos.copy(camera.position);
      controls.update();
      requestRender();
    };

    const loadPreset = (id: Exclude<ModelPresetId, 'custom'>) => {
      clearCurrentModel();
      currentModelId = id;
      setModelId(id);
      setCustomFileName(null);
      setErrorMsg(null);
      setLoadingLabel(null);

      const preset = MODEL_PRESETS.find((p) => p.id === id) ?? MODEL_PRESETS[0];
      if (id === 'character') {
        const rig = buildLowPolyCharacter(LOWPOLY_NPC_STYLES[0], 0);
        rig.root.scale.setScalar(1.38);
        rig.root.rotation.y = Math.PI;
        rig.root.traverse((o) => {
          if (o instanceof THREE.Mesh) o.castShadow = !isSoftwareGl;
        });
        modelSlot.add(rig.root);
        currentCharRig = rig;
        fitCameraToObject(rig.root);
      } else if (preset.vehicleKind) {
        const rig = buildLowPolyVehicle(preset.vehicleKind, 0);
        // Face slightly toward viewer 3/4 hero angle
        rig.root.rotation.y = Math.PI * 0.85;
        modelSlot.add(rig.root);
        currentVehicleRig = rig;

        // Collect primary body paint material safely (matches default hero color variant 0)
        const expectedHex =
          preset.vehicleKind === 'sedan'
            ? 0xecebe6
            : preset.vehicleKind === 'taxi'
            ? 0xb91c1c
            : preset.vehicleKind === 'motorbike'
            ? 0x1f2937
            : 0xf1f5f9;
        currentPaintMats = collectPaintMaterials(rig.bodyGroup, expectedHex);
        fitCameraToObject(rig.root);
      }
      requestRender();
    };

    const loadCustomGlb = (file: File) => {
      const lower = file.name.toLowerCase();
      if (!lower.endsWith('.glb') && !lower.endsWith('.gltf')) {
        setErrorMsg('Vui lòng chọn tệp mô hình 3D định dạng .GLB hoặc .GLTF.');
        return;
      }

      setErrorMsg(null);
      setLoadingLabel(`Đang tải "${file.name}"...`);

      const cacheKey = `${file.name}:${file.size}:${file.lastModified}`;
      const url = URL.createObjectURL(file);
      loadCachedGltf(cacheKey, url)
        .then((gltf) => {
          URL.revokeObjectURL(url);
          if (isDisposed) return;
          clearCurrentModel();
          currentModelId = 'custom';
          currentObjectUrl = null;
          setModelId('custom');
          setCustomFileName(file.name);
          setLoadingLabel(null);

          const root = cloneGltfScene(gltf);
          const box = new THREE.Box3().setFromObject(root);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);

          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const scaleFactor = 3.8 / maxDim;
          root.scale.setScalar(scaleFactor);

          const scaledBox = new THREE.Box3().setFromObject(root);
          const scaledCenter = new THREE.Vector3();
          scaledBox.getCenter(scaledCenter);
          root.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);

          root.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.castShadow = perf.enableShadows;
              obj.receiveShadow = perf.enableShadows;
            }
          });

          modelSlot.add(root);

          if (gltf.animations && gltf.animations.length > 0) {
            const mixer = new THREE.AnimationMixer(root);
            gltf.animations.forEach((clip) => mixer.clipAction(clip).play());
            currentMixer = mixer;
            setAnimClipsCount(gltf.animations.length);
          }

          fitCameraToObject(root);
          requestRender();
        })
        .catch(() => {
          URL.revokeObjectURL(url);
          setLoadingLabel(null);
          setErrorMsg('Không thể đọc tệp 3D này. Hãy kiểm tra tệp GLB/GLTF có hợp lệ không.');
        });
    };

    const resetCamera = () => {
      camera.position.copy(defaultCamPos);
      controls.target.copy(defaultTarget);
      controls.update();
      requestRender();
    };

    // Raycaster part tap/click inspection (ignores drag gestures > 6px)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer!.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(modelSlot.children, true);
      clearHighlight();
      if (hits.length === 0) {
        setInspected(null);
        return;
      }
      const hitMesh = hits[0].object as THREE.Mesh;
      const std = hitMesh.material as THREE.MeshStandardMaterial;
      if (std?.emissive) {
        highlightedPart = {
          mesh: hitMesh,
          prevEmissive: std.emissive.getHex(),
          prevIntensity: std.emissiveIntensity,
        };
        std.emissive.setHex(0xf59e0b);
        std.emissiveIntensity = Math.max(0.45, std.emissiveIntensity + 0.35);
      }
      const info = classifyMeshPart(hitMesh, currentModelId);
      setInspected(info);
      requestRender();
    };

    const onControlsChange = () => requestRender();
    controls.addEventListener('change', onControlsChange);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setErrorMsg('Ngữ cảnh đồ họa WebGL tạm bị ngắt. Vui lòng thử mở lại trình xem 3D.');
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const onResize = () => {
      if (!mount || !renderer) return;
      const nw = Math.max(1, mount.clientWidth);
      const nh = Math.max(1, mount.clientHeight);
      if (resizeRendererIfChanged(renderer, camera, nw, nh, lastSize)) {
        requestRender();
      }
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(mount);

    engineRef.current = {
      loadPreset,
      loadCustomGlb,
      setPaintColor,
      resetCamera,
      setAutoRotate: (enabled: boolean) => {
        controls.autoRotate = enabled;
        requestRender();
      },
      clearHighlight,
    };

    // Load initial preset
    loadPreset(initialModelId === 'custom' ? 'gt_coupe' : initialModelId);

    // 30 FPS capped, visibility-paused, on-demand render loop
    let isPausedHidden = typeof document !== 'undefined' && document.hidden;
    let lastRenderMs = 0;
    const loop = (now: number) => {
      if (isDisposed || isPausedHidden) return;
      rafId = requestAnimationFrame(loop);

      if (now - lastRenderMs < TARGET_FRAME_INTERVAL_MS) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;
      elapsed += dt;

      let activeMotion = false;
      if (currentMixer) {
        currentMixer.update(dt);
        activeMotion = true;
      }
      if (currentCharRig) {
        animateLowPolyCharacter(currentCharRig, 'idle', elapsed);
        activeMotion = true;
      }
      if (currentVehicleRig?.setSirenActive) {
        currentVehicleRig.setSirenActive(true, elapsed);
        activeMotion = true;
      }

      if (controls.autoRotate) {
        activeMotion = true;
      }

      const dampingChanged = controls.update();
      if (needsRender || dampingChanged || activeMotion) {
        needsRender = false;
        lastRenderMs = now;
        renderer!.render(scene, camera);
      }
    };

    const unbindVisibility = bindVisibilityPause(
      () => {
        isPausedHidden = true;
        cancelAnimationFrame(rafId);
      },
      () => {
        if (isDisposed) return;
        isPausedHidden = false;
        lastTime = performance.now();
        lastRenderMs = 0;
        needsRender = true;
        rafId = requestAnimationFrame(loop);
      }
    );

    if (!isPausedHidden) {
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      isDisposed = true;
      unbindVisibility();
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('change', onControlsChange);
      controls.dispose();
      renderer!.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer!.domElement.removeEventListener('pointerup', onPointerUp);
      renderer!.domElement.removeEventListener('webglcontextlost', onContextLost);
      clearCurrentModel();
      disposeObjectTree(stageGroup, false);
      envTex.dispose();
      releaseWebGLRenderer(renderer!);
      if (mount.contains(renderer!.domElement)) mount.removeChild(renderer!.domElement);
      engineRef.current = null;
    };
  }, [initialModelId]);

  const handleSelectPreset = (id: Exclude<ModelPresetId, 'custom'>) => {
    setPaintHex(PAINT_SWATCHES[0].hex);
    engineRef.current?.loadPreset(id);
  };

  const handlePaint = (hex: number) => {
    setPaintHex(hex);
    engineRef.current?.setPaintColor(hex);
  };

  const handleToggleAutoRotate = () => {
    setAutoRotate((prev) => {
      const next = !prev;
      engineRef.current?.setAutoRotate(next);
      return next;
    });
  };

  const handleUploadChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) engineRef.current?.loadCustomGlb(file);
    e.target.value = '';
  };

  const activePreset = MODEL_PRESETS.find((p) => p.id === modelId);
  const canPaint =
    modelId === 'gt_coupe' || modelId === 'taxi' || modelId === 'police' || modelId === 'motorbike';

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#0c1118] font-sans text-white">
      {/* Hidden GLB/GLTF File Picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".glb,.gltf"
        onChange={handleUploadChange}
        className="hidden"
      />

      {/* Full-Viewport 3D WebGL Canvas */}
      <div
        ref={mountRef}
        className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
      />

      {/* Top Navigation Toolbar (NO backdrop-blur over WebGL!) */}
      <div className="pointer-events-none fixed left-0 right-0 top-0 flex items-center justify-between gap-2 p-3 sm:p-4">
        <div className="pointer-events-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[40px] items-center gap-2 rounded-sm border border-white/20 bg-[#0d131c]/92 px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#1b2636]"
          >
            <ArrowLeft className="h-4 w-4 text-amber-400" />
            <span>Quay lại</span>
          </button>

          <div className="hidden rounded-sm border border-white/10 bg-[#0d131c]/88 px-3 py-1.5 sm:block">
            <div className="flex items-center gap-1.5 text-xs font-bold text-white">
              <Box className="h-3.5 w-3.5 text-amber-400" />
              <span>{customFileName ?? activePreset?.label ?? 'Trình xem 3D'}</span>
            </div>
            <div className="text-[10px] text-slate-400">
              {customFileName
                ? `GLB/GLTF tương tác${animClipsCount > 0 ? ` • ${animClipsCount} hoạt ảnh` : ''}`
                : activePreset?.subtitle}
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleAutoRotate}
            className={`flex min-h-[40px] items-center gap-1.5 rounded-sm border px-3 text-xs font-bold transition-colors ${
              autoRotate
                ? 'border-amber-400/70 bg-amber-400/90 text-slate-950'
                : 'border-white/20 bg-[#0d131c]/92 text-slate-100 hover:bg-[#1b2636]'
            }`}
          >
            {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{autoRotate ? 'Đang xoay' : 'Tự xoay'}</span>
          </button>

          <button
            type="button"
            onClick={() => engineRef.current?.resetCamera()}
            title="Đặt lại góc nhìn"
            className="flex min-h-[40px] items-center gap-1.5 rounded-sm border border-white/20 bg-[#0d131c]/92 px-3 text-xs font-bold text-slate-100 transition-colors hover:bg-[#1b2636]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden sm:inline">Reset Camera</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[40px] items-center gap-1.5 rounded-sm border border-sky-400/60 bg-sky-500/90 px-3 text-xs font-bold text-slate-950 transition-colors hover:bg-sky-400"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Tải GLB/GLTF</span>
          </button>
        </div>
      </div>

      {/* Inspected Part Info Card (Side-docked, never covers center model) */}
      {inspected && (
        <div className="pointer-events-auto fixed left-3 top-16 w-[min(86vw,260px)] rounded-sm border-l-2 border-amber-400 bg-[#0d131c]/94 p-3 shadow-xl sm:left-4 sm:top-20">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{inspected.title}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setInspected(null);
                engineRef.current?.clearHighlight();
              }}
              aria-label="Đóng thông tin chi tiết"
              className="text-slate-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-200">{inspected.detail}</p>
        </div>
      )}

      {/* Loading Indicator */}
      {loadingLabel && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center bg-black/55">
          <div className="flex items-center gap-3 rounded-sm border border-white/20 bg-[#0d131c] px-5 py-3 shadow-2xl">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-white/20 border-t-amber-400" />
            <span className="text-xs font-semibold text-slate-100">{loadingLabel}</span>
          </div>
        </div>
      )}

      {/* Friendly Error Banner */}
      {errorMsg && (
        <div className="pointer-events-auto fixed left-1/2 top-16 flex max-w-[92vw] -translate-x-1/2 items-center gap-2.5 rounded-sm border border-rose-500/70 bg-[#1a0f12]/95 px-4 py-2.5 text-xs text-rose-200 shadow-xl">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="ml-1 text-rose-300 hover:text-white"
            aria-label="Ẩn thông báo lỗi"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Bottom Controls Dock (Model Selector + Paint Swatches) */}
      <div className="pointer-events-none fixed bottom-0 left-0 right-0 flex flex-col items-center gap-2 p-3 sm:p-4">
        {canPaint && (
          <div className="pointer-events-auto flex items-center gap-2 rounded-sm border border-white/15 bg-[#0d131c]/90 px-3 py-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Màu sơn
            </span>
            <div className="flex items-center gap-1.5">
              {PAINT_SWATCHES.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  title={sw.label}
                  aria-label={sw.label}
                  onClick={() => handlePaint(sw.hex)}
                  className={`h-5 w-5 rounded-full border-2 transition-transform ${
                    paintHex === sw.hex
                      ? 'scale-110 border-amber-400'
                      : 'border-white/30 hover:scale-105'
                  }`}
                  style={{ backgroundColor: `#${sw.hex.toString(16).padStart(6, '0')}` }}
                />
              ))}
            </div>
          </div>
        )}

        <div className="pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto rounded-sm border border-white/15 bg-[#0d131c]/92 p-1.5">
          {MODEL_PRESETS.map((p) => {
            const active = modelId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPreset(p.id)}
                className={`shrink-0 rounded-sm px-3 py-1.5 text-xs font-bold transition-colors ${
                  active
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-200 hover:bg-[#1a2433] hover:text-white'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <p className="text-[10px] font-medium text-slate-400">
          Kéo xoay 360° • Cuộn/Chụm để phóng to • Chạm vào từng bộ phận để xem chi tiết
        </p>
      </div>
    </div>
  );
};

export default Interactive3DViewer;
