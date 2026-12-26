export type WeatherMode = 'clear' | 'cloudy' | 'rain';

export type DistrictId =
  | 'downtown'
  | 'mall'
  | 'park'
  | 'residential'
  | 'civic'
  | 'commercial'
  | 'service';

export interface WorldBoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export interface DistrictDef {
  id: DistrictId;
  name: string;
  subtitle: string;
  centerX: number;
  centerZ: number;
  radius: number;
  accentHex: string;
}

export interface LandmarkDef {
  id: string;
  name: string;
  category:
    | 'mall'
    | 'hospital'
    | 'police'
    | 'gas'
    | 'shop'
    | 'restaurant'
    | 'park'
    | 'wardrobe'
    | 'residential'
    | 'skyscraper';
  x: number;
  z: number;
  interactX: number;
  interactZ: number;
  interactLabel: string;
  color: string;
  district: DistrictId;
}

export interface OutfitDef {
  id: string;
  name: string;
  description: string;
  price: number;
  topColor: number;
  topHex: string;
  bottomColor: number;
  bottomHex: string;
  accentColor: number;
  shoeColor: number;
}

export interface PropertyAssetDef {
  id: string;
  name: string;
  type: 'apartment' | 'shop' | 'garage' | 'vehicle';
  description: string;
  price: number;
  incomePerCycle?: number;
  vehicleKind?: DrivableVehicleKind;
}

export type DrivableVehicleKind = 'sedan' | 'taxi' | 'motorbike' | 'truck' | 'bus' | 'police';

export type MissionType = 'story' | 'side' | 'delivery' | 'race' | 'explore';

export interface MissionWaypoint {
  x: number;
  z: number;
  label: string;
  radius?: number;
}

export interface MissionDef {
  id: string;
  title: string;
  type: MissionType;
  description: string;
  rewardCash: number;
  rewardXp: number;
  timeLimitSec?: number;
  requireVehicle?: boolean;
  waypoints: MissionWaypoint[];
}

export interface NpcProfile {
  id: string;
  name: string;
  role: string;
  preset:
    | 'bus_driver'
    | 'bus_assistant'
    | 'passenger_elder'
    | 'passenger_student'
    | 'ba_chu_quan'
    | 'co_ban_ve'
    | 'hanh_khach'
    | 'dad'
    | 'mom'
    | 'sister_an';
  dialogue: string[];
  missionId?: string;
}

export interface OpenWorldSettings {
  graphicsQuality: 'low' | 'medium' | 'high';
  volume: number;
  mouseSensitivity: number;
  daySpeedMultiplier: number; // 1 = ~12 min full day, 4 = fast cycle
  weatherLock: 'auto' | WeatherMode;
}

export interface OpenWorldSaveData {
  version: number;
  cash: number;
  xp: number;
  health: number;
  activeOutfitId: string;
  ownedOutfits: string[];
  ownedAssets: string[];
  completedMissions: string[];
  visitedLandmarks: string[];
  timeOfDayHours: number; // 0..24
  weather: WeatherMode;
  settings: OpenWorldSettings;
}

export interface MinimapBlip {
  x: number;
  z: number;
  kind: 'traffic' | 'police' | 'npc' | 'mission' | 'landmark' | 'vehicle';
  color: string;
  label?: string;
  flashing?: boolean;
}

export interface ActiveMissionState {
  missionId: string;
  title: string;
  type: MissionType;
  waypointIndex: number;
  totalWaypoints: number;
  waypointLabel: string;
  waypointX: number;
  waypointZ: number;
  distanceMeters: number;
  remainingSec: number | null;
}

export interface InteractPrompt {
  key: string;
  label: string;
  kind: 'vehicle' | 'npc' | 'gas' | 'wardrobe' | 'hospital' | 'mission' | 'shop';
}

export type RadioStation = 'OFF' | 'City FM' | 'Sunset Vibe' | 'Night Drive';

export interface ChatMessage {
  id: number;
  author: string;
  text: string;
  tone?: 'system' | 'player';
}

export interface OpenWorldHudSnapshot {
  health: number;
  maxHealth: number;
  armor: number;
  stamina: number;
  cash: number;
  xp: number;
  wantedStars: number; // 0..5
  wantedCooldownRatio: number; // 0..1
  timeOfDayHours: number;
  weather: WeatherMode;
  districtName: string;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  speedKmh: number;
  inVehicle: boolean;
  vehicleLabel: string;
  vehicleFuel: number; // 0..100
  radioStation: RadioStation;
  unreadMissions: number;
  chatMessages: ChatMessage[];
  activeMission: ActiveMissionState | null;
  interactPrompt: InteractPrompt | null;
  toast: { id: number; title: string; subtitle?: string; tone: 'gold' | 'info' | 'danger' } | null;
  npcDialogue: { name: string; role: string; text: string; missionId?: string } | null;
  blips: MinimapBlip[];
  bustedCount: number;
  completedCount: number;
  totalMissions: number;
  muted: boolean;
  isPaused: boolean;
}
