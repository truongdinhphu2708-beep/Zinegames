export type ChapterId =
  | 'chapter1_morning'
  | 'chapter2_bus'
  | 'chapter3_reunion'
  | 'chapter4_stranger'
  | 'ending';

export type EndingType = 'good' | 'bad_door' | 'bad_dark' | 'secret' | 'early_peace' | null;

export type QualityLevel = 'low' | 'medium' | 'high' | 'ultra';

export type LightingPhase =
  | 'morning'
  | 'afternoon'
  | 'dusk'
  | 'evening'
  | 'midnight'
  | 'dawn';

export interface StoryFlags {
  // Legacy / Prologue Chapter 1 flags (kept for compatibility)
  bedMade: boolean;
  roomCleaned: boolean;
  collectedGift: boolean;
  collectedLixi: boolean;
  collectedCoat: boolean;
  suitcasePacked: boolean;
  ticketChecked: boolean;

  // Act 1 (Hồi 1): Chuyến xe cuối năm & Đầu ngõ
  vehicleChoice: 'bus' | 'taxi';
  vehicleDispatched: boolean;
  phonePickedUp: boolean;
  talkedDriver: boolean;
  luggageLoaded: boolean;
  firedBusFireworks: boolean;
  boardedBus: boolean;
  talkedPassenger1: boolean;
  talkedPassenger2: boolean;
  seatChosen: boolean;
  busStandingDuringRide: boolean;
  busSightseeSecret: boolean;
  phoneGlitchOccurred: boolean;
  busArrived: boolean;
  disembarkedBus: boolean;
  sawAlleyStranger: boolean;
  alleyStrangerVanished: boolean;
  clue1Collected: boolean;
  tvVideoId: 'wE7HcSra8Dg' | 'TG9QbbBOzCg';

  // Act 2 (Hồi 2): Đêm tất niên (tới 22:30)
  talkedChuBay: boolean;
  greetedParents: boolean;
  putLuggage: boolean;
  checkedFrontDoor: boolean;
  checkedBackDoor: boolean;
  turnedOnMaiLight: boolean;
  firedHomeFireworks: boolean;
  ateDinner: boolean;
  talkedDad: boolean;
  talkedMom: boolean;
  talkedSister: boolean;
  exploredYard: boolean;
  tidyHouse: boolean;
  studiedAtDesk: boolean;
  familyLeftAt2230: boolean;

  // Act 3 (Hồi 3): Người khách lúc nửa đêm (23:15 - 23:35)
  tvStaticStarted: boolean;
  fakeMomSmsSent: boolean;
  fakeMomSmsReplied: boolean;
  clue2Collected: boolean;
  knockEventTriggered: boolean;
  powerCutActive: boolean;
  clue3Collected: boolean;

  // Act 4 (Hồi 4): Đêm giao thừa (23:35 - 00:00) & Sinh tồn
  pickedFlashlight: boolean;
  answeredStrangerGate: boolean;
  strangerSuspicionTriggered: boolean;
  revealedInfoToStranger: boolean;
  heardFootsteps: boolean;
  checkedWindowOrPeep: boolean;
  lockedFrontDoor: boolean;
  lockedBackDoor: boolean;
  warnedFamily: boolean;
  hidUnderBed: boolean;
  hidingSpot: 'none' | 'bed' | 'wardrobe';
  tvTurnedOff: boolean;
  spareKeyCollected: boolean;
  intruderRetreated: boolean;
  calledPolice: boolean;
  openedDoorToStranger: boolean;
  policeArrived: boolean;
  escapedFrontDoor: boolean;
  gameClockMin: number; // 1065 = 17:45, 1350 = 22:30, 1440 = 00:00
  suspicion: number; // 0..100 intruder detection meter
  policeTimerSec: number;
  breachTimerSec: number;
  mistakeCount: number;
}

export interface HomecomingSettings {
  quality: QualityLevel;
  shadowQuality: 'off' | 'low' | 'medium' | 'high';
  lightingQuality: 'low' | 'medium' | 'high';
  fogQuality: 'low' | 'medium' | 'high';
  textureQuality: 'low' | 'medium' | 'high';
  antiAliasing: boolean;
  motionBlur: boolean;
  filmGrain: boolean;
  chromaticAberration: boolean;
  vsync: boolean;
  mouseSensitivity: number;
  masterVolume: number;
  showFps: boolean;
  autoOptimize: boolean;
}

export interface HomecomingSaveState {
  version: number;
  chapter: ChapterId;
  lightingPhase: LightingPhase;
  tensionLevel: number; // 0..100
  playerPos: [number, number, number];
  playerYaw: number;
  flags: StoryFlags;
  ending: EndingType;
  endingReason: string;
  lastFailedChapter?: ChapterId;
  updatedAt: number;
}

export interface InteractiveZone {
  id: string;
  title: string;
  prompt: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  enabled: boolean;
  inspectCard?: {
    title: string;
    subtitle: string;
    details: string[];
  };
}

export interface DialogueChoice {
  id: string;
  label: string;
  consequenceHint?: string;
}

export interface ActiveDialogue {
  id: string;
  speaker: string;
  lines: string[];
  lineIndex: number;
  choices?: DialogueChoice[];
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
}

export type CustomSceneKey = 'chapter1_morning' | 'chapter2_bus' | 'home_hometown';

export interface CustomModelAssetMeta {
  id: string;
  name: string;
  format: 'glb' | 'gltf' | 'obj';
  sizeBytes: number;
  meshCount: number;
  triangleCount?: number;
  materialCount?: number;
  hasTextures?: boolean;
  doubleSided?: boolean;
  boundingSize: [number, number, number];
  warnings: string[];
  thumbnailDataUrl: string;
  createdAt: number;
}

export interface CustomModelAssetRecord extends CustomModelAssetMeta {
  mainBuffer: ArrayBuffer;
  companionFiles: Record<string, ArrayBuffer>;
}

export interface PlacedCustomModel {
  instanceId: string;
  assetId: string;
  assetName: string;
  sceneKey: CustomSceneKey;
  position: [number, number, number];
  rotationDeg: [number, number, number];
  scale: [number, number, number];
  collisionEnabled: boolean;
  updatedAt: number;
}

