import { UtilityDef, UtilityId, WeaponDef, WeaponId } from './types';

// Deterministic CS2-inspired spray patterns:
// [horizontalAngleOffsetRad, recoilKickIntensity]
const AK47_PATTERN: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.0],
  [0.006, 0.018],
  [-0.008, 0.036],
  [0.014, 0.056],
  [0.024, 0.078],
  [0.040, 0.098],
  [0.056, 0.114],
  [0.072, 0.126],
  [0.048, 0.134],
  [-0.022, 0.140],
  [-0.068, 0.146],
  [-0.098, 0.152],
  [-0.086, 0.156],
  [-0.040, 0.160],
  [0.032, 0.164],
  [0.088, 0.166],
  [0.110, 0.168],
  [0.080, 0.168],
  [0.020, 0.170],
  [-0.055, 0.172],
];

const M4A4_PATTERN: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.0],
  [0.004, 0.015],
  [-0.006, 0.030],
  [0.010, 0.046],
  [0.018, 0.064],
  [0.030, 0.080],
  [0.042, 0.094],
  [0.030, 0.105],
  [-0.014, 0.114],
  [-0.052, 0.122],
  [-0.076, 0.128],
  [-0.064, 0.134],
  [-0.024, 0.138],
  [0.032, 0.142],
  [0.070, 0.146],
  [0.082, 0.148],
  [0.044, 0.150],
  [-0.030, 0.152],
];

const M4A1S_PATTERN: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.0],
  [0.001, 0.009],
  [-0.002, 0.018],
  [0.003, 0.028],
  [0.006, 0.038],
  [0.012, 0.048],
  [0.016, 0.056],
  [0.008, 0.062],
  [-0.010, 0.068],
  [-0.026, 0.074],
  [-0.034, 0.078],
  [-0.020, 0.082],
  [0.010, 0.085],
  [0.028, 0.088],
];

const AUG_SG_PATTERN: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.0],
  [0.003, 0.012],
  [-0.004, 0.024],
  [0.008, 0.038],
  [0.016, 0.052],
  [0.024, 0.064],
  [0.018, 0.074],
  [-0.006, 0.082],
  [-0.032, 0.088],
  [-0.048, 0.094],
  [-0.036, 0.098],
  [0.008, 0.102],
  [0.042, 0.105],
  [0.048, 0.108],
];

const SG553_PATTERN: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.0],
  [-0.008, 0.022],
  [-0.018, 0.044],
  [-0.030, 0.068],
  [-0.045, 0.092],
  [-0.062, 0.114],
  [-0.078, 0.132],
  [-0.052, 0.145],
  [0.014, 0.154],
  [0.064, 0.160],
  [0.092, 0.166],
  [0.076, 0.170],
  [0.022, 0.174],
  [-0.048, 0.178],
  [-0.090, 0.180],
  [-0.062, 0.182],
  [0.025, 0.184],
];

const FAMAS_PATTERN: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.0],
  [-0.004, 0.014],
  [0.006, 0.028],
  [-0.010, 0.042],
  [-0.022, 0.055],
  [-0.030, 0.066],
  [-0.012, 0.074],
  [0.020, 0.082],
  [0.042, 0.090],
  [0.035, 0.096],
  [0.005, 0.102],
  [-0.032, 0.106],
  [-0.048, 0.110],
];

const GALIL_PATTERN: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.0],
  [0.005, 0.015],
  [0.012, 0.030],
  [0.022, 0.046],
  [0.014, 0.060],
  [-0.012, 0.074],
  [-0.038, 0.086],
  [-0.052, 0.094],
  [-0.034, 0.102],
  [0.012, 0.108],
  [0.046, 0.114],
  [0.056, 0.118],
  [0.024, 0.122],
  [-0.028, 0.124],
];

const MP9_PATTERN: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.0],
  [-0.006, 0.012],
  [0.008, 0.024],
  [-0.012, 0.036],
  [0.016, 0.048],
  [0.028, 0.060],
  [0.015, 0.068],
  [-0.022, 0.075],
  [-0.042, 0.082],
  [-0.020, 0.088],
  [0.025, 0.092],
  [0.048, 0.095],
];

const P90_PATTERN: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.0],
  [0.004, 0.010],
  [-0.006, 0.020],
  [0.010, 0.030],
  [-0.015, 0.040],
  [0.022, 0.050],
  [0.030, 0.060],
  [0.012, 0.068],
  [-0.022, 0.075],
  [-0.044, 0.082],
  [-0.036, 0.088],
  [-0.005, 0.092],
  [0.032, 0.096],
  [0.050, 0.100],
];

const LMG_PATTERN: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.0],
  [0.012, 0.032],
  [-0.018, 0.056],
  [0.024, 0.074],
  [-0.028, 0.084],
  [0.020, 0.065],
  [-0.014, 0.048],
  [0.008, 0.036],
  [-0.006, 0.030],
  [0.004, 0.028],
];

const DEAGLE_PATTERN: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.0],
  [0.015, 0.085],
  [-0.025, 0.145],
  [0.040, 0.185],
  [-0.055, 0.215],
];

const PISTOL_PATTERN: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.0],
  [0.005, 0.022],
  [-0.006, 0.042],
  [0.010, 0.062],
  [-0.012, 0.078],
];

const CZ75_PATTERN: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.0],
  [0.008, 0.018],
  [-0.012, 0.036],
  [0.020, 0.056],
  [-0.028, 0.076],
  [0.036, 0.094],
  [-0.042, 0.110],
  [0.030, 0.122],
];

const DUALIES_PATTERN: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.0],
  [-0.014, 0.020],
  [0.014, 0.038],
  [-0.020, 0.056],
  [0.022, 0.074],
  [-0.018, 0.088],
];

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  usp: {
    id: 'usp',
    name: 'Whisper-S',
    shortName: 'Whisper-S',
    category: 'pistol',
    teamRestriction: 'CT',
    price: 200,
    killReward: 500,
    damage: 22,
    headshotMult: 2.6,
    armorPen: 0.52,
    fireRate: 5.5,
    automatic: false,
    magSize: 12,
    reserveMax: 24,
    reloadTime: 1.7,
    moveSpeedMult: 0.96,
    baseInaccuracy: 0.007,
    moveInaccuracy: 0.045,
    recoilPerShot: 1.0,
    recoilDecayRate: 4.5,
    maxRecoilSteps: 5,
    sprayPattern: PISTOL_PATTERN,
    penetrationPower: 0.35,
    rangeFalloff: 0.86,
    silenced: true,
    barrelLength: 22,
    color: '#334155',
  },
  p2000: {
    id: 'p2000',
    name: 'P2K Guard',
    shortName: 'P2K Guard',
    category: 'pistol',
    teamRestriction: 'CT',
    price: 200,
    killReward: 500,
    damage: 22,
    headshotMult: 2.55,
    armorPen: 0.52,
    fireRate: 5.8,
    automatic: false,
    magSize: 13,
    reserveMax: 52,
    reloadTime: 1.7,
    moveSpeedMult: 0.96,
    baseInaccuracy: 0.008,
    moveInaccuracy: 0.042,
    recoilPerShot: 0.95,
    recoilDecayRate: 4.6,
    maxRecoilSteps: 5,
    sprayPattern: PISTOL_PATTERN,
    penetrationPower: 0.35,
    rangeFalloff: 0.85,
    barrelLength: 17,
    color: '#1e293b',
  },
  glock: {
    id: 'glock',
    name: 'G18 Striker',
    shortName: 'G18',
    category: 'pistol',
    teamRestriction: 'T',
    price: 200,
    killReward: 500,
    damage: 20,
    headshotMult: 2.55,
    armorPen: 0.49,
    fireRate: 6.4,
    automatic: false,
    magSize: 20,
    reserveMax: 40,
    reloadTime: 1.75,
    moveSpeedMult: 0.97,
    baseInaccuracy: 0.011,
    moveInaccuracy: 0.034,
    recoilPerShot: 0.85,
    recoilDecayRate: 5.0,
    maxRecoilSteps: 5,
    sprayPattern: PISTOL_PATTERN,
    penetrationPower: 0.3,
    rangeFalloff: 0.80,
    barrelLength: 17,
    color: '#1e293b',
  },
  p250: {
    id: 'p250',
    name: 'P25 Tactical',
    shortName: 'P25',
    category: 'pistol',
    price: 300,
    killReward: 500,
    damage: 24,
    headshotMult: 2.55,
    armorPen: 0.65,
    fireRate: 5.8,
    automatic: false,
    magSize: 13,
    reserveMax: 26,
    reloadTime: 1.7,
    moveSpeedMult: 0.96,
    baseInaccuracy: 0.01,
    moveInaccuracy: 0.048,
    recoilPerShot: 1.1,
    recoilDecayRate: 4.2,
    maxRecoilSteps: 5,
    sprayPattern: PISTOL_PATTERN,
    penetrationPower: 0.42,
    rangeFalloff: 0.84,
    barrelLength: 18,
    color: '#475569',
  },
  dualies: {
    id: 'dualies',
    name: 'Twin Vipers',
    shortName: 'Twin Vipers',
    category: 'pistol',
    price: 300,
    killReward: 500,
    damage: 21,
    headshotMult: 2.4,
    armorPen: 0.58,
    fireRate: 8.2,
    automatic: false,
    magSize: 30,
    reserveMax: 60,
    reloadTime: 2.2,
    moveSpeedMult: 0.96,
    baseInaccuracy: 0.014,
    moveInaccuracy: 0.040,
    recoilPerShot: 0.85,
    recoilDecayRate: 4.8,
    maxRecoilSteps: 6,
    sprayPattern: DUALIES_PATTERN,
    penetrationPower: 0.36,
    rangeFalloff: 0.79,
    barrelLength: 18,
    color: '#64748b',
  },
  fiveseven: {
    id: 'fiveseven',
    name: '5.7 Lancer',
    shortName: '5.7 Lancer',
    category: 'pistol',
    teamRestriction: 'CT',
    price: 500,
    killReward: 500,
    damage: 22,
    headshotMult: 2.55,
    armorPen: 0.84,
    fireRate: 6.6,
    automatic: false,
    magSize: 20,
    reserveMax: 60,
    reloadTime: 1.75,
    moveSpeedMult: 0.96,
    baseInaccuracy: 0.008,
    moveInaccuracy: 0.040,
    recoilPerShot: 0.95,
    recoilDecayRate: 4.6,
    maxRecoilSteps: 5,
    sprayPattern: PISTOL_PATTERN,
    penetrationPower: 0.55,
    rangeFalloff: 0.87,
    barrelLength: 18,
    color: '#334155',
  },
  tec9: {
    id: 'tec9',
    name: 'T9 Raider',
    shortName: 'T9 Raider',
    category: 'pistol',
    teamRestriction: 'T',
    price: 500,
    killReward: 500,
    damage: 24,
    headshotMult: 2.45,
    armorPen: 0.78,
    fireRate: 6.8,
    automatic: false,
    magSize: 18,
    reserveMax: 54,
    reloadTime: 1.85,
    moveSpeedMult: 0.97,
    baseInaccuracy: 0.012,
    moveInaccuracy: 0.026,
    recoilPerShot: 1.0,
    recoilDecayRate: 4.4,
    maxRecoilSteps: 5,
    sprayPattern: PISTOL_PATTERN,
    penetrationPower: 0.50,
    rangeFalloff: 0.84,
    barrelLength: 20,
    color: '#27272a',
  },
  cz75: {
    id: 'cz75',
    name: 'CZ-Auto',
    shortName: 'CZ-Auto',
    category: 'pistol',
    price: 500,
    killReward: 500,
    damage: 20,
    headshotMult: 2.35,
    armorPen: 0.75,
    fireRate: 10.5,
    automatic: true,
    magSize: 12,
    reserveMax: 24,
    reloadTime: 2.0,
    moveSpeedMult: 0.95,
    baseInaccuracy: 0.014,
    moveInaccuracy: 0.050,
    recoilPerShot: 1.05,
    recoilDecayRate: 5.5,
    maxRecoilSteps: 8,
    sprayPattern: CZ75_PATTERN,
    penetrationPower: 0.45,
    rangeFalloff: 0.80,
    barrelLength: 19,
    color: '#475569',
  },
  r8: {
    id: 'r8',
    name: 'Viper .44',
    shortName: 'Viper .44',
    category: 'pistol',
    price: 600,
    killReward: 500,
    damage: 48,
    headshotMult: 3.3,
    armorPen: 0.90,
    fireRate: 1.8,
    automatic: false,
    magSize: 8,
    reserveMax: 16,
    reloadTime: 2.1,
    moveSpeedMult: 0.93,
    baseInaccuracy: 0.004,
    moveInaccuracy: 0.052,
    recoilPerShot: 1.3,
    recoilDecayRate: 2.8,
    maxRecoilSteps: 4,
    sprayPattern: DEAGLE_PATTERN,
    penetrationPower: 0.82,
    rangeFalloff: 0.92,
    barrelLength: 20,
    color: '#64748b',
  },
  deagle: {
    id: 'deagle',
    name: 'Magnum .50',
    shortName: 'Magnum .50',
    category: 'pistol',
    price: 700,
    killReward: 500,
    damage: 42,
    headshotMult: 4.1,
    armorPen: 0.88,
    fireRate: 3.1,
    automatic: false,
    magSize: 7,
    reserveMax: 35,
    reloadTime: 1.9,
    moveSpeedMult: 0.92,
    baseInaccuracy: 0.006,
    moveInaccuracy: 0.10,
    recoilPerShot: 1.4,
    recoilDecayRate: 2.3,
    maxRecoilSteps: 4,
    sprayPattern: DEAGLE_PATTERN,
    penetrationPower: 0.78,
    rangeFalloff: 0.90,
    barrelLength: 20,
    color: '#94a3b8',
  },
  nova: {
    id: 'nova',
    name: 'Breacher 12',
    shortName: 'Breacher',
    category: 'shotgun',
    price: 1050,
    killReward: 900,
    damage: 14,
    headshotMult: 1.9,
    armorPen: 0.56,
    fireRate: 1.35,
    automatic: false,
    magSize: 8,
    reserveMax: 32,
    reloadTime: 2.35,
    moveSpeedMult: 0.92,
    baseInaccuracy: 0.068,
    moveInaccuracy: 0.042,
    recoilPerShot: 1.2,
    recoilDecayRate: 3.6,
    maxRecoilSteps: 3,
    sprayPattern: [
      [0.0, 0.0],
      [0.01, 0.06],
      [-0.015, 0.10],
    ],
    penetrationPower: 0.25,
    rangeFalloff: 0.56,
    pellets: 8,
    barrelLength: 26,
    color: '#475569',
  },
  sawedoff: {
    id: 'sawedoff',
    name: 'Street Sweeper',
    shortName: 'Sweeper',
    category: 'shotgun',
    teamRestriction: 'T',
    price: 1100,
    killReward: 900,
    damage: 16,
    headshotMult: 1.85,
    armorPen: 0.60,
    fireRate: 1.30,
    automatic: false,
    magSize: 7,
    reserveMax: 32,
    reloadTime: 2.35,
    moveSpeedMult: 0.92,
    baseInaccuracy: 0.088,
    moveInaccuracy: 0.038,
    recoilPerShot: 1.3,
    recoilDecayRate: 3.5,
    maxRecoilSteps: 3,
    sprayPattern: [
      [0.0, 0.0],
      [0.014, 0.07],
      [-0.018, 0.11],
    ],
    penetrationPower: 0.25,
    rangeFalloff: 0.46,
    pellets: 8,
    barrelLength: 21,
    color: '#78350f',
  },
  mag7: {
    id: 'mag7',
    name: 'Swat-7',
    shortName: 'Swat-7',
    category: 'shotgun',
    teamRestriction: 'CT',
    price: 1300,
    killReward: 900,
    damage: 15,
    headshotMult: 1.9,
    armorPen: 0.72,
    fireRate: 1.32,
    automatic: false,
    magSize: 5,
    reserveMax: 32,
    reloadTime: 2.25,
    moveSpeedMult: 0.94,
    baseInaccuracy: 0.065,
    moveInaccuracy: 0.028,
    recoilPerShot: 1.15,
    recoilDecayRate: 3.8,
    maxRecoilSteps: 3,
    sprayPattern: [
      [0.0, 0.0],
      [0.01, 0.055],
      [-0.012, 0.09],
    ],
    penetrationPower: 0.35,
    rangeFalloff: 0.54,
    pellets: 8,
    barrelLength: 23,
    color: '#1e293b',
  },
  xm1014: {
    id: 'xm1014',
    name: 'Auto-12',
    shortName: 'Auto-12',
    category: 'shotgun',
    price: 2000,
    killReward: 900,
    damage: 11,
    headshotMult: 1.8,
    armorPen: 0.66,
    fireRate: 3.0,
    automatic: true,
    magSize: 7,
    reserveMax: 32,
    reloadTime: 2.45,
    moveSpeedMult: 0.90,
    baseInaccuracy: 0.074,
    moveInaccuracy: 0.044,
    recoilPerShot: 1.15,
    recoilDecayRate: 4.5,
    maxRecoilSteps: 4,
    sprayPattern: [
      [0.0, 0.0],
      [0.01, 0.05],
      [-0.012, 0.08],
      [0.016, 0.11],
    ],
    penetrationPower: 0.3,
    rangeFalloff: 0.53,
    pellets: 7,
    barrelLength: 26,
    color: '#334155',
  },
  negev: {
    id: 'negev',
    name: 'Shredder-NG',
    shortName: 'Shredder',
    category: 'lmg',
    price: 1700,
    killReward: 500,
    damage: 18,
    headshotMult: 2.15,
    armorPen: 0.72,
    fireRate: 13.3,
    automatic: true,
    magSize: 150,
    reserveMax: 300,
    reloadTime: 3.6,
    moveSpeedMult: 0.76,
    baseInaccuracy: 0.022,
    moveInaccuracy: 0.12,
    recoilPerShot: 0.75,
    recoilDecayRate: 6.5,
    maxRecoilSteps: 9,
    sprayPattern: LMG_PATTERN,
    penetrationPower: 0.76,
    rangeFalloff: 0.88,
    barrelLength: 30,
    color: '#334155',
  },
  m249: {
    id: 'm249',
    name: 'Saw-249',
    shortName: 'Saw-249',
    category: 'lmg',
    price: 4200,
    killReward: 500,
    damage: 23,
    headshotMult: 2.4,
    armorPen: 0.80,
    fireRate: 11.2,
    automatic: true,
    magSize: 100,
    reserveMax: 200,
    reloadTime: 3.5,
    moveSpeedMult: 0.79,
    baseInaccuracy: 0.012,
    moveInaccuracy: 0.11,
    recoilPerShot: 0.9,
    recoilDecayRate: 6.4,
    maxRecoilSteps: 9,
    sprayPattern: LMG_PATTERN,
    penetrationPower: 0.84,
    rangeFalloff: 0.91,
    barrelLength: 31,
    color: '#1e293b',
  },
  mac10: {
    id: 'mac10',
    name: 'Sub-10',
    shortName: 'Sub-10',
    category: 'smg',
    teamRestriction: 'T',
    price: 1050,
    killReward: 850,
    damage: 15,
    headshotMult: 2.1,
    armorPen: 0.56,
    fireRate: 13.0,
    automatic: true,
    magSize: 30,
    reserveMax: 100,
    reloadTime: 1.85,
    moveSpeedMult: 0.97,
    baseInaccuracy: 0.020,
    moveInaccuracy: 0.032,
    recoilPerShot: 1.0,
    recoilDecayRate: 8.6,
    maxRecoilSteps: 11,
    sprayPattern: MP9_PATTERN,
    penetrationPower: 0.38,
    rangeFalloff: 0.75,
    barrelLength: 19,
    color: '#27272a',
  },
  mp9: {
    id: 'mp9',
    name: 'Vortex-9',
    shortName: 'Vortex-9',
    category: 'smg',
    teamRestriction: 'CT',
    price: 1250,
    killReward: 850,
    damage: 16,
    headshotMult: 2.15,
    armorPen: 0.58,
    fireRate: 12.2,
    automatic: true,
    magSize: 30,
    reserveMax: 90,
    reloadTime: 1.9,
    moveSpeedMult: 0.96,
    baseInaccuracy: 0.017,
    moveInaccuracy: 0.033,
    recoilPerShot: 1.0,
    recoilDecayRate: 8.5,
    maxRecoilSteps: 11,
    sprayPattern: MP9_PATTERN,
    penetrationPower: 0.4,
    rangeFalloff: 0.78,
    barrelLength: 22,
    color: '#475569',
  },
  ump45: {
    id: 'ump45',
    name: 'UMP-45X',
    shortName: 'UMP-45X',
    category: 'smg',
    price: 1200,
    killReward: 850,
    damage: 20,
    headshotMult: 2.2,
    armorPen: 0.66,
    fireRate: 9.6,
    automatic: true,
    magSize: 25,
    reserveMax: 100,
    reloadTime: 2.05,
    moveSpeedMult: 0.94,
    baseInaccuracy: 0.014,
    moveInaccuracy: 0.040,
    recoilPerShot: 1.0,
    recoilDecayRate: 7.8,
    maxRecoilSteps: 11,
    sprayPattern: MP9_PATTERN,
    penetrationPower: 0.48,
    rangeFalloff: 0.80,
    barrelLength: 22,
    color: '#334155',
  },
  bizon: {
    id: 'bizon',
    name: 'Helix-64',
    shortName: 'Helix-64',
    category: 'smg',
    price: 1400,
    killReward: 850,
    damage: 15,
    headshotMult: 2.05,
    armorPen: 0.54,
    fireRate: 12.0,
    automatic: true,
    magSize: 64,
    reserveMax: 128,
    reloadTime: 2.3,
    moveSpeedMult: 0.96,
    baseInaccuracy: 0.018,
    moveInaccuracy: 0.032,
    recoilPerShot: 0.9,
    recoilDecayRate: 8.4,
    maxRecoilSteps: 13,
    sprayPattern: P90_PATTERN,
    penetrationPower: 0.36,
    rangeFalloff: 0.76,
    barrelLength: 22,
    color: '#3f3f46',
  },
  mp7: {
    id: 'mp7',
    name: 'MP-7X',
    shortName: 'MP-7X',
    category: 'smg',
    price: 1500,
    killReward: 850,
    damage: 17,
    headshotMult: 2.15,
    armorPen: 0.63,
    fireRate: 11.8,
    automatic: true,
    magSize: 30,
    reserveMax: 90,
    reloadTime: 2.0,
    moveSpeedMult: 0.94,
    baseInaccuracy: 0.012,
    moveInaccuracy: 0.030,
    recoilPerShot: 0.95,
    recoilDecayRate: 8.2,
    maxRecoilSteps: 11,
    sprayPattern: MP9_PATTERN,
    penetrationPower: 0.45,
    rangeFalloff: 0.81,
    barrelLength: 22,
    color: '#1e293b',
  },
  mp5sd: {
    id: 'mp5sd',
    name: 'Hush-5',
    shortName: 'Hush-5',
    category: 'smg',
    price: 1500,
    killReward: 850,
    damage: 16,
    headshotMult: 2.15,
    armorPen: 0.62,
    fireRate: 11.8,
    automatic: true,
    magSize: 30,
    reserveMax: 90,
    reloadTime: 2.0,
    moveSpeedMult: 0.96,
    baseInaccuracy: 0.012,
    moveInaccuracy: 0.029,
    recoilPerShot: 0.90,
    recoilDecayRate: 8.6,
    maxRecoilSteps: 11,
    sprayPattern: MP9_PATTERN,
    penetrationPower: 0.42,
    rangeFalloff: 0.80,
    silenced: true,
    barrelLength: 25,
    color: '#334155',
  },
  p90: {
    id: 'p90',
    name: 'PDW-50',
    shortName: 'PDW-50',
    category: 'smg',
    price: 2150,
    killReward: 600,
    damage: 17,
    headshotMult: 2.1,
    armorPen: 0.70,
    fireRate: 12.6,
    automatic: true,
    magSize: 50,
    reserveMax: 100,
    reloadTime: 2.45,
    moveSpeedMult: 0.94,
    baseInaccuracy: 0.017,
    moveInaccuracy: 0.030,
    recoilPerShot: 0.92,
    recoilDecayRate: 8.0,
    maxRecoilSteps: 13,
    sprayPattern: P90_PATTERN,
    penetrationPower: 0.48,
    rangeFalloff: 0.80,
    barrelLength: 23,
    color: '#334155',
  },
  galil: {
    id: 'galil',
    name: 'Defender-AR',
    shortName: 'Defender',
    category: 'rifle',
    teamRestriction: 'T',
    price: 1850,
    killReward: 500,
    damage: 21,
    headshotMult: 2.35,
    armorPen: 0.74,
    fireRate: 9.9,
    automatic: true,
    magSize: 35,
    reserveMax: 90,
    reloadTime: 2.35,
    moveSpeedMult: 0.88,
    baseInaccuracy: 0.009,
    moveInaccuracy: 0.084,
    recoilPerShot: 1.02,
    recoilDecayRate: 6.8,
    maxRecoilSteps: 13,
    sprayPattern: GALIL_PATTERN,
    penetrationPower: 0.70,
    rangeFalloff: 0.92,
    barrelLength: 27,
    color: '#3f3f46',
  },
  famas: {
    id: 'famas',
    name: 'Clarion-556',
    shortName: 'Clarion',
    category: 'rifle',
    teamRestriction: 'CT',
    price: 1950,
    killReward: 500,
    damage: 21,
    headshotMult: 2.35,
    armorPen: 0.72,
    fireRate: 10.6,
    automatic: true,
    magSize: 25,
    reserveMax: 90,
    reloadTime: 2.2,
    moveSpeedMult: 0.90,
    baseInaccuracy: 0.007,
    moveInaccuracy: 0.078,
    recoilPerShot: 1.0,
    recoilDecayRate: 7.4,
    maxRecoilSteps: 12,
    sprayPattern: FAMAS_PATTERN,
    penetrationPower: 0.68,
    rangeFalloff: 0.92,
    barrelLength: 26,
    color: '#1e293b',
  },
  ak47: {
    id: 'ak47',
    name: 'Kalash-47',
    shortName: 'Kalash-47',
    category: 'rifle',
    teamRestriction: 'T',
    price: 2700,
    killReward: 500,
    damage: 22,
    headshotMult: 8.4,
    armorPen: 0.74,
    fireRate: 9.0,
    automatic: true,
    magSize: 30,
    reserveMax: 90,
    reloadTime: 2.45,
    moveSpeedMult: 0.85,
    baseInaccuracy: 0.011,
    moveInaccuracy: 0.112,
    recoilPerShot: 1.18,
    recoilDecayRate: 5.6,
    maxRecoilSteps: 19,
    sprayPattern: AK47_PATTERN,
    penetrationPower: 0.74,
    rangeFalloff: 0.90,
    barrelLength: 29,
    color: '#7c4a2d',
  },
  m4a1s: {
    id: 'm4a1s',
    name: 'MK1-S Silent',
    shortName: 'MK1-S',
    category: 'rifle',
    teamRestriction: 'CT',
    price: 2900,
    killReward: 500,
    damage: 24,
    headshotMult: 6.5,
    armorPen: 0.75,
    fireRate: 9.8,
    automatic: true,
    magSize: 20,
    reserveMax: 80,
    reloadTime: 2.1,
    moveSpeedMult: 0.90,
    baseInaccuracy: 0.004,
    moveInaccuracy: 0.072,
    recoilPerShot: 0.88,
    recoilDecayRate: 8.2,
    maxRecoilSteps: 13,
    sprayPattern: M4A1S_PATTERN,
    penetrationPower: 0.72,
    rangeFalloff: 0.94,
    silenced: true,
    barrelLength: 31,
    color: '#1e293b',
  },
  m4a4: {
    id: 'm4a4',
    name: 'MK4 Carbine',
    shortName: 'MK4',
    category: 'rifle',
    teamRestriction: 'CT',
    price: 3000,
    killReward: 500,
    damage: 20,
    headshotMult: 2.35,
    armorPen: 0.72,
    fireRate: 9.7,
    automatic: true,
    magSize: 30,
    reserveMax: 90,
    reloadTime: 2.25,
    moveSpeedMult: 0.88,
    baseInaccuracy: 0.008,
    moveInaccuracy: 0.098,
    recoilPerShot: 1.10,
    recoilDecayRate: 6.4,
    maxRecoilSteps: 17,
    sprayPattern: M4A4_PATTERN,
    penetrationPower: 0.68,
    rangeFalloff: 0.90,
    barrelLength: 28,
    color: '#1e293b',
  },
  sg553: {
    id: 'sg553',
    name: 'Krieg-553',
    shortName: 'Krieg-553',
    category: 'rifle',
    teamRestriction: 'T',
    price: 3000,
    killReward: 500,
    damage: 21,
    headshotMult: 2.38,
    armorPen: 0.78,
    fireRate: 7.6,
    automatic: true,
    magSize: 30,
    reserveMax: 90,
    reloadTime: 2.55,
    moveSpeedMult: 0.84,
    baseInaccuracy: 0.009,
    moveInaccuracy: 0.114,
    recoilPerShot: 1.15,
    recoilDecayRate: 5.5,
    maxRecoilSteps: 16,
    sprayPattern: SG553_PATTERN,
    penetrationPower: 0.76,
    rangeFalloff: 0.92,
    scopeZoom: 1.28,
    barrelLength: 28,
    color: '#27272a',
  },
  aug: {
    id: 'aug',
    name: 'Bullpup-A3',
    shortName: 'Bullpup-A3',
    category: 'rifle',
    teamRestriction: 'CT',
    price: 3300,
    killReward: 500,
    damage: 23,
    headshotMult: 2.6,
    armorPen: 0.82,
    fireRate: 10.0,
    automatic: true,
    magSize: 30,
    reserveMax: 90,
    reloadTime: 2.25,
    moveSpeedMult: 0.88,
    baseInaccuracy: 0.005,
    moveInaccuracy: 0.080,
    recoilPerShot: 0.94,
    recoilDecayRate: 7.6,
    maxRecoilSteps: 13,
    sprayPattern: AUG_SG_PATTERN,
    penetrationPower: 0.78,
    rangeFalloff: 0.95,
    scopeZoom: 1.28,
    barrelLength: 27,
    color: '#3f6212',
  },
  scout: {
    id: 'scout',
    name: 'Scout-08',
    shortName: 'Scout-08',
    category: 'sniper',
    price: 1700,
    killReward: 500,
    damage: 56,
    headshotMult: 2.2,
    armorPen: 0.86,
    fireRate: 0.95,
    automatic: false,
    magSize: 10,
    reserveMax: 30,
    reloadTime: 2.4,
    moveSpeedMult: 0.94,
    baseInaccuracy: 0.028,
    moveInaccuracy: 0.065,
    recoilPerShot: 1.0,
    recoilDecayRate: 2.8,
    maxRecoilSteps: 2,
    sprayPattern: [
      [0.0, 0.0],
      [0.015, 0.07],
    ],
    penetrationPower: 0.85,
    rangeFalloff: 0.94,
    scopeZoom: 1.38,
    barrelLength: 31,
    color: '#475569',
  },
  awp: {
    id: 'awp',
    name: 'Arctic Magnum',
    shortName: 'Arctic Mag',
    category: 'sniper',
    price: 4750,
    killReward: 300,
    damage: 106,
    headshotMult: 1.6,
    armorPen: 0.97,
    fireRate: 0.66,
    automatic: false,
    magSize: 5,
    reserveMax: 20,
    reloadTime: 3.0,
    moveSpeedMult: 0.78,
    baseInaccuracy: 0.075,
    moveInaccuracy: 0.16,
    recoilPerShot: 1.0,
    recoilDecayRate: 2.0,
    maxRecoilSteps: 2,
    sprayPattern: [
      [0.0, 0.0],
      [0.02, 0.12],
    ],
    penetrationPower: 0.98,
    rangeFalloff: 0.98,
    scopeZoom: 1.48,
    barrelLength: 34,
    color: '#3f6212',
  },
  g3sg1: {
    id: 'g3sg1',
    name: 'Apex-G3',
    shortName: 'Apex-G3',
    category: 'sniper',
    teamRestriction: 'T',
    price: 5000,
    killReward: 300,
    damage: 52,
    headshotMult: 2.15,
    armorPen: 0.88,
    fireRate: 3.4,
    automatic: true,
    magSize: 20,
    reserveMax: 80,
    reloadTime: 2.8,
    moveSpeedMult: 0.78,
    baseInaccuracy: 0.045,
    moveInaccuracy: 0.14,
    recoilPerShot: 1.0,
    recoilDecayRate: 3.2,
    maxRecoilSteps: 4,
    sprayPattern: [
      [0.0, 0.0],
      [0.012, 0.06],
      [-0.016, 0.10],
      [0.022, 0.13],
    ],
    penetrationPower: 0.90,
    rangeFalloff: 0.97,
    scopeZoom: 1.42,
    barrelLength: 33,
    color: '#27272a',
  },
  scar20: {
    id: 'scar20',
    name: 'Marksman-20',
    shortName: 'Marksman-20',
    category: 'sniper',
    teamRestriction: 'CT',
    price: 5000,
    killReward: 300,
    damage: 52,
    headshotMult: 2.15,
    armorPen: 0.88,
    fireRate: 3.4,
    automatic: true,
    magSize: 20,
    reserveMax: 80,
    reloadTime: 2.8,
    moveSpeedMult: 0.78,
    baseInaccuracy: 0.045,
    moveInaccuracy: 0.14,
    recoilPerShot: 1.0,
    recoilDecayRate: 3.2,
    maxRecoilSteps: 4,
    sprayPattern: [
      [0.0, 0.0],
      [0.012, 0.06],
      [-0.016, 0.10],
      [0.022, 0.13],
    ],
    penetrationPower: 0.90,
    rangeFalloff: 0.97,
    scopeZoom: 1.42,
    barrelLength: 33,
    color: '#475569',
  },
  knife: {
    id: 'knife',
    name: 'Combat Blade',
    shortName: 'Blade',
    category: 'melee',
    price: 0,
    killReward: 1800,
    damage: 38,
    headshotMult: 1.4,
    armorPen: 0.85,
    fireRate: 2.4,
    automatic: false,
    magSize: 0,
    reserveMax: 0,
    reloadTime: 0,
    moveSpeedMult: 1.06,
    baseInaccuracy: 0,
    moveInaccuracy: 0,
    recoilPerShot: 0,
    recoilDecayRate: 10,
    maxRecoilSteps: 0,
    sprayPattern: [[0, 0]],
    penetrationPower: 0,
    rangeFalloff: 1,
    barrelLength: 12,
    color: '#cbd5e1',
  },
};

export const MAX_UTILITIES = 3;

export const UTILITIES: Record<UtilityId, UtilityDef> = {
  smoke: {
    id: 'smoke',
    name: 'Smoke Grenade',
    price: 300,
    fuseTime: 1.15,
  },
  flash: {
    id: 'flash',
    name: 'Flashbang',
    price: 200,
    fuseTime: 1.05,
  },
  he: {
    id: 'he',
    name: 'HE Grenade',
    price: 300,
    fuseTime: 1.25,
  },
  molotov: {
    id: 'molotov',
    name: 'Molotov',
    price: 400,
    fuseTime: 0.95,
    teamRestriction: 'T',
  },
  incendiary: {
    id: 'incendiary',
    name: 'Incendiary',
    price: 500,
    fuseTime: 0.95,
    teamRestriction: 'CT',
  },
};

export const BUYABLE_WEAPONS: WeaponId[] = [
  'usp',
  'p2000',
  'glock',
  'p250',
  'dualies',
  'fiveseven',
  'tec9',
  'cz75',
  'r8',
  'deagle',
  'nova',
  'sawedoff',
  'mag7',
  'xm1014',
  'negev',
  'm249',
  'mac10',
  'mp9',
  'ump45',
  'bizon',
  'mp7',
  'mp5sd',
  'p90',
  'galil',
  'famas',
  'ak47',
  'm4a1s',
  'm4a4',
  'sg553',
  'aug',
  'scout',
  'awp',
  'g3sg1',
  'scar20',
];

export const ALL_WEAPON_IDS: WeaponId[] = [...BUYABLE_WEAPONS, 'knife'];

const CUSTOM_NAMES_STORAGE_KEY = 'stick_strike_weapon_names';

export function loadCustomWeaponNames(): Partial<Record<WeaponId, string>> {
  try {
    const raw = localStorage.getItem(CUSTOM_NAMES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Partial<Record<WeaponId, string>> = {};
    for (const id of ALL_WEAPON_IDS) {
      const val = parsed[id];
      if (typeof val === 'string') {
        const trimmed = val.trim().slice(0, 20);
        if (trimmed) out[id] = trimmed;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveCustomWeaponNames(
  names: Partial<Record<WeaponId, string>>
): void {
  try {
    const clean: Partial<Record<WeaponId, string>> = {};
    for (const id of ALL_WEAPON_IDS) {
      const val = names[id]?.trim().slice(0, 20);
      if (val && val !== WEAPONS[id].name) {
        clean[id] = val;
      }
    }
    localStorage.setItem(CUSTOM_NAMES_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage errors
  }
}

export function getWeaponDisplayName(id: WeaponId): string {
  const custom = loadCustomWeaponNames()[id];
  return custom || WEAPONS[id].name;
}

export function getWeaponShortName(id: WeaponId): string {
  const custom = loadCustomWeaponNames()[id];
  return custom ? custom.slice(0, 14) : WEAPONS[id].shortName;
}

export const KEVLAR_PRICE = 650;
export const HELMET_UPGRADE_PRICE = 350;
export const KEVLAR_HELMET_PRICE = 1000;
export const DEFUSE_KIT_PRICE = 400;

export function getStarterPistol(team: 'CT' | 'T'): WeaponId {
  return team === 'CT' ? 'usp' : 'glock';
}

export function drawWeaponSilhouette(
  ctx: CanvasRenderingContext2D,
  weaponId: WeaponId,
  x: number,
  y: number,
  angle: number,
  recoilKick: number,
  finishColor?: string | null
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const kick = -recoilKick;

  if (weaponId === 'knife') {
    ctx.strokeStyle = finishColor ?? '#94a3b8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(2 + kick, 0);
    ctx.lineTo(14 + kick, 0);
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-2 + kick, -2, 6, 4);
    ctx.restore();
    return;
  }

  if (weaponId === 'dualies') {
    ctx.fillStyle = finishColor ?? '#64748b';
    ctx.fillRect(1 + kick, -6.2, 13, 3.6);
    ctx.fillRect(1 + kick, 2.6, 13, 3.6);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(12 + kick, -5.6, 3, 2.4);
    ctx.fillRect(12 + kick, 3.2, 3, 2.4);
    ctx.restore();
    return;
  }

  if (weaponId === 'r8') {
    // Heavy revolver with cylinder + long barrel
    ctx.fillStyle = finishColor ?? '#64748b';
    ctx.fillRect(0 + kick, -2.2, 17, 4.2);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(3 + kick, -3.4, 5.5, 6.8);
    ctx.restore();
    return;
  }

  if (
    weaponId === 'usp' ||
    weaponId === 'p2000' ||
    weaponId === 'glock' ||
    weaponId === 'p250' ||
    weaponId === 'fiveseven' ||
    weaponId === 'tec9' ||
    weaponId === 'cz75' ||
    weaponId === 'deagle'
  ) {
    const len =
      weaponId === 'deagle'
        ? 16
        : weaponId === 'tec9'
        ? 15
        : weaponId === 'p250' ||
          weaponId === 'fiveseven' ||
          weaponId === 'cz75' ||
          weaponId === 'p2000'
        ? 14
        : 13;
    ctx.fillStyle =
      finishColor ??
      (weaponId === 'deagle'
        ? '#cbd5e1'
        : weaponId === 'tec9'
        ? '#27272a'
        : weaponId === 'p250' || weaponId === 'cz75'
        ? '#475569'
        : weaponId === 'fiveseven'
        ? '#334155'
        : '#1e293b');
    ctx.fillRect(0 + kick, -2.2, len, 4.4);
    if (weaponId === 'usp') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(len + kick, -1.8, 7, 3.6);
    } else if (weaponId === 'tec9' || weaponId === 'cz75') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(5 + kick, 2.0, 3.2, 4.2);
    }
    ctx.restore();
    return;
  }

  if (
    weaponId === 'nova' ||
    weaponId === 'sawedoff' ||
    weaponId === 'mag7' ||
    weaponId === 'xm1014'
  ) {
    if (weaponId === 'sawedoff') {
      ctx.fillStyle = finishColor ?? '#78350f';
      ctx.fillRect(-4 + kick, -2.4, 9, 4.8);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(5 + kick, -2.5, 14, 5);
    } else if (weaponId === 'mag7') {
      ctx.fillStyle = finishColor ?? '#1e293b';
      ctx.fillRect(-5 + kick, -2.8, 17, 5.6);
      ctx.fillStyle = '#334155';
      ctx.fillRect(12 + kick, -2.0, 10, 4.0);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(4 + kick, 2.4, 4.5, 5.2);
    } else {
      ctx.fillStyle = finishColor ?? (weaponId === 'xm1014' ? '#334155' : '#475569');
      ctx.fillRect(-7 + kick, -2.4, 15, 4.8);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(8 + kick, -2.2, 18, 3.2);
      ctx.fillStyle = finishColor ?? '#64748b';
      ctx.fillRect(10 + kick, 1.0, 11, 2.2);
    }
    ctx.restore();
    return;
  }

  if (weaponId === 'negev' || weaponId === 'm249') {
    // Heavy machine gun with ammo box + thick receiver + long barrel
    ctx.fillStyle = finishColor ?? '#1e293b';
    ctx.fillRect(-7 + kick, -3.2, 24, 6.4);
    ctx.fillStyle = '#3f6212';
    ctx.fillRect(4 + kick, 2.8, 9, 5.5); // box mag
    ctx.fillStyle = '#334155';
    ctx.fillRect(17 + kick, -1.6, 13, 3.2);
    ctx.restore();
    return;
  }

  if (
    weaponId === 'mp9' ||
    weaponId === 'mac10' ||
    weaponId === 'ump45' ||
    weaponId === 'mp7' ||
    weaponId === 'mp5sd' ||
    weaponId === 'bizon'
  ) {
    if (weaponId === 'mac10') {
      ctx.fillStyle = finishColor ?? '#27272a';
      ctx.fillRect(0 + kick, -2.8, 14, 5.6);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(14 + kick, -1.6, 4.5, 3.2);
      ctx.fillRect(4 + kick, 2.4, 3.5, 5.5);
    } else if (weaponId === 'bizon') {
      ctx.fillStyle = finishColor ?? '#3f3f46';
      ctx.fillRect(-4 + kick, -2.6, 20, 5.0);
      ctx.fillStyle = '#18181b';
      ctx.fillRect(7 + kick, 1.8, 11, 3.2); // helical underbarrel cylinder
      ctx.fillRect(16 + kick, -1.4, 6, 2.8);
    } else if (weaponId === 'mp5sd') {
      ctx.fillStyle = finishColor ?? '#334155';
      ctx.fillRect(-4 + kick, -2.6, 18, 5.2);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(14 + kick, -2.1, 10, 4.2); // integrated suppressor
      ctx.fillRect(7 + kick, 2.2, 3.5, 5.2);
    } else {
      ctx.fillStyle = finishColor ?? (weaponId === 'ump45' ? '#334155' : '#1e293b');
      ctx.fillRect(-3 + kick, -2.8, 19, 5.6);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(16 + kick, -1.6, 7, 3.2);
      ctx.fillRect(6 + kick, 2, 3.8, 5.4);
    }
    ctx.restore();
    return;
  }

  if (weaponId === 'p90') {
    ctx.fillStyle = finishColor ?? '#1e293b';
    ctx.fillRect(-6 + kick, -3.2, 24, 6.4);
    ctx.fillStyle = '#475569';
    ctx.fillRect(3 + kick, -4.2, 12, 2.4);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(18 + kick, -1.5, 5, 3);
    ctx.restore();
    return;
  }

  if (weaponId === 'ak47' || weaponId === 'galil' || weaponId === 'sg553') {
    ctx.fillStyle =
      finishColor ??
      (weaponId === 'ak47'
        ? '#92400e'
        : weaponId === 'sg553'
        ? '#27272a'
        : '#3f3f46');
    ctx.fillRect(-8 + kick, -2.5, 10, 5);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(2 + kick, -2.8, 16, 5.6);
    ctx.fillStyle =
      finishColor ??
      (weaponId === 'ak47'
        ? '#78350f'
        : weaponId === 'sg553'
        ? '#3f3f46'
        : '#52525b');
    ctx.fillRect(14 + kick, -2.2, 7, 4.4);
    ctx.fillStyle = '#334155';
    ctx.fillRect(18 + kick, -1.3, 11, 2.6);
    ctx.fillStyle = weaponId === 'ak47' ? '#78350f' : '#27272a';
    ctx.fillRect(10 + kick, 2.5, 4.5, 5.5);
    if (weaponId === 'sg553') {
      ctx.fillStyle = '#020617';
      ctx.fillRect(6 + kick, -4.6, 8, 2.6); // ACOG optic
    }
    ctx.restore();
    return;
  }

  if (
    weaponId === 'm4a4' ||
    weaponId === 'm4a1s' ||
    weaponId === 'famas' ||
    weaponId === 'aug'
  ) {
    ctx.fillStyle =
      finishColor ??
      (weaponId === 'aug'
        ? '#3f6212'
        : weaponId === 'famas'
        ? '#1e293b'
        : '#0f172a');
    ctx.fillRect(-7 + kick, -2.6, 25, 5.2);
    if (weaponId === 'famas') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(1 + kick, -4.2, 11, 2);
    } else if (weaponId === 'aug') {
      ctx.fillStyle = '#020617';
      ctx.fillRect(6 + kick, -4.6, 8, 2.6); // scope optic
    }
    ctx.fillStyle = weaponId === 'm4a1s' ? '#1e293b' : '#334155';
    ctx.fillRect(
      18 + kick,
      weaponId === 'm4a1s' ? -2.0 : -1.4,
      weaponId === 'm4a1s' ? 14 : 10,
      weaponId === 'm4a1s' ? 4.0 : 2.8
    );
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(
      weaponId === 'famas' || weaponId === 'aug' ? -3 + kick : 9 + kick,
      2.4,
      4,
      4.8
    );
    ctx.restore();
    return;
  }

  if (
    weaponId === 'awp' ||
    weaponId === 'scout' ||
    weaponId === 'scar20' ||
    weaponId === 'g3sg1'
  ) {
    ctx.fillStyle =
      finishColor ??
      (weaponId === 'awp'
        ? '#3f6212'
        : weaponId === 'g3sg1'
        ? '#27272a'
        : '#475569');
    ctx.fillRect(-9 + kick, -3, 24, 6);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(
      15 + kick,
      -1.3,
      weaponId === 'awp' ? 18 : 16,
      2.6
    );
    ctx.fillStyle = '#020617';
    ctx.fillRect(4 + kick, -4.6, 11, 3);
    if (weaponId === 'scar20' || weaponId === 'g3sg1') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(8 + kick, 2.6, 5, 5);
    }
    ctx.restore();
    return;
  }

  ctx.restore();
}
