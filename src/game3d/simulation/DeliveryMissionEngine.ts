import * as THREE from 'three';
import { AssetManager, disposeHierarchy } from '../assets/AssetManager';
import { buildNpcCharacter, NpcCharacterRig } from '../assets/characters/npc/NpcCharacterBuilders';
import { buildPackageModel } from '../assets/packages/PackagePropBuilders';
import {
  DeliveryOrder,
  DeliveryStopPoint,
  OrderCategory,
  PackageModelKind,
  WorldLocationMarker,
} from '../types';
import { CityWorldData } from '../world/CityWorldBuilder';

const ORDER_RECIPES: {
  category: OrderCategory;
  categoryLabel: string;
  pkg: PackageModelKind;
  basePayVnd: number;
  baseXp: number;
  fragile: boolean;
  multiStop: boolean;
  urgent: boolean;
}[] = [
  {
    category: 'food',
    categoryLabel: 'Bánh Chưng & Dưa Hấu Tết',
    pkg: 'food_box',
    basePayVnd: 58000,
    baseXp: 56,
    fragile: false,
    multiStop: false,
    urgent: false,
  },
  {
    category: 'drinks',
    categoryLabel: 'Trà Sữa & Mứt Tết',
    pkg: 'drinks',
    basePayVnd: 46000,
    baseXp: 46,
    fragile: true,
    multiStop: false,
    urgent: false,
  },
  {
    category: 'grocery',
    categoryLabel: 'Đi Chợ Hoa & Thực Phẩm Tết',
    pkg: 'grocery_bag',
    basePayVnd: 64000,
    baseXp: 60,
    fragile: false,
    multiStop: false,
    urgent: false,
  },
  {
    category: 'parcel',
    categoryLabel: 'Thiệp & Lì Xì Giao Nhanh',
    pkg: 'parcel',
    basePayVnd: 55000,
    baseXp: 52,
    fragile: false,
    multiStop: false,
    urgent: false,
  },
  {
    category: 'fragile',
    categoryLabel: 'Chậu Hoa Mai Vàng Mini',
    pkg: 'crate',
    basePayVnd: 92000,
    baseXp: 82,
    fragile: true,
    multiStop: false,
    urgent: false,
  },
  {
    category: 'urgent',
    categoryLabel: 'Giỏ Quà Tết Sum Vầy (VIP)',
    pkg: 'gift_box',
    basePayVnd: 105000,
    baseXp: 95,
    fragile: false,
    multiStop: false,
    urgent: true,
  },
  {
    category: 'multi_stop',
    categoryLabel: 'Đơn Ghép Quà Tết Đa Điểm',
    pkg: 'carton',
    basePayVnd: 138000,
    baseXp: 125,
    fragile: false,
    multiStop: true,
    urgent: false,
  },
];

export class DeliveryMissionVisuals {
  public readonly root = new THREE.Group();
  private readonly ringMesh: THREE.Mesh;
  private readonly beamMesh: THREE.Mesh;
  private readonly chevrons: THREE.Mesh[] = [];
  private staffNpc: NpcCharacterRig | null = null;
  private customerNpc: NpcCharacterRig | null = null;
  private waitPackage: THREE.Group | null = null;
  private activeTargetKey = '';
  private animTime = 0;

  constructor(private readonly assets: AssetManager) {
    this.root.name = 'delivery_mission_visuals';

    const ringGeo = new THREE.RingGeometry(2.1, 2.75, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    this.ringMesh = new THREE.Mesh(ringGeo, ringMat);

    const beamGeo = new THREE.CylinderGeometry(1.1, 1.5, 9, 16, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.beamMesh = new THREE.Mesh(beamGeo, beamMat);
    this.beamMesh.position.y = 4.5;

    this.ringMesh.visible = false;
    this.beamMesh.visible = false;
    this.root.add(this.ringMesh, this.beamMesh);

    // 10 floating GPS direction chevrons pointing along the path to destination
    const chevGeo = new THREE.ConeGeometry(0.45, 0.9, 4);
    chevGeo.rotateX(Math.PI / 2);
    const chevMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
    });
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(chevGeo, chevMat);
      m.visible = false;
      this.chevrons.push(m);
      this.root.add(m);
    }
  }

  public syncOrderVisuals(
    order: DeliveryOrder | null,
    playerX: number,
    playerZ: number,
    dt: number
  ): void {
    this.animTime += dt;

    if (!order || order.stage === 'offered') {
      this.ringMesh.visible = false;
      this.beamMesh.visible = false;
      if (this.staffNpc) this.staffNpc.root.visible = false;
      if (this.customerNpc) this.customerNpc.root.visible = false;
      if (this.waitPackage) this.waitPackage.visible = false;
      for (const c of this.chevrons) c.visible = false;
      this.activeTargetKey = '';
      return;
    }

    const isPickup = order.stage === 'to_pickup';
    const target = isPickup
      ? order.pickup
      : order.dropoffs[order.currentDropoffIndex];

    const key = `${order.id}_${order.stage}_${order.currentDropoffIndex}`;
    if (key !== this.activeTargetKey) {
      this.activeTargetKey = key;
      const color = isPickup ? 0xf59e0b : 0x22c55e;
      (this.ringMesh.material as THREE.MeshBasicMaterial).color.setHex(color);
      (this.beamMesh.material as THREE.MeshBasicMaterial).color.setHex(color);

      if (this.waitPackage) {
        this.root.remove(this.waitPackage);
        disposeHierarchy(this.waitPackage);
        this.waitPackage = null;
      }

      if (isPickup) {
        if (!this.staffNpc) {
          this.staffNpc = buildNpcCharacter('store_staff', 2, this.assets);
          this.root.add(this.staffNpc.root);
        }
        this.staffNpc.root.visible = true;
        this.staffNpc.root.position.set(target.x + 1.8, 0.14, target.z);
        this.staffNpc.root.lookAt(playerX, 0.14, playerZ);
        if (this.customerNpc) this.customerNpc.root.visible = false;

        this.waitPackage = buildPackageModel(order.packageKind, this.assets, 1.15);
        this.waitPackage.position.set(target.x + 1.2, 0.14, target.z);
        this.root.add(this.waitPackage);
      } else {
        if (!this.customerNpc) {
          this.customerNpc = buildNpcCharacter('customer', 5, this.assets);
          this.root.add(this.customerNpc.root);
        }
        this.customerNpc.root.visible = true;
        this.customerNpc.root.position.set(target.x + 1.8, 0.14, target.z);
        this.customerNpc.root.lookAt(playerX, 0.14, playerZ);
        if (this.staffNpc) this.staffNpc.root.visible = false;
      }
    }

    this.ringMesh.visible = true;
    this.beamMesh.visible = true;
    const pulse = 1 + Math.sin(this.animTime * 4) * 0.08;
    this.ringMesh.position.set(target.x, 0.12, target.z);
    this.ringMesh.scale.setScalar(pulse);
    this.beamMesh.position.set(target.x, 4.5, target.z);

    // Waiting NPC gentle waving animation
    const activeNpc = isPickup ? this.staffNpc : this.customerNpc;
    if (activeNpc) {
      activeNpc.rightArm.rotation.x = -2.3 + Math.sin(this.animTime * 5) * 0.35;
      activeNpc.root.lookAt(playerX, 0.14, playerZ);
    }

    // Position GPS route chevrons smoothly between player and destination
    const dx = target.x - playerX;
    const dz = target.z - playerZ;
    const dist = Math.hypot(dx, dz);
    const dirX = dist > 0.1 ? dx / dist : 0;
    const dirZ = dist > 0.1 ? dz / dist : -1;
    const yaw = Math.atan2(dirX, dirZ);

    for (let i = 0; i < this.chevrons.length; i++) {
      const m = this.chevrons[i];
      const stepDist = 6 + i * 7 + ((this.animTime * 9) % 7);
      if (stepDist >= dist - 3.5) {
        m.visible = false;
      } else {
        m.visible = true;
        m.position.set(playerX + dirX * stepDist, 0.65, playerZ + dirZ * stepDist);
        m.rotation.set(0, yaw, 0);
      }
    }
  }
}

export function generateDeliveryOrder(
  world: CityWorldData,
  playerLevel: number,
  maxCargoSlots: number,
  playerX: number,
  playerZ: number
): DeliveryOrder {
  const shops = world.markers.filter((m) => m.kind === 'shop');
  const customers = world.markers.filter(
    (m) => m.kind === 'customer' || m.kind === 'shop'
  );

  // Pick recipe compatible with player's cargo capacity
  const eligible = ORDER_RECIPES.filter(
    (r) => !r.multiStop || maxCargoSlots >= 3
  );
  const recipe = eligible[Math.floor(Math.random() * eligible.length)];

  // Pick a pickup reasonably close (30m..180m)
  const sortedShops = [...shops].sort(
    (a, b) =>
      Math.hypot(a.x - playerX, a.z - playerZ) -
      Math.hypot(b.x - playerX, b.z - playerZ)
  );
  const shopPool = sortedShops.slice(0, Math.min(8, sortedShops.length));
  const pickupMarker: WorldLocationMarker =
    shopPool[Math.floor(Math.random() * shopPool.length)] ?? shops[0];

  const pickup: DeliveryStopPoint = {
    x: pickupMarker.x,
    z: pickupMarker.z,
    label: pickupMarker.label,
    districtId: pickupMarker.districtId,
    buildingKind: pickupMarker.buildingKind,
  };

  const dropoffs: DeliveryStopPoint[] = [];
  const stopCount = recipe.multiStop ? 2 : 1;
  let refX = pickup.x;
  let refZ = pickup.z;

  for (let s = 0; s < stopCount; s++) {
    const candidates = customers.filter(
      (c) =>
        Math.hypot(c.x - refX, c.z - refZ) > 55 &&
        !dropoffs.some((d) => d.label === c.label) &&
        c.label !== pickup.label
    );
    const chosen =
      candidates[Math.floor(Math.random() * candidates.length)] ??
      customers[Math.floor(Math.random() * customers.length)];
    dropoffs.push({
      x: chosen.x,
      z: chosen.z,
      label: chosen.label,
      districtId: chosen.districtId,
      buildingKind: chosen.buildingKind,
    });
    refX = chosen.x;
    refZ = chosen.z;
  }

  let routeDist = Math.hypot(pickup.x - playerX, pickup.z - playerZ);
  let prev = pickup;
  for (const d of dropoffs) {
    routeDist += Math.hypot(d.x - prev.x, d.z - prev.z);
    prev = d;
  }

  const distFactor = Math.max(1, routeDist / 140);
  const levelBonus = 1 + (playerLevel - 1) * 0.08;
  const payoutVnd = Math.round((recipe.basePayVnd * distFactor * levelBonus) / 1000) * 1000;
  const timeLimitSec = Math.round(
    (recipe.urgent ? 55 : 85) + routeDist / (recipe.urgent ? 7.5 : 5.4)
  );

  return {
    id: `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    category: recipe.category,
    categoryLabel: recipe.categoryLabel,
    packageKind: recipe.pkg,
    pickup,
    dropoffs,
    currentDropoffIndex: 0,
    stage: 'offered',
    payoutVnd,
    xpReward: Math.round(recipe.baseXp * distFactor),
    tipMaxVnd: Math.round(payoutVnd * 0.25),
    timeLimitSec,
    timeLeftSec: timeLimitSec,
    fragility: recipe.fragile ? 100 : 0,
    cargoIntegrity: 100,
    expiresInOfferSec: 22,
  };
}
