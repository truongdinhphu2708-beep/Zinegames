import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Hand,
  Lightbulb,
  Volume2,
} from 'lucide-react';

export interface TouchInputState {
  steer: number; // -1 = turn left, +1 = turn right
  throttle: number; // 0..1
  brake: number; // 0..1
}

interface TouchControlsProps {
  inputRef: React.MutableRefObject<TouchInputState>;
  headlightOn: boolean;
  interactLabel: string | null;
  onToggleHeadlight: () => void;
  onHorn: () => void;
  onInteract: () => void;
  onResetCamera: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  inputRef,
  headlightOn,
  interactLabel,
  onToggleHeadlight,
  onHorn,
  onInteract,
  onResetCamera,
}) => {
  const [leftDown, setLeftDown] = useState(false);
  const [rightDown, setRightDown] = useState(false);
  const [throttleDown, setThrottleDown] = useState(false);
  const [brakeDown, setBrakeDown] = useState(false);

  // Refs prevent stale React closures during rapid multi-touch steering/pedals
  const leftRef = useRef(false);
  const rightRef = useRef(false);

  const syncSteer = () => {
    inputRef.current.steer = (rightRef.current ? 1 : 0) - (leftRef.current ? 1 : 0);
  };

  useEffect(() => {
    const resetAll = () => {
      leftRef.current = false;
      rightRef.current = false;
      setLeftDown(false);
      setRightDown(false);
      setThrottleDown(false);
      setBrakeDown(false);
      inputRef.current.steer = 0;
      inputRef.current.throttle = 0;
      inputRef.current.brake = 0;
    };
    window.addEventListener('blur', resetAll);
    return () => {
      window.removeEventListener('blur', resetAll);
      resetAll();
    };
  }, [inputRef]);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between px-2.5 pb-2.5 sm:px-6 sm:pb-4">
      {/* Left: Tactile Left / Right Steering Buttons */}
      <div className="pointer-events-auto flex items-end gap-2 sm:gap-3">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            leftRef.current = true;
            setLeftDown(true);
            syncSteer();
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            leftRef.current = false;
            setLeftDown(false);
            syncSteer();
          }}
          onPointerCancel={() => {
            leftRef.current = false;
            setLeftDown(false);
            syncSteer();
          }}
          aria-label="Rẽ Trái"
          className={`flex h-16 w-16 sm:h-20 sm:w-20 touch-none select-none flex-col items-center justify-center rounded-2xl border-2 shadow-xl transition-transform ${
            leftDown
              ? 'scale-95 border-amber-200 bg-amber-500 text-slate-950'
              : 'border-slate-500/85 bg-[#0B1020]/88 text-slate-100'
          }`}
        >
          <ChevronLeft className="h-7 w-7 sm:h-8 sm:w-8 stroke-[3]" />
          <span className="text-[9px] sm:text-[10px] font-black tracking-wide">TRÁI</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            rightRef.current = true;
            setRightDown(true);
            syncSteer();
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            rightRef.current = false;
            setRightDown(false);
            syncSteer();
          }}
          onPointerCancel={() => {
            rightRef.current = false;
            setRightDown(false);
            syncSteer();
          }}
          aria-label="Rẽ Phải"
          className={`flex h-16 w-16 sm:h-20 sm:w-20 touch-none select-none flex-col items-center justify-center rounded-2xl border-2 shadow-xl transition-transform ${
            rightDown
              ? 'scale-95 border-amber-200 bg-amber-500 text-slate-950'
              : 'border-slate-500/85 bg-[#0B1020]/88 text-slate-100'
          }`}
        >
          <ChevronRight className="h-7 w-7 sm:h-8 sm:w-8 stroke-[3]" />
          <span className="text-[9px] sm:text-[10px] font-black tracking-wide">PHẢI</span>
        </button>
      </div>

      {/* Right: Contextual Action Prompt + Utility Buttons + Brake / Throttle */}
      <div className="pointer-events-auto flex flex-col items-end gap-1.5 sm:gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2">
          {interactLabel && (
            <button
              type="button"
              onClick={onInteract}
              className="flex items-center gap-1.5 rounded-xl border-2 border-emerald-300 bg-emerald-600 px-3 py-1.5 sm:px-3.5 sm:py-2 text-[11px] sm:text-sm font-extrabold text-white shadow-lg active:scale-95"
            >
              <Hand className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="max-w-[150px] truncate sm:max-w-none">{interactLabel} (E)</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleHeadlight}
            title="Bật/Tắt Đèn (L)"
            className={`flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border text-xs font-bold shadow active:scale-95 ${
              headlightOn
                ? 'border-amber-300 bg-amber-500 text-slate-950'
                : 'border-slate-600 bg-slate-900/88 text-slate-300'
            }`}
          >
            <Lightbulb className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onHorn}
            title="Bấm Còi (H)"
            className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-slate-600 bg-slate-900/88 text-slate-200 shadow active:scale-95"
          >
            <Volume2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onResetCamera}
            title="Đặt lại Camera (C)"
            className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-slate-600 bg-slate-900/88 text-slate-200 shadow active:scale-95"
          >
            <Camera className="h-4 w-4" />
          </button>
        </div>

        {/* Brake & Throttle Pedals */}
        <div className="flex items-end gap-2 sm:gap-3">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              setBrakeDown(true);
              inputRef.current.brake = 1;
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              setBrakeDown(false);
              inputRef.current.brake = 0;
            }}
            onPointerCancel={() => {
              setBrakeDown(false);
              inputRef.current.brake = 0;
            }}
            className={`flex h-16 w-16 sm:h-20 sm:w-20 touch-none select-none flex-col items-center justify-center rounded-2xl border-2 text-[11px] sm:text-xs font-black shadow-xl transition-transform ${
              brakeDown
                ? 'scale-95 border-red-300 bg-red-600 text-white'
                : 'border-red-500/80 bg-[#0B1020]/88 text-red-300'
            }`}
          >
            <span>PHANH</span>
            <span className="text-[9px] sm:text-[10px] font-semibold opacity-75">Lùi / Dừng</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              setThrottleDown(true);
              inputRef.current.throttle = 1;
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              setThrottleDown(false);
              inputRef.current.throttle = 0;
            }}
            onPointerCancel={() => {
              setThrottleDown(false);
              inputRef.current.throttle = 0;
            }}
            className={`flex h-18 w-18 sm:h-22 sm:w-22 touch-none select-none flex-col items-center justify-center rounded-2xl border-2 text-xs sm:text-sm font-black shadow-xl transition-transform ${
              throttleDown
                ? 'scale-95 border-emerald-200 bg-emerald-500 text-slate-950'
                : 'border-emerald-400/90 bg-emerald-700/90 text-white'
            }`}
          >
            <span>GA</span>
            <span className="text-[9px] sm:text-[10px] font-semibold opacity-90">Tăng tốc</span>
          </button>
        </div>
      </div>
    </div>
  );
};
