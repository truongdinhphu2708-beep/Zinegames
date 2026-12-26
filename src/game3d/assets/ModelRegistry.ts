import * as THREE from 'three';
import { PAINT_CATALOG } from '../storage/simStorage';
import { PlayerBikeId, ShipperAnimState } from '../types';
import { AssetManager, disposeHierarchy } from './AssetManager';
import { buildCityBuilding } from './buildings/CityBuildingBuilders';
import { buildNpcCharacter } from './characters/npc/NpcCharacterBuilders';
import {
  buildShipperCharacterRig,
  ShipperRigController,
} from './characters/player/ShipperCharacterRig';
import {
  buildTetBlossomPot,
  buildTetMarketStall,
  buildTetWelcomeArch,
} from './environment/EnvironmentPropBuilders';
import { buildPackageModel } from './packages/PackagePropBuilders';
import {
  buildPlayerMotorcycle,
  PlayerMotorcycleRig,
} from './vehicles/player/PlayerMotorcycleBuilder';
import { buildNpcVehicle } from './vehicles/traffic/NpcVehicleBuilders';

export type ModelCategory =
  | 'vehicles'
  | 'characters'
  | 'traffic'
  | 'buildings'
  | 'props';

export interface ModelBuiltInstance {
  root: THREE.Group;
  shipperCtrl?: ShipperRigController;
  bikeCtrl?: PlayerMotorcycleRig;
  dispose: () => void;
}

export interface ModelAssetDefinition {
  id: string;
  name: string;
  category: ModelCategory;
  glbFilename: string;
  description: string;
  parts: string[];
  materials: string[];
  animations: ShipperAnimState[] | string[];
  colliderSize: [number, number, number];
  defaultCamDist: number;
  build: (assets: AssetManager, isSoftwareGl: boolean) => ModelBuiltInstance;
}

export interface ModelAuditResult {
  meshCount: number;
  triangleCount: number;
  dimensions: [number, number, number];
  materialCount: number;
  materialNames: string[];
  textureCount: number;
}

export function auditObject3D(root: THREE.Object3D): ModelAuditResult {
  let meshCount = 0;
  let triangleCount = 0;
  const matSet = new Set<THREE.Material>();
  const texSet = new Set<THREE.Texture>();

  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    meshCount++;
    const geo = mesh.geometry;
    if (geo.index) {
      triangleCount += Math.floor(geo.index.count / 3);
    } else if (geo.attributes.position) {
      triangleCount += Math.floor(geo.attributes.position.count / 3);
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m) continue;
      matSet.add(m);
      const std = m as THREE.MeshStandardMaterial;
      if (std.map) texSet.add(std.map);
      if (std.normalMap) texSet.add(std.normalMap);
      if (std.roughnessMap) texSet.add(std.roughnessMap);
      if (std.aoMap) texSet.add(std.aoMap);
      if (std.emissiveMap) texSet.add(std.emissiveMap);
    }
  });

  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);

  const materialNames = Array.from(matSet).map((m, idx) => {
    const type = m.type.replace('Material', '');
    return m.name ? `${m.name} (${type})` : `${type} #${idx + 1}`;
  });

  return {
    meshCount,
    triangleCount,
    dimensions: [
      Number(size.x.toFixed(2)),
      Number(size.y.toFixed(2)),
      Number(size.z.toFixed(2)),
    ],
    materialCount: matSet.size,
    materialNames,
    textureCount: texSet.size,
  };
}

const BIKE_PARTS = [
  'Khung sườn ống thép + bảo vệ động cơ',
  'Thân vỏ bo góc Extrude & mặt nạ trước',
  'Bánh trước lốp gai & mâm 6 chấu + phanh đĩa',
  'Bánh sau, hộp số CVT & giảm xóc lò xo xoắn',
  'Tay lái mạ crôm, bao tay & cùm công tắc',
  'Gương chiếu hậu giọt nước tráng gương',
  'Đèn pha thấu kính quang học & vòng DRL',
  'Đèn hậu LED & chắn bùn gắn biển số',
  'Yên da công thái học vân da',
  'Chân chống nghiêng 2 chân có khớp gập',
  'Ống xả vuốt đuôi Lathe + tấm chắn nhiệt',
  'Cụm đồng hồ kép tốc độ & tua máy dưới kính',
  'Thùng giao hàng đúc bo cạnh + nắp mở bản lề',
];

const BIKE_MATERIALS = [
  'Sơn Clearcoat ô tô (MeshPhysicalMaterial)',
  'Crôm đánh bóng (Metalness 0.96 + Brushed Normal)',
  'Nhựa nhám hạt sần (Plastic Pebble Normal + AO)',
  'Cao su lốp gai (Tire Tread Albedo + Normal)',
  'Da yên vân hạt (Leather Grain Normal)',
  'Kính quang học & gương phản chiếu',
];

function makeBikeRegistryEntry(
  id: PlayerBikeId,
  bikeId: PlayerBikeId,
  name: string,
  glbFilename: string,
  paintIdx: number,
  description: string
): ModelAssetDefinition {
  return {
    id,
    name,
    category: 'vehicles',
    glbFilename,
    description,
    parts: BIKE_PARTS,
    materials: BIKE_MATERIALS,
    animations: ['Quay bánh độc lập', 'Xoay tay lái', 'Nghiêng thân xe', 'Đóng/mở thùng hàng', 'Gập chân chống'],
    colliderSize: [0.88, 1.32, 2.15],
    defaultCamDist: 3.1,
    build: (assets, isSoftwareGl) => {
      const rig = buildPlayerMotorcycle(
        bikeId,
        PAINT_CATALOG[paintIdx] ?? PAINT_CATALOG[0],
        'tet_apricot',
        assets,
        isSoftwareGl
      );
      rig.setKickstandDown(true, 1);
      return {
        root: rig.root,
        bikeCtrl: rig,
        dispose: () => disposeHierarchy(rig.root),
      };
    },
  };
}

export const MODEL_REGISTRY: ModelAssetDefinition[] = [
  makeBikeRegistryEntry(
    'city_scooter',
    'city_scooter',
    'Scooter Alpha (Xe Tay Ga Giao Hàng)',
    'models/vehicles/scooter_alpha.glb',
    0,
    'Xe tay ga giao hàng chuẩn đô thị với sàn để chân rộng, thân vỏ vuốt cong và thùng hàng lớn phía sau.'
  ),
  makeBikeRegistryEntry(
    'underbone_wave',
    'underbone_wave',
    'Wave Cargo 125 (Xe Số Bền Bỉ)',
    'models/vehicles/underbone_wave_125.glb',
    1,
    'Xe số giao hàng hẹp gọn luồn lách tốt, gắp ống, ống xả mạ crôm và thùng hàng cách nhiệt.'
  ),
  makeBikeRegistryEntry(
    'sport_naked',
    'sport_naked',
    'Naked Fighter 300 (Mô Tô Thể Thao)',
    'models/vehicles/sport_naked_300.glb',
    2,
    'Mô tô naked dáng thể thao với bình xăng điêu khắc Lathe, ống xả kép và khung thép lộ.'
  ),
  makeBikeRegistryEntry(
    'electric_cargo',
    'electric_cargo',
    'VinVolt E-Cargo (Xe Điện Giao Hàng)',
    'models/vehicles/electric_cargo_ev.glb',
    3,
    'Xe máy điện giao hàng không ống xả, mô-tơ hub bánh sau và đèn LED xanh băng.'
  ),
  makeBikeRegistryEntry(
    'heavy_tourer',
    'heavy_tourer',
    'Vua Đường Trường 650 (Touring)',
    'models/vehicles/heavy_tourer_650.glb',
    4,
    'Mô tô đường trường công suất lớn có kính chắn gió, thùng hàng kép và bình xăng rộng.'
  ),
  {
    id: 'shipper_character',
    name: 'Nhân Vật Shipper 3D (Skeletal Rig)',
    category: 'characters',
    glbFilename: 'models/characters/shipper_rig.glb',
    description:
      'Nhân vật Shipper 3D đầy đủ giải phẫu: đầu điêu khắc xương hàm/mũi/tai, mũ bảo hiểm Shoei kính trong suốt, áo polo có cổ & nẹp nút, balo dây đeo, quần tây nếp vải và giày đế cao su.',
    parts: [
      'Đầu Lathe jawline + khuôn mặt texture mắt/mày/miệng + mũi + 2 tai',
      'Mũ bảo hiểm full-face + khe thông gió cằm + chốt kính + dây quai + kính visor',
      'Áo polo cổ bẻ + nẹp cúc áo + balo giữ nhiệt có dây đai & khóa ngực',
      'Quần dài nếp vải weave + giày thể thao 2 tông đế cao su',
      'Khớp vai, khuỷu tay, bàn tay (handPackageSlot), hông, gối & cổ chân',
    ],
    materials: [
      'Da nhân vật (Matte Skin + Face Albedo)',
      'Vỏ mũ sơn bóng Clearcoat + kính Polycarbonate trong suốt',
      'Vải polo & quần (Fabric Weave Normal + Soft AO)',
      'Đế giày & dây đeo (Plastic Pebble Normal)',
    ],
    animations: [
      'Idle',
      'Riding',
      'Accelerating',
      'Braking',
      'TurningLeft',
      'TurningRight',
      'GettingOff',
      'Walking',
      'PickingUpPackage',
      'DeliveringPackage',
    ] as ShipperAnimState[],
    colliderSize: [0.65, 1.75, 0.55],
    defaultCamDist: 2.6,
    build: (assets) => {
      const ctrl = buildShipperCharacterRig(assets);
      ctrl.setState('Idle', 0);
      return {
        root: ctrl.root,
        shipperCtrl: ctrl,
        dispose: () => {
          ctrl.dispose();
          disposeHierarchy(ctrl.root);
        },
      };
    },
  },
  {
    id: 'npc_pedestrian_aodai',
    name: 'Người Dân Phố Tết (Áo Dài & Nón Lá)',
    category: 'characters',
    glbFilename: 'models/characters/npc_aodai_tet.glb',
    description:
      'Người đi bộ dịp Tết Việt Nam mặc Áo Dài truyền thống tà xẻ, quần lụa, đầu điêu khắc khuôn mặt và nón lá Lathe.',
    parts: ['Thân Áo Dài Lathe', 'Tà trước/sau mềm', 'Đầu & khuôn mặt chi tiết', 'Nón Lá chóp cong', 'Tay & chân khớp xoay'],
    materials: ['Lụa Áo Dài (Fabric Weave Normal)', 'Lá cọ Nón Lá', 'Da khuôn mặt'],
    animations: ['Chu kỳ bước đi tự nhiên'],
    colliderSize: [0.6, 1.72, 0.5],
    defaultCamDist: 2.5,
    build: (assets) => {
      const npc = buildNpcCharacter('pedestrian', 0, assets);
      return { root: npc.root, dispose: () => disposeHierarchy(npc.root) };
    },
  },
  {
    id: 'npc_sedan',
    name: 'Ô Tô Sedan Fastback (Traffic)',
    category: 'traffic',
    glbFilename: 'models/traffic/sedan_fastback.glb',
    description:
      'Ô tô con 4 chỗ thân vỏ Extrude khí động học, hốc bánh, kính chắn gió nghiêng, lưới tản nhiệt crôm, gương chiếu hậu và mâm đúc.',
    parts: ['Thân xe Extrude + kính vát', 'Lưới tản nhiệt crôm + cản chia gió', '2 gương chiếu hậu', '4 bánh xe hốc tròn + phanh'],
    materials: ['Sơn Clearcoat ô tô', 'Kính tối màu bóng', 'Lốp cao su có vân'],
    animations: ['4 bánh quay đồng bộ'],
    colliderSize: [1.95, 1.48, 4.35],
    defaultCamDist: 5.5,
    build: (assets) => {
      const v = buildNpcVehicle('sedan', 0, assets);
      return { root: v.root, dispose: () => disposeHierarchy(v.root) };
    },
  },
  {
    id: 'npc_bus',
    name: 'Xe Buýt Thành Phố (City Transit Bus)',
    category: 'traffic',
    glbFilename: 'models/traffic/city_bus.glb',
    description:
      'Xe buýt đô thị đầu kính bo cong, bảng LED lộ trình tuyến trước, cụm điều hòa nóc, tay gương mở rộng và hàng cửa sổ hành khách.',
    parts: ['Thân xe buýt đầu cong Extrude', 'Bảng LED tuyến sáng', '2 tay gương vươn dài', 'Cụm điều hòa nóc & 4 bánh cỡ lớn'],
    materials: ['Sơn đô thị xanh-trắng', 'Kính hành khách phản chiếu', 'Lốp tải vân sâu'],
    animations: ['4 bánh quay đồng bộ'],
    colliderSize: [2.5, 3.15, 9.2],
    defaultCamDist: 10.5,
    build: (assets) => {
      const v = buildNpcVehicle('bus', 0, assets);
      return { root: v.root, dispose: () => disposeHierarchy(v.root) };
    },
  },
  {
    id: 'npc_truck',
    name: 'Xe Tải Thùng Kín (Freight Box Truck)',
    category: 'traffic',
    glbFilename: 'models/traffic/freight_box_truck.glb',
    description:
      'Xe tải thùng chở hàng đầu kéo vát khí động học, lưới tản nhiệt crôm dọc, bình dầu bên hông, chắn gió nóc và thùng nhôm viền bo.',
    parts: ['Cabin đầu vát + cản + lưới crôm', 'Thùng hàng nhôm bo viền', 'Bình nhiên liệu & bậc lên xuống', '4 bánh xe tải lớn'],
    materials: ['Nhôm xước thùng hàng', 'Crôm lưới tản nhiệt', 'Sơn cabin Clearcoat'],
    animations: ['4 bánh quay đồng bộ'],
    colliderSize: [2.42, 3.1, 7.6],
    defaultCamDist: 9.2,
    build: (assets) => {
      const v = buildNpcVehicle('truck', 0, assets);
      return { root: v.root, dispose: () => disposeHierarchy(v.root) };
    },
  },
  {
    id: 'npc_motorbike',
    name: 'Xe Máy Giao Thông & Người Lái',
    category: 'traffic',
    glbFilename: 'models/traffic/traffic_scooter_rider.glb',
    description:
      'Xe tay ga giao thông cùng người lái đội mũ bảo hiểm, tư thế ngồi tự nhiên.',
    parts: ['Thân xe tay ga bo cong', 'Bánh trước/sau & gương', 'Người lái đội mũ bảo hiểm'],
    materials: ['Sơn Clearcoat', 'Nhựa nhám', 'Lốp cao su'],
    animations: ['Bánh quay'],
    colliderSize: [0.85, 1.5, 2.0],
    defaultCamDist: 3.0,
    build: (assets) => {
      const v = buildNpcVehicle('motorbike', 1, assets);
      return { root: v.root, dispose: () => disposeHierarchy(v.root) };
    },
  },
  {
    id: 'bld_townhouse',
    name: 'Nhà Phố Việt Nam (Cửa Cuốn & Chuồng Cọp)',
    category: 'buildings',
    glbFilename: 'models/buildings/vn_townhouse.glb',
    description:
      'Nhà ống thương mại Việt Nam: bậc thềm dắt xe, cửa cuốn thép, mái hiên thanh chống, ban công sắt, chuồng cọp tầng 2, cục nóng điều hòa có quạt, cờ Tổ quốc và đèn lồng Tết.',
    parts: ['Khối nhà vữa vàng + bậc thềm dắt xe', 'Cửa cuốn & cửa kính 2 cánh', 'Mái hiên bạt + giằng thép', 'Ban công & chuồng cọp sắt', 'Điều hòa + mái tôn + cờ VN + lồng đèn'],
    materials: ['Tường vữa + AO', 'Cửa cuốn kim loại xước', 'Vải bạt dệt', 'Kính phản chiếu'],
    animations: [],
    colliderSize: [8.2, 13.8, 10],
    defaultCamDist: 17,
    build: (assets) => {
      const b = buildCityBuilding(
        { kind: 'townhouse', x: 0, z: 0, rotY: 0, label: 'TẠP HÓA TẾT', variant: 1 },
        assets,
        4
      );
      b.group.position.set(0, 0, 0);
      return { root: b.group, dispose: () => disposeHierarchy(b.group) };
    },
  },
  {
    id: 'bld_apartment_modern',
    name: 'Chung Cư Góc Ban Công Trắng Xám',
    category: 'buildings',
    glbFilename: 'models/buildings/apartment_corner_balcony.glb',
    description:
      'Chung cư đô thị hiện đại góc khuyết với cột trụ góc đứng, lõi kính cầu thang trung tâm, ban công ôm góc và mái che sảnh.',
    parts: ['Khối tháp 5 tầng', 'Trụ góc đứng & giếng kính', '8 ban công ôm góc + lan can', 'Mái sảnh & bậc thềm'],
    materials: ['Tường bê tông + AO', 'Kính phản chiếu Clearcoat', 'Viền kim loại tối'],
    animations: [],
    colliderSize: [16, 24.5, 12],
    defaultCamDist: 28,
    build: (assets) => {
      const b = buildCityBuilding(
        { kind: 'apartment', x: 0, z: 0, rotY: 0, label: 'CHUNG CƯ AN BÌNH', variant: 0 },
        assets,
        4
      );
      b.group.position.set(0, 0, 0);
      return { root: b.group, dispose: () => disposeHierarchy(b.group) };
    },
  },
  {
    id: 'bld_apartment_brick',
    name: 'Tòa Gạch Đỏ + Thang Thoát Hiểm & Giàn Giáo',
    category: 'buildings',
    glbFilename: 'models/buildings/brick_fireescape_corner.glb',
    description:
      'Tòa nhà góc tường gạch đỏ có phào cửa trắng, cầu thang thoát hiểm thép trắng zic-zac bên hông và mái che giàn giáo ống thép trên vỉa hè.',
    parts: ['Tháp gạch đỏ Normal + AO', 'Phào cửa sổ trắng', 'Thang thoát hiểm thép ngoài trời', 'Giàn giáo ống thép mái xanh vỉa hè'],
    materials: ['Gạch đỏ (Brick Normal + AO)', 'Thép ống mạ kẽm', 'Sơn trắng kiến trúc'],
    animations: [],
    colliderSize: [17.4, 24.5, 14.5],
    defaultCamDist: 29,
    build: (assets) => {
      const b = buildCityBuilding(
        { kind: 'apartment', x: 0, z: 0, rotY: 0, label: 'GÓC PHỐ CỔ', variant: 1 },
        assets,
        4
      );
      b.group.position.set(0, 0, 0);
      return { root: b.group, dispose: () => disposeHierarchy(b.group) };
    },
  },
  {
    id: 'bld_convenience',
    name: 'Cửa Hàng Tiện Lợi 24H (7-Eleven Style)',
    category: 'buildings',
    glbFilename: 'models/buildings/convenience_24h.glb',
    description:
      'Cửa hàng 24h mái dốc mansard, đèn pha chiếu biển 3 sọc cam-xanh-đỏ, kệ hàng sáng đèn sau mặt kính, cửa cuốn & ram dốc giao hàng bên hông, trụ chống va vàng.',
    parts: ['Thân gạch & mái Mansard + đèn pha', 'Dải biển 3 sọc phát sáng', 'Kệ hàng nội thất + đố nhôm', 'Ram dốc giao hàng + tay vịn + trụ vàng'],
    materials: ['Gạch Normal + AO', 'Biển LED Emissive', 'Nhôm xước'],
    animations: [],
    colliderSize: [14.2, 7.2, 11.2],
    defaultCamDist: 17,
    build: (assets) => {
      const b = buildCityBuilding(
        { kind: 'convenience', x: 0, z: 0, rotY: 0, label: '24H MINI MART' },
        assets,
        4
      );
      b.group.position.set(0, 0, 0);
      return { root: b.group, dispose: () => disposeHierarchy(b.group) };
    },
  },
  {
    id: 'bld_gas_station',
    name: 'Trạm Xăng Dầu Đô Thị 24/7',
    category: 'buildings',
    glbFilename: 'models/buildings/gas_station.glb',
    description:
      'Trạm xăng mái vát xanh-trắng viền LED vàng, tấm đèn trần phát sáng, 2 trụ cột vòm kèm bình chữa cháy, 2 trụ bơm có màn hình & vòi cao su, gờ giảm tốc và trụ cứu hỏa đỏ.',
    parts: ['Mái vát 2 tầng + viền LED + đèn trần', '2 trụ vòm xanh + bình PCCC', 'Đảo bơm + 2 máy bơm vòi xăng', 'Gờ giảm tốc + trụ cứu hỏa + nhà điều hành'],
    materials: ['Mái trắng bóng nhẹ', 'Dải xanh dương Emissive', 'Kính trạm mini'],
    animations: [],
    colliderSize: [16, 6.6, 12.6],
    defaultCamDist: 19,
    build: (assets) => {
      const b = buildCityBuilding(
        { kind: 'gas_station', x: 0, z: 0, rotY: 0, label: 'PETRO TẾT 24/7' },
        assets,
        4
      );
      b.group.position.set(0, 0, 0);
      return { root: b.group, dispose: () => disposeHierarchy(b.group) };
    },
  },
  {
    id: 'tet_welcome_arch',
    name: 'Cổng Chào Tết ("CHÚC MỪNG NĂM MỚI")',
    category: 'props',
    glbFilename: 'models/props/tet_welcome_arch.glb',
    description:
      'Cổng chào đại lộ ngày Tết với 2 trụ cột đỏ đế vàng, quả cầu đèn lồng đỉnh và băng rôn phát sáng.',
    parts: ['2 trụ cột đỏ đế vàng', 'Xà ngang chữ Tết 2 mặt', 'Đỉnh hoa văn vàng'],
    materials: ['Sơn đỏ lễ hội', 'Vàng đồng kim loại', 'Băng rôn Emissive'],
    animations: [],
    colliderSize: [16.6, 6.8, 1.4],
    defaultCamDist: 18,
    build: (assets) => {
      const g = buildTetWelcomeArch(assets);
      return { root: g, dispose: () => disposeHierarchy(g) };
    },
  },
  {
    id: 'tet_market_stall',
    name: 'Sạp Hàng Tết (Bánh Chưng & Dưa Hấu)',
    category: 'props',
    glbFilename: 'models/props/tet_market_stall.glb',
    description:
      'Quầy gỗ mái bạt đỏ bày bán bánh chưng lá dong buộc lạt vàng và dưa hấu Tết dán tem đỏ.',
    parts: ['Bàn gỗ & khăn trải đỏ', 'Khung cột & mái bạt nghiêng', 'Chồng bánh chưng + 3 quả dưa hấu'],
    materials: ['Gỗ tự nhiên', 'Vải đỏ', 'Lá dong xanh'],
    animations: [],
    colliderSize: [4.2, 2.9, 1.8],
    defaultCamDist: 5.0,
    build: (assets) => {
      const g = buildTetMarketStall(assets);
      return { root: g, dispose: () => disposeHierarchy(g) };
    },
  },
  {
    id: 'tet_blossom_pot',
    name: 'Chậu Mai Vàng Ngày Tết',
    category: 'props',
    glbFilename: 'models/props/tet_mai_pot.glb',
    description:
      'Chậu gốm đỏ trồng cây Mai Vàng 3 tán hoa rực rỡ trang trí trước cửa nhà phố.',
    parts: ['Chậu gốm đỏ', 'Thân gỗ nâu', '3 cụm hoa mai vàng rực'],
    materials: ['Gốm đỏ bán bóng', 'Gỗ nâu', 'Cánh hoa phát sáng nhẹ'],
    animations: [],
    colliderSize: [1.1, 2.3, 1.1],
    defaultCamDist: 3.2,
    build: (assets) => {
      const g = buildTetBlossomPot('mai', assets);
      return { root: g, dispose: () => disposeHierarchy(g) };
    },
  },
  {
    id: 'pkg_gift_box',
    name: 'Hộp Quà Tết Nơ Vàng (Package Prop)',
    category: 'props',
    glbFilename: 'models/props/package_gift_box.glb',
    description:
      'Kiện hàng hộp quà Tết buộc ruy băng vàng kim loại và nơ bướm 3D.',
    parts: ['Thân hộp & nắp hộp đỏ', 'Dải ruy băng chéo vàng đồng', 'Nơ TorusKnot 3D'],
    materials: ['Giấy mỹ thuật đỏ', 'Ruy băng vàng kim loại'],
    animations: [],
    colliderSize: [0.42, 0.42, 0.42],
    defaultCamDist: 1.15,
    build: (assets) => {
      const g = buildPackageModel('gift_box', assets, 1);
      return { root: g, dispose: () => disposeHierarchy(g) };
    },
  },
];
