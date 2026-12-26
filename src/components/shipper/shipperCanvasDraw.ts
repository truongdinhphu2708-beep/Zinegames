import {
  ShipperPaintSpec,
  ShipperTrimId,
  ShipperVehicleSpec,
  ShipperWeather,
  ShipperZoneConfig,
} from '../../data/tetShipperData';

export interface DrawVehicleOptions {
  ctx: CanvasRenderingContext2D;
  s: number;
  now: number;
  vehicle: ShipperVehicleSpec;
  paint: ShipperPaintSpec;
  trim: ShipperTrimId;
  cargoCount: number;
  turboActive: boolean;
  shieldActive: boolean;
  magnetActive: boolean;
  weather: ShipperWeather;
  leafPattern?: CanvasPattern | null;
  lixiPattern?: CanvasPattern | null;
}

export function drawPlayerShipperVehicle({
  ctx,
  s,
  now,
  vehicle,
  paint,
  trim,
  cargoCount,
  turboActive,
  shieldActive,
  magnetActive,
  weather,
  leafPattern,
  lixiPattern,
}: DrawVehicleOptions): void {
  const bodyStyle = vehicle.bodyStyle;

  // Night / Fog Headlight Beam (rendered behind/forward into the road)
  if (weather === 'night' || weather === 'fog') {
    const beamLen = weather === 'night' ? 165 * s : 115 * s;
    const beamSpread = weather === 'night' ? 68 * s : 50 * s;
    const beamGrad = ctx.createLinearGradient(0, -32 * s, 0, -32 * s - beamLen);
    beamGrad.addColorStop(
      0,
      weather === 'night' ? 'rgba(254, 240, 138, 0.42)' : 'rgba(254, 249, 195, 0.24)'
    );
    beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(-7 * s, -32 * s);
    ctx.lineTo(-beamSpread, -32 * s - beamLen);
    ctx.lineTo(beamSpread, -32 * s - beamLen);
    ctx.lineTo(7 * s, -32 * s);
    ctx.closePath();
    ctx.fill();
  }

  // Magnet Field Pulse
  if (magnetActive) {
    const pulse = 0.75 + Math.sin(now * 0.01) * 0.25;
    ctx.strokeStyle = `rgba(251, 146, 60, ${0.55 * pulse})`;
    ctx.lineWidth = 2.4 * s;
    ctx.setLineDash([6 * s, 5 * s]);
    ctx.beginPath();
    ctx.ellipse(0, -24 * s, (37 + pulse * 4) * s, (45 + pulse * 4) * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Turbo Aura
  if (turboActive) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.ellipse(0, -24 * s, 32 * s, 40 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Protective Shield Dome
  if (shieldActive) {
    const shimmer = 0.55 + Math.sin(now * 0.008) * 0.2;
    ctx.fillStyle = `rgba(34, 211, 238, ${0.14 * shimmer})`;
    ctx.strokeStyle = `rgba(103, 232, 249, ${0.88 * shimmer})`;
    ctx.lineWidth = 2.8 * s;
    ctx.beginPath();
    ctx.ellipse(0, -30 * s, 36 * s, 44 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(
    0,
    8 * s,
    (bodyStyle === 'truck' || bodyStyle === 'tricycle' ? 32 : 25) * s,
    9 * s,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  const treadShift = ((now * 0.04) % 6) * s;

  if (bodyStyle === 'truck') {
    // Kei Truck: twin rear tires
    [-19, 19].forEach((wx) => {
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect((wx - 5.5) * s, -6 * s, 11 * s, 16 * s, 3 * s);
      ctx.fill();
    });

    // Truck cab + cargo deck
    const bodyGrad = ctx.createLinearGradient(-27 * s, -48 * s, 27 * s, -4 * s);
    bodyGrad.addColorStop(0, paint.primary);
    bodyGrad.addColorStop(0.6, paint.secondary);
    bodyGrad.addColorStop(1, paint.dark);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(-27 * s, -48 * s, 54 * s, 42 * s, 6 * s);
    ctx.fill();
    ctx.strokeStyle = paint.accent;
    ctx.lineWidth = 2.2 * s;
    ctx.stroke();

    // Truck rear open cargo box
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.roundRect(-23 * s, -54 * s, 46 * s, 26 * s, 4 * s);
    ctx.fill();
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 1.8 * s;
    ctx.stroke();

    // Cab roof + window
    ctx.fillStyle = paint.primary;
    ctx.beginPath();
    ctx.roundRect(-19 * s, -68 * s, 38 * s, 16 * s, 5 * s);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-14 * s, -64 * s, 28 * s, 8 * s);

    // Taillights
    ctx.fillStyle = '#FB7185';
    ctx.fillRect(-24 * s, -12 * s, 10 * s, 5 * s);
    ctx.fillRect(14 * s, -12 * s, 10 * s, 5 * s);
  } else if (bodyStyle === 'tricycle') {
    // Xe Ba Gác: two side rear tires + wide cargo bed
    [-21, 21].forEach((wx) => {
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect((wx - 4.5) * s, -6 * s, 9 * s, 16 * s, 3 * s);
      ctx.fill();
    });

    // Metal chassis
    ctx.fillStyle = paint.dark;
    ctx.fillRect(-22 * s, -14 * s, 44 * s, 10 * s);

    // Wide Wooden / Painted Tet Cargo Bed
    const bedGrad = ctx.createLinearGradient(-24 * s, -44 * s, 24 * s, -12 * s);
    bedGrad.addColorStop(0, paint.primary);
    bedGrad.addColorStop(1, paint.secondary);
    ctx.fillStyle = bedGrad;
    ctx.beginPath();
    ctx.roundRect(-24 * s, -44 * s, 48 * s, 30 * s, 4 * s);
    ctx.fill();
    ctx.strokeStyle = paint.accent;
    ctx.lineWidth = 2 * s;
    ctx.stroke();

    // Side rails
    ctx.fillStyle = '#78350F';
    ctx.fillRect(-24 * s, -44 * s, 4 * s, 30 * s);
    ctx.fillRect(20 * s, -44 * s, 4 * s, 30 * s);

    // Taillights
    ctx.fillStyle = '#FB7185';
    ctx.fillRect(-19 * s, -13 * s, 8 * s, 4 * s);
    ctx.fillRect(11 * s, -13 * s, 8 * s, 4 * s);
  } else {
    // Scooter / Vespa / Sport Moto share clean rear-perspective motorcycle silhouette with distinctive bodywork
    const tireW = bodyStyle === 'sport' ? 20 : 17;
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect((-tireW * 0.5) * s, -7 * s, tireW * s, 19 * s, 5 * s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.moveTo((-tireW * 0.36) * s, -4 * s + treadShift);
    ctx.lineTo((tireW * 0.36) * s, -4 * s + treadShift);
    ctx.stroke();

    // Twin chrome exhausts for sport moto
    if (bodyStyle === 'sport') {
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(-19 * s, -10 * s, 4.5 * s, 12 * s);
      ctx.fillRect(14.5 * s, -10 * s, 4.5 * s, 12 * s);
    }

    const bikeGrad = ctx.createLinearGradient(-17 * s, -28 * s, 17 * s, -2 * s);
    bikeGrad.addColorStop(0, paint.primary);
    bikeGrad.addColorStop(0.5, paint.secondary);
    bikeGrad.addColorStop(1, paint.dark);
    ctx.fillStyle = bikeGrad;

    if (bodyStyle === 'vespa') {
      // Curvy flared Vespa fender
      ctx.beginPath();
      ctx.ellipse(0, -15 * s, 20 * s, 15 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = paint.accent;
      ctx.lineWidth = 2 * s;
      ctx.stroke();
    } else if (bodyStyle === 'sport') {
      // Angular sharp sport tail fairing
      ctx.beginPath();
      ctx.moveTo(-18 * s, -6 * s);
      ctx.lineTo(-14 * s, -30 * s);
      ctx.lineTo(14 * s, -30 * s);
      ctx.lineTo(18 * s, -6 * s);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = paint.accent;
      ctx.lineWidth = 2 * s;
      ctx.stroke();
    } else {
      // Classic Red Shipper Scooter
      ctx.beginPath();
      ctx.roundRect(-17 * s, -28 * s, 34 * s, 26 * s, 8 * s);
      ctx.fill();
      ctx.strokeStyle = paint.accent;
      ctx.lineWidth = 2 * s;
      ctx.stroke();
    }

    // Rear glowing brake light
    ctx.fillStyle = '#FB7185';
    ctx.fillRect(-7 * s, -9 * s, 14 * s, 4 * s);

    // Thermal Delivery Box with straps
    const boxW = bodyStyle === 'vespa' ? 30 : 32;
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.roundRect((-boxW * 0.5) * s, -49 * s, boxW * s, 23 * s, 4 * s);
    ctx.fill();
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 1.6 * s;
    ctx.stroke();
    ctx.fillStyle = '#78350F';
    ctx.fillRect(-10 * s, -49 * s, 3 * s, 23 * s);
    ctx.fillRect(7 * s, -49 * s, 3 * s, 23 * s);
  }

  // Visible Cargo Packages stacked on top (scales with actual cargoCount!)
  const visibleCargo = Math.min(6, Math.max(0, cargoCount));
  if (visibleCargo > 0 || bodyStyle === 'scooter') {
    const basePackY = bodyStyle === 'tricycle' ? -46 : bodyStyle === 'truck' ? -56 : -55;
    if (visibleCargo >= 1 || bodyStyle === 'scooter') {
      ctx.fillStyle = leafPattern ?? '#16A34A';
      ctx.fillRect(-11 * s, basePackY * s, 11 * s, 8 * s);
    }
    if (visibleCargo >= 2 || bodyStyle === 'scooter') {
      ctx.fillStyle = lixiPattern ?? '#EF4444';
      ctx.fillRect(2 * s, (basePackY - 1) * s, 9 * s, 9 * s);
    }
    if (visibleCargo >= 3) {
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(-5 * s, (basePackY - 5) * s, 5 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    if (visibleCargo >= 4) {
      ctx.fillStyle = '#15803D';
      ctx.fillRect(1 * s, (basePackY - 8) * s, 10 * s, 7 * s);
    }
    if (visibleCargo >= 5) {
      ctx.fillStyle = '#FB7185';
      ctx.fillRect(-13 * s, (basePackY - 7) * s, 8 * s, 7 * s);
    }
  }

  // Rider Jacket & Glossy Helmet (rendered on non-cab vehicles, or peeking behind cab)
  if (bodyStyle !== 'truck') {
    const riderYOffset = bodyStyle === 'tricycle' ? 3 : 0;
    ctx.fillStyle = paint.dark;
    ctx.beginPath();
    ctx.ellipse(0, (-50 + riderYOffset) * s, 14 * s, 10 * s, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    const helmGrad = ctx.createRadialGradient(
      -3 * s,
      (-67 + riderYOffset) * s,
      2 * s,
      0,
      (-64 + riderYOffset) * s,
      12 * s
    );
    helmGrad.addColorStop(0, '#FEF08A');
    helmGrad.addColorStop(1, '#EAB308');
    ctx.fillStyle = helmGrad;
    ctx.beginPath();
    ctx.arc(0, (-64 + riderYOffset) * s, 11 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = paint.secondary;
    ctx.fillRect(-11 * s, (-64 + riderYOffset) * s, 22 * s, 3.5 * s);
  }

  // Tet Vehicle Accessories / Trim
  if (trim === 'lantern') {
    [-19, 19].forEach((lx) => {
      const sway = Math.sin(now * 0.008 + lx) * 1.5 * s;
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(lx * s + sway, -38 * s, 4.8 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.2 * s;
      ctx.stroke();
    });
  } else if (trim === 'apricot') {
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(13 * s, -44 * s);
    ctx.lineTo(22 * s, -58 * s);
    ctx.stroke();
    [
      [20, -56],
      [23, -51],
      [16, -54],
    ].forEach(([fx, fy]) => {
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(fx * s, fy * s, 3.4 * s, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (trim === 'lion_flag') {
    const wave = Math.sin(now * 0.014) * 3 * s;
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(-16 * s, -44 * s);
    ctx.lineTo(-18 * s, -68 * s);
    ctx.stroke();
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(-18 * s, -68 * s);
    ctx.lineTo(-33 * s + wave, -63 * s);
    ctx.lineTo(-18 * s, -57 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(-23 * s + wave * 0.4, -63 * s, 2.2 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawSidewalkZoneProp(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  scale: number,
  side: number,
  zone: ShipperZoneConfig
): void {
  const s = scale;
  if (zone.propStyle === 'houses') {
    // Tet house facade + peach blossom tree
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(sx - 16 * s, sy - 34 * s, 32 * s, 34 * s);
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(sx - 19 * s, sy - 34 * s);
    ctx.lineTo(sx, sy - 46 * s);
    ctx.lineTo(sx + 19 * s, sy - 34 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#78350F';
    ctx.fillRect(sx - 5 * s, sy - 16 * s, 10 * s, 16 * s);
    // Blossom tree beside house
    const tx = sx - side * 14 * s;
    ctx.fillStyle = '#451A03';
    ctx.fillRect(tx - 2 * s, sy - 20 * s, 4 * s, 20 * s);
    ctx.fillStyle = zone.blossomColor;
    ctx.beginPath();
    ctx.arc(tx, sy - 22 * s, 9 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (zone.propStyle === 'towers') {
    // Tall city lantern light + golden Mai blossom cluster
    ctx.fillStyle = '#334155';
    ctx.fillRect(sx - 2 * s, sy - 42 * s, 4 * s, 42 * s);
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(sx - side * 7 * s, sy - 41 * s, 4.5 * s, 0, Math.PI * 2);
    ctx.fill();
    // Mai tree
    const tx = sx + side * 6 * s;
    ctx.fillStyle = '#451A03';
    ctx.fillRect(tx - 2.5 * s, sy - 24 * s, 5 * s, 24 * s);
    ctx.fillStyle = zone.blossomColor;
    ctx.beginPath();
    ctx.arc(tx, sy - 27 * s, 12 * s, 0, Math.PI * 2);
    ctx.arc(tx - 6 * s, sy - 21 * s, 7 * s, 0, Math.PI * 2);
    ctx.arc(tx + 6 * s, sy - 21 * s, 7 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (zone.propStyle === 'market') {
    // Festive Tet Market Stall + red lanterns
    ctx.fillStyle = '#78350F';
    ctx.fillRect(sx - 18 * s, sy - 22 * s, 36 * s, 22 * s);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(sx - 20 * s, sy - 30 * s, 40 * s, 9 * s);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(sx - 12 * s, sy - 30 * s, 8 * s, 9 * s);
    ctx.fillRect(sx + 4 * s, sy - 30 * s, 8 * s, 9 * s);
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(sx - side * 12 * s, sy - 16 * s, 4.8 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (zone.propStyle === 'orchard') {
    // Lush suburban Mai / Quất trees + bamboo fence
    ctx.fillStyle = '#92400E';
    ctx.fillRect(sx - 18 * s, sy - 10 * s, 36 * s, 3 * s);
    ctx.fillStyle = '#451A03';
    ctx.fillRect(sx - 2.5 * s, sy - 28 * s, 5 * s, 28 * s);
    ctx.fillStyle = zone.blossomColor;
    ctx.beginPath();
    ctx.arc(sx, sy - 30 * s, 14 * s, 0, Math.PI * 2);
    ctx.arc(sx - 8 * s, sy - 23 * s, 9 * s, 0, Math.PI * 2);
    ctx.arc(sx + 8 * s, sy - 23 * s, 9 * s, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Industrial warehouse block & hazard pole
    ctx.fillStyle = '#334155';
    ctx.fillRect(sx - 18 * s, sy - 32 * s, 36 * s, 32 * s);
    ctx.fillStyle = '#475569';
    ctx.fillRect(sx - 20 * s, sy - 36 * s, 40 * s, 6 * s);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(sx - side * 13 * s, sy - 14 * s, 5 * s, 14 * s);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(sx - side * 13 * s, sy - 10 * s, 5 * s, 4 * s);
  }
}
