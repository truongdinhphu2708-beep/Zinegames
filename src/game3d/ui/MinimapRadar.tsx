import React, { useEffect, useRef } from 'react';
import { DeliveryOrder, WorldLocationMarker } from '../types';
import { CITY_BOUND, ROAD_COORDS } from '../world/CityWorldBuilder';

export interface MinimapPose {
  x: number;
  z: number;
  yaw: number;
}

interface MinimapRadarProps {
  poseRef: React.MutableRefObject<MinimapPose>;
  markers: WorldLocationMarker[];
  activeOrder: DeliveryOrder | null;
}

export const MinimapRadar: React.FC<MinimapRadarProps> = ({
  poseRef,
  markers,
  activeOrder,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let raf = 0;
    let lastDraw = 0;

    const renderMap = (now: number) => {
      raf = requestAnimationFrame(renderMap);
      if (now - lastDraw < 60) return; // ~16fps crisp radar updates
      lastDraw = now;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const scale = w / (CITY_BOUND * 2.15);

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);

      // Roads
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = Math.max(3, 14 * scale);
      for (const r of ROAD_COORDS) {
        const px = cx + r * scale;
        const py = cy + r * scale;
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(w, py);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, h);
        ctx.stroke();
      }

      // Highlight Overpass & Tunnel
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = Math.max(4, 10 * scale);
      ctx.beginPath();
      ctx.moveTo(cx - 118 * scale, cy + 78 * scale);
      ctx.lineTo(cx + 118 * scale, cy + 78 * scale);
      ctx.stroke();

      // Gas & Garage icons
      for (const m of markers) {
        if (m.kind !== 'gas' && m.kind !== 'garage') continue;
        const mx = cx + m.x * scale;
        const my = cy + m.z * scale;
        ctx.fillStyle = m.kind === 'gas' ? '#ef4444' : '#38bdf8';
        ctx.fillRect(mx - 2.5, my - 2.5, 5, 5);
      }

      const pose = poseRef.current;
      const playerPx = cx + pose.x * scale;
      const playerPy = cy + pose.z * scale;

      // Active Delivery Objective Route + Beacon
      if (activeOrder && activeOrder.stage !== 'offered') {
        const tgt =
          activeOrder.stage === 'to_pickup'
            ? activeOrder.pickup
            : activeOrder.dropoffs[activeOrder.currentDropoffIndex];
        const tx = cx + tgt.x * scale;
        const ty = cy + tgt.z * scale;

        ctx.strokeStyle = activeOrder.stage === 'to_pickup' ? '#f59e0b' : '#22c55e';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(playerPx, playerPy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = activeOrder.stage === 'to_pickup' ? '#fbbf24' : '#4ade80';
        ctx.beginPath();
        ctx.arc(tx, ty, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Player heading arrow (note forward vector is (-sin(yaw), -cos(yaw)))
      ctx.save();
      ctx.translate(playerPx, playerPy);
      ctx.rotate(-pose.yaw);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(4.8, 5);
      ctx.lineTo(0, 2.6);
      ctx.lineTo(-4.8, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    raf = requestAnimationFrame(renderMap);
    return () => cancelAnimationFrame(raf);
  }, [poseRef, markers, activeOrder]);

  return (
    <div className="relative rounded-xl border border-slate-600/80 bg-[#0B1020]/90 p-1 shadow-lg">
      <canvas
        ref={canvasRef}
        width={114}
        height={114}
        className="block w-[84px] h-[84px] sm:w-[114px] sm:h-[114px] rounded-lg"
      />
      <div className="mt-0.5 flex items-center justify-between px-0.5 text-[8px] sm:text-[9px] font-semibold text-slate-300">
        <span className="text-red-400">■ Xăng</span>
        <span className="text-sky-400">■ Gara</span>
        <span className="text-emerald-400">● Đơn</span>
      </div>
    </div>
  );
};
