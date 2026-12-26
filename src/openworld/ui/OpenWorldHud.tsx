import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Backpack,
  Camera,
  Car,
  ChevronLeft,
  ChevronRight,
  Clock,
  Footprints,
  Fuel,
  Hand,
  Heart,
  Megaphone,
  MessageSquare,
  Pause,
  Plus,
  Radio,
  Settings,
  Shield,
  Smartphone,
  Star,
} from 'lucide-react';
import {
  formatVnd,
  LANDMARKS,
  ROAD_COORDS,
  ROAD_WIDTH,
  WORLD_HALF_SIZE,
} from '../data/cityConfig';
import { OpenWorldHudSnapshot } from '../types';

export interface TouchInputRef {
  moveX: number; // -1..1
  moveY: number; // -1..1 (+1 forward)
  sprint: boolean;
  jump: boolean;
  steer: number; // -1..1 (+1 right)
  steerLeft: boolean;
  steerRight: boolean;
  throttle: number; // -1..1
  gas: boolean;
  brake: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
  isLooking: boolean;
  pinchDelta: number;
}

interface OpenWorldHudProps {
  hud: OpenWorldHudSnapshot;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  onToggleFullscreen: () => void;
  onToggleMute: () => void;
  onOpenPause: () => void;
  onOpenWardrobe: () => void;
  onOpenMissions: () => void;
  onOpenSettings: () => void;
  onInteract: () => void;
  onHorn: () => void;
  onResetCamera: () => void;
  onCloseDialogue: () => void;
  onAcceptMission: (missionId: string) => void;
  onCycleRadio: () => void;
  onSubmitChat: (msg: string) => void;
  touchInputRef: React.MutableRefObject<TouchInputRef>;
}

function formatClock(hours: number): string {
  const norm = ((hours % 24) + 24) % 24;
  const hh = Math.floor(norm);
  const mm = Math.floor((norm - hh) * 60);
  return `${hh.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}`;
}

function formatDistance(meters: number): string {
  if (meters >= 1000) return `(${(meters / 1000).toFixed(1)} km)`;
  return `(${Math.round(meters)} m)`;
}

/** Crisp SVG Analog Speedometer Dial matching the PC reference bottom-right gauge */
const SpeedometerDial: React.FC<{ speedKmh: number; fuelPct: number }> = ({ speedKmh, fuelPct }) => {
  const clamped = Math.max(0, Math.min(200, speedKmh));
  // Sweep angle from -135 deg (0 km/h) to +135 deg (200 km/h)
  const angleDeg = -135 + (clamped / 200) * 270;

  return (
    <div className="relative h-[136px] w-[136px] select-none rounded-full border border-white/20 bg-[#0b0f17]/90 shadow-xl">
      <svg viewBox="0 0 140 140" className="h-full w-full">
        {/* Outer arc track */}
        <path
          d="M 27 110 A 56 56 0 1 1 113 110"
          fill="none"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="6"
          strokeLinecap="round"
        />
        {/* Redline arc (top-right segment) */}
        <path
          d="M 110 38 A 56 56 0 0 1 113 110"
          fill="none"
          stroke="#ef4444"
          strokeWidth="6"
          strokeLinecap="round"
        />
        {/* Crisp radial tick marks */}
        {Array.from({ length: 11 }, (_, i) => {
          const deg = -135 + i * 27;
          const rad = ((deg - 90) * Math.PI) / 180;
          const x1 = 70 + Math.cos(rad) * 45;
          const y1 = 70 + Math.sin(rad) * 45;
          const x2 = 70 + Math.cos(rad) * 53;
          const y2 = 70 + Math.sin(rad) * 53;
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={i >= 8 ? '#f87171' : '#e2e8f0'}
              strokeWidth={i % 2 === 0 ? '2.2' : '1.2'}
            />
          );
        })}
        {/* Rotating needle */}
        <g transform={`rotate(${angleDeg} 70 70)`}>
          <line x1="70" y1="74" x2="70" y2="26" stroke="#ef4444" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="70" cy="70" r="4.5" fill="#f8fafc" />
        </g>
      </svg>

      {/* Center digital readout */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-5">
        <span className="font-mono text-2xl font-black leading-none tracking-tight text-white tabular-nums">
          {Math.round(clamped)}
        </span>
        <span className="mt-0.5 text-[9px] font-bold tracking-widest text-slate-300">KM/H</span>
      </div>

      {/* Bottom fuel bar + fuel pump icon */}
      <div className="absolute bottom-3 left-1/2 flex w-[76px] -translate-x-1/2 items-center gap-1">
        <div className="h-1.5 flex-1 overflow-hidden rounded-sm bg-slate-800">
          <div
            className="h-full bg-emerald-400 transition-all duration-150"
            style={{ width: `${Math.max(0, Math.min(100, fuelPct))}%` }}
          />
        </div>
        <Fuel className="h-3 w-3 shrink-0 text-slate-200" />
      </div>
    </div>
  );
};

export const OpenWorldHud: React.FC<OpenWorldHudProps> = ({
  hud,
  onOpenPause,
  onOpenWardrobe,
  onOpenMissions,
  onOpenSettings,
  onInteract,
  onHorn,
  onResetCamera,
  onCloseDialogue,
  onAcceptMission,
  onCycleRadio,
  onSubmitChat,
  touchInputRef,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const joyActiveIdRef = useRef<number | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);

  const lookPointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const prevPinchDistRef = useRef<number | null>(null);
  const [sprintLocked, setSprintLocked] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatText, setChatText] = useState('');

  // Reliable touch UI detection (portrait & landscape mobile)
  const [isTouchUi, setIsTouchUi] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0 ||
      window.innerWidth < 900
    );
  });

  useEffect(() => {
    const check = () => {
      setIsTouchUi(
        window.matchMedia?.('(pointer: coarse)').matches ||
          navigator.maxTouchPoints > 0 ||
          window.innerWidth < 900
      );
    };
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // Desktop `T` hotkey to open quick chat/command bar
  useEffect(() => {
    if (isTouchUi) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === 't' && !hud.isPaused) {
        e.preventDefault();
        setChatOpen(true);
        window.setTimeout(() => chatInputRef.current?.focus(), 20);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isTouchUi, hud.isPaused]);

  // Render crisp GTA-style dark rectangular minimap with landmark icons
  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const scale = w / 210;
    const cx = w * 0.5;
    const cy = h * 0.5;

    ctx.save();
    ctx.clearRect(0, 0, w, h);

    // Base dark urban slate
    ctx.fillStyle = '#2c3038';
    ctx.fillRect(0, 0, w, h);

    const worldToMap = (wx: number, wz: number) => ({
      x: cx + (wx - hud.playerX) * scale,
      y: cy + (wz - hud.playerZ) * scale,
    });

    // City blocks
    const bSize = 46 * scale;
    for (const bx of [-60, 0, 60]) {
      for (const bz of [-60, 0, 60]) {
        const p = worldToMap(bx - 23, bz - 23);
        ctx.fillStyle = bx === 0 && bz === 0 ? '#35493a' : '#3a404c';
        ctx.fillRect(p.x, p.y, bSize, bSize);
      }
    }

    // Crisp road avenues
    ctx.fillStyle = '#717782';
    const rw = ROAD_WIDTH * scale;
    const span = WORLD_HALF_SIZE * 2 * scale;
    for (const rc of ROAD_COORDS) {
      const ns = worldToMap(rc - ROAD_WIDTH * 0.5, -WORLD_HALF_SIZE);
      ctx.fillRect(ns.x, ns.y, rw, span);
      const ew = worldToMap(-WORLD_HALF_SIZE, rc - ROAD_WIDTH * 0.5);
      ctx.fillRect(ew.x, ew.y, span, rw);
    }

    // Subtle map boundary
    const borderTL = worldToMap(-WORLD_HALF_SIZE, -WORLD_HALF_SIZE);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(borderTL.x, borderTL.y, span, span);

    // Landmark icons (purple safehouse, purple wardrobe, colored pins)
    for (const lm of LANDMARKS) {
      const p = worldToMap(lm.x, lm.z);
      if (p.x < -8 || p.x > w + 8 || p.y < -8 || p.y > h + 8) continue;

      if (lm.category === 'wardrobe' || lm.category === 'mall') {
        ctx.fillStyle = '#a855f7';
        ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(p.x - 4, p.y - 4, 8, 8);
      } else if (lm.category === 'residential') {
        ctx.fillStyle = '#9333ea';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 5.5);
        ctx.lineTo(p.x + 5, p.y - 1);
        ctx.lineTo(p.x + 5, p.y + 4.5);
        ctx.lineTo(p.x - 5, p.y + 4.5);
        ctx.lineTo(p.x - 5, p.y - 1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      } else {
        ctx.fillStyle = lm.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Dynamic vehicle / police / mission blips
    const nowFlash = Math.floor(Date.now() / 220) % 2 === 0;
    for (const blip of hud.blips) {
      const p = worldToMap(blip.x, blip.z);
      const clampedX = Math.max(6, Math.min(w - 6, p.x));
      const clampedY = Math.max(6, Math.min(h - 6, p.y));
      if (blip.kind === 'mission') {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(clampedX, clampedY, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (blip.kind === 'police') {
        ctx.fillStyle = blip.flashing ? (nowFlash ? '#ef4444' : '#3b82f6') : '#38bdf8';
        ctx.beginPath();
        ctx.arc(clampedX, clampedY, blip.flashing ? 4.2 : 3.0, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.kind === 'vehicle' && p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(p.x - 3, p.y - 2, 6, 4);
      }
    }

    // Crisp white player heading arrow at center
    ctx.translate(cx, cy);
    ctx.rotate(-hud.playerHeading);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }, [hud.playerX, hud.playerZ, hud.playerHeading, hud.blips]);

  // Smooth joystick handlers (used on foot on mobile)
  const updateJoy = (clientX: number, clientY: number) => {
    const base = joyBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const rx = rect.left + rect.width * 0.5;
    const ry = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.36;
    let dx = clientX - rx;
    let dy = clientY - ry;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    const dead = maxR * 0.1;
    const nx = dist < dead ? 0 : dx / maxR;
    const ny = dist < dead ? 0 : -dy / maxR;
    touchInputRef.current.moveX = nx;
    touchInputRef.current.moveY = ny;
    touchInputRef.current.steer = nx;
    touchInputRef.current.throttle = ny;
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
    }
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyActiveIdRef.current = e.pointerId;
    updateJoy(e.clientX, e.clientY);
  };
  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyActiveIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };
  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyActiveIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    joyActiveIdRef.current = null;
    touchInputRef.current.moveX = 0;
    touchInputRef.current.moveY = 0;
    touchInputRef.current.steer = 0;
    touchInputRef.current.throttle = 0;
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = 'translate(0px, 0px)';
    }
  };

  // Dedicated right-half touch-look camera drag + pinch zoom
  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    touchInputRef.current.isLooking = true;
    prevPinchDistRef.current = null;
  };
  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const map = lookPointersRef.current;
    const prev = map.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    map.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (map.size === 1) {
      touchInputRef.current.lookDeltaX += dx;
      touchInputRef.current.lookDeltaY += dy;
    } else if (map.size === 2) {
      const pts = Array.from(map.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (prevPinchDistRef.current !== null) {
        touchInputRef.current.pinchDelta += prevPinchDistRef.current - dist;
      }
      prevPinchDistRef.current = dist;
    }
  };
  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    lookPointersRef.current.delete(e.pointerId);
    if (lookPointersRef.current.size < 2) prevPinchDistRef.current = null;
    if (lookPointersRef.current.size === 0) touchInputRef.current.isLooking = false;
  };

  const toggleSprintLock = () => {
    setSprintLocked((prev) => {
      const next = !prev;
      touchInputRef.current.sprint = next;
      return next;
    });
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (chatText.trim()) onSubmitChat(chatText);
    setChatText('');
    setChatOpen(false);
  };

  const hpPct = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));
  const armorPct = Math.max(0, Math.min(100, hud.armor));
  const stamPct = Math.max(0, Math.min(100, hud.stamina));

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none overflow-hidden font-sans text-white">
      {/* FULL-SCREEN TOUCH LOOK PAD (Mobile 360° camera drag anywhere + pinch zoom) */}
      {isTouchUi && !hud.isPaused && (
        <div
          onPointerDown={handleLookDown}
          onPointerMove={handleLookMove}
          onPointerUp={handleLookUp}
          onPointerCancel={handleLookUp}
          className="pointer-events-auto fixed inset-0 touch-none"
          aria-hidden="true"
        />
      )}

      {/* ================================================================= */}
      {/* TOP-LEFT: MINIMAP + STATUS BARS / KEYBIND LEGEND + MISSION CARD   */}
      {/* ================================================================= */}
      <div className="absolute left-2.5 top-2.5 flex items-start gap-2 sm:left-3.5 sm:top-3">
        <div className="flex flex-col gap-1.5">
          {/* Rectangular Dark Minimap with N compass badge */}
          <div className="relative overflow-hidden rounded-md border-2 border-black/75 bg-[#1b1f26] shadow-xl">
            <canvas
              ref={minimapRef}
              width={168}
              height={120}
              className={`block ${isTouchUi ? 'h-[82px] w-[114px]' : 'h-[120px] w-[168px]'}`}
            />
            <div className="absolute left-1/2 top-0 -translate-x-1/2 rounded-b-sm bg-black/90 px-1.5 py-0.2 text-[9px] font-black leading-tight text-white">
              N
            </div>
            {/* Desktop flush split green HP + blue Armor bar along bottom edge */}
            {!isTouchUi && (
              <div className="flex h-2 w-full bg-black/80">
                <div className="h-full w-1/2 bg-slate-800">
                  <div className="h-full bg-emerald-400" style={{ width: `${hpPct}%` }} />
                </div>
                <div className="h-full w-[2px] bg-black" />
                <div className="h-full w-1/2 bg-slate-800">
                  <div className="h-full bg-sky-400" style={{ width: `${armorPct}%` }} />
                </div>
              </div>
            )}
          </div>

          {/* Mobile Mission Card directly below Minimap (matches reference!) */}
          {isTouchUi && hud.activeMission && (
            <button
              type="button"
              onClick={onOpenMissions}
              className="pointer-events-auto flex max-w-[168px] items-start gap-1.5 rounded-md border border-white/15 bg-[#0b0f17]/88 px-2.5 py-1.5 text-left"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-amber-400 text-[#0b0f17]" />
              <div className="min-w-0 leading-tight">
                <div className="truncate text-[10px] font-bold text-white">Nhiệm vụ chính</div>
                <div className="truncate text-[9px] text-slate-200">
                  {hud.activeMission.waypointLabel}
                </div>
                <div className="font-mono text-[9px] font-bold text-amber-400 tabular-nums">
                  {formatDistance(hud.activeMission.distanceMeters)}
                </div>
              </div>
            </button>
          )}
        </div>

        {/* Mobile: 3 slim stacked status bars right beside minimap */}
        {isTouchUi ? (
          <div className="flex flex-col gap-1.5 pt-0.5">
            <div className="flex items-center gap-1.5">
              <Heart className="h-3.5 w-3.5 shrink-0 fill-rose-500 text-rose-400" />
              <div className="h-2.5 w-[86px] overflow-hidden rounded-sm border border-white/20 bg-black/75">
                <div className="h-full bg-rose-500" style={{ width: `${hpPct}%` }} />
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 shrink-0 fill-sky-400 text-sky-300" />
              <div className="h-2.5 w-[86px] overflow-hidden rounded-sm border border-white/20 bg-black/75">
                <div className="h-full bg-sky-400" style={{ width: `${armorPct}%` }} />
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Footprints className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <div className="h-2.5 w-[86px] overflow-hidden rounded-sm border border-white/20 bg-black/75">
                <div className="h-full bg-amber-400" style={{ width: `${stamPct}%` }} />
              </div>
            </div>
          </div>
        ) : (
          /* Desktop: Vertical Keybind Legend matching reference image */
          <div className="flex flex-col gap-0.5 text-[11px] font-semibold">
            {[
              ['W', 'Tăng tốc'],
              ['S', 'Phanh / Lùi'],
              ['A', 'Rẽ trái'],
              ['D', 'Rẽ phải'],
              ['Space', 'Phanh tay'],
              ['E', 'Lên / Xuống xe'],
              ['F', 'Tương tác'],
              ['T', 'Mở chat'],
              ['Tab', 'Mở menu'],
            ].map(([k, desc]) => (
              <div
                key={k}
                className="flex items-center gap-2 rounded-sm bg-[#0b0f17]/82 px-2 py-[2px]"
              >
                <span className="min-w-[34px] text-center font-mono text-[10px] font-black text-white">
                  {k}
                </span>
                <span className="text-[10px] text-slate-200">{desc}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* TOP-RIGHT: MONEY + WANTED STARS + CLOCK / PAUSE + ACTION COLUMN   */}
      {/* ================================================================= */}
      <div className="absolute right-2.5 top-2.5 flex flex-col items-end gap-1.5 sm:right-3.5 sm:top-3">
        <div className="flex items-start gap-2">
          <div className="flex flex-col items-end gap-0.5">
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-lg font-black tracking-tight text-emerald-400 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] sm:text-2xl tabular-nums">
                {formatVnd(hud.cash)}
              </span>
              {isTouchUi && (
                <button
                  type="button"
                  onClick={onOpenWardrobe}
                  aria-label="Mở cửa hàng & tài sản"
                  className="pointer-events-auto flex h-6 w-6 items-center justify-center rounded-sm bg-emerald-500 text-slate-950 shadow active:bg-emerald-400"
                >
                  <Plus className="h-4 w-4 stroke-[3]" />
                </button>
              )}
            </div>

            {/* Wanted Stars Row */}
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`h-4 w-4 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] ${
                    star <= hud.wantedStars
                      ? 'fill-amber-400 text-amber-300'
                      : 'fill-[#1e2430]/85 text-white/40'
                  }`}
                />
              ))}
            </div>

            {/* Desktop Clock Badge */}
            {!isTouchUi && (
              <div className="mt-1 flex items-center gap-1.5 rounded-sm bg-[#0b0f17]/82 px-2.5 py-0.5 font-mono text-xs font-bold text-white tabular-nums">
                <Clock className="h-3.5 w-3.5 text-slate-300" />
                <span>{formatClock(hud.timeOfDayHours)}</span>
              </div>
            )}
          </div>

          {/* Mobile Pause square button */}
          {isTouchUi && (
            <button
              type="button"
              onClick={onOpenPause}
              aria-label="Tạm dừng"
              className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-md border border-white/20 bg-[#0b0f17]/85 text-white active:bg-white/20"
            >
              <Pause className="h-5 w-5 fill-current" />
            </button>
          )}
        </div>

        {/* Right-Edge Vertical Action Icons */}
        {isTouchUi ? (
          <div className="mt-2 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onOpenMissions}
              aria-label="Điện thoại / Nhiệm vụ"
              className="pointer-events-auto relative flex h-12 w-12 items-center justify-center rounded-full border-2 border-white/35 bg-[#0b0f17]/78 text-white active:bg-white/25"
            >
              <Smartphone className="h-5 w-5" />
              {hud.unreadMissions > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white">
                  {hud.unreadMissions}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onInteract}
              aria-label={hud.inVehicle ? 'Xuống xe' : 'Lên xe'}
              className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border-2 border-white/35 bg-[#0b0f17]/78 text-white active:bg-white/25"
            >
              <Car className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={hud.inVehicle ? onHorn : onInteract}
              aria-label={hud.inVehicle ? 'Bấm còi' : 'Hành động'}
              className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border-2 border-white/35 bg-[#0b0f17]/78 text-white active:bg-white/25"
            >
              {hud.inVehicle ? <Megaphone className="h-5 w-5" /> : <Hand className="h-5 w-5" />}
            </button>
          </div>
        ) : (
          /* Desktop square right-edge utility buttons matching reference */
          <div className="mt-2 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={onResetCamera}
              title="Đặt lại góc nhìn"
              className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-sm border border-white/15 bg-[#0b0f17]/84 text-white hover:bg-[#1a2232]"
            >
              <Camera className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onHorn}
              title="Bấm còi"
              className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-sm border border-white/15 bg-[#0b0f17]/84 text-white hover:bg-[#1a2232]"
            >
              <Megaphone className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onOpenMissions}
              title="Điện thoại & Nhiệm vụ"
              className="pointer-events-auto relative flex h-10 w-10 items-center justify-center rounded-sm border border-white/15 bg-[#0b0f17]/84 text-white hover:bg-[#1a2232]"
            >
              <Smartphone className="h-5 w-5" />
              {hud.unreadMissions > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black">
                  {hud.unreadMissions}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onOpenWardrobe}
              title="Tủ đồ & Tài sản"
              className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-sm border border-white/15 bg-[#0b0f17]/84 text-white hover:bg-[#1a2232]"
            >
              <Backpack className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              title="Cài đặt đồ họa & âm thanh"
              className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-sm border border-white/15 bg-[#0b0f17]/84 text-white hover:bg-[#1a2232]"
            >
              <Settings className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>

      {/* TOP-CENTER TOAST */}
      {hud.toast && (
        <div className="absolute left-1/2 top-3 -translate-x-1/2">
          <div
            className={`rounded-sm border-t-2 px-4 py-1.5 text-center shadow-lg ${
              hud.toast.tone === 'gold'
                ? 'border-amber-400 bg-[#0b0f17]/92 text-amber-300'
                : hud.toast.tone === 'danger'
                ? 'border-rose-500 bg-[#1a0f12]/92 text-rose-300'
                : 'border-sky-400 bg-[#0b0f17]/92 text-sky-200'
            }`}
          >
            <div className="text-xs font-bold tracking-wide sm:text-sm">{hud.toast.title}</div>
            {hud.toast.subtitle && (
              <div className="mt-0.5 text-[11px] text-slate-200">{hud.toast.subtitle}</div>
            )}
          </div>
        </div>
      )}

      {/* NPC DIALOGUE */}
      {hud.npcDialogue && (
        <div className="pointer-events-auto absolute bottom-24 left-1/2 z-30 w-[min(92vw,440px)] -translate-x-1/2 rounded-sm border-t-2 border-amber-400 bg-[#0b0f17]/95 p-4 shadow-xl">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-amber-300">{hud.npcDialogue.name}</h3>
              <p className="text-[11px] text-slate-400">{hud.npcDialogue.role}</p>
            </div>
            <button
              type="button"
              onClick={onCloseDialogue}
              className="px-2 py-1 text-xs font-medium text-slate-400 hover:text-white"
            >
              Đóng
            </button>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-100">{hud.npcDialogue.text}</p>
          {hud.npcDialogue.missionId && (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => onAcceptMission(hud.npcDialogue!.missionId!)}
                className="rounded-sm bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                Nhận nhiệm vụ
              </button>
            </div>
          )}
        </div>
      )}

      {/* INTERACT PROMPT */}
      {hud.interactPrompt && !hud.npcDialogue && (
        <div className="absolute bottom-28 left-1/2 -translate-x-1/2 sm:bottom-6">
          <button
            type="button"
            onClick={onInteract}
            className="pointer-events-auto flex min-h-[40px] items-center gap-2 rounded-sm border border-amber-400/80 bg-[#0b0f17]/90 px-4 py-1.5 text-xs font-semibold text-white active:bg-amber-400 active:text-slate-950 sm:text-sm"
          >
            <span className="rounded-sm bg-amber-400 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-950">
              {hud.interactPrompt.key}
            </span>
            <span>{hud.interactPrompt.label}</span>
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* BOTTOM-LEFT: MOBILE (< / > or JOYSTICK) | DESKTOP (RADIO + CHAT)  */}
      {/* ================================================================= */}
      {isTouchUi ? (
        hud.inVehicle ? (
          <div className="pointer-events-auto absolute bottom-4 left-4 flex items-center gap-4">
            <button
              type="button"
              aria-label="Rẽ trái"
              onPointerDown={(e) => { e.stopPropagation(); touchInputRef.current.steerLeft = true; }}
              onPointerUp={(e) => { e.stopPropagation(); touchInputRef.current.steerLeft = false; }}
              onPointerCancel={() => { touchInputRef.current.steerLeft = false; }}
              onPointerLeave={() => { touchInputRef.current.steerLeft = false; }}
              className="flex h-16 w-16 touch-none items-center justify-center rounded-full border-2 border-white/40 bg-[#0b0f17]/55 text-white active:bg-white/30"
            >
              <ChevronLeft className="h-9 w-9 stroke-[2.5]" />
            </button>
            <button
              type="button"
              aria-label="Rẽ phải"
              onPointerDown={(e) => { e.stopPropagation(); touchInputRef.current.steerRight = true; }}
              onPointerUp={(e) => { e.stopPropagation(); touchInputRef.current.steerRight = false; }}
              onPointerCancel={() => { touchInputRef.current.steerRight = false; }}
              onPointerLeave={() => { touchInputRef.current.steerRight = false; }}
              className="flex h-16 w-16 touch-none items-center justify-center rounded-full border-2 border-white/40 bg-[#0b0f17]/55 text-white active:bg-white/30"
            >
              <ChevronRight className="h-9 w-9 stroke-[2.5]" />
            </button>
          </div>
        ) : (
          <div
            ref={joyBaseRef}
            onPointerDown={handleJoyDown}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyUp}
            onPointerCancel={handleJoyUp}
            className="pointer-events-auto absolute bottom-4 left-4 flex h-24 w-24 touch-none items-center justify-center rounded-full border-2 border-white/35 bg-[#0b0f17]/50 sm:h-28 sm:w-28"
          >
            <div className="h-2 w-2 rounded-full bg-white/30" />
            <div
              ref={joyKnobRef}
              className="absolute h-10 w-10 rounded-full border border-white/80 bg-white/70 shadow-md sm:h-12 sm:w-12"
            />
          </div>
        )
      ) : (
        /* Desktop bottom-left Radio + Chat widgets matching reference */
        <div className="absolute bottom-3.5 left-3.5 flex flex-col gap-2">
          {hud.chatMessages.length > 0 && (
            <div className="flex max-w-[260px] flex-col gap-0.5 rounded-sm bg-[#0b0f17]/78 px-2.5 py-1.5 text-[11px]">
              {hud.chatMessages.map((m) => (
                <div key={m.id} className="leading-snug">
                  <span className={m.tone === 'system' ? 'font-bold text-amber-300' : 'font-bold text-sky-300'}>
                    {m.author}:{' '}
                  </span>
                  <span className="text-slate-100">{m.text}</span>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onCycleRadio}
            className="pointer-events-auto flex w-[178px] items-center justify-between rounded-sm border border-white/15 bg-[#0b0f17]/86 px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#161e2e]"
          >
            <span className="flex items-center gap-2 truncate">
              <Radio className="h-4 w-4 text-slate-200" />
              <span>Radio: {hud.radioStation}</span>
            </span>
            <ChevronRight className="h-4 w-4 text-slate-300" />
          </button>

          {chatOpen ? (
            <form onSubmit={handleChatSubmit} className="pointer-events-auto flex items-center">
              <input
                ref={chatInputRef}
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                onBlur={() => { if (!chatText) setChatOpen(false); }}
                placeholder="/sunny /sunset /night /car /repair..."
                className="w-[248px] rounded-sm border border-amber-400/70 bg-[#0b0f17]/95 px-3 py-1.5 text-xs text-white placeholder-slate-400 outline-none"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setChatOpen(true);
                window.setTimeout(() => chatInputRef.current?.focus(), 20);
              }}
              className="pointer-events-auto flex w-[230px] items-center gap-2 rounded-sm border border-white/15 bg-[#0b0f17]/84 px-3 py-1.5 text-xs text-slate-300 hover:bg-[#161e2e]"
            >
              <MessageSquare className="h-4 w-4 text-white" />
              <span>Chat (Nhấn T để mở chat...)</span>
            </button>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* BOTTOM-RIGHT: MOBILE PEDALS & RUN | DESKTOP ANALOG SPEEDOMETER    */}
      {/* ================================================================= */}
      {isTouchUi ? (
        <div className="pointer-events-auto absolute bottom-4 right-3 flex items-end gap-2.5">
          {hud.inVehicle ? (
            <>
              {/* Horizontal ribbed Brake pedal matching reference */}
              <button
                type="button"
                aria-label="Phanh"
                onPointerDown={(e) => { e.stopPropagation(); touchInputRef.current.brake = true; }}
                onPointerUp={(e) => { e.stopPropagation(); touchInputRef.current.brake = false; }}
                onPointerCancel={() => { touchInputRef.current.brake = false; }}
                onPointerLeave={() => { touchInputRef.current.brake = false; }}
                className="flex h-14 w-16 touch-none flex-col items-center justify-center gap-1 rounded-xl border-2 border-white/65 bg-slate-200/80 shadow-lg active:bg-white"
              >
                <span className="h-1 w-10 rounded-full bg-[#1e2430]" />
                <span className="h-1 w-10 rounded-full bg-[#1e2430]" />
                <span className="h-1 w-10 rounded-full bg-[#1e2430]" />
              </button>
              {/* Tall vertical ribbed Gas pedal matching reference */}
              <button
                type="button"
                aria-label="Ga"
                onPointerDown={(e) => { e.stopPropagation(); touchInputRef.current.gas = true; }}
                onPointerUp={(e) => { e.stopPropagation(); touchInputRef.current.gas = false; }}
                onPointerCancel={() => { touchInputRef.current.gas = false; }}
                onPointerLeave={() => { touchInputRef.current.gas = false; }}
                className="flex h-24 w-14 touch-none items-center justify-center gap-1.5 rounded-xl border-2 border-white/70 bg-slate-200/85 shadow-lg active:bg-white"
              >
                <span className="h-16 w-1 rounded-full bg-[#1e2430]" />
                <span className="h-16 w-1 rounded-full bg-[#1e2430]" />
                <span className="h-16 w-1 rounded-full bg-[#1e2430]" />
              </button>
            </>
          ) : (
            <button
              type="button"
              aria-label="Nhảy"
              onPointerDown={(e) => { e.stopPropagation(); touchInputRef.current.jump = true; }}
              onPointerUp={(e) => { e.stopPropagation(); touchInputRef.current.jump = false; }}
              onPointerCancel={() => { touchInputRef.current.jump = false; }}
              onPointerLeave={() => { touchInputRef.current.jump = false; }}
              className="flex h-12 w-12 touch-none items-center justify-center rounded-full border-2 border-white/45 bg-[#0b0f17]/78 text-[11px] font-bold text-white active:bg-white/25"
            >
              Nhảy
            </button>
          )}

          {/* Bottom-right Sprint / Run circular button */}
          <button
            type="button"
            onClick={toggleSprintLock}
            aria-label="Chạy nhanh"
            className={`flex h-14 w-14 items-center justify-center rounded-full border-2 ${
              sprintLocked
                ? 'border-amber-300 bg-amber-400 text-slate-950'
                : 'border-white/40 bg-[#0b0f17]/78 text-white'
            }`}
          >
            <Footprints className="h-7 w-7" />
          </button>
        </div>
      ) : (
        <div className="absolute bottom-3.5 right-3.5">
          <SpeedometerDial speedKmh={hud.speedKmh} fuelPct={hud.vehicleFuel} />
        </div>
      )}
    </div>
  );
};
