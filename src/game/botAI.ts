import {
  Agent,
  BombState,
  BotCommand,
  BotDifficulty,
  FireZone,
  GameModeType,
  RoundPhase,
  SiteId,
  SmokeCloud,
  TacticalMap,
  Team,
  UtilityId,
  WeaponId,
} from './types';
import {
  SIM_TO_WORLD,
  findActiveLadder,
  findWaypointPath,
  getPlatformPillars,
  getPlatformRailings,
  getRampStepBoxes,
  getWallVerticalBounds,
  hasLineOfSight3D,
  intersectRayRect,
} from './visibility';
import {
  DEFUSE_KIT_PRICE,
  KEVLAR_HELMET_PRICE,
  KEVLAR_PRICE,
  MAX_UTILITIES,
  UTILITIES,
  WEAPONS,
} from './weapons';

export interface BotIntent {
  moveX: number;
  moveY: number;
  walk: boolean;
  jump: boolean;
  aimAngle: number;
  aimPitch: number;
  firing: boolean;
  reload: boolean;
  holdUse: boolean;
  throwUtility: boolean;
  preferredUtility: UtilityId | null;
  wantsScope: boolean | null;
  desiredSlot: 'primary' | 'pistol' | 'melee';
}

const DIFFICULTY_TUNING: Record<
  BotDifficulty,
  {
    reactionDelay: number;
    aimSmooth: number;
    aimJitter: number;
    burstMax: number;
    sprayControl: number;
    leadTime: number;
  }
> = {
  recruit: {
    reactionDelay: 0.44,
    aimSmooth: 6.2,
    aimJitter: 0.12,
    burstMax: 0.42,
    sprayControl: 0.32,
    leadTime: 0.04,
  },
  tactical: {
    reactionDelay: 0.24,
    aimSmooth: 10.5,
    aimJitter: 0.055,
    burstMax: 0.56,
    sprayControl: 0.68,
    leadTime: 0.09,
  },
  elite: {
    reactionDelay: 0.13,
    aimSmooth: 16.0,
    aimJitter: 0.024,
    burstMax: 0.66,
    sprayControl: 0.9,
    leadTime: 0.14,
  },
};

export function performBotBuy(
  bot: Agent,
  roundNumber: number,
  teamAgents: Agent[],
  isPistolRound = roundNumber === 1
): void {
  if (!bot.alive) return;

  // Pistol round: smart vest, defuse kit, upgraded pistol, or utility
  if (isPistolRound) {
    if (bot.money >= KEVLAR_PRICE && Math.random() < 0.65) {
      bot.money -= KEVLAR_PRICE;
      bot.armor = 100;
    } else if (
      bot.team === 'CT' &&
      bot.money >= DEFUSE_KIT_PRICE &&
      Math.random() < 0.55
    ) {
      bot.money -= DEFUSE_KIT_PRICE;
      bot.hasDefuseKit = true;
    } else if (bot.money >= 500 && Math.random() < 0.45) {
      const pistolPick: WeaponId =
        Math.random() < 0.32
          ? 'cz75'
          : bot.team === 'CT'
          ? 'fiveseven'
          : 'tec9';
      const pDef = WEAPONS[pistolPick];
      bot.money -= pDef.price;
      bot.pistol = {
        weaponId: pistolPick,
        ammoInMag: pDef.magSize,
        reserveAmmo: pDef.reserveMax,
      };
    } else if (bot.money >= WEAPONS.p250.price && Math.random() < 0.55) {
      const pistolPick: WeaponId =
        Math.random() < 0.38
          ? 'dualies'
          : bot.team === 'CT' && Math.random() < 0.28
          ? 'p2000'
          : 'p250';
      const pDef = WEAPONS[pistolPick];
      bot.money -= pDef.price;
      bot.pistol = {
        weaponId: pistolPick,
        ammoInMag: pDef.magSize,
        reserveAmmo: pDef.reserveMax,
      };
    } else if (bot.money >= UTILITIES.he.price && bot.utilities.length < MAX_UTILITIES && Math.random() < 0.5) {
      bot.money -= UTILITIES.he.price;
      bot.utilities.push('he');
    } else if (bot.money >= UTILITIES.flash.price && bot.utilities.length < MAX_UTILITIES) {
      bot.money -= UTILITIES.flash.price;
      bot.utilities.push('flash');
    }
    return;
  }

  // Team eco check: if bot doesn't have a primary and team is broke, save for next round!
  const avgMoney =
    teamAgents.reduce((sum, a) => sum + a.money, 0) / Math.max(1, teamAgents.length);
  const isEcoRound = !bot.primary && bot.money < 2450 && avgMoney < 2450;

  if (isEcoRound) {
    // Light eco buy: upgrade pistol if rich relative to eco floor
    if (
      (bot.pistol.weaponId === 'usp' ||
        bot.pistol.weaponId === 'p2000' ||
        bot.pistol.weaponId === 'glock') &&
      bot.money >= 1850
    ) {
      const ecoPistol: WeaponId =
        bot.money >= 2200 && Math.random() < 0.45
          ? bot.team === 'CT'
            ? 'fiveseven'
            : 'tec9'
          : 'p250';
      const pDef = WEAPONS[ecoPistol];
      bot.money -= pDef.price;
      bot.pistol = {
        weaponId: ecoPistol,
        ammoInMag: pDef.magSize,
        reserveAmmo: pDef.reserveMax,
      };
      bot.activeSlot = 'pistol';
    }
    return;
  }

  // Buy armor + helmet when affordable
  if (
    (!bot.hasHelmet || bot.armor < 65) &&
    bot.money >= KEVLAR_HELMET_PRICE + 1400
  ) {
    bot.money -= KEVLAR_HELMET_PRICE;
    bot.armor = 100;
    bot.hasHelmet = true;
  } else if (bot.armor < 55 && bot.money >= KEVLAR_PRICE + 900) {
    bot.money -= KEVLAR_PRICE;
    bot.armor = 100;
  }

  // Buy primary if missing
  if (!bot.primary) {
    const hasTeamSniper = teamAgents.some(
      (a) =>
        a.id !== bot.id &&
        (a.primary?.weaponId === 'awp' ||
          a.primary?.weaponId === 'scout' ||
          a.primary?.weaponId === 'scar20' ||
          a.primary?.weaponId === 'g3sg1')
    );
    let chosen: WeaponId | null = null;

    if (
      !hasTeamSniper &&
      bot.money >= WEAPONS.scar20.price + 900 &&
      Math.random() < 0.16
    ) {
      chosen = bot.team === 'CT' ? 'scar20' : 'g3sg1';
    } else if (
      !hasTeamSniper &&
      bot.money >= WEAPONS.awp.price + 650 &&
      Math.random() < 0.30
    ) {
      chosen = 'awp';
    } else if (bot.money >= WEAPONS.m249.price + 600 && Math.random() < 0.12) {
      chosen = 'm249';
    } else if (bot.team === 'CT' && bot.money >= WEAPONS.aug.price + 200 && Math.random() < 0.25) {
      chosen = 'aug';
    } else if (bot.team === 'T' && bot.money >= WEAPONS.sg553.price + 200 && Math.random() < 0.25) {
      chosen = 'sg553';
    } else if (bot.team === 'CT' && bot.money >= WEAPONS.m4a4.price) {
      chosen = Math.random() < 0.45 ? 'm4a1s' : 'm4a4';
    } else if (bot.team === 'CT' && bot.money >= WEAPONS.m4a1s.price) {
      chosen = 'm4a1s';
    } else if (bot.team === 'T' && bot.money >= WEAPONS.ak47.price) {
      chosen = 'ak47';
    } else if (bot.money >= WEAPONS.p90.price + 250 && Math.random() < 0.30) {
      chosen = 'p90';
    } else if (bot.money >= WEAPONS.xm1014.price + 300 && Math.random() < 0.18) {
      chosen = 'xm1014';
    } else if (bot.team === 'CT' && bot.money >= WEAPONS.famas.price) {
      chosen = 'famas';
    } else if (bot.team === 'T' && bot.money >= WEAPONS.galil.price) {
      chosen = 'galil';
    } else if (
      !hasTeamSniper &&
      bot.money >= WEAPONS.scout.price + 250 &&
      Math.random() < 0.22
    ) {
      chosen = 'scout';
    } else if (bot.money >= WEAPONS.negev.price + 250 && Math.random() < 0.14) {
      chosen = 'negev';
    } else if (bot.money >= WEAPONS.mp7.price + 200) {
      const r = Math.random();
      if (r < 0.28) chosen = 'mp5sd';
      else if (r < 0.56) chosen = 'mp7';
      else if (r < 0.78) chosen = 'bizon';
      else chosen = bot.team === 'CT' ? 'mag7' : 'sawedoff';
    } else if (bot.money >= WEAPONS.mp9.price + 150) {
      const r = Math.random();
      if (r < 0.45) chosen = bot.team === 'CT' ? 'mp9' : 'mac10';
      else if (r < 0.75) chosen = 'ump45';
      else chosen = 'nova';
    } else if (bot.money >= WEAPONS.mac10.price + 150) {
      chosen =
        bot.team === 'T' && Math.random() < 0.65 ? 'mac10' : 'nova';
    }

    if (chosen) {
      const def = WEAPONS[chosen];
      bot.money -= def.price;
      bot.primary = {
        weaponId: chosen,
        ammoInMag: def.magSize,
        reserveAmmo: def.reserveMax,
      };
      bot.activeSlot = 'primary';
    } else if (
      bot.pistol.weaponId !== 'deagle' &&
      bot.pistol.weaponId !== 'r8' &&
      bot.money >= WEAPONS.deagle.price + 500
    ) {
      const hc: WeaponId = Math.random() < 0.3 ? 'r8' : 'deagle';
      bot.money -= WEAPONS[hc].price;
      bot.pistol = {
        weaponId: hc,
        ammoInMag: WEAPONS[hc].magSize,
        reserveAmmo: WEAPONS[hc].reserveMax,
      };
      bot.activeSlot = 'pistol';
    } else if (
      (bot.pistol.weaponId === 'usp' ||
        bot.pistol.weaponId === 'p2000' ||
        bot.pistol.weaponId === 'glock') &&
      bot.money >= 900
    ) {
      const sidearm: WeaponId =
        Math.random() < 0.35
          ? 'cz75'
          : bot.team === 'CT'
          ? 'fiveseven'
          : 'tec9';
      const pDef = WEAPONS[sidearm];
      bot.money -= pDef.price;
      bot.pistol = {
        weaponId: sidearm,
        ammoInMag: pDef.magSize,
        reserveAmmo: pDef.reserveMax,
      };
      bot.activeSlot = 'pistol';
    } else if (
      (bot.pistol.weaponId === 'usp' ||
        bot.pistol.weaponId === 'p2000' ||
        bot.pistol.weaponId === 'glock') &&
      bot.money >= WEAPONS.p250.price + 400
    ) {
      const sidearm: WeaponId = Math.random() < 0.35 ? 'dualies' : 'p250';
      const pDef = WEAPONS[sidearm];
      bot.money -= pDef.price;
      bot.pistol = {
        weaponId: sidearm,
        ammoInMag: pDef.magSize,
        reserveAmmo: pDef.reserveMax,
      };
      bot.activeSlot = 'pistol';
    }
  }

  // Defuse kit for CT
  if (
    bot.team === 'CT' &&
    !bot.hasDefuseKit &&
    bot.money >= DEFUSE_KIT_PRICE + 200
  ) {
    bot.money -= DEFUSE_KIT_PRICE;
    bot.hasDefuseKit = true;
  }

  // Tactical Utility (reliably buy Smoke & Flash, plus HE/Molotov up to MAX_UTILITIES)
  if (
    bot.utilities.length < MAX_UTILITIES &&
    !bot.utilities.includes('smoke') &&
    bot.money >= UTILITIES.smoke.price + 200
  ) {
    bot.money -= UTILITIES.smoke.price;
    bot.utilities.push('smoke');
  }
  if (
    bot.utilities.length < MAX_UTILITIES &&
    !bot.utilities.includes('flash') &&
    bot.money >= UTILITIES.flash.price + 150
  ) {
    bot.money -= UTILITIES.flash.price;
    bot.utilities.push('flash');
  }
  const fireUtilId = bot.team === 'CT' ? 'incendiary' : 'molotov';
  if (
    bot.utilities.length < MAX_UTILITIES &&
    bot.money >= UTILITIES[fireUtilId].price + 400 &&
    Math.random() < 0.45
  ) {
    bot.money -= UTILITIES[fireUtilId].price;
    bot.utilities.push(fireUtilId);
  }
  if (
    bot.utilities.length < MAX_UTILITIES &&
    bot.money >= UTILITIES.he.price + 250 &&
    Math.random() < 0.65
  ) {
    bot.money -= UTILITIES.he.price;
    bot.utilities.push('he');
  }
}

function findCoverDirection(
  bot: Agent,
  threatX: number,
  threatY: number,
  threatZ: number,
  map: TacticalMap
): { x: number; y: number } | null {
  const bz = bot.z ?? 0;
  const toThreat = Math.atan2(threatY - bot.y, threatX - bot.x);
  const offsets = [Math.PI * 0.5, -Math.PI * 0.5, Math.PI * 0.78, -Math.PI * 0.78, Math.PI, Math.PI * 0.35, -Math.PI * 0.35];
  for (const dist of [125, 180]) {
    for (const off of offsets) {
      const ang = toThreat + off;
      const cx = bot.x + Math.cos(ang) * dist;
      const cy = bot.y + Math.sin(ang) * dist;
      if (cx < 32 || cx > map.width - 32 || cy < 32 || cy > map.height - 32) continue;
      // Ensure path to candidate cover point is not blocked by a solid wall right in front
      const clearStep = hasLineOfSight3D(bot.x, bot.y, bz + 1.0, cx, cy, bz + 1.0, map, [], true);
      if (!clearStep) continue;
      // Check if candidate spot actually breaks enemy LOS (real wall cover!)
      const hidden = !hasLineOfSight3D(cx, cy, bz + 1.2, threatX, threatY, threatZ + 1.2, map, [], true);
      if (hidden) {
        return { x: Math.cos(ang), y: Math.sin(ang) };
      }
    }
  }
  return null;
}

const DM_PRIMARY_POOL: WeaponId[] = [
  'ak47',
  'm4a4',
  'm4a1s',
  'aug',
  'sg553',
  'p90',
  'famas',
  'galil',
  'awp',
  'scout',
  'mp7',
  'mp5sd',
  'xm1014',
];

const DM_PISTOL_POOL: WeaponId[] = [
  'deagle',
  'fiveseven',
  'tec9',
  'p250',
  'usp',
  'glock',
];

export function performDeathmatchBotLoadout(
  bot: Agent,
  allowAllTeamWeapons: boolean
): void {
  if (!bot.alive) return;
  bot.armor = 100;
  bot.hasHelmet = true;
  bot.hasDefuseKit = false;

  const eligiblePrimaries = DM_PRIMARY_POOL.filter((id) => {
    const restr = WEAPONS[id].teamRestriction;
    return allowAllTeamWeapons || !restr || restr === bot.team;
  });
  const chosenPrimary =
    eligiblePrimaries[Math.floor(Math.random() * eligiblePrimaries.length)] ??
    (bot.team === 'CT' ? 'm4a4' : 'ak47');
  const pDef = WEAPONS[chosenPrimary];
  bot.primary = {
    weaponId: chosenPrimary,
    ammoInMag: pDef.magSize,
    reserveAmmo: pDef.reserveMax,
  };
  bot.activeSlot = 'primary';

  const eligiblePistols = DM_PISTOL_POOL.filter((id) => {
    const restr = WEAPONS[id].teamRestriction;
    return allowAllTeamWeapons || !restr || restr === bot.team;
  });
  const chosenPistol =
    eligiblePistols[Math.floor(Math.random() * eligiblePistols.length)] ?? 'deagle';
  const sidearmDef = WEAPONS[chosenPistol];
  bot.pistol = {
    weaponId: chosenPistol,
    ammoInMag: sidearmDef.magSize,
    reserveAmmo: sidearmDef.reserveMax,
  };

  bot.utilities = [];
  if (Math.random() < 0.7) bot.utilities.push('he');
  if (Math.random() < 0.45) bot.utilities.push('flash');
}

function normalizeAngleDiff(target: number, current: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Casts 12 rays around a defender position to find the longest open choke sightline!
 */
function findLongestOpenSightAngle(
  x: number,
  y: number,
  map: TacticalMap,
  biasX: number,
  biasY: number
): number {
  let bestAngle = Math.atan2(biasY - y, biasX - x);
  let bestScore = -1;

  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    let minHit = 1400;
    for (let w = 0; w < map.walls.length; w++) {
      const hit = intersectRayRect(x, y, dx, dy, map.walls[w]);
      if (hit && hit.tMin < minHit) {
        minHit = hit.tMin;
      }
    }
    // Slight preference toward enemy side/mid bias
    const toBiasX = biasX - x;
    const toBiasY = biasY - y;
    const biasLen = Math.hypot(toBiasX, toBiasY) || 1;
    const align = (dx * toBiasX + dy * toBiasY) / biasLen;
    const score = minHit * (1 + align * 0.25);

    if (score > bestScore) {
      bestScore = score;
      bestAngle = ang;
    }
  }
  return bestAngle;
}

/**
 * Adds short-range wall whisker avoidance and teammate separation so bots don't clump or snag.
 */
function applySteeringAvoidance(
  bot: Agent,
  rawX: number,
  rawY: number,
  allAgents: Agent[],
  map: TacticalMap,
  fireZones: FireZone[] = [],
  gameMode: GameModeType = 'defusal'
): { x: number; y: number } {
  let sx = rawX;
  let sy = rawY;
  const mag = Math.hypot(sx, sy);
  if (mag < 0.05) return { x: 0, y: 0 };

  const botZ = bot.z ?? 0;
  const dirAngle = Math.atan2(sy, sx);
  const whiskerAngles = [dirAngle - 0.52, dirAngle + 0.52];
  for (let i = 0; i < whiskerAngles.length; i++) {
    const wa = whiskerAngles[i];
    const wdx = Math.cos(wa);
    const wdy = Math.sin(wa);
    let steered = false;

    const trySteerRect = (
      rect: { x: number; y: number; w: number; h: number },
      minE: number,
      maxE: number
    ): boolean => {
      if (maxE <= botZ + 0.56 || minE >= botZ + 1.85) return false;
      const hit = intersectRayRect(bot.x, bot.y, wdx, wdy, rect);
      if (hit && hit.tMin < 32) {
        const push = (32 - hit.tMin) / 32;
        const sideSign = i === 0 ? 1 : -1;
        const perp = dirAngle + (Math.PI / 2) * sideSign;
        sx += Math.cos(perp) * push * 0.75;
        sy += Math.sin(perp) * push * 0.75;
        return true;
      }
      return false;
    };

    for (let w = 0; w < map.walls.length; w++) {
      const wall = map.walls[w];
      const [wMin, wMax] = getWallVerticalBounds(wall);
      if (trySteerRect(wall, wMin, wMax)) {
        steered = true;
        break;
      }
    }
    if (steered) continue;

    for (let p = 0; p < map.platforms.length && !steered; p++) {
      const plat = map.platforms[p];
      const railings = getPlatformRailings(plat);
      for (let r = 0; r < railings.length; r++) {
        const rail = railings[r];
        if (trySteerRect(rail, rail.minElev ?? plat.elevation, rail.maxElev ?? plat.elevation + 1.02)) {
          steered = true;
          break;
        }
      }
      if (steered) break;
      const pillars = getPlatformPillars(plat, map.platforms);
      for (let c = 0; c < pillars.length; c++) {
        const col = pillars[c];
        if (trySteerRect(col, col.minElev ?? 0, col.maxElev ?? plat.elevation - plat.thickness)) {
          steered = true;
          break;
        }
      }
    }
    if (steered) continue;

    for (let r = 0; r < map.ramps.length && !steered; r++) {
      const ramp = map.ramps[r];
      const broad = intersectRayRect(bot.x, bot.y, wdx, wdy, ramp);
      if (!broad || broad.tMin >= 32) continue;
      const steps = getRampStepBoxes(ramp);
      for (let s = 0; s < steps.length; s++) {
        const step = steps[s];
        if (trySteerRect(step, step.minElev ?? ramp.minElev, step.maxElev ?? ramp.maxElev)) {
          steered = true;
          break;
        }
      }
    }
  }

  // Fire hazard avoidance (same elevation)
  for (let i = 0; i < fireZones.length; i++) {
    const fz = fireZones[i];
    if (Math.abs((fz.z ?? 0) - botZ) > 1.4) continue;
    const dx = bot.x - fz.x;
    const dy = bot.y - fz.y;
    const d = Math.hypot(dx, dy);
    const safeR = fz.radius + 26;
    if (d > 0.1 && d < safeR) {
      const push = ((safeR - d) / safeR) * 1.35;
      sx += (dx / d) * push;
      sy += (dy / d) * push;
    }
  }

  // Separation from teammates (and all other operators in FFA)
  for (let i = 0; i < allAgents.length; i++) {
    const other = allAgents[i];
    const shouldSeparate = gameMode === 'ffa' || other.team === bot.team;
    if (!other.alive || other.id === bot.id || !shouldSeparate) continue;
    const dx = bot.x - other.x;
    const dy = bot.y - other.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.1 && d < 38) {
      const force = ((38 - d) / 38) * 0.65;
      sx += (dx / d) * force;
      sy += (dy / d) * force;
    }
  }

  const outMag = Math.hypot(sx, sy);
  if (outMag > 1) {
    sx /= outMag;
    sy /= outMag;
  }
  return { x: sx, y: sy };
}

export function computeBotIntent(
  bot: Agent,
  allAgents: Agent[],
  map: TacticalMap,
  bomb: BombState,
  smokes: SmokeCloud[],
  roundPhase: RoundPhase,
  difficulty: BotDifficulty,
  dt: number,
  teamCommand: BotCommand = 'default',
  playerTeam: Team | null = null,
  fireZones: FireZone[] = [],
  humanControlledId: string | null = null,
  gameMode: GameModeType = 'defusal'
): BotIntent {
  const tuning = DIFFICULTY_TUNING[difficulty];

  const intent: BotIntent = {
    moveX: 0,
    moveY: 0,
    walk: false,
    jump: false,
    aimAngle: bot.aimAngle,
    aimPitch: bot.aimPitch * 0.88,
    firing: false,
    reload: false,
    holdUse: false,
    throwUtility: false,
    preferredUtility: null,
    wantsScope: null,
    desiredSlot: bot.primary ? 'primary' : 'pistol',
  };

  if (!bot.alive || roundPhase === 'BUY_FREEZE') {
    return intent;
  }

  const botZ = bot.z ?? 0;
  const activeWeaponState =
    bot.activeSlot === 'primary' && bot.primary ? bot.primary : bot.pistol;

  // Find closest / most threatening visible living enemy in 3D
  let bestEnemy: Agent | null = null;
  let bestEnemyDist = Infinity;

  if (bot.flashBlindTimer < 0.35) {
    for (const other of allAgents) {
      const isHostile =
        gameMode === 'ffa' ? other.id !== bot.id : other.team !== bot.team;
      if (!other.alive || !isHostile) continue;
      const d = Math.hypot(other.x - bot.x, other.y - bot.y);
      if (d > 1100) continue;
      if (
        hasLineOfSight3D(
          bot.x,
          bot.y,
          botZ + 1.5,
          other.x,
          other.y,
          (other.z ?? 0) + 1.25,
          map,
          smokes,
          false
        )
      ) {
        // Prioritize closer, vulnerable threats (and bomb planter/defuser)
        const protPenalty = (other.spawnProtectTimer ?? 0) > 0 ? 480 : 0;
        const threatScore = (other.hasBomb ? d * 0.85 : d) + protPenalty;
        if (threatScore < bestEnemyDist) {
          bestEnemyDist = d;
          bestEnemy = other;
        }
      }
    }
  }

  // Smart weapon switching in combat vs out of combat
  if (
    bot.activeSlot === 'primary' &&
    bot.primary &&
    bot.primary.ammoInMag === 0 &&
    (bot.primary.reserveAmmo === 0 || (bestEnemy && bestEnemyDist < 360))
  ) {
    intent.desiredSlot = 'pistol';
  } else if (
    bot.primary &&
    WEAPONS[bot.primary.weaponId].category === 'shotgun' &&
    bestEnemy &&
    bestEnemyDist > 420
  ) {
    // Shotgun too far — swap to pistol for range!
    intent.desiredSlot = 'pistol';
  } else if (
    activeWeaponState.ammoInMag === 0 &&
    activeWeaponState.reserveAmmo > 0 &&
    !bot.reloading
  ) {
    intent.reload = true;
  }

  // Combat engagement
  if (bestEnemy) {
    const wDef = WEAPONS[activeWeaponState.weaponId];
    if (bot.aiTargetId !== bestEnemy.id) {
      bot.aiTargetId = bestEnemy.id;
      const awpReactionMult = wDef.id === 'awp' ? 1.25 : 1.0;
      bot.aiReactionTimer =
        tuning.reactionDelay * awpReactionMult * (0.8 + Math.random() * 0.4);
    }
    bot.aiLastSeenX = bestEnemy.x;
    bot.aiLastSeenY = bestEnemy.y;
    bot.aiLastSeenZ = bestEnemy.z ?? 0;
    bot.aiReactionTimer = Math.max(0, bot.aiReactionTimer - dt);

    // Lead moving enemy slightly based on difficulty
    const leadX = bestEnemy.x + bestEnemy.vx * tuning.leadTime;
    const leadY = bestEnemy.y + bestEnemy.vy * tuning.leadTime;
    const targetAngle = Math.atan2(leadY - bot.y, leadX - bot.x);

    // Auto-scope sniper at medium-long range
    if (wDef.scopeZoom && bestEnemyDist > 240 && !bot.reloading) {
      intent.wantsScope = true;
    } else if (bot.scoped && bestEnemyDist < 190) {
      intent.wantsScope = false;
    }

    // Compensate for deterministic spray pattern based on difficulty
    const stepIdx = Math.min(
      wDef.sprayPattern.length - 1,
      Math.floor(bot.recoilIndex)
    );
    const patternOffset = wDef.sprayPattern[stepIdx][0] * tuning.sprayControl;
    const patternLift = wDef.sprayPattern[stepIdx][1] * 0.004 * tuning.sprayControl;
    const jitter = (Math.random() - 0.5) * tuning.aimJitter;
    const desiredAngle = targetAngle - patternOffset + jitter;

    const diff = normalizeAngleDiff(desiredAngle, bot.aimAngle);
    intent.aimAngle = bot.aimAngle + diff * Math.min(1, tuning.aimSmooth * dt);

    const enemyCenterH = (bestEnemy.z ?? 0) + 1.22;
    const botEyeH = botZ + 1.48;
    const horizMeters = Math.max(0.5, Math.hypot(leadX - bot.x, leadY - bot.y) * SIM_TO_WORLD);
    const desiredPitch =
      Math.atan2(enemyCenterH - botEyeH, horizMeters) -
      patternLift +
      (Math.random() - 0.5) * tuning.aimJitter * 0.5;
    intent.aimPitch =
      bot.aimPitch + (desiredPitch - bot.aimPitch) * Math.min(1, tuning.aimSmooth * dt);

    // Strafe / counter-strafe / low-HP tactical retreat
    bot.aiStrafeTimer -= dt;
    if (bot.aiStrafeTimer <= 0) {
      bot.aiStrafeDir = Math.random() < 0.5 ? -1 : 1;
      bot.aiStrafeTimer = 0.38 + Math.random() * 0.55;
    }

    const isBursting = bot.aiBurstCooldown <= 0;
    const perpAngle = targetAngle + Math.PI / 2;

    if (bot.reloading || bot.hp < 36) {
      // Seek real wall cover when reloading or hurt; fallback to evasive strafe-retreat
      const coverDir = findCoverDirection(
        bot,
        bestEnemy.x,
        bestEnemy.y,
        bestEnemy.z ?? 0,
        map
      );
      const raw = applySteeringAvoidance(
        bot,
        coverDir
          ? coverDir.x
          : -Math.cos(targetAngle) * 0.78 + Math.cos(perpAngle) * bot.aiStrafeDir * 0.58,
        coverDir
          ? coverDir.y
          : -Math.sin(targetAngle) * 0.78 + Math.sin(perpAngle) * bot.aiStrafeDir * 0.58,
        allAgents,
        map,
        fireZones,
        gameMode
      );
      intent.moveX = raw.x;
      intent.moveY = raw.y;
    } else if (
      bestEnemyDist > 165 &&
      wDef.category !== 'smg' &&
      wDef.category !== 'shotgun' &&
      isBursting &&
      bot.aiReactionTimer <= 0
    ) {
      // Counter-strafe stop while firing rifle/sniper/deagle burst for crisp accuracy
      intent.moveX = 0;
      intent.moveY = 0;
    } else {
      let mx = Math.cos(perpAngle) * bot.aiStrafeDir * 0.85;
      let my = Math.sin(perpAngle) * bot.aiStrafeDir * 0.85;
      if (wDef.category === 'shotgun' && bestEnemyDist > 210) {
        mx += Math.cos(targetAngle) * 0.65;
        my += Math.sin(targetAngle) * 0.65;
      } else if (bestEnemyDist > 480) {
        mx += Math.cos(targetAngle) * 0.38;
        my += Math.sin(targetAngle) * 0.38;
      }
      const steered = applySteeringAvoidance(
        bot,
        mx,
        my,
        allAgents,
        map,
        fireZones,
        gameMode
      );
      intent.moveX = steered.x;
      intent.moveY = steered.y;
    }

    // Fire burst logic (tighter angle threshold for sniper/revolver/deagle)
    const fireCone =
      wDef.category === 'sniper' || wDef.id === 'deagle' || wDef.id === 'r8'
        ? 0.14
        : 0.25;
    if (bot.aiReactionTimer <= 0 && Math.abs(diff) < fireCone) {
      if (bot.aiBurstCooldown > 0) {
        bot.aiBurstCooldown = Math.max(0, bot.aiBurstCooldown - dt);
      } else {
        intent.firing = true;
        bot.aiBurstTimer += dt;
        const maxBurst = wDef.automatic ? tuning.burstMax : 0.08;
        if (bot.aiBurstTimer >= maxBurst) {
          bot.aiBurstTimer = 0;
          bot.aiBurstCooldown = wDef.automatic ? 0.21 : 0.20;
        }
      }
    }

    // Smart utility selection: Smoke when hurt/disengaging, Flash to win duels, HE/Fire at mid-long range
    bot.aiUtilityCooldown = Math.max(0, bot.aiUtilityCooldown - dt);
    if (bot.utilities.length > 0 && bot.aiUtilityCooldown <= 0) {
      let pick: UtilityId | null = null;
      if (bot.hp < 48 && bot.utilities.includes('smoke') && Math.random() < 0.08) {
        pick = 'smoke';
      } else if (
        bestEnemyDist > 190 &&
        bestEnemyDist < 480 &&
        bot.utilities.includes('flash') &&
        Math.random() < 0.055
      ) {
        pick = 'flash';
      } else if (bestEnemyDist > 235 && bestEnemyDist < 580 && Math.random() < 0.04) {
        const offensive = bot.utilities.find(
          (u) => u === 'he' || u === 'molotov' || u === 'incendiary'
        );
        pick = offensive ?? bot.utilities[0];
      }
      if (pick) {
        intent.throwUtility = true;
        intent.preferredUtility = pick;
        bot.aiUtilityCooldown = pick === 'smoke' ? 8.5 : 5.5;
      }
    }

    return intent;
  }

  // Out of visible combat
  bot.aiTargetId = null;
  bot.aiBurstTimer = 0;
  bot.aiBurstCooldown = 0;
  if (bot.scoped && bot.aiLastSeenX === null) {
    intent.wantsScope = false;
  }

  // Reload safely when out of combat if low on mag
  if (
    !bot.reloading &&
    activeWeaponState.reserveAmmo > 0 &&
    activeWeaponState.ammoInMag < WEAPONS[activeWeaponState.weaponId].magSize * 0.55
  ) {
    intent.reload = true;
  }

  // Blinded by flashbang: back up behind cover
  if (bot.flashBlindTimer > 0.35) {
    intent.moveX = -Math.cos(bot.aimAngle) * 0.45;
    intent.moveY = -Math.sin(bot.aimAngle) * 0.45;
    intent.aimAngle = bot.aimAngle + (Math.random() - 0.5) * 0.12;
    return intent;
  }

  // Strategic objective
  const fallbackSite = map.sites[0];
  const getSiteZone = (siteId: SiteId | null | undefined) =>
    (siteId ? map.sites.find((s) => s.id === siteId) : undefined) ?? fallbackSite;

  const activeCommand: BotCommand =
    gameMode !== 'ffa' && playerTeam !== null && bot.team === playerTeam
      ? teamCommand
      : 'default';

  // Apply Defend A / B / C or Rush site synchronization for commanded teammates
  if (activeCommand === 'defend_a') {
    bot.aiGoalSite = 'A';
  } else if (activeCommand === 'defend_b') {
    bot.aiGoalSite = 'B';
  } else if (activeCommand === 'defend_c') {
    bot.aiGoalSite = map.sites.some((s) => s.id === 'C') ? 'C' : 'B';
  } else if (activeCommand === 'rush' && bot.team === 'T' && gameMode === 'defusal') {
    const carrier = allAgents.find((a) => a.alive && a.team === 'T' && a.hasBomb);
    if (carrier) {
      bot.aiGoalSite = carrier.aiGoalSite;
    }
  }

  const isDefendOrder =
    activeCommand === 'defend_a' ||
    activeCommand === 'defend_b' ||
    activeCommand === 'defend_c';

  const targetSiteZone = getSiteZone(bot.aiGoalSite);

  // Give each bot a unique spread offset inside the site so they don't stack on 1 pixel
  const hashNum = Number(bot.id.replace(/\D/g, '') || 1);
  const offsetAngle = (hashNum * 1.9) % (Math.PI * 2);
  const siteSpreadX = Math.cos(offsetAngle) * 75;
  const siteSpreadY = Math.sin(offsetAngle) * 65;

  let goalX = targetSiteZone.x + targetSiteZone.w * 0.5 + siteSpreadX;
  let goalY = targetSiteZone.y + targetSiteZone.h * 0.5 + siteSpreadY;

  const enemySpawnAnchor =
    bot.team === 'CT' ? map.tSpawns[0] : map.ctSpawns[0];

  const livingPlayer =
    activeCommand === 'help'
      ? allAgents.find(
          (a) =>
            (humanControlledId ? a.id === humanControlledId : a.isPlayer) &&
            a.alive &&
            a.team === bot.team
        )
      : undefined;

  if (gameMode !== 'defusal') {
    // Team Deathmatch / Free-For-All aggressive roaming & hunting
    intent.walk = false;
    if (livingPlayer && gameMode === 'tdm') {
      goalX = livingPlayer.x + Math.cos(offsetAngle) * 82;
      goalY = livingPlayer.y + Math.sin(offsetAngle) * 82;
    } else if (bot.aiLastSeenX !== null && bot.aiLastSeenY !== null) {
      const dLast = Math.hypot(bot.aiLastSeenX - bot.x, bot.aiLastSeenY - bot.y);
      if (dLast > 52) {
        goalX = bot.aiLastSeenX;
        goalY = bot.aiLastSeenY;
      } else {
        bot.aiLastSeenX = null;
        bot.aiLastSeenY = null;
      }
    } else {
      // Hunt nearest hostile or rotate through mid/callout patrol anchors
      let nearestHostile: Agent | null = null;
      let nearestDist = Infinity;
      for (const other of allAgents) {
        const isHostile =
          gameMode === 'ffa' ? other.id !== bot.id : other.team !== bot.team;
        if (!other.alive || !isHostile) continue;
        const d = Math.hypot(other.x - bot.x, other.y - bot.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearestHostile = other;
        }
      }

      if (nearestHostile && (nearestDist < 720 || hashNum % 2 === 0)) {
        goalX = nearestHostile.x;
        goalY = nearestHostile.y;
      } else {
        const patrolPool = [
          ...map.sites.map((s) => ({ x: s.x + s.w * 0.5, y: s.y + s.h * 0.5 })),
          ...map.callouts.map((c) => ({ x: c.x, y: c.y })),
        ];
        if (patrolPool.length > 0) {
          const cycleSlot =
            (Math.floor(performance.now() / 6500) + hashNum * 3) % patrolPool.length;
          const pt = patrolPool[cycleSlot];
          goalX = pt.x + siteSpreadX * 0.5;
          goalY = pt.y + siteSpreadY * 0.5;
        }
      }
    }
  } else if (livingPlayer) {
    // HELP command: teammates converge around the player's position rapidly
    const helpSpreadX = Math.cos(offsetAngle) * 82;
    const helpSpreadY = Math.sin(offsetAngle) * 82;
    goalX = livingPlayer.x + helpSpreadX;
    goalY = livingPlayer.y + helpSpreadY;

    // Allow emergency bomb defuse if CT and time is critical
    const urgentDefuse =
      bot.team === 'CT' &&
      bomb.status === 'planted' &&
      bomb.detonateTimer < 11;
    if (urgentDefuse) {
      const dBomb = Math.hypot(bomb.x - bot.x, bomb.y - bot.y);
      goalX = bomb.x;
      goalY = bomb.y;
      if (dBomb < 58 && (bomb.defuserId === null || bomb.defuserId === bot.id)) {
        intent.holdUse = true;
        intent.moveX = 0;
        intent.moveY = 0;
        return intent;
      }
    } else {
      const distToHelp = Math.hypot(goalX - bot.x, goalY - bot.y);
      if (distToHelp < 88) {
        intent.moveX = 0;
        intent.moveY = 0;
        const coverAngle = findLongestOpenSightAngle(
          bot.x,
          bot.y,
          map,
          enemySpawnAnchor.x,
          enemySpawnAnchor.y
        );
        const sweep = Math.sin(performance.now() * 0.0014 + hashNum) * 0.5;
        const diff = normalizeAngleDiff(coverAngle + sweep, bot.aimAngle);
        intent.aimAngle = bot.aimAngle + diff * Math.min(1, 6 * dt);
        return intent;
      }
      intent.walk = false;
    }
  } else if (bot.team === 'T') {
    if (bomb.status === 'dropped') {
      // Only the closest living T retrieves the dropped bomb
      const aliveTs = allAgents.filter((a) => a.alive && a.team === 'T');
      let closestTId = bot.id;
      let closestD = Infinity;
      for (const t of aliveTs) {
        const d = Math.hypot(t.x - bomb.x, t.y - bomb.y);
        if (d < closestD) {
          closestD = d;
          closestTId = t.id;
        }
      }
      if (closestTId === bot.id) {
        goalX = bomb.x;
        goalY = bomb.y;
      }
    } else if (bomb.status === 'planted') {
      const plantedZone = getSiteZone(bomb.site);
      goalX = plantedZone.x + plantedZone.w * 0.5 + siteSpreadX;
      goalY = plantedZone.y + plantedZone.h * 0.5 + siteSpreadY;
      const distToBomb = Math.hypot(bomb.x - bot.x, bomb.y - bot.y);
      if (distToBomb < 220) {
        intent.moveX = 0;
        intent.moveY = 0;
        const holdAngle = findLongestOpenSightAngle(
          bot.x,
          bot.y,
          map,
          enemySpawnAnchor.x,
          enemySpawnAnchor.y
        );
        const sweep = Math.sin(performance.now() * 0.0011 + hashNum) * 0.35;
        const diff = normalizeAngleDiff(holdAngle + sweep, bot.aimAngle);
        intent.aimAngle = bot.aimAngle + diff * Math.min(1, 5.5 * dt);
        if (WEAPONS[activeWeaponState.weaponId].scopeZoom) {
          intent.wantsScope = true;
        }
        return intent;
      }
    } else if (bot.hasBomb) {
      // Carrier executes toward site; toss smoke if carrying one near site entry
      const distToSite = Math.hypot(
        targetSiteZone.x + targetSiteZone.w * 0.5 - bot.x,
        targetSiteZone.y + targetSiteZone.h * 0.5 - bot.y
      );
      if (
        distToSite < 420 &&
        distToSite > 155 &&
        bot.utilities.includes('smoke') &&
        bot.aiUtilityCooldown <= 0
      ) {
        intent.aimAngle = Math.atan2(
          targetSiteZone.y + targetSiteZone.h * 0.5 - bot.y,
          targetSiteZone.x + targetSiteZone.w * 0.5 - bot.x
        );
        intent.throwUtility = true;
        intent.preferredUtility = 'smoke';
        bot.aiUtilityCooldown = 9.5;
      }

      const inSite =
        bot.x >= targetSiteZone.x + 22 &&
        bot.x <= targetSiteZone.x + targetSiteZone.w - 22 &&
        bot.y >= targetSiteZone.y + 22 &&
        bot.y <= targetSiteZone.y + targetSiteZone.h - 22;
      if (inSite) {
        intent.holdUse = true;
        intent.moveX = 0;
        intent.moveY = 0;
        return intent;
      }
    } else if (isDefendOrder) {
      // Hold assigned site angles cleanly when commanded to Defend A/B/C
      const distToGoal = Math.hypot(goalX - bot.x, goalY - bot.y);
      if (distToGoal < 115) {
        intent.moveX = 0;
        intent.moveY = 0;
        const holdAngle = findLongestOpenSightAngle(
          bot.x,
          bot.y,
          map,
          enemySpawnAnchor.x,
          enemySpawnAnchor.y
        );
        const sweep = Math.sin(performance.now() * 0.0012 + hashNum) * 0.38;
        const diff = normalizeAngleDiff(holdAngle + sweep, bot.aimAngle);
        intent.aimAngle = bot.aimAngle + diff * Math.min(1, 5.5 * dt);
        if (WEAPONS[activeWeaponState.weaponId].scopeZoom) {
          intent.wantsScope = true;
        }
        return intent;
      }
    } else if (
      activeCommand !== 'rush' &&
      bot.aiLastSeenX !== null &&
      bot.aiLastSeenY !== null
    ) {
      const dLast = Math.hypot(bot.aiLastSeenX - bot.x, bot.aiLastSeenY - bot.y);
      if (dLast < 460 && dLast > 45) {
        goalX = bot.aiLastSeenX;
        goalY = bot.aiLastSeenY;
        if (dLast < 320) intent.walk = true; // Quiet peek!
      } else {
        bot.aiLastSeenX = null;
        bot.aiLastSeenY = null;
      }
    }
  } else {
    // CT Logic
    const ignoreBombForHold =
      isDefendOrder &&
      bomb.status === 'planted' &&
      bomb.detonateTimer > 16;

    if (bomb.status === 'planted' && bomb.site && !ignoreBombForHold) {
      const plantedZone = getSiteZone(bomb.site);
      // Pick best CT to defuse (prefer Defuse Kit carrier, otherwise closest)
      const aliveCTs = allAgents.filter((a) => a.alive && a.team === 'CT');
      let bestDefuserId = bot.id;
      let bestScore = Infinity;
      for (const ct of aliveCTs) {
        const d = Math.hypot(ct.x - bomb.x, ct.y - bomb.y);
        const score = ct.hasDefuseKit ? d * 0.65 : d;
        if (score < bestScore) {
          bestScore = score;
          bestDefuserId = ct.id;
        }
      }

      const distToBomb = Math.hypot(bomb.x - bot.x, bomb.y - bot.y);
      const someoneDefusing =
        bomb.defuserId !== null && bomb.defuserId !== bot.id;

      if (bestDefuserId === bot.id) {
        goalX = bomb.x;
        goalY = bomb.y;
        // Smoke the bomb before sticking a defuse
        if (
          distToBomb < 220 &&
          distToBomb > 62 &&
          bot.utilities.includes('smoke') &&
          bot.aiUtilityCooldown <= 0
        ) {
          intent.aimAngle = Math.atan2(bomb.y - bot.y, bomb.x - bot.x);
          intent.throwUtility = true;
          intent.preferredUtility = 'smoke';
          bot.aiUtilityCooldown = 9;
        }
        if (distToBomb < 58 && !someoneDefusing) {
          intent.holdUse = true;
          intent.moveX = 0;
          intent.moveY = 0;
          return intent;
        }
        if (distToBomb < 340 && activeCommand !== 'rush') intent.walk = true;
      } else {
        // Teammates cover retake/defuser from spread site positions
        goalX = plantedZone.x + plantedZone.w * 0.5 + siteSpreadX;
        goalY = plantedZone.y + plantedZone.h * 0.5 + siteSpreadY;
        if (distToBomb < 220) {
          intent.moveX = 0;
          intent.moveY = 0;
          const coverAngle = findLongestOpenSightAngle(
            bot.x,
            bot.y,
            map,
            enemySpawnAnchor.x,
            enemySpawnAnchor.y
          );
          const sweep = Math.sin(performance.now() * 0.0014 + hashNum) * 0.45;
          const diff = normalizeAngleDiff(coverAngle + sweep, bot.aimAngle);
          intent.aimAngle = bot.aimAngle + diff * Math.min(1, 6 * dt);
          return intent;
        }
      }
    } else if (activeCommand === 'rush') {
      // CT RUSH: push aggressively toward T spawn / mid lanes
      goalX = enemySpawnAnchor.x + siteSpreadX * 1.4;
      goalY = enemySpawnAnchor.y + siteSpreadY * 1.4;
      if (bot.aiLastSeenX !== null && bot.aiLastSeenY !== null) {
        const dLast = Math.hypot(bot.aiLastSeenX - bot.x, bot.aiLastSeenY - bot.y);
        if (dLast > 55 && dLast < 520) {
          goalX = bot.aiLastSeenX;
          goalY = bot.aiLastSeenY;
        }
      }
      intent.walk = false;
    } else if (
      !isDefendOrder &&
      bot.aiLastSeenX !== null &&
      bot.aiLastSeenY !== null
    ) {
      const dLast = Math.hypot(bot.aiLastSeenX - bot.x, bot.aiLastSeenY - bot.y);
      if (dLast > 55 && dLast < 780) {
        goalX = bot.aiLastSeenX;
        goalY = bot.aiLastSeenY;
        if (dLast < 320) intent.walk = true;
      } else {
        bot.aiLastSeenX = null;
        bot.aiLastSeenY = null;
      }
    } else {
      // Hold assigned site / choke angle using longest open sightline!
      const distToGoal = Math.hypot(goalX - bot.x, goalY - bot.y);
      if (distToGoal < 115) {
        intent.moveX = 0;
        intent.moveY = 0;
        const holdAngle = findLongestOpenSightAngle(
          bot.x,
          bot.y,
          map,
          enemySpawnAnchor.x,
          enemySpawnAnchor.y
        );
        const sweep = Math.sin(performance.now() * 0.0012 + hashNum) * 0.38;
        const diff = normalizeAngleDiff(holdAngle + sweep, bot.aimAngle);
        intent.aimAngle = bot.aimAngle + diff * Math.min(1, 5.5 * dt);
        if (WEAPONS[activeWeaponState.weaponId].scopeZoom) {
          intent.wantsScope = true;
        }
        return intent;
      }
    }
  }

  // Recompute A* path periodically in 3D
  const goalZ = 0;
  bot.aiPathTimer -= dt;
  if (bot.aiPathTimer <= 0 || bot.aiWaypointPath.length === 0) {
    bot.aiWaypointPath = findWaypointPath(
      bot.x,
      bot.y,
      goalX,
      goalY,
      map.waypoints,
      map.walls,
      map,
      botZ,
      goalZ
    );
    bot.aiPathTimer = 0.6 + Math.random() * 0.35;
  }

  // Smooth corner-cutting on same floor: if clear 3D LOS to waypoint[1], skip waypoint[0]
  while (bot.aiWaypointPath.length > 1) {
    const wp0 = bot.aiWaypointPath[0];
    const wp1 = bot.aiWaypointPath[1];
    const wp0Z = wp0.z ?? 0;
    const wp1Z = wp1.z ?? 0;
    if (
      (Math.hypot(wp0.x - bot.x, wp0.y - bot.y) < 42 && Math.abs(wp0Z - botZ) < 0.7) ||
      (Math.abs(wp1Z - botZ) < 0.5 &&
        hasLineOfSight3D(bot.x, bot.y, botZ + 1.1, wp1.x, wp1.y, wp1Z + 1.1, map, [], true))
    ) {
      bot.aiWaypointPath.shift();
    } else {
      break;
    }
  }

  const nextPt = bot.aiWaypointPath[0] ?? { x: goalX, y: goalY, z: goalZ };
  const dx = nextPt.x - bot.x;
  const dy = nextPt.y - bot.y;
  const dist = Math.hypot(dx, dy);

  if ((nextPt.z ?? 0) > botZ + 0.45 && findActiveLadder(bot.x, bot.y, botZ, bot.radius, map)) {
    intent.jump = true;
  }

  if (dist > 8) {
    const steered = applySteeringAvoidance(
      bot,
      dx / dist,
      dy / dist,
      allAgents,
      map,
      fireZones,
      gameMode
    );
    intent.moveX = steered.x;
    intent.moveY = steered.y;

    // Pre-aim toward last known threat if close, otherwise toward upcoming corridor
    let lookX = nextPt.x;
    let lookY = nextPt.y;
    if (bot.aiWaypointPath.length > 1) {
      lookX = bot.aiWaypointPath[1].x;
      lookY = bot.aiWaypointPath[1].y;
    }
    if (
      bot.aiLastSeenX !== null &&
      bot.aiLastSeenY !== null &&
      Math.hypot(bot.aiLastSeenX - bot.x, bot.aiLastSeenY - bot.y) < 560
    ) {
      lookX = bot.aiLastSeenX;
      lookY = bot.aiLastSeenY;
    }

    const lookAngle = Math.atan2(lookY - bot.y, lookX - bot.x);
    const diff = normalizeAngleDiff(lookAngle, bot.aimAngle);
    intent.aimAngle = bot.aimAngle + diff * Math.min(1, 8.5 * dt);

    // Pop-flash around corners when closing on a known enemy position
    if (
      bot.aiUtilityCooldown <= 0 &&
      bot.aiLastSeenX !== null &&
      bot.aiLastSeenY !== null &&
      bot.utilities.includes('flash')
    ) {
      const dThreat = Math.hypot(bot.aiLastSeenX - bot.x, bot.aiLastSeenY - bot.y);
      const blocked = !hasLineOfSight3D(
        bot.x,
        bot.y,
        botZ + 1.2,
        bot.aiLastSeenX,
        bot.aiLastSeenY,
        (bot.aiLastSeenZ ?? 0) + 1.2,
        map,
        [],
        true
      );
      if (blocked && dThreat > 175 && dThreat < 510 && Math.random() < 0.065) {
        intent.aimAngle = Math.atan2(bot.aiLastSeenY - bot.y, bot.aiLastSeenX - bot.x);
        intent.throwUtility = true;
        intent.preferredUtility = 'flash';
        bot.aiUtilityCooldown = 6.5;
      }
    }
  }

  return intent;
}
