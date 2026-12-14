export type Team = 'CT' | 'T';
export type GameMode = 'defusal' | 'deathmatch';
export type BotDifficulty = 'easy' | 'medium' | 'hard';
export type WeaponId = 'ak47' | 'm4a1s' | 'awp' | 'deagle' | 'knife' | 'he_grenade' | 'c4';
export type RoundPhase = 'live' | 'planted' | 'round_end' | 'match_end';

export interface WeaponConfig {
  id: WeaponId;
  name: string;
  shortName: string;
  slot: 1 | 2 | 3 | 4 | 5;
  teamRestriction?: Team;
  price: number;
  damage: number;
  headshotMultiplier: number;
  fireRateMs: number;
  magSize: number;
  reserveMax: number;
  reloadTimeMs: number;
  spreadBase: number;
  spreadMove: number;
  recoilKick: number;
  automatic: boolean;
  hasScope: boolean;
  moveSpeedMultiplier: number;
  range: number;
}

export const WEAPONS: Record<WeaponId, WeaponConfig> = {
  ak47: {
    id: 'ak47',
    name: 'AK-47',
    shortName: 'AK-47',
    slot: 1,
    price: 2700,
    damage: 36,
    headshotMultiplier: 3.1,
    fireRateMs: 100,
    magSize: 30,
    reserveMax: 90,
    reloadTimeMs: 1900,
    spreadBase: 0.008,
    spreadMove: 0.042,
    recoilKick: 0.026,
    automatic: true,
    hasScope: false,
    moveSpeedMultiplier: 0.88,
    range: 120,
  },
  m4a1s: {
    id: 'm4a1s',
    name: 'M4A1-S',
    shortName: 'M4A1-S',
    slot: 1,
    price: 2900,
    damage: 33,
    headshotMultiplier: 2.9,
    fireRateMs: 92,
    magSize: 25,
    reserveMax: 75,
    reloadTimeMs: 1750,
    spreadBase: 0.005,
    spreadMove: 0.032,
    recoilKick: 0.018,
    automatic: true,
    hasScope: false,
    moveSpeedMultiplier: 0.9,
    range: 120,
  },
  awp: {
    id: 'awp',
    name: 'AWP',
    shortName: 'AWP',
    slot: 1,
    price: 4750,
    damage: 115,
    headshotMultiplier: 3.5,
    fireRateMs: 1350,
    magSize: 5,
    reserveMax: 25,
    reloadTimeMs: 2400,
    spreadBase: 0.0008,
    spreadMove: 0.075,
    recoilKick: 0.065,
    automatic: false,
    hasScope: true,
    moveSpeedMultiplier: 0.8,
    range: 180,
  },
  deagle: {
    id: 'deagle',
    name: 'Desert Eagle',
    shortName: 'Deagle',
    slot: 2,
    price: 700,
    damage: 52,
    headshotMultiplier: 2.8,
    fireRateMs: 260,
    magSize: 7,
    reserveMax: 35,
    reloadTimeMs: 1450,
    spreadBase: 0.006,
    spreadMove: 0.036,
    recoilKick: 0.038,
    automatic: false,
    hasScope: false,
    moveSpeedMultiplier: 0.95,
    range: 95,
  },
  knife: {
    id: 'knife',
    name: 'Тактический нож',
    shortName: 'Нож',
    slot: 3,
    price: 0,
    damage: 55,
    headshotMultiplier: 1.5,
    fireRateMs: 420,
    magSize: 0,
    reserveMax: 0,
    reloadTimeMs: 0,
    spreadBase: 0,
    spreadMove: 0,
    recoilKick: 0.01,
    automatic: false,
    hasScope: false,
    moveSpeedMultiplier: 1.12,
    range: 2.9,
  },
  he_grenade: {
    id: 'he_grenade',
    name: 'Осколочная граната',
    shortName: 'Граната',
    slot: 4,
    price: 300,
    damage: 98,
    headshotMultiplier: 1,
    fireRateMs: 900,
    magSize: 1,
    reserveMax: 0,
    reloadTimeMs: 0,
    spreadBase: 0,
    spreadMove: 0,
    recoilKick: 0.02,
    automatic: false,
    hasScope: false,
    moveSpeedMultiplier: 1.0,
    range: 40,
  },
  c4: {
    id: 'c4',
    name: 'Бомба C4',
    shortName: 'C4',
    slot: 5,
    teamRestriction: 'T',
    price: 0,
    damage: 0,
    headshotMultiplier: 1,
    fireRateMs: 500,
    magSize: 1,
    reserveMax: 0,
    reloadTimeMs: 0,
    spreadBase: 0,
    spreadMove: 0,
    recoilKick: 0,
    automatic: false,
    hasScope: false,
    moveSpeedMultiplier: 1.0,
    range: 2,
  },
};

export interface InventoryItem {
  id: WeaponId;
  mag: number;
  reserve: number;
}

export interface KillFeedEntry {
  id: number;
  killerName: string;
  killerTeam: Team;
  victimName: string;
  victimTeam: Team;
  weapon: WeaponId;
  headshot: boolean;
  timestamp: number;
}

export interface RadarActor {
  id: string;
  x: number;
  z: number;
  team: Team;
  alive: boolean;
  isPlayer?: boolean;
  spotted?: boolean;
}

export interface ScoreEntry {
  id: string;
  name: string;
  team: Team;
  kills: number;
  deaths: number;
  alive: boolean;
  isPlayer: boolean;
}

export interface HudSnapshot {
  hp: number;
  armor: number;
  money: number;
  team: Team;
  mode: GameMode;
  roundNumber: number;
  ctScore: number;
  tScore: number;
  ctAlive: number;
  tAlive: number;
  phase: RoundPhase;
  timeRemaining: number;
  bombTimeRemaining: number | null;
  bombPlantedSite: 'A' | 'B' | null;
  bombPlantedPos: { x: number; z: number } | null;
  canPlantHere: 'A' | 'B' | null;
  canDefuseHere: boolean;
  plantDefuseProgress: number; // 0..1
  currentWeapon: WeaponId;
  inventory: Partial<Record<1 | 2 | 3 | 4 | 5, InventoryItem>>;
  isReloading: boolean;
  reloadProgress: number;
  isScoped: boolean;
  isCrouching: boolean;
  crosshairSpread: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  radarActors: RadarActor[];
  killfeed: KillFeedEntry[];
  scoreboard: ScoreEntry[];
  roundWinner: Team | null;
  roundEndReason: string;
  matchWinner: Team | null;
  hitMarker: 'none' | 'body' | 'head';
  damageFlash: number;
  buyZoneActive: boolean;
  pointerLocked: boolean;
  playerAlive: boolean;
  respawnIn: number;
}

export interface MatchSettings {
  mode: GameMode;
  team: Team;
  difficulty: BotDifficulty;
  sensitivity: number;
  soundEnabled: boolean;
}
