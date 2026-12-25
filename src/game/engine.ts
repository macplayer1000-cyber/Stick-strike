import { soundEngine } from './audio';
import {
  computeBotIntent,
  performBotBuy,
  performDeathmatchBotLoadout,
} from './botAI';
import { TACTICAL_MAPS } from './maps';
import { SIM_TO_WORLD } from './models3d';
import { Renderer3D } from './renderer3d';
import {
  resolveAgentWeaponFinishId,
  resolveWeaponFinishColor,
  sanitizeCallsign,
} from './skins';
import { loadVisualSettings } from './settings';
import {
  Agent,
  BloodDecal,
  BombState,
  BotCommand,
  BulletTracer,
  CameraViewMode,
  CharacterCustomization,
  DamageRecapEntry,
  DeadBody,
  EquippedSlot,
  FireZone,
  GameModeType,
  GameScreen,
  GrenadeEntity,
  HudSnapshot,
  InputState,
  KillFeedEntry,
  MapId,
  MatchCompletionSummary,
  MatchConfig,
  MatchMode,
  MinimapAlly,
  MinimapEnemyPing,
  MinimapSnapshot,
  Particle,
  RagdollLimb,
  RoundPhase,
  ShellCasing,
  SiteId,
  SmokeCloud,
  SoundRipple,
  TacticalMap,
  Team,
  UtilityId,
  VisualSettings,
  WallRect,
  WEAPON_INSPECT_DURATION,
  WeaponFinishId,
  WeaponId,
} from './types';
import {
  castBulletEnvironment3D,
  getSupportElevationAt,
  hasLineOfSight3D,
  intersectRaySurfaceWithNormal3D,
  resolveCircleWalls3D,
  resolveMove3D,
  SurfaceHit3D,
} from './visibility';
import {
  DEFUSE_KIT_PRICE,
  getStarterPistol,
  getWeaponShortName,
  KEVLAR_HELMET_PRICE,
  KEVLAR_PRICE,
  MAX_UTILITIES,
  UTILITIES,
  WEAPONS,
} from './weapons';

const CT_NAMES = ['Vanguard', 'Apex', 'Cipher', 'Kestrel', 'Warden'];
const T_NAMES = ['Viper', 'Reaper', 'Ash', 'Cobalt', 'Jackal'];
const FFA_BOT_NAMES = [
  'Vanguard',
  'Viper',
  'Cipher',
  'Reaper',
  'Kestrel',
  'Jackal',
  'Warden',
  'Cobalt',
  'Apex',
  'Ash',
];
const FFA_BOT_SKINS: CharacterCustomization[] = [
  { callsign: '', vest: 'crimson', headgear: 'mask', ink: 'classic', weaponFinish: 'crimson' },
  { callsign: '', vest: 'cyan', headgear: 'visor', ink: 'classic', weaponFinish: 'standard' },
  { callsign: '', vest: 'emerald', headgear: 'nvg', ink: 'classic', weaponFinish: 'emerald' },
  { callsign: '', vest: 'violet', headgear: 'beanie', ink: 'classic', weaponFinish: 'asiimov' },
  { callsign: '', vest: 'gold', headgear: 'beret', ink: 'classic', weaponFinish: 'gold' },
  { callsign: '', vest: 'arctic', headgear: 'shades', ink: 'classic', weaponFinish: 'standard' },
  { callsign: '', vest: 'obsidian', headgear: 'cap', ink: 'classic', weaponFinish: 'crimson' },
];

const BASE_MOVE_SPEED = 225;
const WALK_SPEED_MULT = 0.52;
const BUY_FREEZE_DURATION = 7.0;
const ROUND_LIVE_DURATION = 120.0;
const DM_MATCH_DURATION = 240.0;
const TDM_RESPAWN_DELAY = 2.5;
const FFA_RESPAWN_DELAY = 2.0;
const DM_SPAWN_PROTECT_DURATION = 1.5;
const BOMB_DETONATE_TIME = 35.0;
const BOMB_PLANT_TIME = 2.4;
const BOMB_DEFUSE_TIME_BASE = 5.0;
const BOMB_DEFUSE_TIME_KIT = 3.0;
const ROUND_END_DURATION = 3.6;

interface DroppedGun {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  angle: number;
  angVel: number;
  weaponId: WeaponId;
  finishColor: string | null;
  finishId?: WeaponFinishId;
  settled: boolean;
}

interface ScorchMark {
  x: number;
  y: number;
  z?: number;
  radius: number;
  alpha: number;
}

interface Shockwave {
  x: number;
  y: number;
  z?: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  lineWidth: number;
}

interface SlashArc {
  x: number;
  y: number;
  z?: number;
  angle: number;
  life: number;
  maxLife: number;
}

export class GameEngine {
  private container: HTMLElement;
  private renderer3d: Renderer3D;
  private overlayCanvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private running = false;
  private lastFrameTime = 0;

  private screen: GameScreen = 'TITLE';
  private config: MatchConfig = {
    playerTeam: 'CT',
    difficulty: 'tactical',
    mapId: 'dust_yard',
    targetWins: 13,
    teamSize: 4,
  };

  private map: TacticalMap = TACTICAL_MAPS.dust_yard;
  private agents: Agent[] = [];
  private tracers: BulletTracer[] = [];
  private casings: ShellCasing[] = [];
  private particles: Particle[] = [];
  private bodies: DeadBody[] = [];
  private bloodDecals: BloodDecal[] = [];
  private droppedGuns: DroppedGun[] = [];
  private scorchMarks: ScorchMark[] = [];
  private shockwaves: Shockwave[] = [];
  private slashArcs: SlashArc[] = [];
  private ripples: SoundRipple[] = [];
  private grenades: GrenadeEntity[] = [];
  private smokes: SmokeCloud[] = [];
  private fireZones: FireZone[] = [];
  private killFeed: KillFeedEntry[] = [];
  private roundKillCounts: Map<string, number> = new Map();
  private roundDamageRecap: Map<string, DamageRecapEntry> = new Map();
  private playerMatchHeadshots = 0;
  private minimapAttackReveals: Map<
    string,
    { x: number; y: number; ttl: number; maxTtl: number }
  > = new Map();
  private visualSettings: VisualSettings = loadVisualSettings();
  private hitmarkerTimer = 0;
  private hitmarkerMaxTimer = 0.22;
  private hitmarkerHeadshot = false;
  private hitmarkerKill = false;

  private roundNumber = 1;
  private ctScore = 0;
  private tScore = 0;
  private ctLossStreak = 0;
  private tLossStreak = 0;
  private halftimeSwitched = false;
  private sideSwitchBannerTimer = 0;
  private roundPhase: RoundPhase = 'LIVE';
  private phaseTimer = 0;
  private roundWinner: Team | null = null;
  private roundEndReason = '';
  private matchWinner: Team | null = null;
  private matchWinnerId: string | null = null;
  private matchWinnerName: string | null = null;
  private gameMode: GameModeType = 'defusal';
  private targetKills = 25;
  private teamCommand: BotCommand = 'default';
  private controlledBotId: string | null = null;
  private spectatingAgentId: string | null = null;
  private recentMoneyGain: { amount: number; reason: string; timer: number } | null = null;

  private bomb: BombState = this.createFreshBomb();
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private camX = 800;
  private camY = 550;
  private titlePanAngle = 0;

  private input: InputState = {
    moveX: 0,
    moveY: 0,
    walk: false,
    jump: false,
    aimWorldX: 800,
    aimWorldY: 550,
    aimAngleOverride: null,
    firing: false,
    justFired: false,
    justPressedReload: false,
    justPressedUse: false,
    holdUse: false,
    justPressedScope: false,
    justPressedInspect: false,
    justSelectedSlot: null,
    justPressedThrowUtility: false,
    scoreboardHeld: false,
  };

  // Track raw mouse screen coordinates + continuous FPS turn rates
  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private hasMouseMoved = false;
  private lookYawRate = 0;
  private lookPitchRate = 0;

  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private hudSyncAccumulator = 0;

  // Match Mode & Ranked State
  private mode: MatchMode = 'bot';
  private seasonName?: string;
  private matchCompleteReported = false;
  private onMatchComplete?: (summary: MatchCompletionSummary) => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void
  ) {
    this.container = container;
    this.renderer3d = new Renderer3D(container);

    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.style.position = 'absolute';
    this.overlayCanvas.style.inset = '0';
    this.overlayCanvas.style.width = '100%';
    this.overlayCanvas.style.height = '100%';
    this.overlayCanvas.style.pointerEvents = 'none';
    this.overlayCanvas.style.display = 'block';
    this.container.appendChild(this.overlayCanvas);

    const context = this.overlayCanvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D overlay canvas context');
    }
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;

    this.setupTitleSkirmish();
    this.render(0.016);
    this.renderer3d.precompile();
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastFrameTime = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      this.update(dt);
      this.render(dt);

      this.renderer3d.scheduleNextFrame(tick);
    };
    this.renderer3d.scheduleNextFrame(tick);
  }

  public destroy(): void {
    this.running = false;
    this.renderer3d.dispose();
    if (this.overlayCanvas.parentNode === this.container) {
      this.container.removeChild(this.overlayCanvas);
    }
  }

  public resize(width: number, height: number, dpr: number): void {
    this.renderer3d.resize(width, height, dpr);
    const effectiveDpr = Math.min(dpr, 2);
    this.overlayCanvas.width = Math.max(1, Math.floor(width * effectiveDpr));
    this.overlayCanvas.height = Math.max(1, Math.floor(height * effectiveDpr));
    this.ctx.setTransform(effectiveDpr, 0, 0, effectiveDpr, 0, 0);
  }

  public getScreen(): GameScreen {
    return this.screen;
  }

  public getCameraView(): CameraViewMode {
    return this.visualSettings.cameraView ?? 'first_person';
  }

  public setVisualSettings(settings: VisualSettings): void {
    this.visualSettings = { ...settings };
    if (this.visualSettings.blood === 'off') {
      this.bloodDecals = [];
      for (const b of this.bodies) {
        b.poolRadius = 0;
      }
    }
  }

  public startBotMatch(config: MatchConfig): void {
    soundEngine.unlock();
    this.mode = config.mode ?? 'bot';
    this.gameMode = this.mode === 'ranked' ? 'defusal' : (config.gameMode ?? 'defusal');
    this.targetKills =
      config.targetKills ?? (this.gameMode === 'ffa' ? 20 : 25);
    this.seasonName = config.seasonName;
    this.onMatchComplete = config.onMatchComplete;
    this.matchCompleteReported = false;
    this.config = {
      ...config,
      mode: this.mode,
      gameMode: this.gameMode,
      targetKills: this.targetKills,
    };
    this.map = TACTICAL_MAPS[config.mapId];
    this.roundNumber = 1;
    this.ctScore = 0;
    this.tScore = 0;
    this.ctLossStreak = 0;
    this.tLossStreak = 0;
    this.halftimeSwitched = false;
    this.sideSwitchBannerTimer = 0;
    this.matchWinner = null;
    this.matchWinnerId = null;
    this.matchWinnerName = null;
    this.roundWinner = null;
    this.roundEndReason = '';
    this.killFeed = [];
    this.roundDamageRecap.clear();
    this.playerMatchHeadshots = 0;
    this.minimapAttackReveals.clear();
    this.recentMoneyGain = null;
    this.screen = 'PLAYING';

    this.createTeams(false);
    this.beginRound();
    this.pushHudSnapshot();
  }

  public returnToTitle(): void {
    this.mode = 'bot';
    this.gameMode = 'defusal';
    this.seasonName = undefined;
    this.onMatchComplete = undefined;
    this.matchCompleteReported = false;
    this.screen = 'TITLE';
    this.setupTitleSkirmish();
    this.pushHudSnapshot();
  }

  public setPaused(paused: boolean): void {
    if (this.screen === 'PLAYING' && paused) {
      this.screen = 'PAUSED';
      this.clearInputs();
      this.pushHudSnapshot();
    } else if (this.screen === 'PAUSED' && !paused) {
      this.screen = 'PLAYING';
      this.lastFrameTime = performance.now();
      this.pushHudSnapshot();
    }
  }

  public clearInputs(): void {
    this.input.moveX = 0;
    this.input.moveY = 0;
    this.input.walk = false;
    this.input.jump = false;
    this.input.firing = false;
    this.input.justFired = false;
    this.input.holdUse = false;
    this.input.justPressedInspect = false;
    this.input.scoreboardHeld = false;
    this.lookYawRate = 0;
    this.lookPitchRate = 0;
  }

  public setMovementInput(mx: number, my: number, walk: boolean): void {
    this.input.moveX = mx;
    this.input.moveY = my;
    this.input.walk = walk;
  }

  public setJumpHeld(held: boolean): void {
    this.input.jump = held;
  }

  public setMouseScreen(sx: number, sy: number): void {
    this.mouseScreenX = sx;
    this.mouseScreenY = sy;
    this.hasMouseMoved = true;
    this.input.aimAngleOverride = null;
  }

  public applyLookDelta(deltaX: number, deltaY: number): void {
    if (this.screen !== 'PLAYING') return;
    const controlled = this.getControlledAgent();
    if (!controlled || !controlled.alive) return;
    const def = this.getActiveWeaponDef(controlled);
    const scopeScale = controlled.scoped
      ? def.category === 'sniper'
        ? 0.34
        : 0.62
      : 1.0;
    const sens = 0.0023 * scopeScale;
    controlled.aimAngle += deltaX * sens;
    while (controlled.aimAngle > Math.PI) controlled.aimAngle -= Math.PI * 2;
    while (controlled.aimAngle <= -Math.PI) controlled.aimAngle += Math.PI * 2;
    controlled.aimPitch = Math.max(
      -1.12,
      Math.min(1.12, controlled.aimPitch - deltaY * sens)
    );
  }

  public setLookRates(yawRate: number, pitchRate: number): void {
    this.lookYawRate = yawRate;
    this.lookPitchRate = pitchRate;
  }

  public setAimAngleOverride(angle: number | null): void {
    this.input.aimAngleOverride = angle;
  }

  public setFiring(firing: boolean, edgeTrigger = false): void {
    this.input.firing = firing;
    if (edgeTrigger) this.input.justFired = true;
  }

  public triggerReload(): void {
    this.input.justPressedReload = true;
  }

  public setUseHeld(held: boolean, edge = false): void {
    this.input.holdUse = held;
    if (edge) this.input.justPressedUse = true;
  }

  public triggerScope(): void {
    this.input.justPressedScope = true;
  }

  public triggerInspect(): void {
    this.input.justPressedInspect = true;
  }

  public selectSlot(slot: EquippedSlot): void {
    this.input.justSelectedSlot = slot;
  }

  public setTeamCommand(cmd: BotCommand): void {
    if (this.gameMode === 'ffa') return;
    const resolvedCmd =
      cmd === 'defend_c' && !this.map.sites.some((s) => s.id === 'C')
        ? 'defend_b'
        : cmd;
    this.teamCommand = resolvedCmd;
    for (const a of this.agents) {
      if (!a.isPlayer && a.team === this.config.playerTeam) {
        a.aiPathTimer = 0;
        a.aiWaypointPath = [];
      }
    }
    soundEngine.unlock();
    this.pushHudSnapshot();
  }

  public triggerThrowUtility(): void {
    this.input.justPressedThrowUtility = true;
  }

  public setScoreboardHeld(held: boolean): void {
    this.input.scoreboardHeld = held;
    this.pushHudSnapshot();
  }

  public cycleSpectateTarget(dir: 1 | -1): void {
    if (this.screen !== 'PLAYING' || this.gameMode !== 'defusal') return;
    const controlled = this.getControlledAgent();
    if (controlled && controlled.alive) return;

    const livingTeammates = this.agents.filter(
      (a) => a.team === this.config.playerTeam && a.alive
    );
    if (livingTeammates.length <= 1) return;

    const currentIdx = livingTeammates.findIndex(
      (a) => a.id === this.spectatingAgentId
    );
    const baseIdx = currentIdx >= 0 ? currentIdx : 0;
    const nextIdx =
      (baseIdx + dir + livingTeammates.length) % livingTeammates.length;
    this.spectatingAgentId = livingTeammates[nextIdx].id;
    this.pushHudSnapshot();
  }

  public takeControlOfSpectatedBot(): boolean {
    if (
      this.screen !== 'PLAYING' ||
      this.gameMode !== 'defusal' ||
      (this.roundPhase !== 'LIVE' && this.roundPhase !== 'BOMB_PLANTED')
    ) {
      return false;
    }

    const controlled = this.getControlledAgent();
    if (controlled && controlled.alive) return false;

    const target = this.getCameraTarget();
    if (
      !target ||
      !target.alive ||
      target.team !== this.config.playerTeam ||
      target.isPlayer
    ) {
      return false;
    }

    this.controlledBotId = target.id;
    this.spectatingAgentId = null;

    target.aiTargetId = null;
    target.aiLastSeenX = null;
    target.aiLastSeenY = null;
    target.aiWaypointPath = [];
    target.aiBurstTimer = 0;
    target.aiBurstCooldown = 0;

    this.clearInputs();
    this.input.justPressedReload = false;
    this.input.justPressedUse = false;
    this.input.justPressedScope = false;
    this.input.justPressedInspect = false;
    this.input.justSelectedSlot = null;
    this.input.justPressedThrowUtility = false;

    soundEngine.unlock();
    this.pushHudSnapshot();
    return true;
  }

  public buyWeapon(weaponId: WeaponId): boolean {
    const player = this.getPlayer();
    if (!player || !this.canPlayerBuy(player)) return false;
    const def = WEAPONS[weaponId];
    if (!def) return false;
    const isDm = this.gameMode !== 'defusal';
    if (!isDm && def.teamRestriction && def.teamRestriction !== player.team) {
      return false;
    }
    const cost = isDm ? 0 : def.price;
    if (player.money < cost) return false;

    player.money -= cost;
    if (def.category === 'pistol') {
      player.pistol = {
        weaponId,
        ammoInMag: def.magSize,
        reserveAmmo: def.reserveMax,
      };
      player.activeSlot = 'pistol';
    } else {
      player.primary = {
        weaponId,
        ammoInMag: def.magSize,
        reserveAmmo: def.reserveMax,
      };
      player.activeSlot = 'primary';
    }
    player.reloading = false;
    player.reloadTimer = 0;
    player.reloadStage = 0;
    player.scoped = false;
    soundEngine.playBuy();
    this.pushHudSnapshot();
    return true;
  }

  public buyGear(kind: 'kevlar' | 'kevlar_helmet' | 'defuse_kit' | UtilityId): boolean {
    const player = this.getPlayer();
    if (!player || !this.canPlayerBuy(player)) return false;
    const isDm = this.gameMode !== 'defusal';

    if (kind === 'kevlar') {
      const cost = isDm ? 0 : KEVLAR_PRICE;
      if (player.armor >= 100 || player.money < cost) return false;
      player.money -= cost;
      player.armor = 100;
    } else if (kind === 'kevlar_helmet') {
      const baseCost = player.armor >= 100 && !player.hasHelmet ? 350 : KEVLAR_HELMET_PRICE;
      const cost = isDm ? 0 : baseCost;
      if ((player.armor >= 100 && player.hasHelmet) || player.money < cost) return false;
      player.money -= cost;
      player.armor = 100;
      player.hasHelmet = true;
    } else if (kind === 'defuse_kit') {
      if (isDm || player.team !== 'CT' || player.hasDefuseKit || player.money < DEFUSE_KIT_PRICE) {
        return false;
      }
      player.money -= DEFUSE_KIT_PRICE;
      player.hasDefuseKit = true;
    } else if (
      kind === 'smoke' ||
      kind === 'flash' ||
      kind === 'he' ||
      kind === 'molotov' ||
      kind === 'incendiary'
    ) {
      const def = UTILITIES[kind];
      if (!isDm && def.teamRestriction && def.teamRestriction !== player.team) {
        return false;
      }
      const cost = isDm ? 0 : def.price;
      if (player.utilities.length >= MAX_UTILITIES || player.money < cost) {
        return false;
      }
      player.money -= cost;
      player.utilities.push(kind);
    }

    soundEngine.playBuy();
    this.pushHudSnapshot();
    return true;
  }

  private setupTitleSkirmish(): void {
    this.gameMode = 'defusal';
    this.matchWinner = null;
    this.matchWinnerId = null;
    this.matchWinnerName = null;
    this.map = TACTICAL_MAPS.dust_yard;
    this.config = {
      playerTeam: 'CT',
      difficulty: 'tactical',
      mapId: 'dust_yard',
      targetWins: 13,
      teamSize: 4,
    };
    this.roundNumber = 3;
    this.ctScore = 2;
    this.tScore = 1;
    this.halftimeSwitched = false;
    this.sideSwitchBannerTimer = 0;
    this.recentMoneyGain = null;
    this.minimapAttackReveals.clear();
    this.createTeams(true);
    this.beginRound(true);
  }

  private createFreshBomb(): BombState {
    return {
      status: 'carried',
      carrierId: null,
      x: 0,
      y: 0,
      z: 0,
      site: null,
      plantProgress: 0,
      defuseProgress: 0,
      defuserId: null,
      detonateTimer: BOMB_DETONATE_TIME,
      beepAccumulator: 0,
    };
  }

  private createTeams(botsOnly: boolean): void {
    this.agents = [];
    const activePlayerSkin =
      this.config.playerSkins?.[this.config.playerTeam] ?? this.config.playerSkin;
    const customCallsign = sanitizeCallsign(activePlayerSkin?.callsign ?? '');
    const playerName = customCallsign || 'You';
    const isDm = !botsOnly && this.gameMode !== 'defusal';

    if (!botsOnly && this.gameMode === 'ffa') {
      const totalFfa = 8;
      this.agents.push(
        this.makeAgent(
          'you',
          playerName,
          this.config.playerTeam,
          true,
          16000,
          activePlayerSkin
        )
      );
      for (let i = 1; i < totalFfa; i++) {
        const botTeam: Team = i % 2 === 0 ? 'CT' : 'T';
        this.agents.push(
          this.makeAgent(
            `ffa_${i}`,
            FFA_BOT_NAMES[(i - 1) % FFA_BOT_NAMES.length],
            botTeam,
            false,
            16000,
            FFA_BOT_SKINS[(i - 1) % FFA_BOT_SKINS.length]
          )
        );
      }
      return;
    }

    const size = this.config.teamSize;
    for (let i = 0; i < size; i++) {
      const ctIsPlayer = !botsOnly && this.config.playerTeam === 'CT' && i === 0;
      this.agents.push(
        this.makeAgent(
          `ct_${i}`,
          ctIsPlayer ? playerName : CT_NAMES[i % CT_NAMES.length],
          'CT',
          ctIsPlayer,
          botsOnly || isDm ? 16000 : 800,
          ctIsPlayer ? activePlayerSkin : undefined
        )
      );
    }

    for (let i = 0; i < size; i++) {
      const tIsPlayer = !botsOnly && this.config.playerTeam === 'T' && i === 0;
      this.agents.push(
        this.makeAgent(
          `t_${i}`,
          tIsPlayer ? playerName : T_NAMES[i % T_NAMES.length],
          'T',
          tIsPlayer,
          botsOnly || isDm ? 16000 : 800,
          tIsPlayer ? activePlayerSkin : undefined
        )
      );
    }
  }

  private makeAgent(
    id: string,
    name: string,
    team: Team,
    isPlayer: boolean,
    money: number,
    skin?: CharacterCustomization
  ): Agent {
    const starter = getStarterPistol(team);
    const pDef = WEAPONS[starter];
    const sitePool = this.map.sites;
    const defaultSite: SiteId =
      sitePool[Math.floor(Math.random() * sitePool.length)]?.id ?? 'A';
    return {
      id,
      name,
      team,
      isPlayer,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      grounded: true,
      onLadder: false,
      aimAngle: team === 'CT' ? 0 : Math.PI,
      aimPitch: 0,
      radius: 14,
      hp: 100,
      maxHp: 100,
      armor: 0,
      hasHelmet: false,
      hasDefuseKit: false,
      hasBomb: false,
      money,
      totalMoneyEarned: 0,
      roundMoneyEarned: 0,
      alive: true,
      kills: 0,
      deaths: 0,
      assists: 0,
      damageDealt: 0,
      primary: null,
      pistol: {
        weaponId: starter,
        ammoInMag: pDef.magSize,
        reserveAmmo: pDef.reserveMax,
      },
      melee: {
        weaponId: 'knife',
        ammoInMag: 0,
        reserveAmmo: 0,
      },
      utilities: [],
      activeSlot: 'pistol',
      fireCooldown: 0,
      reloadTimer: 0,
      reloading: false,
      reloadStage: 0,
      recoilIndex: 0,
      recoilKickVisual: 0,
      muzzleFlashTimer: 0,
      scoped: false,
      inspectTimer: 0,
      flashBlindTimer: 0,
      hitFlashTimer: 0,
      walkPhase: 0,
      stepTimer: 0,
      isWalking: false,
      aiTargetId: null,
      aiLastSeenX: null,
      aiLastSeenY: null,
      aiLastSeenZ: null,
      aiReactionTimer: 0,
      aiBurstTimer: 0,
      aiBurstCooldown: 0,
      aiWaypointPath: [],
      aiGoalType: team === 'CT' ? 'defend' : 'attack_site',
      aiGoalSite: defaultSite,
      aiPathTimer: 0,
      aiStrafeDir: 1,
      aiStrafeTimer: 0.5,
      aiUtilityCooldown: 1.5,
      respawnTimer: 0,
      spawnProtectTimer: 0,
      skin,
    };
  }

  private isEnemy(a: Agent, b: Agent): boolean {
    if (a.id === b.id) return false;
    if (this.gameMode === 'ffa') return true;
    return a.team !== b.team;
  }

  private giveDeathmatchStarterGear(a: Agent): void {
    a.armor = 100;
    a.hasHelmet = true;
    a.hasDefuseKit = false;
    if (!a.primary) {
      const primaryId: WeaponId = a.team === 'CT' ? 'm4a4' : 'ak47';
      const pDef = WEAPONS[primaryId];
      a.primary = {
        weaponId: primaryId,
        ammoInMag: pDef.magSize,
        reserveAmmo: pDef.reserveMax,
      };
    } else {
      const pDef = WEAPONS[a.primary.weaponId];
      a.primary.ammoInMag = pDef.magSize;
      a.primary.reserveAmmo = pDef.reserveMax;
    }
    const pd = WEAPONS[a.pistol.weaponId];
    a.pistol.ammoInMag = pd.magSize;
    a.pistol.reserveAmmo = pd.reserveMax;
    a.activeSlot = 'primary';
    if (a.utilities.length === 0) {
      a.utilities = ['he', 'flash'];
    }
  }

  private findBestRespawnPoint(agent: Agent): { x: number; y: number } {
    const siteAnchors = this.map.sites.map((s) => ({
      x: s.x + s.w * 0.5,
      y: s.y + s.h * 0.5,
    }));
    const candidates =
      this.gameMode === 'ffa'
        ? [...this.map.ctSpawns, ...this.map.tSpawns, ...siteAnchors]
        : agent.team === 'CT'
        ? [...this.map.ctSpawns, ...siteAnchors]
        : [...this.map.tSpawns, ...siteAnchors];

    const livingEnemies = this.agents.filter(
      (other) => other.alive && this.isEnemy(agent, other)
    );

    let best = candidates[0] ?? { x: this.map.width * 0.5, y: this.map.height * 0.5 };
    let bestScore = -Infinity;

    for (const pt of candidates) {
      let minEnemyDist = 9999;
      for (const enemy of livingEnemies) {
        const d = Math.hypot(enemy.x - pt.x, enemy.y - pt.y);
        if (d < minEnemyDist) minEnemyDist = d;
      }
      const inFire = this.fireZones.some(
        (fz) => Math.hypot(fz.x - pt.x, fz.y - pt.y) < fz.radius + 45
      );
      const score = minEnemyDist - (inFire ? 1000 : 0) + Math.random() * 45;
      if (score > bestScore) {
        bestScore = score;
        best = pt;
      }
    }
    return best;
  }

  private respawnAgent(agent: Agent): void {
    const pt = this.findBestRespawnPoint(agent);
    const siteIds: SiteId[] = this.map.sites.map((s) => s.id);
    const randomSite = siteIds[Math.floor(Math.random() * siteIds.length)] ?? 'A';

    agent.x = pt.x;
    agent.y = pt.y;
    agent.z = 0;
    agent.vx = 0;
    agent.vy = 0;
    agent.vz = 0;
    agent.grounded = true;
    agent.onLadder = false;
    agent.aimAngle = Math.atan2(
      this.map.height * 0.5 - pt.y,
      this.map.width * 0.5 - pt.x
    );
    agent.aimPitch = 0;
    agent.hp = 100;
    agent.alive = true;
    agent.hasBomb = false;
    agent.reloading = false;
    agent.reloadTimer = 0;
    agent.reloadStage = 0;
    agent.fireCooldown = 0;
    agent.recoilIndex = 0;
    agent.recoilKickVisual = 0;
    agent.muzzleFlashTimer = 0;
    agent.scoped = false;
    agent.inspectTimer = 0;
    agent.flashBlindTimer = 0;
    agent.hitFlashTimer = 0;
    agent.aiTargetId = null;
    agent.aiLastSeenX = null;
    agent.aiLastSeenY = null;
    agent.aiLastSeenZ = null;
    agent.aiWaypointPath = [];
    agent.aiGoalSite = randomSite;
    agent.aiPathTimer = 0;
    agent.respawnTimer = 0;
    agent.spawnProtectTimer = DM_SPAWN_PROTECT_DURATION;
    this.minimapAttackReveals.delete(agent.id);

    if (agent.isPlayer) {
      this.roundDamageRecap.clear();
      this.giveDeathmatchStarterGear(agent);
    } else {
      performDeathmatchBotLoadout(agent, this.gameMode === 'ffa');
    }
  }

  private beginRound(skipFreeze = false): void {
    this.tracers = [];
    this.casings = [];
    this.particles = [];
    this.bodies = [];
    this.bloodDecals = [];
    this.droppedGuns = [];
    this.scorchMarks = [];
    this.shockwaves = [];
    this.slashArcs = [];
    this.ripples = [];
    this.roundKillCounts.clear();
    this.roundDamageRecap.clear();
    this.minimapAttackReveals.clear();
    this.hitmarkerTimer = 0;
    this.grenades = [];
    this.smokes = [];
    this.fireZones = [];
    this.roundWinner = null;
    this.roundEndReason = '';
    this.teamCommand = 'default';
    this.controlledBotId = null;
    this.spectatingAgentId = null;

    const isDm = this.screen !== 'TITLE' && this.gameMode !== 'defusal';
    this.roundPhase = isDm || skipFreeze ? 'LIVE' : 'BUY_FREEZE';
    this.phaseTimer = isDm
      ? DM_MATCH_DURATION
      : skipFreeze
      ? ROUND_LIVE_DURATION
      : BUY_FREEZE_DURATION;

    this.bomb = this.createFreshBomb();
    if (isDm) {
      this.bomb.status = 'defused';
      this.bomb.carrierId = null;
    }
    const siteIds: SiteId[] = this.map.sites.map((s) => s.id);

    if (isDm && this.gameMode === 'ffa') {
      const ffaSpawns = [
        ...this.map.ctSpawns,
        ...this.map.tSpawns,
        ...this.map.sites.map((s) => ({ x: s.x + s.w * 0.5, y: s.y + s.h * 0.5 })),
      ];
      this.agents.forEach((a, idx) => {
        const sp = ffaSpawns[idx % ffaSpawns.length];
        const assignedSite = siteIds[idx % siteIds.length] ?? 'A';
        this.resetAgentForRound(a, sp.x, sp.y, assignedSite);
        a.aimAngle = Math.atan2(
          this.map.height * 0.5 - sp.y,
          this.map.width * 0.5 - sp.x
        );
        a.respawnTimer = 0;
        a.spawnProtectTimer = DM_SPAWN_PROTECT_DURATION;
        if (a.isPlayer) {
          this.giveDeathmatchStarterGear(a);
        } else {
          performDeathmatchBotLoadout(a, true);
        }
      });
      const player = this.getPlayer();
      if (player) {
        this.camX = player.x;
        this.camY = player.y;
      }
      return;
    }

    const tStrategySite: SiteId =
      siteIds[Math.floor(Math.random() * siteIds.length)] ?? 'A';
    const altSites = siteIds.filter((id) => id !== tStrategySite);
    const lurkSite: SiteId =
      altSites[Math.floor(Math.random() * altSites.length)] ?? tStrategySite;

    const ctAgents = this.agents.filter((a) => a.team === 'CT');
    const tAgents = this.agents.filter((a) => a.team === 'T');

    ctAgents.forEach((a, idx) => {
      const sp = this.map.ctSpawns[idx % this.map.ctSpawns.length];
      const assignedSite = siteIds[idx % siteIds.length] ?? 'A';
      this.resetAgentForRound(a, sp.x, sp.y, assignedSite);
      if (isDm) {
        a.respawnTimer = 0;
        a.spawnProtectTimer = DM_SPAWN_PROTECT_DURATION;
        if (a.isPlayer) this.giveDeathmatchStarterGear(a);
        else performDeathmatchBotLoadout(a, false);
      }
    });

    // Give C4 to first T bot or player if T (only in Bomb Defusal)
    const bombCarrierIdx = tAgents.findIndex((a) => !a.isPlayer);
    const carrierIndex = bombCarrierIdx >= 0 ? bombCarrierIdx : 0;

    tAgents.forEach((a, idx) => {
      const sp = this.map.tSpawns[idx % this.map.tSpawns.length];
      const siteForT =
        idx !== carrierIndex && idx === tAgents.length - 1 && tAgents.length >= 3
          ? lurkSite
          : tStrategySite;
      this.resetAgentForRound(a, sp.x, sp.y, siteForT);
      if (isDm) {
        a.respawnTimer = 0;
        a.spawnProtectTimer = DM_SPAWN_PROTECT_DURATION;
        if (a.isPlayer) this.giveDeathmatchStarterGear(a);
        else performDeathmatchBotLoadout(a, false);
      } else if (idx === carrierIndex) {
        a.hasBomb = true;
        this.bomb.carrierId = a.id;
        this.bomb.x = a.x;
        this.bomb.y = a.y;
        this.bomb.z = a.z;
      }
    });

    if (!isDm) {
      const halftimeAfter = this.getHalftimeAfterRound();
      const isPistolRound =
        this.roundNumber === 1 ||
        (this.halftimeSwitched &&
          halftimeAfter > 0 &&
          this.roundNumber === halftimeAfter + 1);
      // Bot purchasing for Bomb Defusal
      for (const bot of ctAgents) {
        if (!bot.isPlayer) performBotBuy(bot, this.roundNumber, ctAgents, isPistolRound);
      }
      for (const bot of tAgents) {
        if (!bot.isPlayer) performBotBuy(bot, this.roundNumber, tAgents, isPistolRound);
      }
    }

    // Center camera on player immediately
    const player = this.getPlayer();
    if (player) {
      this.camX = player.x;
      this.camY = player.y;
    }
  }

  private resetAgentForRound(
    a: Agent,
    x: number,
    y: number,
    site: SiteId
  ): void {
    const wasDead = !a.alive;
    a.x = x;
    a.y = y;
    a.z = 0;
    a.vx = 0;
    a.vy = 0;
    a.vz = 0;
    a.grounded = true;
    a.onLadder = false;
    a.aimAngle = a.team === 'CT' ? 0 : Math.PI;
    a.aimPitch = 0;
    a.hp = 100;
    a.alive = true;
    a.roundMoneyEarned = 0;
    a.hasBomb = false;
    a.reloading = false;
    a.reloadTimer = 0;
    a.reloadStage = 0;
    a.fireCooldown = 0;
    a.recoilIndex = 0;
    a.recoilKickVisual = 0;
    a.muzzleFlashTimer = 0;
    a.scoped = false;
    a.inspectTimer = 0;
    a.flashBlindTimer = 0;
    a.hitFlashTimer = 0;
    a.aiTargetId = null;
    a.aiLastSeenX = null;
    a.aiLastSeenY = null;
    a.aiLastSeenZ = null;
    a.aiWaypointPath = [];
    a.aiGoalSite = site;
    a.aiPathTimer = 0;

    if (wasDead) {
      const starter = getStarterPistol(a.team);
      const pDef = WEAPONS[starter];
      a.primary = null;
      a.pistol = {
        weaponId: starter,
        ammoInMag: pDef.magSize,
        reserveAmmo: pDef.reserveMax,
      };
      a.utilities = [];
      a.armor = 0;
      a.hasHelmet = false;
      a.hasDefuseKit = false;
      a.activeSlot = 'pistol';
    } else {
      // Refill mags cleanly if survived
      if (a.primary) {
        const d = WEAPONS[a.primary.weaponId];
        a.primary.ammoInMag = d.magSize;
        a.primary.reserveAmmo = d.reserveMax;
        a.activeSlot = 'primary';
      } else {
        a.activeSlot = 'pistol';
      }
      const pd = WEAPONS[a.pistol.weaponId];
      a.pistol.ammoInMag = pd.magSize;
      a.pistol.reserveAmmo = pd.reserveMax;
    }
  }

  private getPlayer(): Agent | undefined {
    return this.agents.find((a) => a.isPlayer);
  }

  private getControlledAgent(): Agent | undefined {
    if (this.screen === 'PLAYING' && this.controlledBotId) {
      const bot = this.agents.find((a) => a.id === this.controlledBotId);
      if (bot && bot.alive) return bot;
    }
    return this.getPlayer();
  }

  private isHumanControlled(a: Agent): boolean {
    if (this.screen !== 'PLAYING') return false;
    if (this.controlledBotId) {
      return a.id === this.controlledBotId;
    }
    return a.isPlayer;
  }

  private canPlayerBuy(player: Agent): boolean {
    if (!player.alive) return false;
    if (this.gameMode !== 'defusal') {
      return this.roundPhase === 'LIVE';
    }
    if (this.roundPhase === 'BUY_FREEZE') return true;
    if (this.roundPhase === 'LIVE' && this.phaseTimer > ROUND_LIVE_DURATION - 18) {
      return this.isInSpawnZone(player);
    }
    return false;
  }

  private isInSpawnZone(a: Agent): boolean {
    const spawns = a.team === 'CT' ? this.map.ctSpawns : this.map.tSpawns;
    const anchor = spawns[0];
    return (
      spawns.some((s) => Math.hypot(a.x - s.x, a.y - s.y) < 280) ||
      Math.hypot(a.x - anchor.x, a.y - anchor.y) < 300
    );
  }

  private finishDeathmatchMatch(
    winnerTeam: Team,
    winnerId: string | null = null,
    winnerName: string | null = null
  ): void {
    this.matchWinner = winnerTeam;
    this.matchWinnerId = winnerId;
    this.matchWinnerName = winnerName;
    this.screen = 'MATCH_OVER';
    const player = this.getPlayer();
    const playerWon =
      this.gameMode === 'ffa'
        ? Boolean(player && winnerId === player.id)
        : Boolean(!player || player.team === winnerTeam);
    soundEngine.playRoundEnd(playerWon);
    this.notifyMatchComplete();
    this.pushHudSnapshot();
  }

  private finishDeathmatchByTimer(): void {
    if (this.gameMode === 'ffa') {
      const sorted = this.agents.slice().sort((a, b) => {
        if (b.kills !== a.kills) return b.kills - a.kills;
        if (a.deaths !== b.deaths) return a.deaths - b.deaths;
        return b.damageDealt - a.damageDealt;
      });
      const leader = sorted[0];
      this.finishDeathmatchMatch(
        leader?.team ?? this.config.playerTeam,
        leader?.id ?? null,
        leader?.name ?? null
      );
      return;
    }
    const winner: Team = this.ctScore >= this.tScore ? 'CT' : 'T';
    this.finishDeathmatchMatch(winner);
  }

  private update(dt: number): void {
    if (this.screen === 'PAUSED' || this.screen === 'MATCH_OVER') {
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 28);
    this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
    this.sideSwitchBannerTimer = Math.max(0, this.sideSwitchBannerTimer - dt);
    for (const [enemyId, entry] of this.minimapAttackReveals) {
      entry.ttl -= dt;
      if (entry.ttl <= 0) {
        this.minimapAttackReveals.delete(enemyId);
      }
    }
    if (this.recentMoneyGain) {
      this.recentMoneyGain.timer -= dt;
      if (this.recentMoneyGain.timer <= 0) {
        this.recentMoneyGain = null;
      }
    }

    // Phase timers
    if (this.roundPhase === 'BUY_FREEZE') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.roundPhase = 'LIVE';
        this.phaseTimer = ROUND_LIVE_DURATION;
      }
    } else if (this.roundPhase === 'LIVE') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.screen === 'TITLE') {
          this.setupTitleSkirmish();
          return;
        }
        if (this.gameMode !== 'defusal') {
          this.finishDeathmatchByTimer();
          return;
        }
        this.endRound('CT', 'Time expired — Bomb sites defended');
      }
    } else if (this.roundPhase === 'BOMB_PLANTED') {
      this.bomb.detonateTimer -= dt;
      // Accelerating C4 beeps
      const beepInterval =
        this.bomb.detonateTimer < 5
          ? 0.25
          : this.bomb.detonateTimer < 12
          ? 0.5
          : 0.95;
      this.bomb.beepAccumulator += dt;
      if (this.bomb.beepAccumulator >= beepInterval) {
        this.bomb.beepAccumulator = 0;
        soundEngine.playBombBeep(this.bomb.detonateTimer < 10);
        this.spawnRipple(this.bomb.x, this.bomb.y, 130, '#ef4444', this.bomb.z ?? 0);
      }

      if (this.bomb.detonateTimer <= 0) {
        this.bomb.status = 'exploded';
        this.detonateBomb();
      }
    } else if (this.roundPhase === 'ROUND_END') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.screen === 'TITLE') {
          this.setupTitleSkirmish();
          return;
        }
        if (this.ctScore >= this.config.targetWins) {
          this.matchWinner = 'CT';
          this.screen = 'MATCH_OVER';
          this.notifyMatchComplete();
          this.pushHudSnapshot();
          return;
        }
        if (this.tScore >= this.config.targetWins) {
          this.matchWinner = 'T';
          this.screen = 'MATCH_OVER';
          this.notifyMatchComplete();
          this.pushHudSnapshot();
          return;
        }
        const halftimeAfter = this.getHalftimeAfterRound();
        if (
          this.gameMode === 'defusal' &&
          !this.halftimeSwitched &&
          halftimeAfter > 0 &&
          this.roundNumber === halftimeAfter
        ) {
          this.performHalftimeSwitch();
        }
        this.roundNumber++;
        this.beginRound();
      }
    }

    // Update agents & handle TDM/FFA auto-respawns
    for (const agent of this.agents) {
      if (
        !agent.alive &&
        this.gameMode !== 'defusal' &&
        this.roundPhase === 'LIVE' &&
        this.screen === 'PLAYING'
      ) {
        agent.respawnTimer = Math.max(0, (agent.respawnTimer ?? 0) - dt);
        if (agent.respawnTimer <= 0) {
          this.respawnAgent(agent);
        }
      }
      this.updateAgent(agent, dt);
    }

    this.resolveAgentCollisions();

    // Check dropped bomb pickup (Bomb Defusal only)
    if (this.gameMode === 'defusal') {
      if (this.bomb.status === 'dropped') {
        for (const a of this.agents) {
          if (
            a.alive &&
            a.team === 'T' &&
            Math.hypot(a.x - this.bomb.x, a.y - this.bomb.y) < 28 &&
            Math.abs((a.z ?? 0) - (this.bomb.z ?? 0)) < 1.55
          ) {
            this.bomb.status = 'carried';
            this.bomb.carrierId = a.id;
            a.hasBomb = true;
            break;
          }
        }
      } else if (this.bomb.status === 'carried' && this.bomb.carrierId) {
        const carrier = this.agents.find((a) => a.id === this.bomb.carrierId);
        if (carrier && carrier.alive) {
          this.bomb.x = carrier.x;
          this.bomb.y = carrier.y;
          this.bomb.z = carrier.z;
        }
      }

      // Reset defuse if defuser stopped holding or died
      if (this.bomb.status === 'planted' && this.bomb.defuserId) {
        const defuser = this.agents.find((a) => a.id === this.bomb.defuserId);
        if (
          !defuser ||
          !defuser.alive ||
          Math.hypot(defuser.x - this.bomb.x, defuser.y - this.bomb.y) > 62 ||
          Math.abs((defuser.z ?? 0) - (this.bomb.z ?? 0)) > 1.55
        ) {
          this.bomb.defuserId = null;
          this.bomb.defuseProgress = 0;
        }
      }
    }

    // Update grenades, fire zones, & visual effects
    this.updateGrenades(dt);
    this.updateFireZones(dt);
    this.updateEffects(dt);

    // Check elimination win conditions (Bomb Defusal only)
    if (
      this.gameMode === 'defusal' &&
      (this.roundPhase === 'LIVE' || this.roundPhase === 'BOMB_PLANTED')
    ) {
      const ctAlive = this.agents.filter((a) => a.team === 'CT' && a.alive).length;
      const tAlive = this.agents.filter((a) => a.team === 'T' && a.alive).length;

      if (ctAlive === 0) {
        if (this.screen === 'TITLE') {
          this.roundPhase = 'ROUND_END';
          this.phaseTimer = 1.5;
        } else {
          this.endRound('T', 'Counter-Terrorists eliminated');
        }
      } else if (
        tAlive === 0 &&
        this.roundPhase === 'LIVE' &&
        this.bomb.status !== 'planted'
      ) {
        if (this.screen === 'TITLE') {
          this.roundPhase = 'ROUND_END';
          this.phaseTimer = 1.5;
        } else {
          this.endRound('CT', 'Terrorists eliminated');
        }
      }
    }

    // Clear one-frame input edges
    this.input.justFired = false;
    this.input.justPressedReload = false;
    this.input.justPressedUse = false;
    this.input.justPressedScope = false;
    this.input.justPressedInspect = false;
    this.input.justSelectedSlot = null;
    this.input.justPressedThrowUtility = false;

    // Update camera
    this.updateCamera(dt);

    // Push HUD snapshot at ~20Hz
    this.hudSyncAccumulator += dt;
    if (this.hudSyncAccumulator >= 0.05) {
      this.hudSyncAccumulator = 0;
      this.pushHudSnapshot();
    }
  }

  private getHalftimeAfterRound(): number {
    if (this.gameMode !== 'defusal') return 0;
    return Math.ceil(this.config.targetWins / 2);
  }

  private performHalftimeSwitch(): void {
    this.halftimeSwitched = true;

    // Swap team points so each squad keeps its earned score on its new side
    const prevCtScore = this.ctScore;
    this.ctScore = this.tScore;
    this.tScore = prevCtScore;

    // Reset loss streaks and economy for clean second-half pistol round
    this.ctLossStreak = 0;
    this.tLossStreak = 0;
    this.config.playerTeam = this.config.playerTeam === 'CT' ? 'T' : 'CT';
    this.recentMoneyGain = null;

    for (const a of this.agents) {
      a.team = a.team === 'CT' ? 'T' : 'CT';
      a.aiGoalType = a.team === 'CT' ? 'defend' : 'attack_site';
      a.money = 800;
      a.alive = false; // triggers clean starter pistol + gear reset in beginRound()
      if (a.isPlayer) {
        a.skin = this.config.playerSkins?.[a.team] ?? this.config.playerSkin;
      }
    }

    this.sideSwitchBannerTimer = 5.5;
  }

  private notifyMatchComplete(): void {
    if (this.matchCompleteReported || !this.matchWinner) return;
    this.matchCompleteReported = true;
    const player = this.getPlayer();
    const won =
      this.gameMode === 'ffa'
        ? this.matchWinnerId === player?.id
        : this.matchWinner === this.config.playerTeam;
    this.onMatchComplete?.({
      mode: this.mode,
      mapId: this.config.mapId,
      playerTeam: this.config.playerTeam,
      matchWinner: this.matchWinner,
      ctScore: this.ctScore,
      tScore: this.tScore,
      kills: player?.kills ?? 0,
      deaths: player?.deaths ?? 0,
      won,
      headshots: this.playerMatchHeadshots,
      damageDealt: player?.damageDealt ?? 0,
    });
  }

  private updateAgent(agent: Agent, dt: number): void {
    if (!agent.alive) return;

    agent.fireCooldown = Math.max(0, agent.fireCooldown - dt);
    agent.muzzleFlashTimer = Math.max(0, agent.muzzleFlashTimer - dt);
    agent.hitFlashTimer = Math.max(0, agent.hitFlashTimer - dt);
    agent.flashBlindTimer = Math.max(0, agent.flashBlindTimer - dt);
    agent.spawnProtectTimer = Math.max(0, (agent.spawnProtectTimer ?? 0) - dt);
    agent.inspectTimer = Math.max(0, (agent.inspectTimer ?? 0) - dt);
    agent.recoilKickVisual = Math.max(0, agent.recoilKickVisual - dt * 36);

    const activeWeapon = this.getActiveWeaponDef(agent);
    // Recoil decays continuously when not right after firing
    agent.recoilIndex = Math.max(
      0,
      agent.recoilIndex - activeWeapon.recoilDecayRate * dt
    );

    // Reloading timer & multi-stage mechanical audio cues
    if (agent.reloading) {
      agent.reloadTimer -= dt;
      const p = 1 - Math.max(0, agent.reloadTimer) / Math.max(0.1, activeWeapon.reloadTime);
      if (this.isHumanControlled(agent)) {
        if ((agent.reloadStage ?? 0) < 1 && p >= 0.48) {
          agent.reloadStage = 1;
          soundEngine.playReloadStage('mag_in', activeWeapon.category);
        }
        if ((agent.reloadStage ?? 0) < 2 && p >= 0.76) {
          agent.reloadStage = 2;
          soundEngine.playReloadStage('bolt_rack', activeWeapon.category);
        }
      }
      if (agent.reloadTimer <= 0) {
        this.finishReload(agent);
      }
    }

    let moveX = 0;
    let moveY = 0;
    let walk = false;
    let wantsJump = false;
    let firing = false;
    let justFired = false;
    let holdUse = false;
    let wantsReload = false;
    let wantsScope = false;
    let wantsInspect = false;
    let wantsThrowUtility = false;
    let preferredUtility: UtilityId | null = null;

    const isHuman = this.isHumanControlled(agent);
    const isFps = this.getCameraView() === 'first_person';
    if (isHuman && this.screen === 'PLAYING') {
      walk = this.input.walk;
      wantsJump = this.input.jump;
      firing = this.input.firing;
      justFired = this.input.justFired;
      holdUse = this.input.holdUse;
      wantsReload = this.input.justPressedReload;
      wantsScope = this.input.justPressedScope;
      wantsInspect = this.input.justPressedInspect;
      wantsThrowUtility = this.input.justPressedThrowUtility;

      if (this.input.justSelectedSlot) {
        this.switchSlot(agent, this.input.justSelectedSlot);
      }

      if (isFps) {
        if (this.lookYawRate !== 0 || this.lookPitchRate !== 0) {
          const scopeScale = agent.scoped
            ? activeWeapon.category === 'sniper'
              ? 0.42
              : 0.68
            : 1.0;
          agent.aimAngle += this.lookYawRate * scopeScale * dt;
          while (agent.aimAngle > Math.PI) agent.aimAngle -= Math.PI * 2;
          while (agent.aimAngle <= -Math.PI) agent.aimAngle += Math.PI * 2;
          agent.aimPitch = Math.max(
            -1.12,
            Math.min(1.12, agent.aimPitch + this.lookPitchRate * scopeScale * dt)
          );
        }
        // Camera-relative WASD: W/S moves along aimAngle, A/D strafes perpendicular
        const fwd = -this.input.moveY;
        const strafe = this.input.moveX;
        const cosA = Math.cos(agent.aimAngle);
        const sinA = Math.sin(agent.aimAngle);
        moveX = cosA * fwd - sinA * strafe;
        moveY = sinA * fwd + cosA * strafe;
      } else {
        moveX = this.input.moveX;
        moveY = this.input.moveY;
        if (this.input.aimAngleOverride !== null) {
          agent.aimAngle = this.input.aimAngleOverride;
        } else if (this.hasMouseMoved) {
          const hit = this.renderer3d.screenToWorldAim(
            this.mouseScreenX,
            this.mouseScreenY,
            (agent.z ?? 0) + 0.95
          );
          if (hit) {
            this.input.aimWorldX = hit.x;
            this.input.aimWorldY = hit.y;
            agent.aimAngle = Math.atan2(
              this.input.aimWorldY - agent.y,
              this.input.aimWorldX - agent.x
            );
          }
        }
      }
    } else {
      const humanControlled = this.getControlledAgent();
      const botIntent = computeBotIntent(
        agent,
        this.agents,
        this.map,
        this.bomb,
        this.smokes,
        this.roundPhase,
        this.config.difficulty,
        dt,
        this.teamCommand,
        this.screen === 'TITLE' ? null : this.config.playerTeam,
        this.fireZones,
        humanControlled?.id ?? null,
        this.screen === 'TITLE' ? 'defusal' : this.gameMode
      );
      moveX = botIntent.moveX;
      moveY = botIntent.moveY;
      walk = botIntent.walk;
      wantsJump = botIntent.jump;
      agent.aimAngle = botIntent.aimAngle;
      agent.aimPitch = botIntent.aimPitch;
      firing = botIntent.firing;
      justFired = botIntent.firing;
      holdUse = botIntent.holdUse;
      wantsReload = botIntent.reload;
      wantsThrowUtility = botIntent.throwUtility;
      preferredUtility = botIntent.preferredUtility;

      if (botIntent.desiredSlot !== agent.activeSlot) {
        this.switchSlot(agent, botIntent.desiredSlot);
      }
      if (botIntent.wantsScope !== null && activeWeapon.scopeZoom && !agent.reloading) {
        agent.scoped = botIntent.wantsScope;
      }
    }

    // Scope toggle (Player sniper scope)
    if (wantsScope && activeWeapon.scopeZoom && !agent.reloading) {
      agent.scoped = !agent.scoped;
      if (agent.scoped) {
        agent.inspectTimer = 0;
      }
    }

    // Weapon inspection ('F' or 'I')
    if (wantsInspect && !agent.reloading && !agent.scoped && agent.fireCooldown <= 0) {
      agent.inspectTimer = WEAPON_INSPECT_DURATION;
    }

    // Throw utility
    if (wantsThrowUtility && this.roundPhase !== 'BUY_FREEZE' && agent.utilities.length > 0) {
      agent.inspectTimer = 0;
      let utilIdx = 0;
      if (preferredUtility) {
        const found = agent.utilities.indexOf(preferredUtility);
        if (found >= 0) utilIdx = found;
      }
      const [util] = agent.utilities.splice(utilIdx, 1);
      if (util) {
        this.throwGrenade(agent, util);
      }
    }

    // Reload start
    if (wantsReload) {
      this.startReload(agent);
    }

    // Bomb Plant / Defuse interactions
    let isInteractingWithBomb = false;
    if (holdUse && this.roundPhase !== 'BUY_FREEZE') {
      if (
        agent.team === 'T' &&
        agent.hasBomb &&
        this.bomb.status === 'carried' &&
        agent.grounded &&
        !agent.onLadder
      ) {
        const site = this.getSiteContaining(agent.x, agent.y);
        if (site) {
          isInteractingWithBomb = true;
          this.bomb.plantProgress += dt;
          if (this.bomb.plantProgress >= BOMB_PLANT_TIME) {
            this.bomb.status = 'planted';
            this.bomb.site = site.id;
            this.bomb.x = agent.x;
            this.bomb.y = agent.y;
            this.bomb.z = agent.z;
            this.bomb.carrierId = null;
            this.bomb.detonateTimer = BOMB_DETONATE_TIME;
            this.bomb.plantProgress = 0;
            agent.hasBomb = false;
            this.roundPhase = 'BOMB_PLANTED';
            soundEngine.playBombPlanted();
            this.spawnRipple(this.bomb.x, this.bomb.y, 260, '#ef4444', this.bomb.z);
          }
        }
      } else if (
        agent.team === 'CT' &&
        this.bomb.status === 'planted' &&
        Math.hypot(agent.x - this.bomb.x, agent.y - this.bomb.y) < 58 &&
        Math.abs((agent.z ?? 0) - (this.bomb.z ?? 0)) < 1.55
      ) {
        isInteractingWithBomb = true;
        this.bomb.defuserId = agent.id;
        this.bomb.defuseProgress += dt;
        const required = agent.hasDefuseKit
          ? BOMB_DEFUSE_TIME_KIT
          : BOMB_DEFUSE_TIME_BASE;
        if (this.bomb.defuseProgress >= required) {
          this.bomb.status = 'defused';
          this.endRound('CT', 'Bomb defused');
          return;
        }
      }
    } else {
      if (agent.hasBomb && this.bomb.status === 'carried') {
        this.bomb.plantProgress = 0;
      }
      if (this.bomb.defuserId === agent.id) {
        this.bomb.defuserId = null;
        this.bomb.defuseProgress = 0;
      }
    }

    // Movement (frozen during BUY_FREEZE or bomb planting/defusing)
    if (this.roundPhase === 'BUY_FREEZE' || isInteractingWithBomb) {
      if (isInteractingWithBomb) {
        agent.inspectTimer = 0;
      }
      agent.vx = 0;
      agent.vy = 0;
      agent.isWalking = false;
      const settled = resolveMove3D(
        agent.x,
        agent.y,
        agent.z,
        agent.vz,
        agent.grounded,
        agent.onLadder,
        agent.radius,
        0,
        0,
        false,
        0,
        dt,
        this.map
      );
      agent.x = settled.x;
      agent.y = settled.y;
      agent.z = settled.z;
      agent.vz = settled.vz;
      agent.grounded = settled.grounded;
      agent.onLadder = settled.onLadder;
    } else {
      const mag = Math.hypot(moveX, moveY);
      const nx = mag > 1 ? moveX / mag : moveX;
      const ny = mag > 1 ? moveY / mag : moveY;
      const dirMag = Math.hypot(nx, ny);
      const dirX = dirMag > 0.001 ? nx / dirMag : 0;
      const dirY = dirMag > 0.001 ? ny / dirMag : 0;

      const scopeSlow = agent.scoped ? 0.56 : 1.0;
      const walkMult = walk ? WALK_SPEED_MULT : 1.0;
      const maxSpeed =
        BASE_MOVE_SPEED * activeWeapon.moveSpeedMult * walkMult * scopeSlow;
      const desiredSpeed = maxSpeed * dirMag;

      agent.vx = nx * maxSpeed;
      agent.vy = ny * maxSpeed;
      agent.isWalking = walk || mag < 0.55;

      const moved = resolveMove3D(
        agent.x,
        agent.y,
        agent.z,
        agent.vz,
        agent.grounded,
        agent.onLadder,
        agent.radius,
        dirX,
        dirY,
        wantsJump,
        desiredSpeed,
        dt,
        this.map
      );
      agent.x = moved.x;
      agent.y = moved.y;
      agent.z = moved.z;
      agent.vz = moved.vz;
      agent.grounded = moved.grounded;
      agent.onLadder = moved.onLadder;

      const actualSpeed = Math.hypot(agent.vx, agent.vy);
      if (agent.onLadder && Math.abs(agent.vz) > 0.2) {
        agent.walkPhase += Math.abs(agent.vz) * dt * 1.6;
      } else if (actualSpeed > 25) {
        agent.walkPhase += actualSpeed * dt * 0.085;
        if (!agent.isWalking && agent.grounded) {
          agent.stepTimer -= dt;
          if (agent.stepTimer <= 0) {
            agent.stepTimer = 0.34;
            const listener = this.getCameraTarget();
            const d = listener
              ? Math.hypot(agent.x - listener.x, agent.y - listener.y)
              : 0;
            if (d < 650) {
              soundEngine.playFootstep(d);
            }
            // Subtle sprint footstep dust puff
            if (actualSpeed > 145) {
              for (let i = 0; i < 2; i++) {
                const dustAng = Math.atan2(-agent.vy, -agent.vx) + (Math.random() - 0.5) * 0.9;
                const dustSpd = 18 + Math.random() * 26;
                this.particles.push({
                  x: agent.x + (Math.random() - 0.5) * 6,
                  y: agent.y + 10 + (Math.random() - 0.5) * 3,
                  z: agent.z,
                  vx: Math.cos(dustAng) * dustSpd,
                  vy: Math.sin(dustAng) * dustSpd,
                  size: 2.2 + Math.random() * 1.4,
                  color: 'rgba(203, 213, 225, 0.55)',
                  life: 0.24 + Math.random() * 0.12,
                  maxLife: 0.36,
                });
              }
            }
            if (!isHuman || this.screen === 'TITLE') {
              this.spawnRipple(agent.x, agent.y, 85, 'rgba(255,255,255,0.28)', agent.z);
            }
            this.alertNearbyBots(agent, 290);
          }
        }
      }
    }

    // Shooting
    if (this.roundPhase !== 'BUY_FREEZE' && !isInteractingWithBomb) {
      const wantsToFire = activeWeapon.automatic ? firing : justFired;
      if (wantsToFire && agent.fireCooldown <= 0 && !agent.reloading) {
        this.fireAgentWeapon(agent);
      }
    }
  }

  private resolveAgentCollisions(): void {
    const minX = 40;
    const minY = 40;
    const maxW = this.map.width - 40;
    const maxH = this.map.height - 40;

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < this.agents.length; i++) {
        const a = this.agents[i];
        if (!a.alive) continue;
        for (let j = i + 1; j < this.agents.length; j++) {
          const b = this.agents[j];
          if (!b.alive) continue;
          const az = a.z ?? 0;
          const bz = b.z ?? 0;
          if (Math.abs(az - bz) >= 1.55) continue;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDist = a.radius + b.radius;
          const distSq = dx * dx + dy * dy;
          if (distSq >= minDist * minDist) continue;

          const dist = Math.sqrt(distSq);
          let nx = 1;
          let ny = 0;
          if (dist > 0.001) {
            nx = dx / dist;
            ny = dy / dist;
          } else {
            const ang = ((i * 1.7 + j * 2.3) % (Math.PI * 2));
            nx = Math.cos(ang);
            ny = Math.sin(ang);
          }

          const overlap = minDist - dist;
          let weightA = 0.5;
          let weightB = 0.5;
          if (a.onLadder && !b.onLadder) {
            weightA = 0.0;
            weightB = 1.0;
          } else if (b.onLadder && !a.onLadder) {
            weightA = 1.0;
            weightB = 0.0;
          }

          if (weightA > 0) {
            const resA = resolveCircleWalls3D(
              a.x - nx * overlap * weightA,
              a.y - ny * overlap * weightA,
              az,
              a.radius,
              this.map
            );
            a.x = Math.max(minX + a.radius, Math.min(maxW - a.radius, resA.x));
            a.y = Math.max(minY + a.radius, Math.min(maxH - a.radius, resA.y));
          }
          if (weightB > 0) {
            const resB = resolveCircleWalls3D(
              b.x + nx * overlap * weightB,
              b.y + ny * overlap * weightB,
              bz,
              b.radius,
              this.map
            );
            b.x = Math.max(minX + b.radius, Math.min(maxW - b.radius, resB.x));
            b.y = Math.max(minY + b.radius, Math.min(maxH - b.radius, resB.y));
          }
        }
      }
    }
  }

  private switchSlot(agent: Agent, slot: EquippedSlot): void {
    if (slot === 'utility') {
      if (agent.utilities.length > 0 && this.roundPhase !== 'BUY_FREEZE') {
        const util = agent.utilities.shift()!;
        this.throwGrenade(agent, util);
      }
      return;
    }
    if (slot === 'primary' && !agent.primary) return;
    if (agent.activeSlot === slot) return;

    agent.activeSlot = slot;
    agent.reloading = false;
    agent.reloadTimer = 0;
    agent.reloadStage = 0;
    agent.scoped = false;
    agent.inspectTimer = 0;
    agent.recoilIndex = 0;
  }

  private startReload(agent: Agent): void {
    if (agent.reloading || agent.activeSlot === 'melee') return;
    const slot =
      agent.activeSlot === 'primary' && agent.primary
        ? agent.primary
        : agent.pistol;
    const def = WEAPONS[slot.weaponId];
    if (slot.ammoInMag >= def.magSize || slot.reserveAmmo <= 0) return;

    agent.reloading = true;
    agent.reloadTimer = def.reloadTime;
    agent.reloadStage = 0;
    agent.scoped = false;
    agent.inspectTimer = 0;
    if (this.isHumanControlled(agent)) {
      soundEngine.playReloadStage('mag_out', def.category);
    }
  }

  private finishReload(agent: Agent): void {
    agent.reloading = false;
    agent.reloadStage = 0;
    const slot =
      agent.activeSlot === 'primary' && agent.primary
        ? agent.primary
        : agent.pistol;
    const def = WEAPONS[slot.weaponId];
    const needed = def.magSize - slot.ammoInMag;
    const taken = Math.min(needed, slot.reserveAmmo);
    slot.ammoInMag += taken;
    slot.reserveAmmo -= taken;
  }

  private getActiveWeaponDef(agent: Agent) {
    if (agent.activeSlot === 'primary' && agent.primary) {
      return WEAPONS[agent.primary.weaponId];
    }
    if (agent.activeSlot === 'melee') {
      return WEAPONS.knife;
    }
    return WEAPONS[agent.pistol.weaponId];
  }

  private getActiveWeaponSlot(agent: Agent) {
    if (agent.activeSlot === 'primary' && agent.primary) {
      return agent.primary;
    }
    if (agent.activeSlot === 'melee') {
      return agent.melee;
    }
    return agent.pistol;
  }

  private fireAgentWeapon(agent: Agent): void {
    const def = this.getActiveWeaponDef(agent);
    const slot = this.getActiveWeaponSlot(agent);
    agent.inspectTimer = 0;

    if (this.gameMode !== 'defusal') {
      agent.spawnProtectTimer = 0;
    }

    if (def.id === 'knife') {
      agent.fireCooldown = 1 / def.fireRate;
      agent.recoilKickVisual = 6;
      const listener = this.getCameraTarget();
      soundEngine.playGunshot(
        'knife',
        listener ? Math.hypot(agent.x - listener.x, agent.y - listener.y) : 0
      );
      this.performKnifeSlash(agent);
      return;
    }

    if (slot.ammoInMag <= 0) {
      if (this.isHumanControlled(agent)) soundEngine.playEmptyClick();
      if (slot.reserveAmmo > 0) this.startReload(agent);
      agent.fireCooldown = 0.25;
      return;
    }

    slot.ammoInMag--;
    agent.fireCooldown = 1 / def.fireRate;
    agent.muzzleFlashTimer = 0.055;
    agent.recoilKickVisual = Math.min(9, 3.5 + def.recoilPerShot * 2.5);

    // Unscope after bolt-action sniper shot (auto scoped rifles & auto-snipers stay scoped)
    const wasScoped = agent.scoped;
    if (def.scopeZoom && def.category === 'sniper' && !def.automatic) {
      agent.scoped = false;
    }

    // Calculate realistic inaccuracy & deterministic CS2 spray pattern
    const speed = Math.hypot(agent.vx, agent.vy);
    const moveRatio = Math.min(1.2, speed / BASE_MOVE_SPEED);
    let spread = def.baseInaccuracy + moveRatio * def.moveInaccuracy;
    if (wasScoped && def.scopeZoom) {
      spread = 0.002 + moveRatio * 0.08;
    }

    const patternIdx = Math.min(
      def.sprayPattern.length - 1,
      Math.floor(agent.recoilIndex)
    );
    const [patAngle, patBloom] = def.sprayPattern[patternIdx];
    const pelletCount = def.pellets ?? 1;

    agent.recoilIndex = Math.min(
      def.maxRecoilSteps,
      agent.recoilIndex + def.recoilPerShot
    );

    if (this.isHumanControlled(agent)) {
      this.shakeIntensity = Math.min(
        8,
        this.shakeIntensity +
          (def.id === 'awp' || def.category === 'shotgun'
            ? 6.0
            : def.id === 'deagle' ||
              def.id === 'r8' ||
              def.category === 'sniper'
            ? 4.2
            : 1.9)
      );
    }

    const listener = this.getCameraTarget();
    const distListener = listener
      ? Math.hypot(agent.x - listener.x, agent.y - listener.y)
      : 0;
    soundEngine.playGunshot(def.id, distListener);
    const soundRange = def.silenced ? 240 : 660;
    this.spawnRipple(
      agent.x,
      agent.y,
      def.silenced ? 140 : 320,
      'rgba(251, 191, 36, 0.35)',
      agent.z
    );
    this.alertNearbyBots(agent, soundRange);

    // Spawn brass shell casing
    const ejectAngle = agent.aimAngle + Math.PI * 0.5 + (Math.random() - 0.5) * 0.5;
    const ejectSpeed = 65 + Math.random() * 55;
    this.casings.push({
      x: agent.x + Math.cos(agent.aimAngle) * 10,
      y: agent.y + Math.sin(agent.aimAngle) * 10,
      z: (agent.z ?? 0) + 1.0,
      vx: Math.cos(ejectAngle) * ejectSpeed,
      vy: Math.sin(ejectAngle) * ejectSpeed,
      vz: 1.4 + Math.random() * 1.1,
      rot: Math.random() * Math.PI * 2,
      rx: Math.random() * Math.PI * 2,
      rz: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 20,
      life: 1.6,
    });

    // Raycast bullet(s) with 3D buildings, wallbang penetration & headshot precision check
    const isHuman = this.isHumanControlled(agent);
    const isFpsShooter = isHuman && this.getCameraView() === 'first_person';
    const use3DPitch = isFpsShooter || !isHuman;
    for (let p = 0; p < pelletCount; p++) {
      const randomJitter = (Math.random() - 0.5) * (spread + patBloom * 0.45);
      const shotAngle = agent.aimAngle + patAngle + randomJitter;
      const vertJitter = use3DPitch
        ? (Math.random() - 0.5) * (spread * 0.72 + patBloom * 0.25)
        : 0;
      const shotPitch = use3DPitch
        ? Math.max(-1.18, Math.min(1.18, agent.aimPitch + patBloom * 0.28 + vertJitter))
        : 0;
      this.castBulletRay(agent, shotAngle, def, wasScoped, shotPitch, isFpsShooter, use3DPitch);
    }

    // Auto-reload if mag empty and reserve left
    if (slot.ammoInMag === 0 && slot.reserveAmmo > 0 && !this.isHumanControlled(agent)) {
      this.startReload(agent);
    }
  }

  private performKnifeSlash(attacker: Agent): void {
    this.slashArcs.push({
      x: attacker.x,
      y: attacker.y,
      z: attacker.z,
      angle: attacker.aimAngle,
      life: 0.16,
      maxLife: 0.16,
    });
    const reach = 42;
    for (const target of this.agents) {
      if (!target.alive || !this.isEnemy(attacker, target)) continue;
      if (Math.abs((target.z ?? 0) - (attacker.z ?? 0)) > 1.55) continue;
      const dx = target.x - attacker.x;
      const dy = target.y - attacker.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= reach) {
        const ang = Math.atan2(dy, dx);
        let diff = Math.abs(ang - attacker.aimAngle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff < 0.95) {
          this.applyDamage(
            attacker,
            target,
            WEAPONS.knife.damage,
            false,
            false,
            'knife',
            ang
          );
        }
      }
    }
  }

  private castBulletRay(
    shooter: Agent,
    angle: number,
    def: (typeof WEAPONS)[WeaponId],
    wasScoped: boolean,
    shotPitch = 0,
    isFpsShooter = false,
    use3DPitch = true
  ): void {
    const shooterZ = shooter.z ?? 0;
    const startH = shooterZ + (isFpsShooter ? 1.56 : use3DPitch ? 1.32 : 0.96);
    const muzzleDist = isFpsShooter ? 12 : def.barrelLength;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const tanPitch = use3DPitch ? Math.tan(shotPitch) : 0;
    const dzPerSim = tanPitch * SIM_TO_WORLD;

    // Cast from shooter center so long weapon barrels never tunnel past thin railings/walls or close enemies
    const env = castBulletEnvironment3D(
      shooter.x,
      shooter.y,
      startH,
      dx,
      dy,
      dzPerSim,
      4500,
      def.penetrationPower,
      this.map
    );

    if (env.wallbangPoint) {
      this.spawnImpactParticles(
        env.wallbangPoint.x,
        env.wallbangPoint.y,
        env.wallbangPoint.material,
        env.wallbangPoint.z
      );
    }

    // Check closest enemy along ray before env.stopDist
    let hitAgent: Agent | null = null;
    let hitDist = env.stopDist;
    let perpOffset = 99;
    let hitRayY = shooterZ + 0.96;

    for (const candidate of this.agents) {
      if (!candidate.alive || !this.isEnemy(shooter, candidate)) continue;
      const toX = candidate.x - shooter.x;
      const toY = candidate.y - shooter.y;
      const proj = toX * dx + toY * dy;
      if (proj < 0 || proj > hitDist) continue;
      const closestX = shooter.x + dx * proj;
      const closestY = shooter.y + dy * proj;
      const dPerp = Math.hypot(candidate.x - closestX, candidate.y - closestY);
      if (dPerp <= candidate.radius + 1.5) {
        const cz = candidate.z ?? 0;
        const rayY = use3DPitch ? startH + dzPerSim * proj : shooterZ + 1.05;
        if (rayY < cz - 0.05 || rayY > cz + 1.98) {
          continue;
        }
        hitDist = proj;
        hitAgent = candidate;
        perpOffset = dPerp;
        hitRayY = rayY;
      }
    }

    const endX = hitAgent ? shooter.x + dx * hitDist : env.stopX;
    const endY = hitAgent ? shooter.y + dy * hitDist : env.stopY;
    const endH = hitAgent ? Math.max(0.03, hitRayY) : env.stopZ;
    const wasWallbang =
      env.wallbang &&
      (!hitAgent ||
        hitDist >
          Math.hypot(
            (env.wallbangPoint?.x ?? 0) - shooter.x,
            (env.wallbangPoint?.y ?? 0) - shooter.y
          ));

    // Start visual tracer near weapon muzzle without overshooting impact point
    const tracerStartDist = Math.min(muzzleDist, hitDist * 0.65);
    const muzzleX = shooter.x + dx * tracerStartDist;
    const muzzleY = shooter.y + dy * tracerStartDist;
    const tracerX1 = isFpsShooter ? muzzleX - dy * 4.5 : muzzleX;
    const tracerY1 = isFpsShooter ? muzzleY + dx * 4.5 : muzzleY;

    this.tracers.push({
      x1: tracerX1,
      y1: tracerY1,
      x2: endX,
      y2: endY,
      h1: isFpsShooter ? shooterZ + 1.38 : startH,
      h2: endH,
      life: def.category === 'sniper' ? 0.15 : 0.085,
      maxLife: def.category === 'sniper' ? 0.15 : 0.085,
      team: shooter.team,
      isSniper: def.category === 'sniper',
    });

    if (hitAgent) {
      const az = hitAgent.z ?? 0;
      const isHeadshot = use3DPitch
        ? hitRayY >= az + 1.36 && hitRayY <= az + 1.98 && perpOffset <= hitAgent.radius * 0.85
        : perpOffset <= 5.2 && (shooter.recoilIndex < 2.2 || wasScoped || Math.random() < 0.35);

      const falloffSteps = hitDist / 500;
      const distMult = Math.pow(def.rangeFalloff, falloffSteps);
      const dmgMult = wasWallbang ? env.damageMult : 1.0;
      const rawDamage =
        def.damage *
        distMult *
        dmgMult *
        (isHeadshot ? def.headshotMult : 1.0);

      this.applyDamage(
        shooter,
        hitAgent,
        rawDamage,
        isHeadshot,
        wasWallbang,
        def.id,
        angle
      );
    } else if (env.hitMat && env.stopDist < 1995) {
      this.spawnImpactParticles(endX, endY, env.hitMat, endH);
    }
  }

  private applyDamage(
    attacker: Agent,
    victim: Agent,
    rawDamage: number,
    headshot: boolean,
    wallbang: boolean,
    weaponId: WeaponId | 'he' | 'molotov' | 'incendiary',
    impactAngle: number
  ): void {
    if (this.gameMode !== 'defusal' && (victim.spawnProtectTimer ?? 0) > 0) {
      return;
    }
    const armorPen =
      weaponId === 'he'
        ? 0.62
        : weaponId === 'molotov' || weaponId === 'incendiary'
        ? 0.85
        : WEAPONS[weaponId].armorPen;
    let finalDamage = rawDamage;

    const armoredTarget = headshot ? victim.hasHelmet : victim.armor > 0;
    if (armoredTarget && victim.armor > 0) {
      const penetrated = rawDamage * armorPen;
      const absorbed = (rawDamage - penetrated) * 0.6;
      victim.armor = Math.max(0, Math.round(victim.armor - absorbed * 0.45));
      finalDamage = penetrated + (rawDamage - penetrated) * 0.35;
    }

    const rounded = Math.max(1, Math.round(finalDamage));
    victim.hp = Math.max(0, victim.hp - rounded);
    victim.hitFlashTimer = 0.14;
    if (attacker.id !== victim.id) {
      attacker.damageDealt += rounded;
    }

    // Alert bot to damage direction
    if (!this.isHumanControlled(victim) && this.isEnemy(attacker, victim)) {
      victim.aiLastSeenX = attacker.x;
      victim.aiLastSeenY = attacker.y;
      victim.aiLastSeenZ = attacker.z ?? 0;
    }

    // Reveal attacker on team minimap when anyone on the player's team gets attacked
    if (
      this.screen === 'PLAYING' &&
      attacker.id !== victim.id &&
      attacker.alive &&
      this.isEnemy(attacker, victim)
    ) {
      const victimOnPlayerSide =
        this.gameMode === 'ffa'
          ? victim.isPlayer
          : victim.team === this.config.playerTeam;
      if (victimOnPlayerSide) {
        const maxTtl = 3.5;
        this.minimapAttackReveals.set(attacker.id, {
          x: attacker.x,
          y: attacker.y,
          ttl: maxTtl,
          maxTtl,
        });
      }
    }

    // Audio & Particles
    const listener = this.getCameraTarget();
    const dListener = listener
      ? Math.hypot(victim.x - listener.x, victim.y - listener.y)
      : 0;

    const attackerIsHuman = this.isHumanControlled(attacker) && attacker.id !== victim.id;
    const victimIsHuman = this.isHumanControlled(victim) && attacker.id !== victim.id;
    const lethal = victim.hp <= 0;

    if (headshot) {
      soundEngine.playHeadshotDink(dListener);
    } else if (attackerIsHuman && !lethal) {
      soundEngine.playHitConfirm(armoredTarget && victim.armor > 0);
    }

    if (attackerIsHuman) {
      const hmDur = lethal ? (headshot ? 0.34 : 0.28) : headshot ? 0.22 : 0.14;
      this.hitmarkerTimer = hmDur;
      this.hitmarkerMaxTimer = hmDur;
      this.hitmarkerHeadshot = headshot;
      this.hitmarkerKill = lethal;
      if (lethal) {
        soundEngine.playKillConfirm(headshot);
        this.shakeIntensity = Math.min(18, this.shakeIntensity + (headshot ? 3.8 : 2.2));
        if (headshot) {
          this.playerMatchHeadshots += 1;
        }
      }
      const prev = this.roundDamageRecap.get(victim.id) ?? {
        opponentId: victim.id,
        opponentName: victim.name,
        opponentTeam: victim.team,
        given: 0,
        givenHits: 0,
        givenHeadshots: 0,
        killedOpponent: false,
        taken: 0,
        takenHits: 0,
        takenHeadshots: 0,
        killedByOpponent: false,
      };
      prev.given += rounded;
      prev.givenHits += 1;
      if (headshot) prev.givenHeadshots += 1;
      if (lethal) prev.killedOpponent = true;
      prev.lastWeaponId = weaponId;
      this.roundDamageRecap.set(victim.id, prev);
    }

    if (victimIsHuman) {
      const prev = this.roundDamageRecap.get(attacker.id) ?? {
        opponentId: attacker.id,
        opponentName: attacker.name,
        opponentTeam: attacker.team,
        given: 0,
        givenHits: 0,
        givenHeadshots: 0,
        killedOpponent: false,
        taken: 0,
        takenHits: 0,
        takenHeadshots: 0,
        killedByOpponent: false,
      };
      prev.taken += rounded;
      prev.takenHits += 1;
      if (headshot) prev.takenHeadshots += 1;
      if (lethal) prev.killedByOpponent = true;
      prev.lastWeaponId = weaponId;
      this.roundDamageRecap.set(attacker.id, prev);
    }

    const vz = victim.z ?? 0;
    const bloodLevel = this.visualSettings.blood;
    const isFireHit = weaponId === 'molotov' || weaponId === 'incendiary';
    if (isFireHit) {
      for (let i = 0; i < 4; i++) {
        const a = impactAngle + (Math.random() - 0.5) * 1.4;
        const spd = 45 + Math.random() * 90;
        this.particles.push({
          x: victim.x,
          y: victim.y,
          z: vz + 0.5,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          vz: 1.4 + Math.random() * 2.0,
          size: 2.5,
          color: '#f97316',
          life: 0.24 + Math.random() * 0.14,
          maxLife: 0.38,
        });
      }
    } else if (bloodLevel === 'off') {
      const sparkCount = headshot && victim.hasHelmet ? 5 : 2;
      for (let i = 0; i < sparkCount; i++) {
        const a = impactAngle + (Math.random() - 0.5) * 1.1;
        const spd = 55 + Math.random() * 110;
        this.particles.push({
          x: victim.x,
          y: victim.y,
          z: vz + (headshot ? 1.35 : 0.9),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          vz: 1.5 + Math.random() * 1.8,
          size: headshot ? 2.4 : 1.9,
          color: headshot && victim.hasHelmet ? '#fde047' : '#cbd5e1',
          life: 0.2 + Math.random() * 0.12,
          maxLife: 0.32,
        });
      }
    } else {
      const hitElev = vz + (headshot ? 1.42 : 0.96);
      this.spawnBloodHitEffect(
        victim.x,
        victim.y,
        hitElev,
        vz,
        impactAngle,
        headshot,
        victim.hp <= 0,
        weaponId === 'knife',
        victim.hasHelmet
      );
    }

    if (victim.hp <= 0) {
      this.eliminateAgent(attacker, victim, headshot, wallbang, weaponId, impactAngle);
    }
  }

  private eliminateAgent(
    killer: Agent,
    victim: Agent,
    headshot: boolean,
    wallbang: boolean,
    weaponId: WeaponId | 'he' | 'molotov' | 'incendiary',
    angle: number
  ): void {
    const wasControlled = this.isHumanControlled(victim);
    victim.alive = false;
    victim.deaths++;
    victim.spawnProtectTimer = 0;
    this.minimapAttackReveals.delete(victim.id);
    if (this.gameMode !== 'defusal') {
      victim.respawnTimer =
        this.gameMode === 'ffa' ? FFA_RESPAWN_DELAY : TDM_RESPAWN_DELAY;
    }
    if (victim.id === this.controlledBotId) {
      this.controlledBotId = null;
      this.spectatingAgentId = null;
    }
    if (killer.id !== victim.id && this.isEnemy(killer, victim)) {
      killer.kills++;
      if (this.gameMode !== 'defusal' && killer.alive) {
        killer.hp = Math.min(killer.maxHp, killer.hp + 20);
      }
      if (this.gameMode === 'tdm' && this.screen === 'PLAYING') {
        if (killer.team === 'CT') this.ctScore++;
        else this.tScore++;
      }
      const reward =
        weaponId === 'he' || weaponId === 'molotov' || weaponId === 'incendiary'
          ? 500
          : WEAPONS[weaponId].killReward;
      killer.money = Math.min(16000, killer.money + reward);
      killer.totalMoneyEarned += reward;
      killer.roundMoneyEarned += reward;
      if (this.isHumanControlled(killer)) {
        const mainPlayer = this.getPlayer();
        if (mainPlayer && mainPlayer.id !== killer.id) {
          mainPlayer.totalMoneyEarned += reward;
          mainPlayer.roundMoneyEarned += reward;
        }
        const streak = (this.roundKillCounts.get(killer.id) ?? 0) + 1;
        this.roundKillCounts.set(killer.id, streak);
        const streakSuffix =
          streak === 2
            ? ' · Double Kill!'
            : streak === 3
            ? ' · Triple Kill!'
            : streak === 4
            ? ' · Quadra Kill!'
            : streak >= 5
            ? ' · ACE!'
            : '';
        const weaponLabel =
          weaponId === 'he'
            ? 'HE Kill'
            : weaponId === 'molotov'
            ? 'Molotov Kill'
            : weaponId === 'incendiary'
            ? 'Incendiary Kill'
            : `${WEAPONS[weaponId].shortName} Kill`;
        this.recentMoneyGain = {
          amount: reward,
          reason:
            this.gameMode !== 'defusal'
              ? `${weaponLabel} · +20 HP${streakSuffix}`
              : `${weaponLabel}${streakSuffix}`,
          timer: 2.8,
        };
      } else {
        this.roundKillCounts.set(
          killer.id,
          (this.roundKillCounts.get(killer.id) ?? 0) + 1
        );
      }
    }

    if (this.isHumanControlled(killer) || wasControlled) {
      this.hitstopTimer = 0.042;
      this.shakeIntensity = Math.min(10, this.shakeIntensity + 5.5);
    }

    // Drop C4 if victim carried it (Defusal only)
    if (victim.hasBomb && this.gameMode === 'defusal') {
      victim.hasBomb = false;
      this.bomb.status = 'dropped';
      this.bomb.carrierId = null;
      this.bomb.x = victim.x;
      this.bomb.y = victim.y;
      this.bomb.z = getSupportElevationAt(victim.x, victim.y, victim.z ?? 0, this.map, 0.25);
    } else {
      victim.hasBomb = false;
    }
    if (this.bomb.defuserId === victim.id) {
      this.bomb.defuserId = null;
      this.bomb.defuseProgress = 0;
    }

    if (
      this.visualSettings.blood !== 'off' &&
      weaponId !== 'molotov' &&
      weaponId !== 'incendiary'
    ) {
      const bLevel = this.visualSettings.blood;
      const killDecals = bLevel === 'low' ? 2 : bLevel === 'high' ? 6 : 3;
      const vz = victim.z ?? 0;
      for (let i = 0; i < killDecals; i++) {
        const spAng = angle + (Math.random() - 0.5) * 1.15;
        const dist = 5 + Math.random() * (bLevel === 'high' ? 38 : 24);
        const dx = victim.x + Math.cos(spAng) * dist;
        const dy = victim.y + Math.sin(spAng) * dist;
        this.pushBloodDecal({
          x: dx,
          y: dy,
          z: getSupportElevationAt(dx, dy, vz, this.map, 0.25),
          radius:
            (headshot ? 5.6 : 4.2) +
            Math.random() * (bLevel === 'high' ? 5.0 : 3.2),
          maxRadius: 12,
          alpha: bLevel === 'low' ? 0.45 : bLevel === 'high' ? 0.84 : 0.65,
          angle: spAng,
          stretch: 1.2 + Math.random() * 0.85,
          kind: 'splatter',
        });
      }
    }

    this.spawnDeadBody(victim, angle, headshot, weaponId);
    if (this.bodies.length > 16) {
      this.bodies.shift();
    }
    if (this.droppedGuns.length > 20) {
      this.droppedGuns.shift();
    }

    this.killFeed.unshift({
      id: `${Date.now()}_${Math.random()}`,
      killerId: killer.id,
      killerName: killer.name,
      killerTeam: killer.team,
      victimId: victim.id,
      victimName: victim.name,
      victimTeam: victim.team,
      weaponId,
      headshot,
      wallbang,
      timestamp: performance.now(),
    });
    if (this.killFeed.length > 5) this.killFeed.pop();

    if (this.screen === 'PLAYING' && this.roundPhase === 'LIVE') {
      if (this.gameMode === 'tdm') {
        if (this.ctScore >= this.targetKills) {
          this.finishDeathmatchMatch('CT');
        } else if (this.tScore >= this.targetKills) {
          this.finishDeathmatchMatch('T');
        }
      } else if (
        this.gameMode === 'ffa' &&
        killer.id !== victim.id &&
        killer.kills >= this.targetKills
      ) {
        this.finishDeathmatchMatch(killer.team, killer.id, killer.name);
      }
    }
  }

  private throwGrenade(agent: Agent, type: UtilityId): void {
    const cosP = Math.cos(agent.aimPitch * 0.65);
    const speed = 380 * Math.max(0.55, cosP);
    const dx = Math.cos(agent.aimAngle);
    const dy = Math.sin(agent.aimAngle);
    const spawnZ = (agent.z ?? 0) + 1.25;
    // Prevent grenade from spawning inside/behind a nearby wall or railing when hugging cover
    const wallCheck = castBulletEnvironment3D(
      agent.x,
      agent.y,
      spawnZ,
      dx,
      dy,
      0,
      18,
      0,
      this.map
    );
    const safeOffset = Math.max(0, Math.min(14, wallCheck.stopDist - 6));
    const spawnPos = resolveCircleWalls3D(
      agent.x + dx * safeOffset,
      agent.y + dy * safeOffset,
      spawnZ,
      5,
      this.map,
      0.02,
      0.22
    );

    this.grenades.push({
      id: `${Date.now()}_${Math.random()}`,
      type,
      ownerId: agent.id,
      team: agent.team,
      x: spawnPos.x,
      y: spawnPos.y,
      z: spawnZ,
      vx: dx * speed,
      vy: dy * speed,
      vz: Math.max(-4.5, Math.min(8.5, Math.sin(agent.aimPitch) * 7.8 + 2.8)),
      fuseTimer: UTILITIES[type].fuseTime,
    });
  }

  private updateGrenades(dt: number): void {
    const grenRadius = 5;
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuseTimer -= dt;

      const travelDist = Math.hypot(g.vx, g.vy) * dt;
      const subSteps = Math.max(1, Math.min(4, Math.ceil(travelDist / 4)));
      const subDt = dt / subSteps;

      for (let step = 0; step < subSteps; step++) {
        const gZ = g.z ?? 0;
        let nextVz = (g.vz ?? 0) - 18.0 * subDt;
        let nextZ = gZ + nextVz * subDt;

        // Ceiling underside bounce against overhead platforms
        if (nextVz > 0) {
          for (let pIdx = 0; pIdx < this.map.platforms.length; pIdx++) {
            const p = this.map.platforms[pIdx];
            if (
              g.x + grenRadius > p.x &&
              g.x - grenRadius < p.x + p.w &&
              g.y + grenRadius > p.y &&
              g.y - grenRadius < p.y + p.h
            ) {
              const slabMin = p.elevation - p.thickness;
              if (gZ + 0.16 <= slabMin && nextZ + 0.16 > slabMin) {
                nextZ = slabMin - 0.16;
                nextVz = -nextVz * 0.45;
                break;
              }
            }
          }
        }

        const candX = g.x + g.vx * subDt;
        const candY = g.y + g.vy * subDt;
        const resolved = resolveCircleWalls3D(
          candX,
          candY,
          Math.max(0, nextZ),
          grenRadius,
          this.map,
          0.02,
          0.24
        );
        const clampedX = Math.max(
          40 + grenRadius,
          Math.min(this.map.width - 40 - grenRadius, resolved.x)
        );
        const clampedY = Math.max(
          40 + grenRadius,
          Math.min(this.map.height - 40 - grenRadius, resolved.y)
        );

        const pushX = clampedX - candX;
        const pushY = clampedY - candY;
        const pushLen = Math.hypot(pushX, pushY);
        if (pushLen > 0.04) {
          const nx = pushX / pushLen;
          const ny = pushY / pushLen;
          const vn = g.vx * nx + g.vy * ny;
          if (vn < 0) {
            g.vx -= 1.58 * vn * nx;
            g.vy -= 1.58 * vn * ny;
          }
        }

        g.x = clampedX;
        g.y = clampedY;

        const floorZ = getSupportElevationAt(
          g.x,
          g.y,
          Math.max(0, nextZ),
          this.map,
          0.18
        );
        if (nextZ <= floorZ) {
          nextZ = floorZ;
          if (Math.abs(nextVz) > 1.8) {
            nextVz = -nextVz * 0.42;
          } else {
            nextVz = 0;
          }
        }
        g.z = nextZ;
        g.vz = nextVz;

        const airDrag = nextZ > floorZ + 0.08 ? Math.pow(0.7, subDt) : Math.pow(0.18, subDt);
        g.vx *= airDrag;
        g.vy *= airDrag;
      }

      if (g.fuseTimer <= 0) {
        const detZ = g.z ?? 0;
        if (g.type === 'smoke') {
          this.spawnSmoke(g.x, g.y, detZ);
        } else if (g.type === 'flash') {
          this.detonateFlashbang(g.x, g.y, detZ);
        } else if (g.type === 'he') {
          this.detonateHeGrenade(g);
        } else if (g.type === 'molotov' || g.type === 'incendiary') {
          this.spawnMolotovFire(g);
        }
        this.grenades.splice(i, 1);
      }
    }

    for (let i = this.smokes.length - 1; i >= 0; i--) {
      this.smokes[i].life -= dt;
      if (this.smokes[i].life <= 0) {
        this.smokes.splice(i, 1);
      }
    }
  }

  private updateFireZones(dt: number): void {
    for (let i = this.fireZones.length - 1; i >= 0; i--) {
      const fz = this.fireZones[i];
      const fzZ = fz.z ?? 0;
      fz.life -= dt;
      if (fz.life <= 0) {
        this.fireZones.splice(i, 1);
        continue;
      }

      // Rising ember particles
      if (Math.random() < 0.45) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.random() * fz.radius * 0.85;
        this.particles.push({
          x: fz.x + Math.cos(ang) * rad,
          y: fz.y + Math.sin(ang) * rad,
          z: fzZ,
          vx: (Math.random() - 0.5) * 28,
          vy: -32 - Math.random() * 44,
          vz: 1.5 + Math.random() * 1.8,
          gravity: -1.5,
          size: 2.5 + Math.random() * 2.5,
          color: Math.random() < 0.55 ? '#f97316' : '#facc15',
          life: 0.25 + Math.random() * 0.2,
          maxLife: 0.45,
        });
      }

      fz.tickAccum += dt;
      if (fz.tickAccum >= 0.25) {
        fz.tickAccum -= 0.25;
        const owner = this.agents.find((a) => a.id === fz.ownerId);
        for (const a of this.agents) {
          if (!a.alive) continue;
          if (Math.abs((a.z ?? 0) - fzZ) > 1.35) continue;
          const d = Math.hypot(a.x - fz.x, a.y - fz.y);
          if (d <= fz.radius + a.radius * 0.45) {
            const attacker = owner ?? a;
            this.applyDamage(
              attacker,
              a,
              6.5, // ~26 HP/s sustained fire damage
              false,
              false,
              fz.sourceType,
              Math.atan2(a.y - fz.y, a.x - fz.x)
            );
          }
        }
      }
    }
  }

  private spawnSmoke(x: number, y: number, z = 0): void {
    const puffs = Array.from({ length: 9 }, (_, idx) => {
      const ang = (idx / 9) * Math.PI * 2;
      const rad = idx === 0 ? 0 : 28 + Math.random() * 24;
      return {
        dx: Math.cos(ang) * rad,
        dy: Math.sin(ang) * rad,
        r: 42 + Math.random() * 18,
        shade: 185 + Math.floor(Math.random() * 45),
      };
    });
    this.smokes.push({
      x,
      y,
      z,
      radius: 82,
      life: 11.5,
      maxLife: 11.5,
      puffs,
    });
    // CS2 signature: Smoke extinguishes overlapping Molotov fire!
    for (let i = this.fireZones.length - 1; i >= 0; i--) {
      const fz = this.fireZones[i];
      if (
        Math.abs((fz.z ?? 0) - z) < 2.2 &&
        Math.hypot(fz.x - x, fz.y - y) <= fz.radius + 78
      ) {
        this.fireZones.splice(i, 1);
      }
    }
    const listener = this.getCameraTarget();
    const d = listener ? Math.hypot(x - listener.x, y - listener.y) : 0;
    soundEngine.playSmokePop(d);
  }

  private detonateHeGrenade(g: GrenadeEntity): void {
    const gz = g.z ?? 0;
    const owner = this.agents.find((a) => a.id === g.ownerId);
    const listener = this.getCameraTarget();
    const distListener = listener
      ? Math.hypot(g.x - listener.x, g.y - listener.y)
      : 0;
    soundEngine.playHeExplosion(distListener);
    if (distListener < 650) {
      this.shakeIntensity = Math.min(12, this.shakeIntensity + 6.5);
    }
    this.spawnRipple(g.x, g.y, 240, '#f97316', gz);
    this.scorchMarks.push({
      x: g.x,
      y: g.y,
      z: gz,
      radius: 44 + Math.random() * 10,
      alpha: 0.44,
    });
    this.shockwaves.push({
      x: g.x,
      y: g.y,
      z: gz,
      radius: 12,
      maxRadius: 195,
      life: 0.28,
      maxLife: 0.28,
      color: '#fb923c',
      lineWidth: 4.5,
    });

    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 230;
      this.particles.push({
        x: g.x,
        y: g.y,
        z: gz + 0.2,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 2.2 + Math.random() * 4.5,
        size: 3.5 + Math.random() * 4,
        color: i % 3 === 0 ? '#fde047' : i % 2 === 0 ? '#f97316' : '#57534e',
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
      });
    }

    const blastRadius = 190;
    for (const a of this.agents) {
      if (!a.alive) continue;
      const d = Math.hypot(a.x - g.x, a.y - g.y, ((a.z ?? 0) - gz) / SIM_TO_WORLD);
      if (d > blastRadius) continue;
      const clearLos = hasLineOfSight3D(
        g.x,
        g.y,
        gz + 0.3,
        a.x,
        a.y,
        (a.z ?? 0) + 1.0,
        this.map,
        [],
        true
      );
      if (!clearLos && d > 95) continue;
      const falloff = Math.max(0.18, 1 - d / blastRadius);
      const rawDmg = 56 * falloff * (clearLos ? 1.0 : 0.45);
      this.applyDamage(
        owner ?? a,
        a,
        rawDmg,
        false,
        !clearLos,
        'he',
        Math.atan2(a.y - g.y, a.x - g.x)
      );
    }

    this.applyExplosionToBodies(g.x, g.y, gz, 220, 420);
  }

  private spawnMolotovFire(g: GrenadeEntity): void {
    const gz = g.z ?? 0;
    // Extinguish immediately if thrown inside an active smoke cloud
    for (const s of this.smokes) {
      if (
        Math.abs((s.z ?? 0) - gz) < 2.2 &&
        Math.hypot(s.x - g.x, s.y - g.y) <= s.radius + 30
      ) {
        const listener = this.getCameraTarget();
        soundEngine.playSmokePop(
          listener ? Math.hypot(g.x - listener.x, g.y - listener.y) : 0
        );
        return;
      }
    }

    this.fireZones.push({
      id: g.id,
      ownerId: g.ownerId,
      team: g.team,
      sourceType: g.type === 'incendiary' ? 'incendiary' : 'molotov',
      x: g.x,
      y: g.y,
      z: gz,
      radius: 86,
      life: 6.5,
      maxLife: 6.5,
      tickAccum: 0.15,
    });
    const listener = this.getCameraTarget();
    const d = listener ? Math.hypot(g.x - listener.x, g.y - listener.y) : 0;
    soundEngine.playMolotovIgnite(d);
    this.spawnRipple(g.x, g.y, 170, '#fb923c', gz);
  }

  private detonateFlashbang(x: number, y: number, z = 0): void {
    let playerIntensity = 0;
    for (const a of this.agents) {
      if (!a.alive) continue;
      const d = Math.hypot(a.x - x, a.y - y, ((a.z ?? 0) - z) / SIM_TO_WORLD);
      if (d > 540) continue;
      if (
        !hasLineOfSight3D(x, y, z + 0.35, a.x, a.y, (a.z ?? 0) + 1.55, this.map, this.smokes, true)
      ) {
        continue;
      }
      const angToFlash = Math.atan2(y - a.y, x - a.x);
      let diff = Math.abs(angToFlash - a.aimAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      // Full flash if looking toward it, partial if turned away
      const lookFactor = diff < 1.35 ? 1.0 : 0.28;
      const distFactor = Math.max(0.25, 1 - d / 560);
      const duration = 2.8 * lookFactor * distFactor;
      a.flashBlindTimer = Math.max(a.flashBlindTimer, duration);
      if (this.isHumanControlled(a)) {
        playerIntensity = Math.max(playerIntensity, lookFactor * distFactor);
      }
    }

    soundEngine.playFlashbang(playerIntensity);
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      this.particles.push({
        x,
        y,
        z: z + 0.35,
        vx: Math.cos(ang) * 220,
        vy: Math.sin(ang) * 220,
        size: 4,
        color: '#ffffff',
        life: 0.2,
        maxLife: 0.2,
      });
    }
  }

  private detonateBomb(): void {
    const bz = this.bomb.z ?? 0;
    soundEngine.playExplosion();
    this.shakeIntensity = 18;
    this.scorchMarks.push({
      x: this.bomb.x,
      y: this.bomb.y,
      z: bz,
      radius: 95,
      alpha: 0.58,
    });
    this.shockwaves.push({
      x: this.bomb.x,
      y: this.bomb.y,
      z: bz,
      radius: 20,
      maxRadius: 430,
      life: 0.45,
      maxLife: 0.45,
      color: '#fef08a',
      lineWidth: 7,
    });
    for (let i = 0; i < 48; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 340;
      this.particles.push({
        x: this.bomb.x,
        y: this.bomb.y,
        z: bz + 0.3,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 3.2 + Math.random() * 6.5,
        size: 5 + Math.random() * 7,
        color: i % 2 === 0 ? '#f97316' : '#ef4444',
        life: 0.65 + Math.random() * 0.4,
        maxLife: 1.0,
      });
    }
    this.applyExplosionToBodies(this.bomb.x, this.bomb.y, bz, 460, 560);
    for (const a of this.agents) {
      if (!a.alive) continue;
      const d = Math.hypot(a.x - this.bomb.x, a.y - this.bomb.y, ((a.z ?? 0) - bz) / SIM_TO_WORLD);
      if (d < 420) {
        a.hp = 0;
        a.alive = false;
        a.deaths++;
        const blastAng = Math.atan2(a.y - this.bomb.y, a.x - this.bomb.x);
        this.spawnDeadBody(a, blastAng, false, 'c4');
      }
    }
    if (this.screen === 'TITLE') {
      this.roundPhase = 'ROUND_END';
      this.phaseTimer = 1.5;
    } else {
      this.endRound('T', 'Target bombed — C4 detonated');
    }
  }

  private endRound(winner: Team, reason: string): void {
    if (this.roundPhase === 'ROUND_END') return;
    this.roundPhase = 'ROUND_END';
    this.phaseTimer = ROUND_END_DURATION;
    this.roundWinner = winner;
    this.roundEndReason = reason;

    if (winner === 'CT') {
      this.ctScore++;
      this.ctLossStreak = 0;
      this.tLossStreak = Math.min(4, this.tLossStreak + 1);
    } else {
      this.tScore++;
      this.tLossStreak = 0;
      this.ctLossStreak = Math.min(4, this.ctLossStreak + 1);
    }

    const ctBonus = winner === 'CT' ? 3250 : 1400 + this.ctLossStreak * 500;
    const tBonus = winner === 'T' ? 3250 : 1400 + this.tLossStreak * 500;

    for (const a of this.agents) {
      const bonus = a.team === 'CT' ? ctBonus : tBonus;
      a.money = Math.min(16000, a.money + bonus);
      a.totalMoneyEarned += bonus;
      a.roundMoneyEarned += bonus;
      if (a.isPlayer) {
        this.recentMoneyGain = {
          amount: bonus,
          reason: a.team === winner ? 'Round Win' : 'Loss Bonus',
          timer: 3.2,
        };
      }
    }

    const player = this.getPlayer();
    soundEngine.playRoundEnd(!player || player.team === winner);
    this.pushHudSnapshot();
  }

  private spawnImpactParticles(
    x: number,
    y: number,
    material: WallRect['material'],
    z = 0.7
  ): void {
    const color =
      material === 'wood' ? '#b48a5a' : material === 'metal' ? '#fde047' : '#cbd5e1';
    for (let i = 0; i < 6; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 110;
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 1.2 + Math.random() * 1.8,
        size: 2.2 + Math.random() * 1.8,
        color,
        life: 0.22 + Math.random() * 0.14,
        maxLife: 0.36,
      });
    }
  }

  private alertNearbyBots(source: Agent, range: number): void {
    for (const other of this.agents) {
      if (!other.alive || this.isHumanControlled(other) || !this.isEnemy(source, other)) continue;
      if (other.aiTargetId !== null) continue;
      const d = Math.hypot(other.x - source.x, other.y - source.y);
      if (d <= range) {
        other.aiLastSeenX = source.x;
        other.aiLastSeenY = source.y;
        other.aiLastSeenZ = source.z ?? 0;
      }
    }
  }

  private spawnRipple(x: number, y: number, maxRadius: number, color: string, z = 0): void {
    this.ripples.push({
      x,
      y,
      z,
      radius: 10,
      maxRadius,
      life: 0.38,
      maxLife: 0.38,
      color,
    });
  }

  private updateEffects(dt: number): void {
    const bloodLevel = this.visualSettings.blood;
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].life -= dt;
      if (this.tracers[i].life <= 0) this.tracers.splice(i, 1);
    }
    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vx *= Math.pow(0.08, dt);
      c.vy *= Math.pow(0.08, dt);
      let onFloor = false;
      if (c.z !== undefined || c.vz !== undefined) {
        c.vz = (c.vz ?? 0) - 14.0 * dt;
        c.z = (c.z ?? 0) + c.vz * dt;
        const cFloor = getSupportElevationAt(c.x, c.y, Math.max(0, c.z), this.map, 0.22);
        if (c.z <= cFloor) {
          c.z = cFloor;
          if (Math.abs(c.vz) > 1.2) {
            c.vz = -c.vz * 0.35;
          } else {
            c.vz = 0;
            onFloor = true;
          }
        }
      }
      if (!onFloor) {
        c.rot += c.vRot * dt;
        c.rx = (c.rx ?? Math.PI * 0.5) + c.vRot * 0.85 * dt;
        c.rz = (c.rz ?? 0) + c.vRot * 0.65 * dt;
      } else {
        c.rx = Math.PI * 0.5;
        c.rz = 0;
      }
      c.life -= dt;
      if (c.life <= 0) this.casings.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      const prevX = p.x;
      const prevY = p.y;
      const prevZ = p.z ?? 0;

      const nextX = prevX + p.vx * dt;
      const nextY = prevY + p.vy * dt;
      p.vx *= Math.pow(p.kind === 'blood' ? 0.28 : 0.15, dt);
      p.vy *= Math.pow(p.kind === 'blood' ? 0.28 : 0.15, dt);

      let nextZ = prevZ;
      if (p.vz !== undefined) {
        p.vz -= (p.gravity ?? (p.kind === 'blood' ? 13.5 : 9.5)) * dt;
        nextZ = prevZ + p.vz * dt;
      }

      if (p.kind === 'blood' && bloodLevel !== 'off') {
        const segDx = nextX - prevX;
        const segDy = nextY - prevY;
        const segDz = nextZ - prevZ;
        const segHoriz = Math.hypot(segDx, segDy);
        if (segHoriz > 0.2) {
          const hit = intersectRaySurfaceWithNormal3D(
            prevX,
            prevY,
            prevZ,
            segDx / segHoriz,
            segDy / segHoriz,
            segDz / segHoriz,
            segHoriz + 0.4,
            this.map
          );
          if (hit && Math.abs(hit.nz) < 0.85) {
            this.stampBloodOnSurfaceHit(
              hit,
              p.bleedSize ?? 3.8,
              1.15 + Math.random() * 0.45,
              bloodLevel === 'high' ? 0.86 : 0.72
            );
            this.particles.splice(i, 1);
            continue;
          }
        }
        const supportZ = getSupportElevationAt(nextX, nextY, Math.max(0, prevZ), this.map, 0.25);
        if (nextZ <= supportZ) {
          if (Math.random() < 0.65) {
            this.pushBloodDecal({
              x: nextX,
              y: nextY,
              z: supportZ,
              radius: (p.bleedSize ?? 3.4) * (0.75 + Math.random() * 0.45),
              maxRadius: 9,
              alpha: bloodLevel === 'high' ? 0.78 : 0.62,
              angle: Math.atan2(p.vy, p.vx),
              stretch: 1.15 + Math.random() * 0.55,
              kind: 'splatter',
            });
          }
          this.particles.splice(i, 1);
          continue;
        }
      } else if (p.vz !== undefined) {
        nextZ = Math.max(0, nextZ);
      }

      p.x = nextX;
      p.y = nextY;
      p.z = nextZ;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life -= dt;
      const t = 1 - r.life / r.maxLife;
      r.radius = 10 + (r.maxRadius - 10) * t;
      if (r.life <= 0) this.ripples.splice(i, 1);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const t = 1 - sw.life / sw.maxLife;
      sw.radius = 12 + (sw.maxRadius - 12) * (1 - Math.pow(1 - t, 2));
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life -= dt;
      if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
    }
    this.updateDroppedGuns(dt);
    this.updateBodies(dt);
  }

  private pushBloodDecal(decal: BloodDecal): void {
    this.bloodDecals.push(decal);
    if (this.bloodDecals.length > 420) {
      this.bloodDecals.shift();
    }
  }

  private stampBloodOnSurfaceHit(
    hit: SurfaceHit3D,
    baseRadius: number,
    stretch: number,
    alpha: number
  ): void {
    let x = hit.x;
    let y = hit.y;
    let z = hit.z;
    let radius = baseRadius;
    const isWallFace = Math.abs(hit.nz) < 0.85;

    if (hit.boxBounds) {
      const b = hit.boxBounds;
      if (isWallFace) {
        const spanZ = Math.max(0.25, b.maxElev - b.minElev);
        const maxRadByHeight = (spanZ / SIM_TO_WORLD) / (2.35 * Math.max(1, stretch * 0.9));
        radius = Math.min(radius, maxRadByHeight);
        if (Math.abs(hit.nx) > 0.5) {
          radius = Math.min(radius, b.h * 0.44);
          const margin = radius * 0.98;
          if (b.h > margin * 2) {
            y = Math.max(b.y + margin, Math.min(b.y + b.h - margin, y));
          } else {
            y = b.y + b.h * 0.5;
          }
        } else if (Math.abs(hit.ny) > 0.5) {
          radius = Math.min(radius, b.w * 0.44);
          const margin = radius * 0.98;
          if (b.w > margin * 2) {
            x = Math.max(b.x + margin, Math.min(b.x + b.w - margin, x));
          } else {
            x = b.x + b.w * 0.5;
          }
        }
        const scaleH = radius * SIM_TO_WORLD * Math.max(1, stretch * 0.9);
        const upWorld = scaleH * 0.82;
        const downWorld = scaleH * 1.46;
        if (b.maxElev - upWorld > b.minElev + downWorld) {
          z = Math.max(b.minElev + downWorld, Math.min(b.maxElev - upWorld, z));
        } else {
          z = b.minElev + spanZ * 0.62;
        }
      } else {
        const margin = radius * 0.9;
        if (b.w > margin * 2) x = Math.max(b.x + margin, Math.min(b.x + b.w - margin, x));
        if (b.h > margin * 2) y = Math.max(b.y + margin, Math.min(b.y + b.h - margin, y));
      }
    }

    if (radius < 1.2) return;

    if (isWallFace) {
      this.pushBloodDecal({
        x,
        y,
        z,
        radius,
        maxRadius: radius * 1.2,
        alpha,
        angle: 0,
        stretch,
        kind: 'wall',
        nx: hit.nx,
        ny: hit.ny,
        nz: hit.nz,
      });
    } else {
      this.pushBloodDecal({
        x,
        y,
        z,
        radius,
        maxRadius: radius * 1.25,
        alpha,
        angle: Math.random() * Math.PI * 2,
        stretch,
        kind: 'splatter',
      });
    }
  }

  private spawnBloodHitEffect(
    ox: number,
    oy: number,
    hitElev: number,
    floorElev: number,
    impactAngle: number,
    headshot: boolean,
    lethal: boolean,
    isKnife: boolean,
    hasHelmet: boolean
  ): void {
    const bloodLevel = this.visualSettings.blood;
    if (bloodLevel === 'off') return;
    const bloodMult =
      bloodLevel === 'low' ? 0.5 : bloodLevel === 'high' ? 1.85 : 1.0;

    // 1. Directional ballistic blood droplets & arterial mist (droplets stick to walls/floors)
    const count = Math.max(
      2,
      Math.round(((headshot ? 13 : 7) + (lethal ? 6 : 0)) * bloodMult)
    );
    for (let i = 0; i < count; i++) {
      const isDroplet = i < Math.ceil(count * 0.72);
      const a =
        impactAngle +
        (Math.random() - 0.5) * (isKnife ? 1.55 : headshot ? 1.25 : 0.95);
      const spd =
        (isDroplet ? 95 + Math.random() * 195 : 42 + Math.random() * 95) *
        (lethal ? 1.22 : 1.0);
      const bloodTone =
        i % 3 === 0 ? '#b91c1c' : i % 3 === 1 ? '#7f1d1d' : '#dc2626';
      this.particles.push({
        x: ox,
        y: oy,
        z: hitElev + (Math.random() - 0.5) * 0.16,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: (isDroplet ? 0.8 + Math.random() * 2.5 : 1.2 + Math.random() * 1.8) * (headshot ? 1.25 : 1.0),
        gravity: isDroplet ? 13.5 : 8.0,
        size: (headshot ? 3.0 : 2.3) * (bloodLevel === 'high' ? 1.15 : 1.0),
        color: headshot && hasHelmet && i === 0 ? '#fde047' : bloodTone,
        life: isDroplet ? 0.48 + Math.random() * 0.25 : 0.22 + Math.random() * 0.14,
        maxLife: isDroplet ? 0.73 : 0.36,
        kind: isDroplet ? 'blood' : 'mist',
        bleedSize: (headshot ? 4.4 : 3.2) + Math.random() * (lethal ? 2.8 : 1.6),
      });
    }

    // 2. High-velocity exit spray raycast directly onto nearby walls, crates, containers & slabs
    const wallRays =
      bloodLevel === 'low'
        ? lethal
          ? 2
          : 1
        : bloodLevel === 'high'
        ? lethal
          ? 5
          : 2
        : lethal
        ? 3
        : 1;
    const maxWallDist = lethal ? 185 : 130;
    for (let i = 0; i < wallRays; i++) {
      const rayAng = impactAngle + (Math.random() - 0.5) * (lethal ? 0.65 : 0.42);
      const dzPerSim = ((Math.random() - 0.52) * 0.35) * SIM_TO_WORLD;
      const hit = intersectRaySurfaceWithNormal3D(
        ox,
        oy,
        hitElev,
        Math.cos(rayAng),
        Math.sin(rayAng),
        dzPerSim,
        maxWallDist,
        this.map
      );
      if (hit) {
        const isWall = Math.abs(hit.nz) < 0.85;
        const distFade = Math.max(0.55, 1 - hit.dist / (maxWallDist * 1.25));
        const r =
          ((headshot ? 7.2 : 5.4) + Math.random() * (lethal ? 4.8 : 2.6)) *
          distFade *
          (bloodLevel === 'high' ? 1.2 : 1.0);
        this.stampBloodOnSurfaceHit(
          hit,
          r,
          isWall ? 1.05 + Math.random() * 0.45 : 1.25 + Math.random() * 0.65,
          bloodLevel === 'high' ? 0.9 : 0.76
        );
      }
    }

    // 3. Immediate floor splatter behind victim
    const floorCount =
      bloodLevel === 'low' ? 1 : bloodLevel === 'high' ? (headshot ? 3 : 2) : headshot ? 2 : 1;
    for (let i = 0; i < floorCount; i++) {
      const spread = impactAngle + (Math.random() - 0.5) * 0.85;
      const dist = 6 + Math.random() * (bloodLevel === 'high' ? 32 : 20);
      const dx = ox + Math.cos(spread) * dist;
      const dy = oy + Math.sin(spread) * dist;
      this.pushBloodDecal({
        x: dx,
        y: dy,
        z: getSupportElevationAt(dx, dy, floorElev, this.map, 0.25),
        radius:
          (headshot ? 4.6 : 3.2) +
          Math.random() * (bloodLevel === 'high' ? 4.2 : 2.4),
        maxRadius: 10,
        alpha: bloodLevel === 'low' ? 0.38 : bloodLevel === 'high' ? 0.78 : 0.58,
        angle: spread,
        stretch: 1.15 + Math.random() * 0.7,
        kind: 'splatter',
      });
    }
  }

  private makeLimb(targetOffset: number, vel: number, initialAngle = 0): RagdollLimb {
    return {
      angle: initialAngle,
      vel,
      target: targetOffset,
    };
  }

  private applyExplosionToBodies(
    cx: number,
    cy: number,
    cz: number,
    radius: number,
    impulse: number
  ): void {
    if (!this.visualSettings.ragdolls) return;
    for (const b of this.bodies) {
      const dx = b.x - cx;
      const dy = b.y - cy;
      const dz = ((b.floorZ ?? 0) - cz) / SIM_TO_WORLD;
      const d = Math.hypot(dx, dy, dz);
      if (d > radius) continue;
      const falloff = Math.max(0.2, 1 - d / radius);
      const ang = Math.hypot(dx, dy) > 1 ? Math.atan2(dy, dx) : Math.random() * Math.PI * 2;
      b.ragdoll = true;
      b.settled = false;
      b.vx += Math.cos(ang) * impulse * falloff;
      b.vy += Math.sin(ang) * impulse * falloff;
      b.hipVelY = Math.max(b.hipVelY, (3.2 + Math.random() * 2.8) * falloff + 1.1);
      b.angVel += (Math.random() - 0.5) * 18 * falloff;
      b.pitchVel += (Math.random() - 0.5) * 16 * falloff;
      b.rollVel += (Math.random() - 0.5) * 18 * falloff;
      b.pitchTarget = Math.random() < 0.5 ? Math.PI * 0.48 : -Math.PI * 0.48;

      const kick = 22 * falloff;
      b.limbs.head.vel += (Math.random() - 0.5) * kick;
      b.limbs.spine.vel += (Math.random() - 0.5) * kick;
      b.limbs.armL.vel += (Math.random() - 0.5) * kick * 1.3;
      b.limbs.armR.vel += (Math.random() - 0.5) * kick * 1.3;
      b.limbs.elbowL.vel += (Math.random() - 0.5) * kick * 1.4;
      b.limbs.elbowR.vel += (Math.random() - 0.5) * kick * 1.4;
      b.limbs.legL.vel += (Math.random() - 0.5) * kick;
      b.limbs.legR.vel += (Math.random() - 0.5) * kick;
      b.limbs.kneeL.vel += (Math.random() - 0.5) * kick * 1.2;
      b.limbs.kneeR.vel += (Math.random() - 0.5) * kick * 1.2;
    }
  }

  private spawnDeadBody(
    victim: Agent,
    impactAngle: number,
    headshot: boolean,
    source: WeaponId | 'he' | 'molotov' | 'incendiary' | 'c4'
  ): void {
    const victimZ = victim.z ?? 0;
    const floorZ = getSupportElevationAt(victim.x, victim.y, victimZ, this.map, 0.25);

    // Drop the fallen operator's gun onto the floor / roof deck
    const droppedWeaponId = victim.primary?.weaponId ?? victim.pistol.weaponId;
    const dropAng = impactAngle + (Math.random() - 0.5) * 1.6;
    const dropSpd = this.visualSettings.ragdolls ? 95 + Math.random() * 85 : 28;
    this.droppedGuns.push({
      x: victim.x,
      y: victim.y,
      z: victimZ / SIM_TO_WORLD + 6,
      vx: Math.cos(dropAng) * dropSpd,
      vy: Math.sin(dropAng) * dropSpd,
      vz: this.visualSettings.ragdolls ? 75 + Math.random() * 55 : 0,
      angle: Math.random() * Math.PI * 2,
      angVel: this.visualSettings.ragdolls ? (Math.random() - 0.5) * 14 : 0,
      weaponId: droppedWeaponId,
      finishColor: resolveWeaponFinishColor(victim.skin, droppedWeaponId),
      finishId: resolveAgentWeaponFinishId(victim.skin, droppedWeaponId),
      settled: !this.visualSettings.ragdolls,
    });

    const useRagdoll = this.visualSettings.ragdolls;
    if (!useRagdoll) {
      this.bodies.push({
        x: victim.x,
        y: victim.y,
        z: victimZ,
        floorZ,
        vx: 0,
        vy: 0,
        vz: 0,
        hipY: floorZ + 0.17,
        hipVelY: 0,
        pitch: Math.PI * 0.48,
        pitchVel: 0,
        pitchTarget: Math.PI * 0.48,
        roll: 0,
        rollVel: 0,
        angle: impactAngle,
        angVel: 0,
        team: victim.team,
        headshot,
        fadeTimer: 1.0,
        ragdoll: false,
        settled: true,
        trailAccum: 0,
        poolRadius: 0,
        skin: victim.skin,
        limbs: {
          head: { angle: 0, vel: 0, target: 0 },
          spine: { angle: 0, vel: 0, target: 0 },
          armL: { angle: -0.6, vel: 0, target: -0.6 },
          armR: { angle: 0.7, vel: 0, target: 0.7 },
          elbowL: { angle: -0.45, vel: 0, target: -0.45 },
          elbowR: { angle: 0.45, vel: 0, target: 0.45 },
          legL: { angle: -0.35, vel: 0, target: -0.35 },
          legR: { angle: 0.4, vel: 0, target: 0.4 },
          kneeL: { angle: -0.3, vel: 0, target: -0.3 },
          kneeR: { angle: -0.45, vel: 0, target: -0.45 },
        },
      });
      return;
    }

    let force = 135;
    let hipLaunch = 0.75 + Math.random() * 0.55;
    if (source === 'c4') {
      force = 370 + Math.random() * 140;
      hipLaunch = 3.2 + Math.random() * 1.4;
    } else if (source === 'he') {
      force = 295 + Math.random() * 110;
      hipLaunch = 2.6 + Math.random() * 1.1;
    } else if (source === 'molotov' || source === 'incendiary') {
      force = 85 + Math.random() * 40;
      hipLaunch = 0.35 + Math.random() * 0.35;
    } else {
      const def = WEAPONS[source];
      if (def.category === 'shotgun') {
        force = 245 + Math.random() * 90;
        hipLaunch = 1.7 + Math.random() * 0.85;
      } else if (def.category === 'sniper') {
        force = 250 + Math.random() * 95;
        hipLaunch = 1.65 + Math.random() * 0.8;
      } else if (source === 'deagle' || source === 'r8') {
        force = 200 + Math.random() * 70;
        hipLaunch = 1.2 + Math.random() * 0.6;
      } else if (def.category === 'rifle' || def.category === 'lmg') {
        force = 165 + Math.random() * 65;
        hipLaunch = 0.85 + Math.random() * 0.55;
      } else {
        force = 120 + Math.random() * 55;
        hipLaunch = 0.6 + Math.random() * 0.45;
      }
    }

    if (headshot) {
      force *= 1.18;
      hipLaunch *= 1.25;
    }

    const spreadAng = impactAngle + (Math.random() - 0.5) * 0.42;
    const vx = Math.cos(spreadAng) * force + victim.vx * 0.48;
    const vy = Math.sin(spreadAng) * force + victim.vy * 0.48;
    const vz =
      source === 'c4' || source === 'he'
        ? 110 + Math.random() * 60
        : 55 + Math.random() * 55;

    // Determine fall direction relative to victim's facing yaw
    let relDiff = impactAngle - victim.aimAngle;
    while (relDiff > Math.PI) relDiff -= Math.PI * 2;
    while (relDiff < -Math.PI) relDiff += Math.PI * 2;

    const fromFront = Math.abs(relDiff) > Math.PI * 0.5;
    const pitchTarget = fromFront ? Math.PI * 0.485 : -Math.PI * 0.485;
    const pitchDir = fromFront ? 1 : -1;
    const isHeavy = source === 'c4' || source === 'he' || headshot;
    const pitchVel = pitchDir * ((isHeavy ? 6.5 : 4.2) + Math.random() * 3.8);
    const rollVel = Math.sin(relDiff) * ((isHeavy ? 8.5 : 5.2) + Math.random() * 4.5);

    const fallSign = fromFront ? 1 : -1;

    this.bodies.push({
      x: victim.x,
      y: victim.y,
      z: victimZ,
      floorZ,
      vx,
      vy,
      vz,
      hipY: victimZ + 0.78,
      hipVelY: hipLaunch,
      pitch: 0,
      pitchVel,
      pitchTarget,
      roll: 0,
      rollVel,
      angle: victim.aimAngle,
      angVel:
        Math.sin(relDiff) * (source === 'c4' || source === 'he' ? 11 : 6.5) +
        (Math.random() - 0.5) * 4.5,
      team: victim.team,
      headshot,
      fadeTimer: 1.0,
      ragdoll: true,
      settled: false,
      trailAccum: 0,
      poolRadius: 0,
      skin: victim.skin,
      limbs: {
        head: this.makeLimb(
          fallSign * (0.35 + Math.random() * 0.45),
          (Math.random() - 0.5) * 14,
          0
        ),
        spine: this.makeLimb(
          fallSign * (0.28 + Math.random() * 0.35),
          pitchDir * (5 + Math.random() * 5),
          0
        ),
        armL: this.makeLimb(
          0.35 + Math.random() * 0.75,
          (Math.random() - 0.5) * 14,
          0.1
        ),
        armR: this.makeLimb(
          0.35 + Math.random() * 0.75,
          (Math.random() - 0.5) * 14,
          0.1
        ),
        elbowL: this.makeLimb(
          0.25 + Math.random() * 0.7,
          (Math.random() - 0.5) * 16,
          0.1
        ),
        elbowR: this.makeLimb(
          0.25 + Math.random() * 0.7,
          (Math.random() - 0.5) * 16,
          0.1
        ),
        legL: this.makeLimb(
          (fromFront ? 0.14 : -0.14) + (Math.random() - 0.5) * 0.36,
          (Math.random() - 0.5) * 10,
          0
        ),
        legR: this.makeLimb(
          (fromFront ? 0.14 : -0.14) + (Math.random() - 0.5) * 0.36,
          (Math.random() - 0.5) * 10,
          0
        ),
        kneeL: this.makeLimb(
          fromFront ? 0.08 + Math.random() * 0.15 : -(0.25 + Math.random() * 0.65),
          (Math.random() - 0.5) * 12,
          0
        ),
        kneeR: this.makeLimb(
          fromFront ? 0.06 + Math.random() * 0.15 : -(0.2 + Math.random() * 0.65),
          (Math.random() - 0.5) * 12,
          0
        ),
      },
    });
  }

  private stepLimb(limb: RagdollLimb, bodyAccel: number, dt: number): void {
    const spring = (limb.target - limb.angle) * 26;
    limb.vel += (spring + bodyAccel * 0.035) * dt;
    limb.vel *= Math.pow(0.06, dt);
    limb.angle += limb.vel * dt;
    if (limb.angle > 1.75) {
      limb.angle = 1.75;
      limb.vel *= -0.3;
    } else if (limb.angle < -1.75) {
      limb.angle = -1.75;
      limb.vel *= -0.3;
    }
  }

  private updateBodies(dt: number): void {
    const blood = this.visualSettings.blood;
    const maxPool =
      blood === 'off' ? 0 : blood === 'low' ? 7 : blood === 'high' ? 19 : 13;

    for (const b of this.bodies) {
      if (b.ragdoll && !b.settled) {
        const supportZ = getSupportElevationAt(
          b.x,
          b.y,
          Math.max(0, b.hipY - 0.21),
          this.map,
          0.25
        );
        b.floorZ = supportZ;
        // Smooth pitch-coupled hip drop so feet stay grounded while falling flat
        const minHipY = supportZ + 0.21 + Math.max(0, Math.cos(b.pitch)) * 0.54;

        // 3D hip gravity & floor impact bounce (drops off ledges onto lower floors!)
        b.hipVelY -= 17.5 * dt;
        b.hipY += b.hipVelY * dt;
        if (b.hipY <= minHipY) {
          b.hipY = minHipY;
          if (b.hipVelY < -1.15) {
            const impact = Math.min(8, -b.hipVelY);
            if (b.hipVelY < -2.4 && blood !== 'off') {
              this.pushBloodDecal({
                x: b.x + (Math.random() - 0.5) * 4,
                y: b.y + (Math.random() - 0.5) * 4,
                z: supportZ,
                radius: blood === 'high' ? 6.4 : 4.5,
                maxRadius: 9,
                alpha: blood === 'high' ? 0.72 : 0.54,
                angle: Math.random() * Math.PI * 2,
                stretch: 1.2 + Math.random() * 0.4,
                kind: 'splatter',
              });
            }
            b.hipVelY = -b.hipVelY * 0.24;
            b.angVel += (Math.random() - 0.5) * impact * 1.2;
            b.pitchVel += (Math.random() - 0.5) * impact * 1.0;
            b.rollVel += (Math.random() - 0.5) * impact * 1.3;
            b.limbs.head.vel += (Math.random() - 0.5) * impact * 3.8;
            b.limbs.spine.vel += (Math.random() - 0.5) * impact * 3.4;
            b.limbs.armL.vel += (Math.random() - 0.5) * impact * 4.5;
            b.limbs.armR.vel += (Math.random() - 0.5) * impact * 4.5;
            b.limbs.elbowL.vel += (Math.random() - 0.5) * impact * 5.0;
            b.limbs.elbowR.vel += (Math.random() - 0.5) * impact * 5.0;
            b.limbs.legL.vel += (Math.random() - 0.5) * impact * 3.5;
            b.limbs.legR.vel += (Math.random() - 0.5) * impact * 3.5;
            b.limbs.kneeL.vel += (Math.random() - 0.5) * impact * 4.2;
            b.limbs.kneeR.vel += (Math.random() - 0.5) * impact * 4.2;
          } else {
            b.hipVelY = 0;
          }
        }
        b.z = supportZ;

        // Directional pitch tumble & shoulder roll
        const pitchSpring = (b.pitchTarget - b.pitch) * 28 - b.pitchVel * 4.6;
        b.pitchVel += pitchSpring * dt;
        b.pitch += b.pitchVel * dt;
        if (b.pitch > 1.66) {
          b.pitch = 1.66;
          b.pitchVel = -Math.abs(b.pitchVel) * 0.28;
        } else if (b.pitch < -1.66) {
          b.pitch = -1.66;
          b.pitchVel = Math.abs(b.pitchVel) * 0.28;
        }

        const restRoll = Math.max(-0.36, Math.min(0.36, b.roll * 0.6));
        const onSurface = b.hipY <= minHipY + 0.06;
        const rollPull =
          onSurface ? (restRoll - b.roll) * 20 - b.rollVel * 5.4 : -b.rollVel * 1.6;
        b.rollVel += rollPull * dt;
        b.roll += b.rollVel * dt;
        if (b.roll > Math.PI) b.roll -= Math.PI * 2;
        if (b.roll < -Math.PI) b.roll += Math.PI * 2;

        const prevX = b.x;
        const prevY = b.y;
        const candX = prevX + b.vx * dt;
        const candY = prevY + b.vy * dt;
        const bodyBaseZ = Math.max(0, b.hipY - 0.21);
        const resolved = resolveCircleWalls3D(
          candX,
          candY,
          bodyBaseZ,
          10,
          this.map,
          0.12,
          1.15
        );

        const wallHitDx = resolved.x - candX;
        const wallHitDy = resolved.y - candY;
        const preImpactSpeed = Math.hypot(b.vx, b.vy);
        if (Math.hypot(wallHitDx, wallHitDy) > 0.25 && preImpactSpeed > 58 && blood !== 'off') {
          const hit = intersectRaySurfaceWithNormal3D(
            prevX,
            prevY,
            Math.max(supportZ + 0.35, b.hipY),
            b.vx / preImpactSpeed,
            b.vy / preImpactSpeed,
            0,
            26,
            this.map
          );
          if (hit && Math.abs(hit.nz) < 0.85) {
            this.stampBloodOnSurfaceHit(
              hit,
              blood === 'high' ? 8.5 : 6.2,
              1.4,
              blood === 'high' ? 0.84 : 0.68
            );
          }
        }

        if (Math.abs(wallHitDx) > 0.25) {
          b.vx = -b.vx * 0.42;
          b.angVel += (Math.random() - 0.5) * 8;
          b.pitchVel += (Math.random() - 0.5) * 5;
          b.rollVel += (Math.random() - 0.5) * 7;
          b.limbs.armL.vel += (Math.random() - 0.5) * 14;
          b.limbs.armR.vel += (Math.random() - 0.5) * 14;
          b.limbs.elbowL.vel += (Math.random() - 0.5) * 16;
          b.limbs.elbowR.vel += (Math.random() - 0.5) * 16;
        }
        if (Math.abs(wallHitDy) > 0.25) {
          b.vy = -b.vy * 0.42;
          b.angVel += (Math.random() - 0.5) * 8;
          b.pitchVel += (Math.random() - 0.5) * 5;
          b.rollVel += (Math.random() - 0.5) * 7;
          b.limbs.legL.vel += (Math.random() - 0.5) * 12;
          b.limbs.legR.vel += (Math.random() - 0.5) * 12;
          b.limbs.kneeL.vel += (Math.random() - 0.5) * 14;
          b.limbs.kneeR.vel += (Math.random() - 0.5) * 14;
        }

        let nextX = resolved.x;
        let nextY = resolved.y;

        // Multi-point torso/head & leg/feet wall pushout so limbs/head never clip inside walls
        const horizExtend = Math.abs(Math.sin(b.pitch));
        if (horizExtend > 0.35) {
          const dirX = Math.cos(b.angle);
          const dirY = Math.sin(b.angle);
          const headSpan = horizExtend * 22;
          const hx = nextX - dirX * headSpan;
          const hy = nextY - dirY * headSpan;
          const hRes = resolveCircleWalls3D(hx, hy, bodyBaseZ, 7, this.map, 0.1, 0.9);
          const hPushX = hRes.x - hx;
          const hPushY = hRes.y - hy;
          if (Math.hypot(hPushX, hPushY) > 0.2) {
            nextX += hPushX * 0.85;
            nextY += hPushY * 0.85;
            b.angVel += (dirX * hPushY - dirY * hPushX) * 0.25;
            if (preImpactSpeed > 65 && blood !== 'off') {
              const hit = intersectRaySurfaceWithNormal3D(
                nextX,
                nextY,
                Math.max(supportZ + 0.35, b.hipY),
                -dirX,
                -dirY,
                0,
                28,
                this.map
              );
              if (hit && Math.abs(hit.nz) < 0.85) {
                this.stampBloodOnSurfaceHit(hit, 6.5, 1.35, 0.72);
              }
            }
          }

          const legSpan = horizExtend * 18;
          const fx = nextX + dirX * legSpan;
          const fy = nextY + dirY * legSpan;
          const fRes = resolveCircleWalls3D(fx, fy, bodyBaseZ, 6, this.map, 0.1, 0.9);
          const fPushX = fRes.x - fx;
          const fPushY = fRes.y - fy;
          if (Math.hypot(fPushX, fPushY) > 0.2) {
            nextX += fPushX * 0.8;
            nextY += fPushY * 0.8;
            b.angVel -= (dirX * fPushY - dirY * fPushX) * 0.22;
          }
        }

        b.x = Math.max(50, Math.min(this.map.width - 50, nextX));
        b.y = Math.max(50, Math.min(this.map.height - 50, nextY));

        const speed = Math.hypot(b.vx, b.vy);
        if (onSurface && speed > 36 && blood !== 'off') {
          b.trailAccum += speed * dt;
          const stepThreshold = blood === 'high' ? 14 : blood === 'normal' ? 22 : 34;
          if (b.trailAccum >= stepThreshold) {
            b.trailAccum = 0;
            this.pushBloodDecal({
              x: b.x + (Math.random() - 0.5) * 5,
              y: b.y + (Math.random() - 0.5) * 5,
              z: supportZ,
              radius: blood === 'high' ? 5.2 : 3.6,
              maxRadius: 6,
              alpha: blood === 'high' ? 0.62 : blood === 'low' ? 0.3 : 0.45,
              angle: Math.atan2(b.vy, b.vx),
              stretch: 1.75,
              kind: 'streak',
            });
          }
        }

        const drag = !onSurface ? Math.pow(0.45, dt) : Math.pow(0.018, dt);
        b.vx *= drag;
        b.vy *= drag;
        b.angle += b.angVel * dt;
        b.angVel *= Math.pow(0.04, dt);

        const accelHint = speed * (b.angVel >= 0 ? 1 : -1) + b.pitchVel * 14;
        this.stepLimb(b.limbs.head, accelHint, dt);
        this.stepLimb(b.limbs.spine, b.pitchVel * 18, dt);
        this.stepLimb(b.limbs.armL, accelHint * 1.1, dt);
        this.stepLimb(b.limbs.armR, -accelHint * 1.1, dt);
        this.stepLimb(b.limbs.elbowL, accelHint * 1.35, dt);
        this.stepLimb(b.limbs.elbowR, -accelHint * 1.35, dt);
        this.stepLimb(b.limbs.legL, accelHint * 0.9, dt);
        this.stepLimb(b.limbs.legR, -accelHint * 0.9, dt);
        this.stepLimb(b.limbs.kneeL, -accelHint * 1.15, dt);
        this.stepLimb(b.limbs.kneeR, accelHint * 1.15, dt);

        if (
          speed < 8 &&
          Math.abs(b.angVel) < 0.25 &&
          Math.abs(b.pitchVel) < 0.28 &&
          Math.abs(b.rollVel) < 0.28 &&
          b.hipY <= minHipY + 0.015 &&
          Math.abs(b.hipVelY) < 0.18
        ) {
          b.vx = 0;
          b.vy = 0;
          b.angVel = 0;
          b.pitchVel = 0;
          b.rollVel = 0;
          b.hipVelY = 0;
          b.settled = true;
        }
      }

      if (b.settled && maxPool > 0 && b.poolRadius < maxPool) {
        b.poolRadius = Math.min(maxPool, b.poolRadius + (maxPool * 0.72) * dt);
      }
    }
  }

  private updateDroppedGuns(dt: number): void {
    for (const g of this.droppedGuns) {
      if (g.settled) continue;
      const floorUnits =
        getSupportElevationAt(g.x, g.y, g.z * SIM_TO_WORLD, this.map, 0.2) / SIM_TO_WORLD;
      g.vz -= 460 * dt;
      g.z += g.vz * dt;
      if (g.z <= floorUnits) {
        g.z = floorUnits;
        if (Math.abs(g.vz) > 40) {
          g.vz = -g.vz * 0.36;
          g.angVel += (Math.random() - 0.5) * 6;
        } else {
          g.vz = 0;
        }
      }
      const candX = g.x + g.vx * dt;
      const candY = g.y + g.vy * dt;
      const res = resolveCircleWalls3D(
        candX,
        candY,
        g.z * SIM_TO_WORLD,
        6,
        this.map,
        0.1,
        0.8
      );
      if (Math.abs(res.x - candX) > 0.2) g.vx = -g.vx * 0.45;
      if (Math.abs(res.y - candY) > 0.2) g.vy = -g.vy * 0.45;
      g.x = Math.max(46, Math.min(this.map.width - 46, res.x));
      g.y = Math.max(46, Math.min(this.map.height - 46, res.y));

      const drag = g.z > floorUnits + 0.5 ? Math.pow(0.55, dt) : Math.pow(0.025, dt);
      g.vx *= drag;
      g.vy *= drag;
      g.angle += g.angVel * dt;
      g.angVel *= Math.pow(0.05, dt);

      if (Math.hypot(g.vx, g.vy) < 8 && Math.abs(g.angVel) < 0.3 && g.z <= floorUnits + 0.1) {
        g.settled = true;
      }
    }
  }

  private getSiteContaining(x: number, y: number) {
    return this.map.sites.find(
      (s) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h
    );
  }

  private getCameraTarget(): Agent | null {
    if (this.screen === 'TITLE') return null;
    const controlled = this.getControlledAgent();
    if (controlled && controlled.alive) return controlled;
    if (this.gameMode !== 'defusal') {
      return controlled ?? this.getPlayer() ?? null;
    }

    const livingTeammates = this.agents.filter(
      (a) => a.team === this.config.playerTeam && a.alive
    );
    if (livingTeammates.length > 0) {
      const selected = livingTeammates.find((a) => a.id === this.spectatingAgentId);
      if (selected) return selected;
      this.spectatingAgentId = livingTeammates[0].id;
      return livingTeammates[0];
    }
    return this.agents.find((a) => a.alive) ?? null;
  }

  private updateCamera(dt: number): void {
    if (this.screen === 'TITLE') {
      this.titlePanAngle += dt * 0.14;
      const targetX =
        this.map.width * 0.5 + Math.cos(this.titlePanAngle) * (this.map.width * 0.22);
      const targetY =
        this.map.height * 0.5 +
        Math.sin(this.titlePanAngle * 0.8) * (this.map.height * 0.18);
      this.camX += (targetX - this.camX) * Math.min(1, 3 * dt);
      this.camY += (targetY - this.camY) * Math.min(1, 3 * dt);
      return;
    }

    const target = this.getCameraTarget();
    if (!target) return;

    // Slight look-ahead toward crosshair (stronger when scoped with AWP!)
    const lookAhead = target.scoped ? 185 : 54;
    const desiredX = target.x + Math.cos(target.aimAngle) * lookAhead;
    const desiredY = target.y + Math.sin(target.aimAngle) * lookAhead;

    this.camX += (desiredX - this.camX) * Math.min(1, 11 * dt);
    this.camY += (desiredY - this.camY) * Math.min(1, 11 * dt);
  }

  private render(dt: number): void {
    const shakeX =
      this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity : 0;
    const shakeY =
      this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity : 0;

    const viewer = this.getCameraTarget();
    const controlled = this.getControlledAgent();

    this.renderer3d.render(
      {
        map: this.map,
        agents: this.agents,
        bodies: this.bodies,
        droppedGuns: this.droppedGuns,
        casings: this.casings,
        bloodDecals: this.bloodDecals,
        scorchMarks: this.scorchMarks,
        tracers: this.tracers,
        particles: this.particles,
        shockwaves: this.shockwaves,
        slashArcs: this.slashArcs,
        ripples: this.ripples,
        grenades: this.grenades,
        smokes: this.smokes,
        fireZones: this.fireZones,
        bomb: this.bomb,
        viewer,
        controlledAgentId: controlled?.id ?? null,
        isPlaying: this.screen === 'PLAYING',
        isTitle: this.screen === 'TITLE',
        camX: this.camX,
        camY: this.camY,
        shakeX,
        shakeY,
        cameraView: this.getCameraView(),
        visualSettings: this.visualSettings,
        isFfa: this.gameMode === 'ffa',
      },
      dt
    );

    this.renderOverlay2D(controlled);
  }

  private renderOverlay2D(controlled: Agent | undefined): void {
    const ctx = this.ctx;
    const viewW = this.overlayCanvas.clientWidth || window.innerWidth;
    const viewH = this.overlayCanvas.clientHeight || window.innerHeight;
    ctx.clearRect(0, 0, viewW, viewH);

    // Subtle atmospheric edge vignette
    const vig = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.5,
      Math.min(viewW, viewH) * 0.36,
      viewW * 0.5,
      viewH * 0.5,
      Math.max(viewW, viewH) * 0.74
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(5, 7, 11, 0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, viewW, viewH);

    if (this.screen === 'PLAYING' && controlled) {
      if (controlled.flashBlindTimer > 0.05) {
        const alpha = Math.min(0.96, controlled.flashBlindTimer * 0.55);
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.fillRect(0, 0, viewW, viewH);
      }
      if (controlled.alive) {
        this.renderCrosshair(ctx, controlled, viewW, viewH);
      }
    }
  }

  private renderCrosshair(
    ctx: CanvasRenderingContext2D,
    player: Agent,
    viewW: number,
    viewH: number
  ): void {
    const def = this.getActiveWeaponDef(player);
    const speed = Math.hypot(player.vx, player.vy);
    const moveRatio = Math.min(1.2, speed / BASE_MOVE_SPEED);
    const bloomPx =
      (def.baseInaccuracy + moveRatio * def.moveInaccuracy) * 320 +
      player.recoilIndex * 3.8;
    const gap = Math.max(4, Math.min(36, 4 + bloomPx));

    // Determine screen coordinate of crosshair
    let cx = viewW * 0.5;
    let cy = viewH * 0.5;

    const isFps = this.getCameraView() === 'first_person';
    if (!isFps) {
      if (this.input.aimAngleOverride === null && this.hasMouseMoved) {
        cx = this.mouseScreenX;
        cy = this.mouseScreenY;
      } else {
        // Twin-stick mobile aim projection from 3D world point
        const worldAimX = player.x + Math.cos(player.aimAngle) * 165;
        const worldAimY = player.y + Math.sin(player.aimAngle) * 165;
        const projected = this.renderer3d.worldToScreen(
          worldAimX,
          worldAimY,
          (player.z ?? 0) + 0.95
        );
        cx = projected.x;
        cy = projected.y;
      }
    }

    // Offset crosshair slightly to visualize active spray recoil climb
    const patternIdx = Math.min(
      def.sprayPattern.length - 1,
      Math.floor(player.recoilIndex)
    );
    const [patAng, patLift] = def.sprayPattern[patternIdx];
    const recoilVisualOffsetX = isFps ? Math.sin(-patAng) * 18 : Math.sin(-patAng) * 28;
    const recoilVisualOffsetY = isFps ? -patLift * 95 : -patLift * 140;

    const rx = cx + recoilVisualOffsetX;
    const ry = cy + recoilVisualOffsetY;

    // Scope Overlay with sleek circular vignette & mil-dot ticks
    if (player.scoped) {
      const scopeVig = ctx.createRadialGradient(
        rx,
        ry,
        Math.min(viewW, viewH) * 0.24,
        rx,
        ry,
        Math.max(viewW, viewH) * 0.56
      );
      scopeVig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      scopeVig.addColorStop(0.75, 'rgba(7, 10, 15, 0.36)');
      scopeVig.addColorStop(1, 'rgba(5, 7, 12, 0.85)');
      ctx.fillStyle = scopeVig;
      ctx.fillRect(0, 0, viewW, viewH);

      ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, ry);
      ctx.lineTo(viewW, ry);
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx, viewH);
      ctx.stroke();

      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rx, ry, 24, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Classic CS2 4-tick dynamic crosshair
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2;
    const len = 7;

    ctx.beginPath();
    ctx.moveTo(rx - gap - len, ry);
    ctx.lineTo(rx - gap, ry);
    ctx.moveTo(rx + gap, ry);
    ctx.lineTo(rx + gap + len, ry);
    ctx.moveTo(rx, ry - gap - len);
    ctx.lineTo(rx, ry - gap);
    ctx.moveTo(rx, ry + gap);
    ctx.lineTo(rx, ry + gap + len);
    ctx.stroke();

    // Subtle center dot
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(rx - 1, ry - 1, 2, 2);

    // Snappy high-contrast diagonal Hitmarker X on hits / headshots / kills
    if (this.hitmarkerTimer > 0) {
      const ratio = Math.min(1, this.hitmarkerTimer / Math.max(0.08, this.hitmarkerMaxTimer));
      const hmAlpha = Math.min(1, ratio * 2.1);
      const pop = 1 + 0.38 * Math.pow(ratio, 2);
      const hmInner = (this.hitmarkerKill ? 7 : 5) * pop;
      const hmOuter = (this.hitmarkerKill ? 16 : 11.5) * pop;
      const fgColor = this.hitmarkerKill
        ? this.hitmarkerHeadshot
          ? '#fb7185'
          : '#ef4444'
        : this.hitmarkerHeadshot
        ? '#facc15'
        : '#f8fafc';
      ctx.save();
      ctx.globalAlpha = hmAlpha;
      ctx.lineCap = 'round';

      // Dark backing outline for bright map legibility
      ctx.strokeStyle = 'rgba(0,0,0,0.72)';
      ctx.lineWidth = (this.hitmarkerKill ? 4.8 : 3.8);
      ctx.beginPath();
      ctx.moveTo(rx - hmOuter, ry - hmOuter);
      ctx.lineTo(rx - hmInner, ry - hmInner);
      ctx.moveTo(rx + hmOuter, ry - hmOuter);
      ctx.lineTo(rx + hmInner, ry - hmInner);
      ctx.moveTo(rx - hmOuter, ry + hmOuter);
      ctx.lineTo(rx - hmInner, ry + hmInner);
      ctx.moveTo(rx + hmOuter, ry + hmOuter);
      ctx.lineTo(rx + hmInner, ry + hmInner);
      ctx.stroke();

      // Primary crisp hitmarker strokes
      ctx.strokeStyle = fgColor;
      ctx.lineWidth = this.hitmarkerKill ? 2.7 : 2.1;
      ctx.stroke();

      // Headshot kill halo ring
      if (this.hitmarkerKill && this.hitmarkerHeadshot) {
        const ringR = 13 + (1 - ratio) * 14;
        ctx.beginPath();
        ctx.arc(rx, ry, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = '#fde047';
        ctx.globalAlpha = hmAlpha * 0.85;
        ctx.lineWidth = 2.0;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private getCalloutFor(x: number, y: number): string {
    let best = 'Compound';
    let bestD = Infinity;
    for (const c of this.map.callouts) {
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < bestD) {
        bestD = d;
        best = c.name;
      }
    }
    return best;
  }

  public pushHudSnapshot(): void {
    const controlled = this.getControlledAgent();
    const ctAlive = this.agents.filter((a) => a.team === 'CT' && a.alive).length;
    const tAlive = this.agents.filter((a) => a.team === 'T' && a.alive).length;

    const activeAgent = controlled ?? this.agents[0];
    if (!activeAgent) return;
    const def = this.getActiveWeaponDef(activeAgent);
    const slot = this.getActiveWeaponSlot(activeAgent);

    const canPlant =
      activeAgent.alive &&
      activeAgent.team === 'T' &&
      activeAgent.hasBomb &&
      this.bomb.status === 'carried' &&
      this.roundPhase === 'LIVE' &&
      Boolean(this.getSiteContaining(activeAgent.x, activeAgent.y));

    const canDefuse =
      activeAgent.alive &&
      activeAgent.team === 'CT' &&
      this.bomb.status === 'planted' &&
      Math.hypot(activeAgent.x - this.bomb.x, activeAgent.y - this.bomb.y) < 58 &&
      Math.abs((activeAgent.z ?? 0) - (this.bomb.z ?? 0)) < 1.55;

    const canPickupBomb =
      activeAgent.alive &&
      activeAgent.team === 'T' &&
      this.bomb.status === 'dropped' &&
      Math.hypot(activeAgent.x - this.bomb.x, activeAgent.y - this.bomb.y) < 38 &&
      Math.abs((activeAgent.z ?? 0) - (this.bomb.z ?? 0)) < 1.55;

    const livingTeammates = this.agents.filter(
      (a) => a.team === this.config.playerTeam && a.alive
    );
    const spectated =
      !activeAgent.alive ? this.getCameraTarget() : null;
    const canTakeControl =
      this.screen === 'PLAYING' &&
      !activeAgent.alive &&
      (this.roundPhase === 'LIVE' || this.roundPhase === 'BOMB_PLANTED') &&
      Boolean(
        spectated &&
          spectated.team === this.config.playerTeam &&
          spectated.alive &&
          !spectated.isPlayer
      );

    const mainPlayer = this.getPlayer() ?? activeAgent;
    const ffaStandings = this.agents
      .slice()
      .sort((a, b) => {
        if (b.kills !== a.kills) return b.kills - a.kills;
        if (a.deaths !== b.deaths) return a.deaths - b.deaths;
        return b.damageDealt - a.damageDealt;
      })
      .map((a) => ({
        id: a.id,
        name: a.name,
        isPlayer: a.isPlayer,
        alive: a.alive,
        kills: a.kills,
        deaths: a.deaths,
        damageDealt: a.damageDealt,
        weaponId: this.getActiveWeaponDef(a).id,
      }));
    const playerFfaIdx = ffaStandings.findIndex((s) => s.id === mainPlayer.id);
    const isDm = this.gameMode !== 'defusal';

    const snapshot: HudSnapshot = {
      screen: this.screen,
      mode: this.mode,
      gameMode: this.gameMode,
      seasonName: this.seasonName,
      roundPhase: this.roundPhase,
      roundNumber: this.roundNumber,
      ctScore: this.ctScore,
      tScore: this.tScore,
      targetWins: this.config.targetWins,
      targetKills: this.targetKills,
      halftimeAfter: this.getHalftimeAfterRound(),
      halftimeSwitched: this.halftimeSwitched,
      sideSwitchBanner: this.sideSwitchBannerTimer > 0,
      phaseTimeLeft: Math.max(0, this.phaseTimer),
      roundWinner: this.roundWinner,
      roundEndReason: this.roundEndReason,
      matchWinner: this.matchWinner,
      matchWinnerId: this.matchWinnerId,
      matchWinnerName: this.matchWinnerName,
      player: {
        alive: activeAgent.alive,
        team: activeAgent.team,
        hp: activeAgent.hp,
        armor: activeAgent.armor,
        hasHelmet: activeAgent.hasHelmet,
        hasDefuseKit: activeAgent.hasDefuseKit,
        hasBomb: activeAgent.hasBomb,
        money: activeAgent.money,
        totalMoneyEarned: mainPlayer.totalMoneyEarned,
        roundMoneyEarned: mainPlayer.roundMoneyEarned,
        recentMoneyGain: this.recentMoneyGain
          ? { amount: this.recentMoneyGain.amount, reason: this.recentMoneyGain.reason }
          : null,
        activeSlot: activeAgent.activeSlot,
        weaponId: def.id,
        weaponName: getWeaponShortName(def.id),
        ammoInMag: slot.ammoInMag,
        magSize: def.magSize,
        reserveAmmo: slot.reserveAmmo,
        reloading: activeAgent.reloading,
        reloadProgress: activeAgent.reloading
          ? 1 - activeAgent.reloadTimer / Math.max(0.1, def.reloadTime)
          : 0,
        scoped: activeAgent.scoped,
        utilities: [...activeAgent.utilities],
        canBuy: this.canPlayerBuy(activeAgent),
        inBuyZone: isDm ? true : this.isInSpawnZone(activeAgent),
        canPlant: isDm ? false : canPlant,
        canDefuse: isDm ? false : canDefuse,
        canPickupBomb: isDm ? false : canPickupBomb,
        callout: this.getCalloutFor(activeAgent.x, activeAgent.y),
        recoilPercent:
          def.maxRecoilSteps > 0
            ? Math.min(100, Math.round((activeAgent.recoilIndex / def.maxRecoilSteps) * 100))
            : 0,
        elevation: activeAgent.z ?? 0,
        onLadder: Boolean(activeAgent.onLadder),
        respawnTimer: Math.max(0, activeAgent.respawnTimer ?? 0),
        spawnProtected: (activeAgent.spawnProtectTimer ?? 0) > 0,
        kills: mainPlayer.kills,
        deaths: mainPlayer.deaths,
        ffaRank: playerFfaIdx >= 0 ? playerFfaIdx + 1 : 1,
        ffaTotal: ffaStandings.length,
      },
      bomb: {
        status: this.bomb.status,
        site: this.bomb.site,
        detonateTimer: Math.max(0, this.bomb.detonateTimer),
        plantProgress: this.bomb.plantProgress / BOMB_PLANT_TIME,
        defuseProgress: this.bomb.defuseProgress,
        defuseMax: activeAgent.hasDefuseKit
          ? BOMB_DEFUSE_TIME_KIT
          : BOMB_DEFUSE_TIME_BASE,
      },
      hasSiteC: this.map.sites.some((s) => s.id === 'C'),
      ctAlive,
      tAlive,
      killFeed: [...this.killFeed],
      damageRecap: Array.from(this.roundDamageRecap.values()).sort(
        (a, b) =>
          (b.killedByOpponent ? 1 : 0) - (a.killedByOpponent ? 1 : 0) ||
          b.taken + b.given - (a.taken + a.given)
      ),
      agentsSummary: this.agents.map((a) => ({
        id: a.id,
        name: a.name,
        team: a.team,
        isPlayer: a.isPlayer,
        alive: a.alive,
        kills: a.kills,
        deaths: a.deaths,
        assists: a.assists,
        damageDealt: a.damageDealt,
        money: a.money,
        moneyEarned: a.totalMoneyEarned,
        weaponId: this.getActiveWeaponDef(a).id,
      })),
      ffaStandings,
      spectatingName: isDm ? null : spectated ? spectated.name : null,
      controllingBotName:
        this.controlledBotId && activeAgent.alive ? activeAgent.name : null,
      canTakeControl: isDm ? false : canTakeControl,
      spectateCount: isDm ? 0 : livingTeammates.length,
      teamCommand: this.teamCommand,
      minimap: this.buildMinimapSnapshot(activeAgent, mainPlayer, livingTeammates, isDm),
    };

    this.onHudUpdate(snapshot);
  }

  private buildMinimapSnapshot(
    activeAgent: Agent,
    mainPlayer: Agent,
    livingTeammates: Agent[],
    isDm: boolean
  ): MinimapSnapshot {
    const isFfa = this.gameMode === 'ffa';
    const viewerAgents = isFfa
      ? mainPlayer.alive
        ? [mainPlayer]
        : []
      : livingTeammates;

    const allies: MinimapAlly[] = viewerAgents.map((a) => ({
      id: a.id,
      name: a.name,
      x: a.x,
      y: a.y,
      aimAngle: a.aimAngle,
      team: a.team,
      isControlled: a.id === activeAgent.id && activeAgent.alive,
      hasBomb: a.hasBomb,
    }));

    const enemies: MinimapEnemyPing[] = [];
    for (let i = 0; i < this.agents.length; i++) {
      const enemy = this.agents[i];
      if (!enemy.alive) continue;
      const isOpponent = isFfa
        ? enemy.id !== mainPlayer.id
        : enemy.team !== this.config.playerTeam;
      if (!isOpponent) continue;

      let seenByTeam = false;
      const ex = enemy.x;
      const ey = enemy.y;
      const ez = (enemy.z ?? 0) + 1.38;
      for (let j = 0; j < viewerAgents.length; j++) {
        const ally = viewerAgents[j];
        if (
          hasLineOfSight3D(
            ally.x,
            ally.y,
            (ally.z ?? 0) + 1.56,
            ex,
            ey,
            ez,
            this.map,
            this.smokes,
            false
          )
        ) {
          seenByTeam = true;
          break;
        }
      }

      if (seenByTeam) {
        enemies.push({
          id: enemy.id,
          x: enemy.x,
          y: enemy.y,
          aimAngle: enemy.aimAngle,
          revealedBy: 'sight',
          ttlRatio: 1,
        });
      } else {
        const atk = this.minimapAttackReveals.get(enemy.id);
        if (atk && atk.ttl > 0) {
          enemies.push({
            id: enemy.id,
            x: atk.x,
            y: atk.y,
            aimAngle: enemy.aimAngle,
            revealedBy: 'attack',
            ttlRatio: Math.max(0.18, atk.ttl / atk.maxTtl),
          });
        }
      }
    }

    let bomb: MinimapSnapshot['bomb'] = null;
    if (!isDm && this.bomb.status !== 'defused' && this.bomb.status !== 'exploded') {
      let bombVisible = false;
      let bx = this.bomb.x;
      let by = this.bomb.y;
      if (this.bomb.status === 'carried' && this.bomb.carrierId) {
        const carrier = this.agents.find((a) => a.id === this.bomb.carrierId && a.alive);
        if (carrier) {
          bx = carrier.x;
          by = carrier.y;
          if (carrier.team === this.config.playerTeam) {
            bombVisible = true;
          }
        }
      } else if (this.bomb.status === 'planted') {
        bombVisible = true;
      } else if (this.bomb.status === 'dropped' || this.bomb.status === 'planting') {
        if (this.config.playerTeam === 'T') {
          bombVisible = true;
        } else {
          for (let j = 0; j < viewerAgents.length; j++) {
            const ally = viewerAgents[j];
            if (
              hasLineOfSight3D(
                ally.x,
                ally.y,
                (ally.z ?? 0) + 1.56,
                bx,
                by,
                (this.bomb.z ?? 0) + 0.35,
                this.map,
                this.smokes,
                false
              )
            ) {
              bombVisible = true;
              break;
            }
          }
        }
      }
      if (bombVisible) {
        bomb = {
          status: this.bomb.status,
          x: bx,
          y: by,
        };
      }
    }

    return {
      mapId: this.map.id,
      playerTeam: this.config.playerTeam,
      allies,
      enemies,
      bomb,
    };
  }
}
