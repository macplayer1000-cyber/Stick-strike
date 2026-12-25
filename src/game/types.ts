export type Team = 'CT' | 'T';

export type SiteId = 'A' | 'B' | 'C';

export type BotDifficulty = 'recruit' | 'tactical' | 'elite';

export type MapId =
  | 'dust_yard'
  | 'mirage_court'
  | 'inferno_alley'
  | 'nuke_silo'
  | 'haven_shrine'
  | 'lotus_ruins';

export type VestSkinId =
  | 'team_default'
  | 'navy'
  | 'arctic'
  | 'cyan'
  | 'emerald'
  | 'obsidian'
  | 'crimson'
  | 'sand'
  | 'violet'
  | 'gold';

export type HeadgearId =
  | 'default'
  | 'beret'
  | 'cap'
  | 'shades'
  | 'visor'
  | 'nvg'
  | 'beanie'
  | 'mask'
  | 'halo';

export type StickInkId = 'classic' | 'chalk' | 'neon_cyan' | 'crimson';

export type WeaponFinishId =
  | 'standard'
  | 'urban_camo'
  | 'cobalt'
  | 'olive_drab'
  | 'arctic'
  | 'hazard'
  | 'emerald'
  | 'crimson'
  | 'neon_pulse'
  | 'asiimov'
  | 'obsidian_ruby'
  | 'gold';

export type SkinRarity =
  | 'mil_spec'
  | 'restricted'
  | 'classified'
  | 'covert'
  | 'gold_rare';

export type CaseId = 'vanguard' | 'dragonfire' | 'sovereign';

export interface OwnedWeaponSkin {
  instanceId: string;
  weaponId: WeaponId;
  finishId: WeaponFinishId;
  rarity: SkinRarity;
  wearFloat: number;
  obtainedAt: number;
  caseId: CaseId;
}

export interface CaseWalletState {
  credits: number;
  casesOwned: Record<CaseId, number>;
  inventory: OwnedWeaponSkin[];
  equippedByWeapon: Partial<Record<WeaponId, WeaponFinishId>>;
}

export interface CharacterCustomization {
  callsign: string;
  vest: VestSkinId;
  headgear: HeadgearId;
  ink: StickInkId;
  weaponFinish: WeaponFinishId;
  weaponFinishes?: Partial<Record<WeaponId, WeaponFinishId>>;
}

export type TeamCustomizations = Record<Team, CharacterCustomization>;

export type ControlMode = 'auto' | 'desktop' | 'touch';

export type BloodSetting = 'off' | 'low' | 'normal' | 'high';
export type CameraViewMode = 'first_person' | 'tactical' | 'action';

export interface VisualSettings {
  blood: BloodSetting;
  ragdolls: boolean;
  cameraView?: CameraViewMode;
}

export type WeaponCategory =
  | 'pistol'
  | 'shotgun'
  | 'smg'
  | 'rifle'
  | 'sniper'
  | 'lmg'
  | 'melee';

export type WeaponId =
  | 'usp'
  | 'p2000'
  | 'glock'
  | 'p250'
  | 'dualies'
  | 'fiveseven'
  | 'tec9'
  | 'cz75'
  | 'r8'
  | 'deagle'
  | 'nova'
  | 'sawedoff'
  | 'mag7'
  | 'xm1014'
  | 'negev'
  | 'm249'
  | 'mac10'
  | 'mp9'
  | 'ump45'
  | 'bizon'
  | 'mp7'
  | 'mp5sd'
  | 'p90'
  | 'galil'
  | 'famas'
  | 'ak47'
  | 'm4a1s'
  | 'm4a4'
  | 'sg553'
  | 'aug'
  | 'scout'
  | 'awp'
  | 'g3sg1'
  | 'scar20'
  | 'knife';

export type UtilityId = 'smoke' | 'flash' | 'he' | 'molotov' | 'incendiary';

export type EquippedSlot = 'primary' | 'pistol' | 'melee' | 'utility';

export type GameScreen =
  | 'TITLE'
  | 'PLAYING'
  | 'PAUSED'
  | 'MATCH_OVER';

export type RoundPhase =
  | 'BUY_FREEZE'
  | 'LIVE'
  | 'BOMB_PLANTED'
  | 'ROUND_END';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  category: WeaponCategory;
  teamRestriction?: Team;
  price: number;
  killReward: number;
  damage: number;
  headshotMult: number;
  armorPen: number; // 0..1 fraction of damage ignoring armor
  fireRate: number; // shots per second
  automatic: boolean;
  magSize: number;
  reserveMax: number;
  reloadTime: number; // seconds
  moveSpeedMult: number; // 1.0 = knife baseline (~235 px/s)
  baseInaccuracy: number; // radians at rest
  moveInaccuracy: number; // max added radians at full run
  recoilPerShot: number; // index increment
  recoilDecayRate: number; // index recovery per sec
  maxRecoilSteps: number;
  /** Deterministic CS2-style recoil pattern: [horizontalAngleOffsetRad, verticalLiftPx] */
  sprayPattern: ReadonlyArray<readonly [number, number]>;
  penetrationPower: number; // ability to shoot through wooden crates
  rangeFalloff: number; // damage retained per 500px
  pellets?: number; // for shotguns
  scopeZoom?: number; // e.g., 1.45 for sniper scopes
  silenced?: boolean;
  barrelLength: number;
  color: string;
}

export interface UtilityDef {
  id: UtilityId;
  name: string;
  price: number;
  fuseTime: number;
  teamRestriction?: Team;
}

export interface WeaponSlotState {
  weaponId: WeaponId;
  ammoInMag: number;
  reserveAmmo: number;
}

export interface Agent {
  id: string;
  name: string;
  team: Team;
  isPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  onLadder: boolean;
  aimAngle: number;
  aimPitch: number;
  radius: number;
  hp: number;
  maxHp: number;
  armor: number;
  hasHelmet: boolean;
  hasDefuseKit: boolean;
  hasBomb: boolean;
  money: number;
  totalMoneyEarned: number;
  roundMoneyEarned: number;
  alive: boolean;
  kills: number;
  deaths: number;
  assists: number;
  damageDealt: number;

  // Loadout
  primary: WeaponSlotState | null;
  pistol: WeaponSlotState;
  melee: WeaponSlotState;
  utilities: UtilityId[];
  activeSlot: EquippedSlot;

  // Combat & Recoil State
  fireCooldown: number;
  reloadTimer: number;
  reloading: boolean;
  reloadStage?: number;
  recoilIndex: number; // builds with spray, decays on stop
  recoilKickVisual: number; // gun barrel kickback px
  muzzleFlashTimer: number;
  scoped: boolean;
  inspectTimer?: number;
  flashBlindTimer: number; // 0..3.5s
  hitFlashTimer: number;
  walkPhase: number;
  stepTimer: number;
  isWalking: boolean;

  // Tactical Bot AI State
  aiTargetId: string | null;
  aiLastSeenX: number | null;
  aiLastSeenY: number | null;
  aiLastSeenZ?: number | null;
  aiReactionTimer: number;
  aiBurstTimer: number;
  aiBurstCooldown: number;
  aiWaypointPath: Array<{ x: number; y: number; z?: number }>;
  aiGoalType: 'defend' | 'attack_site' | 'plant' | 'defuse' | 'hunt' | 'investigate';
  aiGoalSite: SiteId;
  aiPathTimer: number;
  aiStrafeDir: number;
  aiStrafeTimer: number;
  aiUtilityCooldown: number;
  respawnTimer?: number;
  spawnProtectTimer?: number;
  skin?: CharacterCustomization;
}

export interface BulletTracer {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  h1?: number;
  h2?: number;
  life: number;
  maxLife: number;
  team: Team;
  isSniper: boolean;
}

export interface ShellCasing {
  x: number;
  y: number;
  z?: number;
  vx: number;
  vy: number;
  vz?: number;
  rot: number;
  vRot: number;
  rx?: number;
  rz?: number;
  life: number;
}

export interface Particle {
  x: number;
  y: number;
  z?: number;
  vx: number;
  vy: number;
  vz?: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity?: number;
  kind?: 'blood' | 'mist' | 'spark' | 'dust' | 'ember';
  bleedSize?: number;
}

export interface RagdollLimb {
  angle: number;
  vel: number;
  target: number;
}

export interface BloodDecal {
  x: number;
  y: number;
  z?: number;
  nx?: number;
  ny?: number;
  nz?: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  angle: number;
  stretch: number;
  variant?: number;
  kind: 'splatter' | 'pool' | 'streak' | 'wall';
}

export interface DeadBody {
  x: number;
  y: number;
  z: number;
  floorZ?: number;
  vx: number;
  vy: number;
  vz: number;
  hipY: number;
  hipVelY: number;
  pitch: number;
  pitchVel: number;
  pitchTarget: number;
  roll: number;
  rollVel: number;
  angle: number;
  angVel: number;
  team: Team;
  headshot: boolean;
  fadeTimer: number;
  ragdoll: boolean;
  settled: boolean;
  trailAccum: number;
  poolRadius: number;
  skin?: CharacterCustomization;
  limbs: {
    head: RagdollLimb;
    spine: RagdollLimb;
    armL: RagdollLimb;
    armR: RagdollLimb;
    elbowL: RagdollLimb;
    elbowR: RagdollLimb;
    legL: RagdollLimb;
    legR: RagdollLimb;
    kneeL: RagdollLimb;
    kneeR: RagdollLimb;
  };
}

export interface SoundRipple {
  x: number;
  y: number;
  z?: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface GrenadeEntity {
  id: string;
  type: UtilityId;
  ownerId: string;
  team: Team;
  x: number;
  y: number;
  z?: number;
  vx: number;
  vy: number;
  vz?: number;
  fuseTimer: number;
}

export interface SmokeCloud {
  x: number;
  y: number;
  z?: number;
  radius: number;
  life: number;
  maxLife: number;
  puffs: Array<{ dx: number; dy: number; r: number; shade: number }>;
}

export interface FireZone {
  id: string;
  ownerId: string;
  team: Team;
  sourceType: 'molotov' | 'incendiary';
  x: number;
  y: number;
  z?: number;
  radius: number;
  life: number;
  maxLife: number;
  tickAccum: number;
}

export interface BombState {
  status: 'carried' | 'dropped' | 'planting' | 'planted' | 'defused' | 'exploded';
  carrierId: string | null;
  x: number;
  y: number;
  z?: number;
  site: SiteId | null;
  plantProgress: number; // 0..2.5s
  defuseProgress: number; // 0..5.0s (or 3.0s with kit)
  defuserId: string | null;
  detonateTimer: number; // counts down from 35s
  beepAccumulator: number;
}

export interface WallRect {
  x: number;
  y: number;
  w: number;
  h: number;
  material: 'concrete' | 'wood' | 'metal';
  penetrable: boolean;
  height: number; // visual 2.5D top thickness
  minElev?: number; // optional base height in world meters (default 0)
  maxElev?: number; // optional top height in world meters
}

export type CardinalSide = 'N' | 'S' | 'E' | 'W';

export interface RailingGap {
  side: CardinalSide;
  from: number; // sim coordinate along side (x for N/S, y for E/W)
  to: number;
}

export interface BuildingPlatform {
  x: number;
  y: number;
  w: number;
  h: number;
  elevation: number; // walkable top surface in world meters
  thickness: number; // slab thickness in meters
  material: 'concrete' | 'wood' | 'metal';
  railingSides?: CardinalSide[];
  railingGaps?: RailingGap[];
  pillars?: boolean;
}

export interface RampZone {
  x: number;
  y: number;
  w: number;
  h: number;
  dir: CardinalSide; // ascending direction: N (-y), S (+y), E (+x), W (-x)
  minElev: number;
  maxElev: number;
  material: 'concrete' | 'wood' | 'metal';
  steps?: number;
}

export interface LadderZone {
  x: number;
  y: number;
  w: number;
  h: number;
  faceDir: CardinalSide; // direction climbing toward the upper surface
  minElev: number;
  maxElev: number;
}

export interface BombSiteZone {
  id: SiteId;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MapCallout {
  name: string;
  x: number;
  y: number;
}

export interface NavWaypoint {
  id: number;
  x: number;
  y: number;
  z?: number;
  neighbors: number[];
  tag?: 'CT_SPAWN' | 'T_SPAWN' | 'SITE_A' | 'SITE_B' | 'SITE_C' | 'MID';
}

export interface TacticalMap {
  id: MapId;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  floorColor: string;
  corridorColor: string;
  walls: WallRect[];
  platforms: BuildingPlatform[];
  ramps: RampZone[];
  ladders: LadderZone[];
  sites: BombSiteZone[];
  ctSpawns: Array<{ x: number; y: number }>;
  tSpawns: Array<{ x: number; y: number }>;
  callouts: MapCallout[];
  waypoints: NavWaypoint[];
}

export interface KillFeedEntry {
  id: string;
  killerId?: string;
  killerName: string;
  killerTeam: Team;
  victimId?: string;
  victimName: string;
  victimTeam: Team;
  weaponId: WeaponId | 'c4' | 'he' | 'molotov' | 'incendiary';
  headshot: boolean;
  wallbang: boolean;
  timestamp: number;
}

export type MatchMode = 'bot' | 'ranked';
export type GameModeType = 'defusal' | 'tdm' | 'ffa';

export interface DamageRecapEntry {
  opponentId: string;
  opponentName: string;
  opponentTeam: Team;
  given: number;
  givenHits: number;
  givenHeadshots: number;
  killedOpponent: boolean;
  taken: number;
  takenHits: number;
  takenHeadshots: number;
  killedByOpponent: boolean;
  lastWeaponId?: WeaponId | 'he' | 'molotov' | 'incendiary';
}

export interface MatchCompletionSummary {
  mode: MatchMode;
  mapId: MapId;
  playerTeam: Team;
  matchWinner: Team;
  ctScore: number;
  tScore: number;
  kills: number;
  deaths: number;
  won: boolean;
  headshots?: number;
  damageDealt?: number;
}

export interface MatchConfig {
  playerTeam: Team;
  difficulty: BotDifficulty;
  mapId: MapId;
  targetWins: number; // e.g., 13 (First to 13, switches sides & points after 7 rounds)
  teamSize: number; // e.g., 4v4 or 5v5
  mode?: MatchMode;
  gameMode?: GameModeType;
  targetKills?: number;
  seasonName?: string;
  onMatchComplete?: (summary: MatchCompletionSummary) => void;
  playerSkin?: CharacterCustomization;
  playerSkins?: TeamCustomizations;
}

export type BotCommand =
  | 'default'
  | 'rush'
  | 'defend_a'
  | 'defend_b'
  | 'defend_c'
  | 'help';

export interface HudSnapshot {
  screen: GameScreen;
  mode: MatchMode;
  gameMode: GameModeType;
  seasonName?: string;
  roundPhase: RoundPhase;
  roundNumber: number;
  ctScore: number;
  tScore: number;
  targetWins: number;
  targetKills: number;
  halftimeAfter: number;
  halftimeSwitched: boolean;
  sideSwitchBanner: boolean;
  phaseTimeLeft: number;
  roundWinner: Team | null;
  roundEndReason: string;
  matchWinner: Team | null;
  matchWinnerId: string | null;
  matchWinnerName: string | null;
  player: {
    alive: boolean;
    team: Team;
    hp: number;
    armor: number;
    hasHelmet: boolean;
    hasDefuseKit: boolean;
    hasBomb: boolean;
    money: number;
    totalMoneyEarned: number;
    roundMoneyEarned: number;
    recentMoneyGain: { amount: number; reason: string } | null;
    activeSlot: EquippedSlot;
    weaponId: WeaponId;
    weaponName: string;
    ammoInMag: number;
    magSize: number;
    reserveAmmo: number;
    reloading: boolean;
    reloadProgress: number;
    scoped: boolean;
    utilities: UtilityId[];
    canBuy: boolean;
    inBuyZone: boolean;
    canPlant: boolean;
    canDefuse: boolean;
    canPickupBomb: boolean;
    callout: string;
    recoilPercent: number;
    elevation: number;
    onLadder: boolean;
    respawnTimer: number;
    spawnProtected: boolean;
    kills: number;
    deaths: number;
    ffaRank: number;
    ffaTotal: number;
  };
  bomb: {
    status: BombState['status'];
    site: SiteId | null;
    detonateTimer: number;
    plantProgress: number;
    defuseProgress: number;
    defuseMax: number;
  };
  hasSiteC: boolean;
  ctAlive: number;
  tAlive: number;
  killFeed: KillFeedEntry[];
  damageRecap: DamageRecapEntry[];
  agentsSummary: Array<{
    id: string;
    name: string;
    team: Team;
    isPlayer: boolean;
    alive: boolean;
    kills: number;
    deaths: number;
    assists: number;
    damageDealt: number;
    money: number;
    moneyEarned: number;
    weaponId: WeaponId;
  }>;
  ffaStandings: Array<{
    id: string;
    name: string;
    isPlayer: boolean;
    alive: boolean;
    kills: number;
    deaths: number;
    damageDealt: number;
    weaponId: WeaponId;
  }>;
  spectatingName: string | null;
  controllingBotName: string | null;
  canTakeControl: boolean;
  spectateCount: number;
  teamCommand: BotCommand;
  minimap: MinimapSnapshot;
}

export interface MinimapAlly {
  id: string;
  name: string;
  x: number;
  y: number;
  aimAngle: number;
  team: Team;
  isControlled: boolean;
  hasBomb: boolean;
}

export interface MinimapEnemyPing {
  id: string;
  x: number;
  y: number;
  aimAngle: number;
  revealedBy: 'sight' | 'attack';
  ttlRatio: number;
}

export interface MinimapSnapshot {
  mapId: MapId;
  playerTeam: Team;
  allies: MinimapAlly[];
  enemies: MinimapEnemyPing[];
  bomb: {
    status: BombState['status'];
    x: number;
    y: number;
  } | null;
}

export interface InputState {
  moveX: number;
  moveY: number;
  walk: boolean;
  jump: boolean;
  aimWorldX: number;
  aimWorldY: number;
  aimAngleOverride: number | null; // used by mobile twin-stick
  firing: boolean;
  justFired: boolean;
  justPressedReload: boolean;
  justPressedUse: boolean;
  holdUse: boolean;
  justPressedScope: boolean;
  justPressedInspect: boolean;
  justSelectedSlot: EquippedSlot | null;
  justPressedThrowUtility: boolean;
  scoreboardHeld: boolean;
}

export const WEAPON_INSPECT_DURATION = 2.6;
