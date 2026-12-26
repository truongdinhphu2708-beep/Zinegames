import React, { useEffect, useRef } from 'react';
import {
  ShipperPaintSpec,
  ShipperTrimId,
  ShipperVehicleSpec,
} from '../../data/tetShipperData';
import { drawPlayerShipperVehicle } from './shipperCanvasDraw';

interface VehiclePreviewCanvasProps {
  vehicle: ShipperVehicleSpec;
  paint: ShipperPaintSpec;
  trim: ShipperTrimId;
  cargoCount?: number;
  className?: string;
}

export const VehiclePreviewCanvas: React.FC<VehiclePreviewCanvasProps> = ({
  vehicle,
  paint,
  trim,
  cargoCount = 3,
  className = 'w-28 h-24',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const render = (now: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = 140 * dpr;
      const h = 112 * dpr;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      ctx.clearRect(0, 0, w, h);
      ctx.save();
      const bob = Math.sin(now * 0.005) * 1.5 * dpr;
      ctx.translate(w * 0.5, h * 0.8 + bob);
      drawPlayerShipperVehicle({
        ctx,
        s: 1.05 * dpr,
        now,
        vehicle,
        paint,
        trim,
        cargoCount,
        turboActive: false,
        shieldActive: false,
        magnetActive: false,
        weather: 'sunny',
      });
      ctx.restore();
      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(animId);
  }, [vehicle, paint, trim, cargoCount]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      aria-label={`Xem trước xe ${vehicle.name}`}
    />
  );
};
