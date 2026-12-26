import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import {
  Box,
  Check,
  Download,
  Eye,
  Grid,
  Lightbulb,
  PackageOpen,
  RotateCw,
  X,
} from 'lucide-react';
import { AssetManager, detectSoftwareWebGL } from '../assets/AssetManager';
import {
  auditObject3D,
  MODEL_REGISTRY,
  ModelAuditResult,
  ModelBuiltInstance,
  ModelCategory,
} from '../assets/ModelRegistry';
import { ShipperAnimState } from '../types';
import {
  bindVisibilityPause,
  detectDevicePerfProfile,
  getCappedPixelRatio,
  releaseWebGLRenderer,
  resizeRendererIfChanged,
  TARGET_FRAME_INTERVAL_MS,
} from '../../utils/mobilePerf';

interface ModelInspectorModalProps {
  initialModelId?: string;
  onClose: () => void;
}

const CATEGORY_TABS: { id: 'all' | ModelCategory; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'vehicles', label: 'Xe Máy' },
  { id: 'characters', label: 'Nhân Vật' },
  { id: 'traffic', label: 'Xe Giao Thông' },
  { id: 'buildings', label: 'Tòa Nhà' },
  { id: 'props', label: 'Tết & Kiện Hàng' },
];

const SHIPPER_ANIM_LABELS: Record<ShipperAnimState, string> = {
  Idle: 'Đứng chờ (Idle)',
  Riding: 'Lái xe (Riding)',
  Accelerating: 'Tăng tốc (Accelerating)',
  Braking: 'Phanh gấp (Braking)',
  TurningLeft: 'Nghiêng trái (Left)',
  TurningRight: 'Nghiêng phải (Right)',
  GettingOff: 'Xuống xe (Getting Off)',
  Walking: 'Đi bộ (Walking)',
  PickingUpPackage: 'Nhặt kiện (Pick Up)',
  DeliveringPackage: 'Trao hàng (Deliver)',
};

export const ModelInspectorModal: React.FC<ModelInspectorModalProps> = ({
  initialModelId = 'city_scooter',
  onClose,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [selectedId, setSelectedId] = useState(initialModelId);
  const [category, setCategory] = useState<'all' | ModelCategory>('all');
  const [wireframe, setWireframe] = useState(false);
  const [showCollider, setShowCollider] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [bikeLidOpen, setBikeLidOpen] = useState(false);
  const [bikeLightOn, setBikeLightOn] = useState(true);
  const [shipperAnim, setShipperAnim] = useState<ShipperAnimState>('Idle');
  const [audit, setAudit] = useState<ModelAuditResult | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const selectedModel = useMemo(
    () => MODEL_REGISTRY.find((m) => m.id === selectedId) ?? MODEL_REGISTRY[0],
    [selectedId]
  );

  const filteredModels = useMemo(
    () =>
      category === 'all'
        ? MODEL_REGISTRY
        : MODEL_REGISTRY.filter((m) => m.category === category),
    [category]
  );

  const sceneRef = useRef<{
    built: ModelBuiltInstance | null;
    wireframeCleanup: (() => void) | null;
    boxHelper: THREE.Box3Helper | null;
    autoRotateFlag: boolean;
  }>({
    built: null,
    wireframeCleanup: null,
    boxHelper: null,
    autoRotateFlag: false,
  });

  // Keep flags synced with live loop without tearing down WebGL context
  useEffect(() => {
    sceneRef.current.autoRotateFlag = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    const built = sceneRef.current.built;
    if (!built) return;
    if (built.bikeCtrl) {
      built.bikeCtrl.setCargoLidOpen(bikeLidOpen ? 1 : 0);
      built.bikeCtrl.setHeadlight(bikeLightOn);
    }
  }, [bikeLidOpen, bikeLightOn]);

  useEffect(() => {
    const built = sceneRef.current.built;
    if (built?.shipperCtrl) {
      built.shipperCtrl.setState(shipperAnim, 0.2);
    }
  }, [shipperAnim]);

  useEffect(() => {
    const built = sceneRef.current.built;
    if (!built) return;
    if (sceneRef.current.wireframeCleanup) {
      sceneRef.current.wireframeCleanup();
      sceneRef.current.wireframeCleanup = null;
    }
    if (wireframe) {
      const prevStates: Array<{ mat: THREE.MeshStandardMaterial; wf: boolean }> = [];
      built.root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const sm = m as THREE.MeshStandardMaterial;
          if (typeof sm.wireframe === 'boolean') {
            prevStates.push({ mat: sm, wf: sm.wireframe });
            sm.wireframe = true;
          }
        }
      });
      sceneRef.current.wireframeCleanup = () => {
        for (const item of prevStates) {
          item.mat.wireframe = item.wf;
        }
      };
    }
  }, [wireframe, selectedId]);

  useEffect(() => {
    if (sceneRef.current.boxHelper) {
      sceneRef.current.boxHelper.visible = showCollider;
    }
  }, [showCollider]);

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;
    let disposed = false;

    const cap = detectSoftwareWebGL();
    const perf = detectDevicePerfProfile(cap.isSoftwareGl);
    const afterDraw = (cb: () => void) => {
      if (cap.isSoftwareGl) {
        window.setTimeout(cb, 32);
      } else {
        cb();
      }
    };

    const renderer = new THREE.WebGLRenderer({
      antialias: perf.enableAntialias,
      powerPreference: 'default',
    });
    renderer.setPixelRatio(getCappedPixelRatio(1.0));
    const lastSize = {
      width: Math.max(320, container.clientWidth),
      height: Math.max(240, container.clientHeight),
    };
    renderer.setSize(lastSize.width, lastSize.height, false);
    renderer.domElement.style.width = `${lastSize.width}px`;
    renderer.domElement.style.height = `${lastSize.height}px`;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = perf.enableShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111827);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.95;

    const camera = new THREE.PerspectiveCamera(
      42,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      200
    );

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !cap.isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.minDistance = 0.8;
    controls.maxDistance = 60;
    controls.maxPolarAngle = Math.PI * 0.495;

    // Studio Lighting
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x334155, 0.85);
    const key = new THREE.DirectionalLight(0xfff6e5, 2.2);
    key.position.set(10, 18, 12);
    key.castShadow = perf.enableShadows;
    const sSize = Math.max(256, perf.shadowMapSize || 512);
    key.shadow.mapSize.set(sSize, sSize);
    const rim = new THREE.DirectionalLight(0x93c5fd, 1.0);
    rim.position.set(-12, 9, -10);
    scene.add(hemi, key, rim);

    // Studio Turntable Disc + Subtle Grid
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.72,
      metalness: 0.15,
    });
    const floorGeo = new THREE.CylinderGeometry(16, 16, 0.18, 48);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.09;
    floor.receiveShadow = true;
    const grid = new THREE.GridHelper(32, 32, 0x475569, 0x263244);
    grid.position.y = 0.005;
    scene.add(floor, grid);

    const assets = new AssetManager(cap.maxAnisotropy);
    const built = selectedModel.build(assets, cap.isSoftwareGl);
    scene.add(built.root);
    sceneRef.current.built = built;

    // Center camera neatly around built object bounding box
    built.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(built.root);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    // Keep base grounded at y=0 if slightly offset
    if (Math.abs(box.min.y) > 0.02) {
      built.root.position.y -= box.min.y;
      built.root.updateMatrixWorld(true);
      box.setFromObject(built.root);
      box.getCenter(center);
    }

    const boxHelper = new THREE.Box3Helper(box, new THREE.Color(0x22c55e));
    boxHelper.visible = showCollider;
    scene.add(boxHelper);
    sceneRef.current.boxHelper = boxHelper;

    const maxDim = Math.max(size.x, size.y, size.z, 1.2);
    const camDist = Math.max(selectedModel.defaultCamDist, maxDim * 1.45);
    controls.target.set(center.x, Math.max(0.45, center.y), center.z);
    camera.position.set(
      center.x + camDist * 0.72,
      center.y + camDist * 0.36,
      center.z + camDist * 0.72
    );
    controls.update();

    if (built.bikeCtrl) {
      built.bikeCtrl.setCargoLidOpen(bikeLidOpen ? 1 : 0);
      built.bikeCtrl.setHeadlight(bikeLightOn);
    }
    if (built.shipperCtrl) {
      built.shipperCtrl.setState(shipperAnim, 0);
    }

    setAudit(auditObject3D(built.root));

    const ro = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(240, container.clientHeight);
      resizeRendererIfChanged(renderer, camera, w, h, lastSize);
    });
    ro.observe(container);

    let rafId = 0;
    let isPausedHidden = typeof document !== 'undefined' && document.hidden;
    let lastT = performance.now();
    let lastRenderMs = 0;

    const tick = (now: number) => {
      if (disposed || isPausedHidden) return;
      if (now - lastRenderMs < TARGET_FRAME_INTERVAL_MS) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      lastRenderMs = now;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastT) * 0.001));
      lastT = now;

      if (built.shipperCtrl) {
        built.shipperCtrl.update(dt);
      }
      if (sceneRef.current.autoRotateFlag && !cap.isSoftwareGl) {
        built.root.rotation.y += dt * 0.45;
      }

      controls.update();
      renderer.render(scene, camera);

      afterDraw(() => {
        if (!disposed && !isPausedHidden) {
          rafId = requestAnimationFrame(tick);
        }
      });
    };

    const unbindVisibility = bindVisibilityPause(
      () => {
        isPausedHidden = true;
        cancelAnimationFrame(rafId);
      },
      () => {
        if (disposed) return;
        isPausedHidden = false;
        lastT = performance.now();
        lastRenderMs = 0;
        rafId = requestAnimationFrame(tick);
      }
    );

    if (!isPausedHidden) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      unbindVisibility();
      cancelAnimationFrame(rafId);
      ro.disconnect();
      if (sceneRef.current.wireframeCleanup) {
        sceneRef.current.wireframeCleanup();
        sceneRef.current.wireframeCleanup = null;
      }
      sceneRef.current.built = null;
      sceneRef.current.boxHelper = null;
      controls.dispose();
      built.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      grid.geometry.dispose();
      (grid.material as THREE.Material).dispose();
      boxHelper.dispose();
      assets.disposeAll();
      envTarget.dispose();
      pmrem.dispose();
      releaseWebGLRenderer(renderer);
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // Rebuilds cleanly whenever user selects a different model
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedModel]);

  const handleExportGlb = () => {
    const built = sceneRef.current.built;
    if (!built) return;
    setExportStatus('Đang đóng gói .GLB...');
    const exporter = new GLTFExporter();
    exporter.parse(
      built.root,
      (result) => {
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          const baseName = selectedModel.glbFilename.split('/').pop() || `${selectedModel.id}.glb`;
          a.href = url;
          a.download = baseName;
          a.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 1500);
          setExportStatus(`Đã xuất ${baseName}`);
          window.setTimeout(() => setExportStatus(null), 3000);
        } else {
          const jsonStr = JSON.stringify(result);
          const blob = new Blob([jsonStr], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${selectedModel.id}.gltf`;
          a.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 1500);
          setExportStatus(`Đã xuất ${selectedModel.id}.gltf`);
          window.setTimeout(() => setExportStatus(null), 3000);
        }
      },
      () => {
        setExportStatus('Lỗi xuất GLB');
        window.setTimeout(() => setExportStatus(null), 2500);
      },
      { binary: true }
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#080D1A] text-slate-100">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <Eye className="h-5 w-5 text-amber-400" />
          <div>
            <h2 className="text-sm sm:text-base font-black text-amber-400">
              KIỂM TRA MODEL 3D STUDIO (XOAY 360° &amp; XUẤT .GLB)
            </h2>
            <p className="text-[11px] text-slate-400">
              Asset: <code className="text-sky-300">{selectedModel.glbFilename}</code> · Kéo chuột để xoay 360°, cuộn để thu phóng
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {exportStatus && (
            <span className="flex items-center gap-1 rounded-lg bg-emerald-950/90 px-2.5 py-1 text-xs font-bold text-emerald-300 border border-emerald-700">
              <Check className="h-3.5 w-3.5" />
              {exportStatus}
            </span>
          )}
          <button
            type="button"
            onClick={handleExportGlb}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-black text-slate-950 hover:bg-emerald-400"
          >
            <Download className="h-3.5 w-3.5" />
            Xuất .GLB
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-800 bg-slate-900/70 px-4 py-1.5">
        {CATEGORY_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setCategory(t.id)}
            className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
              category === t.id
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Main Content Split */}
      <div className="flex flex-1 min-h-0 flex-col lg:flex-row">
        {/* Left: Model Catalog List */}
        <div className="w-full lg:w-72 shrink-0 overflow-y-auto border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-900/50 p-2 max-h-40 lg:max-h-none">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1.5">
            {filteredModels.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectedId(m.id);
                  setBikeLidOpen(false);
                  setShipperAnim('Idle');
                }}
                className={`flex flex-col items-start rounded-xl border p-2 text-left transition ${
                  m.id === selectedModel.id
                    ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                    : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
                }`}
              >
                <span className="text-xs font-extrabold leading-snug">{m.name}</span>
                <span className="mt-0.5 text-[10px] text-slate-400 truncate w-full">
                  {m.glbFilename}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Center: 360° Interactive Three.js Viewport */}
        <div className="relative flex-1 min-h-[260px] bg-slate-950">
          <div ref={viewportRef} className="h-full w-full touch-none" />

          {/* Floating Viewport Tool Toggles */}
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setWireframe((w) => !w)}
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                wireframe
                  ? 'border-amber-400 bg-amber-500 text-slate-950'
                  : 'border-slate-700 bg-slate-900/90 text-slate-200'
              }`}
            >
              <Grid className="h-3.5 w-3.5" />
              Lưới Wireframe
            </button>
            <button
              type="button"
              onClick={() => setShowCollider((c) => !c)}
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                showCollider
                  ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                  : 'border-slate-700 bg-slate-900/90 text-slate-200'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              Collider Box
            </button>
            <button
              type="button"
              onClick={() => setAutoRotate((r) => !r)}
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                autoRotate
                  ? 'border-sky-400 bg-sky-500 text-slate-950'
                  : 'border-slate-700 bg-slate-900/90 text-slate-200'
              }`}
            >
              <RotateCw className="h-3.5 w-3.5" />
              Tự Xoay
            </button>

            {selectedModel.category === 'vehicles' && (
              <>
                <button
                  type="button"
                  onClick={() => setBikeLidOpen((o) => !o)}
                  className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                    bikeLidOpen
                      ? 'border-amber-400 bg-amber-500 text-slate-950'
                      : 'border-slate-700 bg-slate-900/90 text-slate-200'
                  }`}
                >
                  <PackageOpen className="h-3.5 w-3.5" />
                  {bikeLidOpen ? 'Đóng Thùng' : 'Mở Thùng Hàng'}
                </button>
                <button
                  type="button"
                  onClick={() => setBikeLightOn((l) => !l)}
                  className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                    bikeLightOn
                      ? 'border-yellow-400 bg-yellow-400 text-slate-950'
                      : 'border-slate-700 bg-slate-900/90 text-slate-200'
                  }`}
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  Đèn Pha
                </button>
              </>
            )}
          </div>

          {/* Shipper Animation Preview Bar */}
          {selectedModel.id === 'shipper_character' && (
            <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center gap-1 rounded-xl border border-slate-700 bg-slate-900/95 p-2">
              {(Object.keys(SHIPPER_ANIM_LABELS) as ShipperAnimState[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setShipperAnim(st)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                    shipperAnim === st
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {SHIPPER_ANIM_LABELS[st]}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Technical Audit & Parts Breakdown */}
        <div className="w-full lg:w-80 shrink-0 overflow-y-auto border-t lg:border-t-0 lg:border-l border-slate-800 bg-slate-900/60 p-3 space-y-3 max-h-56 lg:max-h-none">
          <div>
            <h3 className="text-sm font-black text-white">{selectedModel.name}</h3>
            <p className="mt-1 text-xs text-slate-300 leading-relaxed">
              {selectedModel.description}
            </p>
          </div>

          {audit && (
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-2.5 text-xs">
              <div>
                <div className="text-[10px] text-slate-400">Số Mesh Con</div>
                <div className="font-black text-amber-300">{audit.meshCount}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Tam Giác (Tris)</div>
                <div className="font-black text-sky-300">
                  {audit.triangleCount.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Kích Thước (m)</div>
                <div className="font-bold text-emerald-300">
                  {audit.dimensions[0]} × {audit.dimensions[1]} × {audit.dimensions[2]}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Vật Liệu / Map</div>
                <div className="font-bold text-slate-200">
                  {audit.materialCount} mat · {audit.textureCount} tex
                </div>
              </div>
            </div>
          )}

          <div>
            <div className="text-[11px] font-black uppercase tracking-wider text-amber-400">
              Cấu Trúc Bộ Phận ({selectedModel.parts.length})
            </div>
            <ul className="mt-1.5 space-y-1 text-xs text-slate-300">
              {selectedModel.parts.map((p) => (
                <li key={p} className="flex items-start gap-1.5">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <div className="text-[11px] font-black uppercase tracking-wider text-sky-400">
              Hệ Vật Liệu PBR
            </div>
            <ul className="mt-1.5 space-y-1 text-xs text-slate-300">
              {selectedModel.materials.map((mat) => (
                <li key={mat} className="flex items-start gap-1.5">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                  <span>{mat}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
