export type GraphicsQuality = 'low' | 'medium' | 'high';

export type TimeOfDay = 'morning' | 'noon' | 'afternoon' | 'evening' | 'night';

export type WeatherKind =
  | 'sunny'
  | 'cloudy'
  | 'light_rain'
  | 'heavy_rain'
  | 'fog';

export type DistrictId =
  | 'residential'
  | 'downtown'
  | 'commercial'
  | 'industrial'
  | 'suburbs'
  | 'night_street';

export type PlayerBikeId =
  | 'underbone_wave'
  | 'city_scooter'
  | 'electric_cargo'
  | 'sport_naked'
  | 'heavy_tourer';

export type TrimStyleId = 'standard' | 'led_neon' | 'tet_apricot' | 'racing_stripe';

export type PackageModelKind =
  | 'food_box'
  | 'delivery_bag'
  | 'crate'
  | 'gift_box'
  | 'drinks'
  | 'carton'
  | 'parcel'
  | 'grocery_bag';

export type OrderCategory =
  | 'food'
  | 'drinks'
  | 'grocery'
  | 'parcel'
  | 'fragile'
  | 'urgent'
  | 'multi_stop';

export type BuildingKind =
  | 'townhouse'
  | 'house'
  | 'apartment'
  | 'office'
  | 'mall'
  | 'supermarket'
  | 'restaurant'
  | 'cafe'
  | 'convenience'
  | 'gas_station'
  | 'garage'
  | 'warehouse';

export type NpcVehicleKind =
  | 'motorbike'
  | 'scooter'
  | 'sedan'
  | 'taxi'
  | 'bus'
  | 'truck'
  | 'delivery_van';

export type NpcRoleKind =
  | 'store_staff'
  | 'customer'
  | 'pedestrian'
  | 'traffic_police';

export type ShipperAnimState =
  | 'Idle'
  | 'Riding'
  | 'Accelerating'
  | 'Braking'
  | 'TurningLeft'
  | 'TurningRight'
  | 'GettingOff'
  | 'Walking'
  | 'PickingUpPackage'
  | 'DeliveringPackage';

export interface BikeSpec {
  id: PlayerBikeId;
  name: string;
  subtitle: string;
  priceVnd: number;
  style: 'underbone' | 'scooter' | 'electric' | 'sport' | 'tourer';
  topSpeedKmh: number;
  accelPower: number;
  brakePower: number;
  fuelTankLiters: number;
  cargoCapacity: number;
  handling: number;
  payoutBonusPct: number;
}

export interface PaintFinishSpec {
  id: string;
  name: string;
  hex: number;
  cssHex: string;
  priceVnd: number;
  metalness: number;
  roughness: number;
  clearcoat: number;
}

export interface DeliveryStopPoint {
  x: number;
  z: number;
  label: string;
  districtId: DistrictId;
  buildingKind: BuildingKind;
}

export interface DeliveryOrder {
  id: string;
  category: OrderCategory;
  categoryLabel: string;
  packageKind: PackageModelKind;
  pickup: DeliveryStopPoint;
  dropoffs: DeliveryStopPoint[];
  currentDropoffIndex: number;
  stage: 'offered' | 'to_pickup' | 'to_dropoff';
  payoutVnd: number;
  xpReward: number;
  tipMaxVnd: number;
  timeLimitSec: number;
  timeLeftSec: number;
  fragility: number; // 0 for normal, 100 starting integrity for fragile
  cargoIntegrity: number;
  expiresInOfferSec: number;
}

export interface SimProgressState {
  moneyVnd: number;
  xp: number;
  level: number;
  reputation: number; // 1.0 -> 5.0 stars
  ordersCompleted: number;
  totalDistanceKm: number;
  perfectDeliveries: number;
  bestScore: number;
  selectedBikeId: PlayerBikeId;
  ownedBikeIds: PlayerBikeId[];
  selectedPaintId: string;
  ownedPaintIds: string[];
  selectedTrimId: TrimStyleId;
  ownedTrimIds: TrimStyleId[];
  upgrades: {
    engine: number; // 1..5
    brakes: number; // 1..5
    fuelTank: number; // 1..5
    cargoBox: number; // 1..5
  };
  fuelPct: number; // 0..100
  bikeHealthPct: number; // 0..100
  unlockedAchievements: string[];
  settings: {
    graphicsQuality: GraphicsQuality;
    touchSensitivity: number; // 0.5..1.8
    cameraDistance: number; // 4.5..9.5
    cameraHeight: number; // 2.1..4.5
    showFps: boolean;
    autoHeadlight: boolean;
    timeMode: 'auto' | TimeOfDay;
    weatherMode: 'auto' | WeatherKind;
  };
}

export interface WorldLocationMarker {
  id: string;
  kind: 'shop' | 'customer' | 'gas' | 'garage';
  label: string;
  districtId: DistrictId;
  x: number;
  z: number;
  buildingKind: BuildingKind;
}
