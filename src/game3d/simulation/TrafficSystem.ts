import * as THREE from 'three';
import { buildNpcCharacter, NpcCharacterRig } from '../assets/characters/npc/NpcCharacterBuilders';
import { buildNpcVehicle, NpcVehicleRig } from '../assets/vehicles/traffic/NpcVehicleBuilders';
import { AssetManager } from '../assets/AssetManager';
import { GraphicsQuality, NpcVehicleKind } from '../types';
import { CITY_BOUND, CityWorldData, ROAD_COORDS } from '../world/CityWorldBuilder';

type HeadingDir = 0 | 1 | 2 | 3; // 0: North (-Z), 1: East (+X), 2: South (+Z), 3: West (-X)

interface TrafficAgent {
  kind: NpcVehicleKind;
  rig: NpcVehicleRig;
  x: number;
  z: number;
  dir: HeadingDir;
  visualYaw: number;
  speed: number;
  maxSpeed: number;
  roadCoord: number; // Current road X (if NS) or Z (if EW)
  turnCooldown: number;
}

interface PedestrianAgent {
  rig: NpcCharacterRig;
  baseX: number;
  baseZ: number;
  axis: 'x' | 'z';
  span: number;
  phase: number;
  speed: number;
}

const LANE_OFFSET = 3.4;
const DIR_VECTORS: Record<HeadingDir, { dx: number; dz: number; yaw: number }> = {
  0: { dx: 0, dz: -1, yaw: 0 }, // Facing -Z (North)
  1: { dx: 1, dz: 0, yaw: -Math.PI / 2 }, // Facing +X (East)
  2: { dx: 0, dz: 1, yaw: Math.PI }, // Facing +Z (South)
  3: { dx: -1, dz: 0, yaw: Math.PI / 2 }, // Facing -X (West)
};

const VEHICLE_KINDS: NpcVehicleKind[] = [
  'motorbike',
  'scooter',
  'sedan',
  'taxi',
  'bus',
  'truck',
  'delivery_van',
  'sedan',
  'motorbike',
];

function lerpAngle(current: number, target: number, t: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * t;
}

function getLaneCoord(dir: HeadingDir, roadCoord: number): number {
  if (dir === 0 || dir === 1) return roadCoord + LANE_OFFSET;
  return roadCoord - LANE_OFFSET;
}

export class TrafficSystem {
  public readonly root = new THREE.Group();
  private readonly vehicles: TrafficAgent[] = [];
  private readonly pedestrians: PedestrianAgent[] = [];
  private signalClock = 0;

  constructor(
    private readonly world: CityWorldData,
    private readonly assets: AssetManager,
    quality: GraphicsQuality
  ) {
    this.root.name = 'traffic_system';
    this.rebuildAgents(quality);
  }

  public setQuality(quality: GraphicsQuality): void {
    this.rebuildAgents(quality);
  }

  private rebuildAgents(quality: GraphicsQuality): void {
    while (this.root.children.length > 0) {
      this.root.remove(this.root.children[0]);
    }
    this.vehicles.length = 0;
    this.pedestrians.length = 0;

    const targetVehicles = quality === 'low' ? 14 : quality === 'medium' ? 24 : 34;
    const targetPeds = quality === 'low' ? 10 : quality === 'medium' ? 18 : 26;

    for (let i = 0; i < targetVehicles; i++) {
      const kind = VEHICLE_KINDS[i % VEHICLE_KINDS.length];
      const rig = buildNpcVehicle(kind, i, this.assets);
      const dir = (i % 4) as HeadingDir;
      const roadIdx = (i * 2 + Math.floor(i / 4)) % ROAD_COORDS.length;
      const roadCoord = ROAD_COORDS[roadIdx];
      let along = -140 + ((i * 53) % 280);

      let x = 0;
      let z = 0;
      if (dir === 0 || dir === 2) {
        x = getLaneCoord(dir, roadCoord);
        z = along;
      } else {
        x = along;
        z = getLaneCoord(dir, roadCoord);
      }

      // Avoid placing right at player initial spawn (0, 14) or intersecting another vehicle
      if (Math.hypot(x, z - 14) < 22) {
        along = along > 0 ? along - 38 : along + 38;
        if (dir === 0 || dir === 2) z = along;
        else x = along;
      }
      for (let k = 0; k < this.vehicles.length; k++) {
        const other = this.vehicles[k];
        if (Math.hypot(other.x - x, other.z - z) < 10) {
          if (dir === 0 || dir === 2) z = Math.max(-165, Math.min(165, z + 14));
          else x = Math.max(-165, Math.min(165, x + 14));
        }
      }

      const baseSpeed =
        kind === 'motorbike' || kind === 'scooter'
          ? 12.8
          : kind === 'bus' || kind === 'truck'
          ? 9.2
          : 11.4;
      const yaw = DIR_VECTORS[dir].yaw;

      rig.root.position.set(x, 0, z);
      rig.root.rotation.y = yaw;
      this.root.add(rig.root);

      this.vehicles.push({
        kind,
        rig,
        x,
        z,
        dir,
        visualYaw: yaw,
        speed: baseSpeed * 0.65,
        maxSpeed: baseSpeed,
        roadCoord,
        turnCooldown: 1.8,
      });
    }

    // Sidewalk pedestrians & traffic police
    const blockCoords = [-117, -39, 39, 117];
    for (let p = 0; p < targetPeds; p++) {
      const role = p % 7 === 0 ? 'traffic_police' : 'pedestrian';
      const rig = buildNpcCharacter(role, p, this.assets);
      const bx = blockCoords[p % blockCoords.length];
      const bz = blockCoords[Math.floor(p / blockCoords.length) % blockCoords.length];
      const axis = p % 2 === 0 ? 'x' : 'z';
      const baseX = role === 'traffic_police' ? (p % 2 === 0 ? -9.5 : 9.5) : bx + (axis === 'x' ? 0 : 30.2);
      const baseZ = role === 'traffic_police' ? (p % 2 === 0 ? 9.5 : -9.5) : bz + (axis === 'z' ? 0 : 30.2);

      rig.root.position.set(baseX, 0.14, baseZ);
      this.root.add(rig.root);

      this.pedestrians.push({
        rig,
        baseX,
        baseZ,
        axis,
        span: role === 'traffic_police' ? 0 : 12,
        phase: p * 1.1,
        speed: role === 'traffic_police' ? 0 : 1.15,
      });
    }
  }

  private getSignalState(
    offsetSec: number,
    isNorthSouth: boolean
  ): 'green' | 'amber' | 'red' {
    const cycle = (this.signalClock + offsetSec) % 24;
    if (isNorthSouth) {
      if (cycle < 10) return 'green';
      if (cycle < 12) return 'amber';
      return 'red';
    }
    if (cycle >= 12 && cycle < 22) return 'green';
    if (cycle >= 22) return 'amber';
    return 'red';
  }

  private isSpawnSpotSafe(x: number, z: number, skipIndex: number, playerX: number, playerZ: number): boolean {
    if (Math.hypot(x - playerX, z - playerZ) < 36) return false;
    for (let j = 0; j < this.vehicles.length; j++) {
      if (j === skipIndex) continue;
      const other = this.vehicles[j];
      if (Math.hypot(other.x - x, other.z - z) < 12) return false;
    }
    return true;
  }

  public update(dt: number, playerX: number, playerZ: number): number {
    this.signalClock += dt;
    let maxPassByProximity = 0;

    // 1. Update 3D Traffic Signal Lights
    for (const inter of this.world.intersections) {
      if (!inter.hasSignal || !inter.nsVisual || !inter.ewVisual) continue;
      const ns = this.getSignalState(inter.phaseOffsetSec, true);
      const ew = this.getSignalState(inter.phaseOffsetSec, false);

      inter.nsVisual.redMat.emissiveIntensity = ns === 'red' ? 2.0 : 0.05;
      inter.nsVisual.amberMat.emissiveIntensity = ns === 'amber' ? 2.0 : 0.05;
      inter.nsVisual.greenMat.emissiveIntensity = ns === 'green' ? 2.0 : 0.05;

      inter.ewVisual.redMat.emissiveIntensity = ew === 'red' ? 2.0 : 0.05;
      inter.ewVisual.amberMat.emissiveIntensity = ew === 'amber' ? 2.0 : 0.05;
      inter.ewVisual.greenMat.emissiveIntensity = ew === 'green' ? 2.0 : 0.05;
    }

    // 2. Update NPC Vehicles
    for (let i = 0; i < this.vehicles.length; i++) {
      const a = this.vehicles[i];
      a.turnCooldown = Math.max(0, a.turnCooldown - dt);
      const vDir = DIR_VECTORS[a.dir];
      const isNS = a.dir === 0 || a.dir === 2;
      let targetSpeed = a.maxSpeed;

      // Smoothly converge vehicle laterally onto its target right-hand lane
      const targetLane = getLaneCoord(a.dir, a.roadCoord);
      if (isNS) {
        a.x += (targetLane - a.x) * Math.min(1, dt * 6.5);
      } else {
        a.z += (targetLane - a.z) * Math.min(1, dt * 6.5);
      }

      // Check upcoming intersection traffic signal + cross-traffic yield
      for (const inter of this.world.intersections) {
        const distAlong = isNS
          ? (inter.z - a.z) * vDir.dz
          : (inter.x - a.x) * vDir.dx;
        const perpDist = isNS ? Math.abs(inter.x - a.x) : Math.abs(inter.z - a.z);
        if (perpDist >= 7.5) continue;

        if (inter.hasSignal && distAlong > 7.8 + a.rig.halfLength && distAlong < 17.5) {
          const st = this.getSignalState(inter.phaseOffsetSec, isNS);
          if (st === 'red' || st === 'amber') {
            targetSpeed = 0;
            break;
          }
        }

        // Slow down gently when approaching an intersection to allow smooth turning/yielding
        if (distAlong > 5 && distAlong < 14) {
          targetSpeed = Math.min(targetSpeed, 7.2);
          // Yield to perpendicular traffic already entering or crossing the intersection box
          for (let j = 0; j < this.vehicles.length; j++) {
            if (i === j) continue;
            const b = this.vehicles[j];
            const bIsNS = b.dir === 0 || b.dir === 2;
            if (bIsNS === isNS) continue;
            if (Math.hypot(b.x - inter.x, b.z - inter.z) < 10.5 && b.speed > 1.2) {
              targetSpeed = 0;
              break;
            }
          }
        }
        if (targetSpeed === 0) break;
      }

      // Check player ahead in same lane
      if (targetSpeed > 0) {
        const pdx = playerX - a.x;
        const pdz = playerZ - a.z;
        const pForward = pdx * vDir.dx + pdz * vDir.dz;
        const pSide = Math.abs(pdx * -vDir.dz + pdz * vDir.dx);
        if (pSide < a.rig.halfWidth + 1.0 && pForward > 0 && pForward < 10.5 + a.rig.halfLength) {
          targetSpeed = 0;
        }
      }

      // Check vehicle ahead in same lane
      if (targetSpeed > 0) {
        for (let j = 0; j < this.vehicles.length; j++) {
          if (i === j) continue;
          const b = this.vehicles[j];
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const forward = dx * vDir.dx + dz * vDir.dz;
          const side = Math.abs(dx * -vDir.dz + dz * vDir.dx);
          const safeGap = a.rig.halfLength + b.rig.halfLength + 4.4;
          if (side < Math.max(a.rig.halfWidth, b.rig.halfWidth) + 0.85 && forward > 0 && forward < safeGap + 5.5) {
            targetSpeed = Math.min(targetSpeed, forward < safeGap ? 0 : b.speed * 0.88);
          }
        }
      }

      const accel = targetSpeed < a.speed ? 14 : 6;
      a.speed += (targetSpeed - a.speed) * Math.min(1, dt * accel);
      if (a.speed < 0.05) a.speed = 0;

      a.x += vDir.dx * a.speed * dt;
      a.z += vDir.dz * a.speed * dt;

      // Smooth intersection turns (not on overpass ramp zone)
      if (a.turnCooldown <= 0 && a.speed > 3.2) {
        for (const inter of this.world.intersections) {
          if (Math.abs(a.x - inter.x) < 3.8 && Math.abs(a.z - inter.z) < 3.8) {
            if (Math.random() < 0.25 && !(inter.z === 78 && Math.abs(inter.x) <= 78)) {
              const turnRight = Math.random() < 0.5;
              const nextDir = ((a.dir + (turnRight ? 1 : 3)) % 4) as HeadingDir;
              a.dir = nextDir;
              a.roadCoord = nextDir === 0 || nextDir === 2 ? inter.x : inter.z;
              a.turnCooldown = 3.5;
            } else {
              a.turnCooldown = 2.0;
            }
            break;
          }
        }
      }

      // Safe boundary wrap (never spawn directly in front of player or inside another NPC)
      let wrapped = false;
      let nextX = a.x;
      let nextZ = a.z;
      if (a.x > CITY_BOUND - 4) {
        nextX = -CITY_BOUND + 6;
        wrapped = true;
      } else if (a.x < -CITY_BOUND + 4) {
        nextX = CITY_BOUND - 6;
        wrapped = true;
      }
      if (a.z > CITY_BOUND - 4) {
        nextZ = -CITY_BOUND + 6;
        wrapped = true;
      } else if (a.z < -CITY_BOUND + 4) {
        nextZ = CITY_BOUND - 6;
        wrapped = true;
      }
      if (wrapped) {
        if (this.isSpawnSpotSafe(nextX, nextZ, i, playerX, playerZ)) {
          a.x = nextX;
          a.z = nextZ;
        } else {
          // Hold patiently at boundary edge rather than popping into player view
          a.speed = 0;
        }
      }

      // Smooth heading visual yaw + wheel spin + brake lights
      a.visualYaw = lerpAngle(a.visualYaw, DIR_VECTORS[a.dir].yaw, Math.min(1, dt * 6.8));
      const prevY = a.rig.root.position.y;
      const surfY = this.world.getSurfaceHeightAt(a.x, a.z, prevY);
      a.rig.root.position.set(a.x, surfY, a.z);
      a.rig.root.rotation.y = a.visualYaw;
      a.rig.taillightMat.emissiveIntensity = targetSpeed < a.speed - 0.5 || targetSpeed === 0 ? 2.2 : 0.65;

      const spinDelta = (a.speed * dt) / 0.34;
      for (const w of a.rig.wheels) {
        w.rotation.x -= spinDelta;
      }

      // Check close pass-by of moving NPC motorbikes/scooters for spatial pass-by sound
      if ((a.kind === 'motorbike' || a.kind === 'scooter') && a.speed > 6.5) {
        const dPlayer = Math.hypot(a.x - playerX, a.z - playerZ);
        if (dPlayer < 9.5 && dPlayer > 1.8) {
          const prox = Math.max(0, Math.min(1, 1 - (dPlayer - 1.8) / 7.7));
          if (prox > maxPassByProximity) maxPassByProximity = prox;
        }
      }
    }

    // 3. Post-step NPC-to-NPC AABB overlap prevention
    for (let i = 0; i < this.vehicles.length; i++) {
      const a = this.vehicles[i];
      const aNS = a.dir === 0 || a.dir === 2;
      const aHx = aNS ? a.rig.halfWidth : a.rig.halfLength;
      const aHz = aNS ? a.rig.halfLength : a.rig.halfWidth;
      for (let j = i + 1; j < this.vehicles.length; j++) {
        const b = this.vehicles[j];
        if (Math.abs(a.rig.root.position.y - b.rig.root.position.y) > 1.5) continue;
        const bNS = b.dir === 0 || b.dir === 2;
        const bHx = bNS ? b.rig.halfWidth : b.rig.halfLength;
        const bHz = bNS ? b.rig.halfLength : b.rig.halfWidth;

        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const reqX = aHx + bHx + 0.35;
        const reqZ = aHz + bHz + 0.35;
        if (Math.abs(dx) < reqX && Math.abs(dz) < reqZ) {
          const penX = reqX - Math.abs(dx);
          const penZ = reqZ - Math.abs(dz);
          if (penX < penZ) {
            const sign = dx >= 0 ? 1 : -1;
            a.x -= sign * penX * 0.5;
            b.x += sign * penX * 0.5;
          } else {
            const sign = dz >= 0 ? 1 : -1;
            a.z -= sign * penZ * 0.5;
            b.z += sign * penZ * 0.5;
          }
          a.speed *= 0.5;
          b.speed *= 0.5;
          a.rig.root.position.x = a.x;
          a.rig.root.position.z = a.z;
          b.rig.root.position.x = b.x;
          b.rig.root.position.z = b.z;
        }
      }
    }

    // 4. Update Pedestrians & Traffic Police
    for (const p of this.pedestrians) {
      p.phase += dt * (p.speed > 0 ? 2.4 : 1.6);
      if (p.speed > 0 && p.span > 0) {
        const s = Math.sin(p.phase * 0.25);
        const dirSign = Math.cos(p.phase * 0.25) >= 0 ? 1 : -1;
        if (p.axis === 'x') {
          p.rig.root.position.x = p.baseX + s * p.span;
          p.rig.root.rotation.y = dirSign > 0 ? -Math.PI / 2 : Math.PI / 2;
        } else {
          p.rig.root.position.z = p.baseZ + s * p.span;
          p.rig.root.rotation.y = dirSign > 0 ? Math.PI : 0;
        }
        const swing = Math.sin(p.phase * 2.2) * 0.45;
        p.rig.leftLeg.rotation.x = swing;
        p.rig.rightLeg.rotation.x = -swing;
        p.rig.leftArm.rotation.x = -swing * 0.7;
        p.rig.rightArm.rotation.x = swing * 0.7;
      } else {
        p.rig.rightArm.rotation.x = -1.2 + Math.sin(p.phase * 1.8) * 0.4;
        p.rig.leftArm.rotation.z = 0.2;
      }
    }

    return maxPassByProximity;
  }

  public checkPlayerCollision(
    px: number,
    pz: number,
    py: number,
    playerRadius: number
  ): { hit: boolean; pushX: number; pushZ: number; relSpeed: number } {
    for (const v of this.vehicles) {
      if (Math.abs(v.rig.root.position.y - py) > 1.5) continue;
      const isNS = v.dir === 0 || v.dir === 2;
      const hx = (isNS ? v.rig.halfWidth : v.rig.halfLength) + playerRadius;
      const hz = (isNS ? v.rig.halfLength : v.rig.halfWidth) + playerRadius;
      const dx = px - v.x;
      const dz = pz - v.z;
      if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
        const penX = hx - Math.abs(dx);
        const penZ = hz - Math.abs(dz);
        if (penX < penZ) {
          return {
            hit: true,
            pushX: dx >= 0 ? penX : -penX,
            pushZ: 0,
            relSpeed: v.speed + 4,
          };
        }
        return {
          hit: true,
          pushX: 0,
          pushZ: dz >= 0 ? penZ : -penZ,
          relSpeed: v.speed + 4,
        };
      }
    }
    return { hit: false, pushX: 0, pushZ: 0, relSpeed: 0 };
  }
}
