import {
  BuildingPlatform,
  CardinalSide,
  LadderZone,
  NavWaypoint,
  RampZone,
  SmokeCloud,
  TacticalMap,
  WallRect,
} from './types';

export const SIM_TO_WORLD = 0.04; // 25 sim units = 1.0 meter

export interface RayHit {
  x: number;
  y: number;
  dist: number;
  wall: WallRect | null;
}

export interface RayHit3D {
  x: number;
  y: number;
  z: number;
  dist2D: number;
  material: 'concrete' | 'wood' | 'metal';
  penetrable: boolean;
  wall: WallRect | null;
}

const platformRailingCache = new WeakMap<BuildingPlatform, WallRect[]>();
const platformPillarCache = new WeakMap<BuildingPlatform, WallRect[]>();
const rampStepCache = new WeakMap<RampZone, WallRect[]>();

export function getRampStepBoxes(ramp: RampZone): WallRect[] {
  const cached = rampStepCache.get(ramp);
  if (cached) return cached;

  const steps = Math.max(2, ramp.steps ?? 10);
  const totalRise = ramp.maxElev - ramp.minElev;
  const isNS = ramp.dir === 'N' || ramp.dir === 'S';
  const boxes: WallRect[] = [];

  for (let s = 0; s < steps; s++) {
    const frac = (s + 1) / steps;
    const stepElev = ramp.minElev + frac * totalRise;
    if (isNS) {
      const treadH = ramp.h / steps;
      const sy =
        ramp.dir === 'S'
          ? ramp.y + s * treadH
          : ramp.y + ramp.h - (s + 1) * treadH;
      boxes.push({
        x: ramp.x,
        y: sy,
        w: ramp.w,
        h: treadH,
        material: ramp.material,
        penetrable: ramp.material === 'wood',
        height: 12,
        minElev: ramp.minElev,
        maxElev: stepElev,
      });
    } else {
      const treadW = ramp.w / steps;
      const sx =
        ramp.dir === 'E'
          ? ramp.x + s * treadW
          : ramp.x + ramp.w - (s + 1) * treadW;
      boxes.push({
        x: sx,
        y: ramp.y,
        w: treadW,
        h: ramp.h,
        material: ramp.material,
        penetrable: ramp.material === 'wood',
        height: 12,
        minElev: ramp.minElev,
        maxElev: stepElev,
      });
    }
  }

  rampStepCache.set(ramp, boxes);
  return boxes;
}

export function getPlatformPillars(
  p: BuildingPlatform,
  platforms: BuildingPlatform[]
): WallRect[] {
  const cached = platformPillarCache.get(p);
  if (cached) return cached;

  if (p.pillars === false) {
    platformPillarCache.set(p, []);
    return [];
  }

  let baseSupport = 0;
  for (let i = 0; i < platforms.length; i++) {
    const other = platforms[i];
    if (other === p) continue;
    if (
      other.elevation < p.elevation - 0.5 &&
      p.x >= other.x - 10 &&
      p.x + p.w <= other.x + other.w + 10 &&
      p.y >= other.y - 10 &&
      p.y + p.h <= other.y + other.h + 10
    ) {
      baseSupport = Math.max(baseSupport, other.elevation);
    }
  }

  const colInsetSim = 0.24 / SIM_TO_WORLD; // 6 sim units
  const pillarSizeSim = 0.28 / SIM_TO_WORLD; // 7 sim units
  const half = pillarSizeSim * 0.5;
  const maxElev = Math.max(baseSupport + 0.4, p.elevation - p.thickness);

  const corners: Array<[number, number]> = [
    [p.x + colInsetSim, p.y + colInsetSim],
    [p.x + p.w - colInsetSim, p.y + colInsetSim],
    [p.x + colInsetSim, p.y + p.h - colInsetSim],
    [p.x + p.w - colInsetSim, p.y + p.h - colInsetSim],
  ];

  const pillars: WallRect[] = corners.map(([cx, cy]) => ({
    x: cx - half,
    y: cy - half,
    w: pillarSizeSim,
    h: pillarSizeSim,
    material: p.material,
    penetrable: false,
    height: 14,
    minElev: baseSupport,
    maxElev,
  }));

  platformPillarCache.set(p, pillars);
  return pillars;
}

export function getWallVerticalBounds(w: WallRect): [number, number] {
  const minE = w.minElev ?? 0;
  if (w.maxElev !== undefined) {
    return [minE, w.maxElev];
  }
  const span =
    w.material === 'wood'
      ? w.height >= 15
        ? 2.65
        : w.height >= 12
          ? 2.05
          : 1.35
      : w.material === 'metal'
        ? w.height >= 17
          ? 5.8
          : w.height >= 15
            ? 3.6
            : 2.35
        : w.height >= 18
          ? 9.2
          : w.height >= 16
            ? 7.2
            : w.height >= 14
              ? 5.0
              : 1.45;
  return [minE, minE + span];
}

export function getPlatformRailings(p: BuildingPlatform): WallRect[] {
  const cached = platformRailingCache.get(p);
  if (cached) return cached;

  const railings: WallRect[] = [];
  const sides: CardinalSide[] = p.railingSides ?? [];
  const gaps = p.railingGaps ?? [];
  const railThick = 8;
  const minElev = p.elevation;
  const maxElev = p.elevation + 1.02;

  const pushSegmented = (
    side: CardinalSide,
    startCoord: number,
    endCoord: number,
    makeRect: (segStart: number, segEnd: number) => WallRect
  ) => {
    const sideGaps = gaps
      .filter((g) => g.side === side)
      .map((g) => ({
        from: Math.max(startCoord, Math.min(g.from, g.to)),
        to: Math.min(endCoord, Math.max(g.from, g.to)),
      }))
      .filter((g) => g.to > g.from)
      .sort((a, b) => a.from - b.from);

    let cursor = startCoord;
    for (const g of sideGaps) {
      if (g.from > cursor + 4) {
        railings.push(makeRect(cursor, g.from));
      }
      cursor = Math.max(cursor, g.to);
    }
    if (endCoord > cursor + 4) {
      railings.push(makeRect(cursor, endCoord));
    }
  };

  for (const side of sides) {
    if (side === 'N') {
      pushSegmented('N', p.x, p.x + p.w, (s, e) => ({
        x: s,
        y: p.y,
        w: e - s,
        h: railThick,
        material: 'metal',
        penetrable: false,
        height: 11,
        minElev,
        maxElev,
      }));
    } else if (side === 'S') {
      pushSegmented('S', p.x, p.x + p.w, (s, e) => ({
        x: s,
        y: p.y + p.h - railThick,
        w: e - s,
        h: railThick,
        material: 'metal',
        penetrable: false,
        height: 11,
        minElev,
        maxElev,
      }));
    } else if (side === 'W') {
      pushSegmented('W', p.y, p.y + p.h, (s, e) => ({
        x: p.x,
        y: s,
        w: railThick,
        h: e - s,
        material: 'metal',
        penetrable: false,
        height: 11,
        minElev,
        maxElev,
      }));
    } else if (side === 'E') {
      pushSegmented('E', p.y, p.y + p.h, (s, e) => ({
        x: p.x + p.w - railThick,
        y: s,
        w: railThick,
        h: e - s,
        material: 'metal',
        penetrable: false,
        height: 11,
        minElev,
        maxElev,
      }));
    }
  }

  platformRailingCache.set(p, railings);
  return railings;
}

export function getRampElevationAt(x: number, y: number, ramp: RampZone): number | null {
  const padX = ramp.dir === 'E' || ramp.dir === 'W' ? 2 : 0;
  const padY = ramp.dir === 'N' || ramp.dir === 'S' ? 2 : 0;
  if (
    x < ramp.x - padX ||
    x > ramp.x + ramp.w + padX ||
    y < ramp.y - padY ||
    y > ramp.y + ramp.h + padY
  ) {
    return null;
  }
  let t = 0;
  if (ramp.dir === 'N') {
    t = (ramp.y + ramp.h - y) / Math.max(1, ramp.h);
  } else if (ramp.dir === 'S') {
    t = (y - ramp.y) / Math.max(1, ramp.h);
  } else if (ramp.dir === 'E') {
    t = (x - ramp.x) / Math.max(1, ramp.w);
  } else {
    t = (ramp.x + ramp.w - x) / Math.max(1, ramp.w);
  }
  const clamped = Math.max(0, Math.min(1, t));
  return ramp.minElev + clamped * (ramp.maxElev - ramp.minElev);
}

export function getSupportElevationAt(
  x: number,
  y: number,
  currentZ: number,
  map: TacticalMap,
  stepUpTolerance = 0.65
): number {
  let best = 0;

  for (let i = 0; i < map.ramps.length; i++) {
    const r = map.ramps[i];
    const rz = getRampElevationAt(x, y, r);
    if (rz !== null && rz <= currentZ + stepUpTolerance && rz > best) {
      best = rz;
    }
  }

  for (let i = 0; i < map.platforms.length; i++) {
    const p = map.platforms[i];
    if (
      x >= p.x - 6 &&
      x <= p.x + p.w + 6 &&
      y >= p.y - 6 &&
      y <= p.y + p.h + 6 &&
      p.elevation <= currentZ + stepUpTolerance &&
      p.elevation > best
    ) {
      best = p.elevation;
    }
  }

  for (let i = 0; i < map.walls.length; i++) {
    const w = map.walls[i];
    if (w.w < 36 || w.h < 36) continue;
    const [, maxE] = getWallVerticalBounds(w);
    if (maxE > 2.8) continue;
    if (
      x >= w.x - 4 &&
      x <= w.x + w.w + 4 &&
      y >= w.y - 4 &&
      y <= w.y + w.h + 4 &&
      maxE <= currentZ + stepUpTolerance &&
      maxE > best
    ) {
      best = maxE;
    }
  }

  return best;
}

export function getCeilingElevationAt(
  x: number,
  y: number,
  currentZ: number,
  map: TacticalMap,
  radius = 6
): number {
  let ceil = Infinity;
  for (let i = 0; i < map.platforms.length; i++) {
    const p = map.platforms[i];
    if (
      x >= p.x - radius &&
      x <= p.x + p.w + radius &&
      y >= p.y - radius &&
      y <= p.y + p.h + radius
    ) {
      const underside = p.elevation - p.thickness;
      if (underside >= currentZ + 1.35 && underside < ceil) {
        ceil = underside;
      }
    }
  }
  return ceil;
}

export function findActiveLadder(
  x: number,
  y: number,
  z: number,
  radius: number,
  map: TacticalMap
): LadderZone | null {
  for (let i = 0; i < map.ladders.length; i++) {
    const l = map.ladders[i];
    if (z < l.minElev - 0.35 || z > l.maxElev + 0.22) continue;
    const cx = Math.max(l.x, Math.min(x, l.x + l.w));
    const cy = Math.max(l.y, Math.min(y, l.y + l.h));
    const dx = x - cx;
    const dy = y - cy;
    const hitDist = radius + 8;
    if (dx * dx + dy * dy <= hitDist * hitDist) {
      return l;
    }
  }
  return null;
}

function pushCircleOutOfRect(
  rx: number,
  ry: number,
  radius: number,
  w: { x: number; y: number; w: number; h: number }
): { x: number; y: number } {
  const closestX = Math.max(w.x, Math.min(rx, w.x + w.w));
  const closestY = Math.max(w.y, Math.min(ry, w.y + w.h));
  const dx = rx - closestX;
  const dy = ry - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq < radius * radius) {
    const dist = Math.sqrt(distSq);
    if (dist > 0.0001) {
      const push = radius - dist;
      return { x: rx + (dx / dist) * push, y: ry + (dy / dist) * push };
    }
    const left = rx - w.x;
    const right = w.x + w.w - rx;
    const top = ry - w.y;
    const bottom = w.y + w.h - ry;
    const min = Math.min(left, right, top, bottom);
    if (min === left) return { x: w.x - radius, y: ry };
    if (min === right) return { x: w.x + w.w + radius, y: ry };
    if (min === top) return { x: rx, y: w.y - radius };
    return { x: rx, y: w.y + w.h + radius };
  }
  return { x: rx, y: ry };
}

/**
 * 3D-aware horizontal circle push-out respecting wall minElev/maxElev,
 * platform floor slabs, and platform perimeter railings.
 */
export function resolveCircleWalls3D(
  x: number,
  y: number,
  z: number,
  radius: number,
  map: TacticalMap,
  bodyMinOff = 0.38,
  bodyMaxOff = 1.86
): { x: number; y: number } {
  let rx = x;
  let ry = y;
  const bMin = z + bodyMinOff;
  const bMax = z + bodyMaxOff;

  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < map.walls.length; i++) {
      const w = map.walls[i];
      const [wMin, wMax] = getWallVerticalBounds(w);
      if (wMax <= bMin || wMin >= bMax) continue;
      // Allow smooth step-up onto low slabs/crates if feet are nearly at top
      if (wMax <= z + 0.56 && w.w >= 36 && w.h >= 36) continue;
      const out = pushCircleOutOfRect(rx, ry, radius, w);
      rx = out.x;
      ry = out.y;
    }

    for (let i = 0; i < map.platforms.length; i++) {
      const p = map.platforms[i];
      const slabMin = p.elevation - p.thickness;
      const slabMax = p.elevation;
      // Block horizontally against slab rim only when torso/legs are beside the slab (not stepping onto it)
      if (slabMax > z + 0.56 && slabMin < bMax) {
        const out = pushCircleOutOfRect(rx, ry, radius, p);
        rx = out.x;
        ry = out.y;
      }

      const railings = getPlatformRailings(p);
      for (let r = 0; r < railings.length; r++) {
        const rail = railings[r];
        const rMin = rail.minElev ?? p.elevation;
        const rMax = rail.maxElev ?? p.elevation + 1.02;
        if (rMax <= bMin || rMin >= bMax) continue;
        // Allow jumping over waist-high railing
        if (z > rMax - 0.34) continue;
        const out = pushCircleOutOfRect(rx, ry, radius, rail);
        rx = out.x;
        ry = out.y;
      }

      const pillars = getPlatformPillars(p, map.platforms);
      for (let c = 0; c < pillars.length; c++) {
        const col = pillars[c];
        const cMin = col.minElev ?? 0;
        const cMax = col.maxElev ?? slabMin;
        if (cMax <= bMin || cMin >= bMax) continue;
        const out = pushCircleOutOfRect(rx, ry, radius, col);
        rx = out.x;
        ry = out.y;
      }
    }

    for (let i = 0; i < map.ramps.length; i++) {
      const ramp = map.ramps[i];
      if (
        rx + radius <= ramp.x ||
        rx - radius >= ramp.x + ramp.w ||
        ry + radius <= ramp.y ||
        ry - radius >= ramp.y + ramp.h
      ) {
        continue;
      }
      const steps = getRampStepBoxes(ramp);
      for (let s = 0; s < steps.length; s++) {
        const step = steps[s];
        const sMin = step.minElev ?? ramp.minElev;
        const sMax = step.maxElev ?? ramp.maxElev;
        if (sMax <= bMin || sMin >= bMax) continue;
        // Allow climbing/descending individual ~0.26m stair treads without blocking
        if (sMax <= z + 0.56) continue;
        const out = pushCircleOutOfRect(rx, ry, radius, step);
        rx = out.x;
        ry = out.y;
      }
    }
  }

  return { x: rx, y: ry };
}

function getCardinalDirVec(dir: CardinalSide): [number, number] {
  if (dir === 'N') return [0, -1];
  if (dir === 'S') return [0, 1];
  if (dir === 'E') return [1, 0];
  return [-1, 0];
}

export interface Move3DResult {
  x: number;
  y: number;
  z: number;
  vz: number;
  grounded: boolean;
  onLadder: boolean;
}

/**
 * Full 3D tactical movement: ramps/stairs, climbable ladders, jumping, gravity,
 * ceiling clearances, and multi-story wall/railing sliding.
 */
export function resolveMove3D(
  x: number,
  y: number,
  z: number,
  vz: number,
  grounded: boolean,
  wasOnLadder: boolean,
  radius: number,
  moveDirX: number,
  moveDirY: number,
  wantsJump: boolean,
  speed: number,
  dt: number,
  map: TacticalMap
): Move3DResult {
  const ladder = findActiveLadder(x, y, z, radius, map);
  let nextX = x + moveDirX * speed * dt;
  let nextY = y + moveDirY * speed * dt;
  let nextZ = z;
  let nextVz = vz;
  let nextGrounded = grounded;
  let onLadder = false;

  if (ladder) {
    const [fx, fy] = getCardinalDirVec(ladder.faceDir);
    const towardDot = moveDirX * fx + moveDirY * fy;
    const wantsClimb = wantsJump || towardDot > 0.25;
    const wantsDescend = towardDot < -0.25 && z > ladder.minElev + 0.08;

    if (wantsClimb || wantsDescend || (wasOnLadder && z > ladder.minElev + 0.06)) {
      onLadder = true;
      nextGrounded = false;
      if (wantsJump || towardDot > 0.25) {
        nextVz = 4.0;
      } else if (towardDot < -0.25) {
        nextVz = -3.4;
      } else {
        nextVz = 0;
      }

      nextZ += nextVz * dt;
      // Gentle lateral centering on ladder while still allowing strafe off
      if (nextZ >= ladder.maxElev - 0.04 && nextVz > 0) {
        nextZ = ladder.maxElev;
        nextVz = 0;
        nextGrounded = true;
        onLadder = false;
        // Place cleanly onto platform edge through the ladder railing gap
        if (fx > 0) {
          nextX = Math.max(nextX + 10, ladder.x + ladder.w + 4);
          nextY = Math.max(ladder.y + radius, Math.min(ladder.y + ladder.h - radius, nextY));
        } else if (fx < 0) {
          nextX = Math.min(nextX - 10, ladder.x - 4);
          nextY = Math.max(ladder.y + radius, Math.min(ladder.y + ladder.h - radius, nextY));
        } else if (fy > 0) {
          nextY = Math.max(nextY + 10, ladder.y + ladder.h + 4);
          nextX = Math.max(ladder.x + radius, Math.min(ladder.x + ladder.w - radius, nextX));
        } else {
          nextY = Math.min(nextY - 10, ladder.y - 4);
          nextX = Math.max(ladder.x + radius, Math.min(ladder.x + ladder.w - radius, nextX));
        }
      } else if (nextZ <= ladder.minElev && nextVz < 0) {
        nextZ = ladder.minElev;
        nextVz = 0;
        nextGrounded = true;
        onLadder = false;
      }
    }
  }

  if (!onLadder) {
    if (wantsJump && nextGrounded) {
      nextVz = 6.2; // ~1.2m peak jump (clears 1.02m railings cleanly)
      nextGrounded = false;
    }

    if (!nextGrounded) {
      nextVz -= 16.0 * dt;
      nextZ += nextVz * dt;
      const ceilZ = getCeilingElevationAt(nextX, nextY, z, map, radius);
      if (nextZ + 1.85 > ceilZ && nextVz > 0) {
        nextZ = Math.max(0, ceilZ - 1.85);
        nextVz = 0;
      }
    }
  }

  const resolvedXY = resolveCircleWalls3D(nextX, nextY, nextZ, radius, map);
  nextX = Math.max(40 + radius, Math.min(map.width - 40 - radius, resolvedXY.x));
  nextY = Math.max(40 + radius, Math.min(map.height - 40 - radius, resolvedXY.y));

  if (!onLadder) {
    const stepUpTol = nextGrounded ? 0.56 : nextVz <= 0 ? 0.24 : 0.14;
    const supportZ = getSupportElevationAt(nextX, nextY, nextZ, map, stepUpTol);
    if (nextZ <= supportZ + 0.04 && nextVz <= 0.15) {
      nextZ = supportZ;
      nextVz = 0;
      nextGrounded = true;
    } else if (nextGrounded && nextZ > supportZ + 0.18) {
      // Walked off a ledge/platform
      nextGrounded = false;
    } else if (nextGrounded && Math.abs(supportZ - nextZ) <= 0.56) {
      // Smooth ramp climb / descend
      nextZ = supportZ;
    }
  }

  return {
    x: nextX,
    y: nextY,
    z: nextZ,
    vz: nextVz,
    grounded: nextGrounded,
    onLadder,
  };
}

/**
 * Ray-AABB intersection returning entry t and exit t in 2D horizontal plane.
 */
export function intersectRayRect(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  rect: { x: number; y: number; w: number; h: number }
): { tMin: number; tMax: number } | null {
  const invDx = dx === 0 ? 1e9 : 1 / dx;
  const invDy = dy === 0 ? 1e9 : 1 / dy;

  const t1 = (rect.x - ox) * invDx;
  const t2 = (rect.x + rect.w - ox) * invDx;
  const t3 = (rect.y - oy) * invDy;
  const t4 = (rect.y + rect.h - oy) * invDy;

  const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4));
  const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));

  if (tmax < 0 || tmin > tmax) return null;
  return { tMin: Math.max(0, tmin), tMax: tmax };
}

function segmentIntersectsBox3D(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dzPerSim: number,
  maxDist: number,
  rect: { x: number; y: number; w: number; h: number },
  minElev: number,
  maxElev: number
): number | null {
  const hit2d = intersectRayRect(ox, oy, dx, dy, rect);
  if (!hit2d || hit2d.tMin > maxDist) return null;

  const t0 = Math.max(0, hit2d.tMin);
  const t1 = Math.min(maxDist, hit2d.tMax);
  if (t1 < t0) return null;

  if (Math.abs(dzPerSim) < 1e-8) {
    return oz >= minElev && oz <= maxElev ? t0 : null;
  }

  const tz1 = (minElev - oz) / dzPerSim;
  const tz2 = (maxElev - oz) / dzPerSim;
  const tzMin = Math.min(tz1, tz2);
  const tzMax = Math.max(tz1, tz2);

  const enterT = Math.max(t0, tzMin);
  const exitT = Math.min(t1, tzMax);
  if (enterT <= exitT) {
    return enterT;
  }
  return null;
}

/**
 * 3D segment line-of-sight test against wall vertical bounds, platform slabs/railings, and 3D smoke clouds.
 */
export function hasLineOfSight3D(
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
  map: TacticalMap,
  smokes: SmokeCloud[],
  ignoreSmoke = false
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1) {
    // Purely vertical sight check across platform slabs
    const lo = Math.min(z1, z2);
    const hi = Math.max(z1, z2);
    for (let i = 0; i < map.platforms.length; i++) {
      const p = map.platforms[i];
      if (x1 >= p.x && x1 <= p.x + p.w && y1 >= p.y && y1 <= p.y + p.h) {
        const slabMin = p.elevation - p.thickness;
        if (hi > slabMin && lo < p.elevation) return false;
      }
    }
    return true;
  }

  const nx = dx / len;
  const ny = dy / len;
  const dzPerSim = (z2 - z1) / len;
  const maxDist = Math.max(0, len - 2);

  for (let i = 0; i < map.walls.length; i++) {
    const w = map.walls[i];
    const [wMin, wMax] = getWallVerticalBounds(w);
    const t = segmentIntersectsBox3D(x1, y1, z1, nx, ny, dzPerSim, maxDist, w, wMin, wMax);
    if (t !== null && t < maxDist) {
      return false;
    }
  }

  for (let i = 0; i < map.platforms.length; i++) {
    const p = map.platforms[i];
    const slabMin = p.elevation - p.thickness;
    const tSlab = segmentIntersectsBox3D(
      x1,
      y1,
      z1,
      nx,
      ny,
      dzPerSim,
      maxDist,
      p,
      slabMin,
      p.elevation
    );
    if (tSlab !== null && tSlab < maxDist) {
      return false;
    }
    const pillars = getPlatformPillars(p, map.platforms);
    for (let c = 0; c < pillars.length; c++) {
      const col = pillars[c];
      const tCol = segmentIntersectsBox3D(
        x1,
        y1,
        z1,
        nx,
        ny,
        dzPerSim,
        maxDist,
        col,
        col.minElev ?? 0,
        col.maxElev ?? slabMin
      );
      if (tCol !== null && tCol < maxDist) {
        return false;
      }
    }
  }

  for (let i = 0; i < map.ramps.length; i++) {
    const ramp = map.ramps[i];
    const broad = intersectRayRect(x1, y1, nx, ny, ramp);
    if (!broad || broad.tMin > maxDist) continue;
    const steps = getRampStepBoxes(ramp);
    for (let s = 0; s < steps.length; s++) {
      const step = steps[s];
      const tStep = segmentIntersectsBox3D(
        x1,
        y1,
        z1,
        nx,
        ny,
        dzPerSim,
        maxDist,
        step,
        step.minElev ?? ramp.minElev,
        step.maxElev ?? ramp.maxElev
      );
      if (tStep !== null && tStep < maxDist) {
        return false;
      }
    }
  }

  if (!ignoreSmoke) {
    for (let i = 0; i < smokes.length; i++) {
      const s = smokes[i];
      if (s.life <= 0) continue;
      const t = Math.max(0, Math.min(1, ((s.x - x1) * dx + (s.y - y1) * dy) / (len * len)));
      const px = x1 + t * dx;
      const py = y1 + t * dy;
      const pz = z1 + t * (z2 - z1);
      const smokeBase = s.z ?? 0;
      if (
        pz >= smokeBase - 0.4 &&
        pz <= smokeBase + 2.35 &&
        Math.hypot(px - s.x, py - s.y) < s.radius * 0.85
      ) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Casts a 3D ray against map walls, platform floor slabs, railings, and ground plane (z = 0).
 */
export function intersectRayMap3D(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dzPerSim: number,
  maxDist: number,
  map: TacticalMap
): RayHit3D | null {
  let bestT = maxDist;
  let bestHit: RayHit3D | null = null;

  // Ground plane intersection (if aiming downward)
  if (dzPerSim < -1e-6 && oz > 0.01) {
    const tGround = -oz / dzPerSim;
    if (tGround > 0 && tGround < bestT) {
      bestT = tGround;
      bestHit = {
        x: ox + dx * tGround,
        y: oy + dy * tGround,
        z: 0,
        dist2D: tGround,
        material: 'concrete',
        penetrable: false,
        wall: null,
      };
    }
  }

  for (let i = 0; i < map.walls.length; i++) {
    const w = map.walls[i];
    const [wMin, wMax] = getWallVerticalBounds(w);
    const t = segmentIntersectsBox3D(ox, oy, oz, dx, dy, dzPerSim, bestT, w, wMin, wMax);
    if (t !== null && t > 0 && t < bestT) {
      bestT = t;
      bestHit = {
        x: ox + dx * t,
        y: oy + dy * t,
        z: oz + dzPerSim * t,
        dist2D: t,
        material: w.material,
        penetrable: w.penetrable,
        wall: w,
      };
    }
  }

  for (let i = 0; i < map.platforms.length; i++) {
    const p = map.platforms[i];
    const slabMin = p.elevation - p.thickness;
    const tSlab = segmentIntersectsBox3D(
      ox,
      oy,
      oz,
      dx,
      dy,
      dzPerSim,
      bestT,
      p,
      slabMin,
      p.elevation
    );
    if (tSlab !== null && tSlab > 0 && tSlab < bestT) {
      bestT = tSlab;
      bestHit = {
        x: ox + dx * tSlab,
        y: oy + dy * tSlab,
        z: oz + dzPerSim * tSlab,
        dist2D: tSlab,
        material: p.material,
        penetrable: false,
        wall: null,
      };
    }

    const railings = getPlatformRailings(p);
    for (let r = 0; r < railings.length; r++) {
      const rail = railings[r];
      const rMin = rail.minElev ?? p.elevation;
      const rMax = rail.maxElev ?? p.elevation + 1.02;
      const tRail = segmentIntersectsBox3D(
        ox,
        oy,
        oz,
        dx,
        dy,
        dzPerSim,
        bestT,
        rail,
        rMin,
        rMax
      );
      if (tRail !== null && tRail > 0 && tRail < bestT) {
        bestT = tRail;
        bestHit = {
          x: ox + dx * tRail,
          y: oy + dy * tRail,
          z: oz + dzPerSim * tRail,
          dist2D: tRail,
          material: 'metal',
          penetrable: false,
          wall: null,
        };
      }
    }
  }

  return bestHit;
}

export interface SurfaceHit3D {
  x: number;
  y: number;
  z: number;
  dist: number;
  nx: number;
  ny: number;
  nz: number;
  material: 'concrete' | 'wood' | 'metal';
  boxBounds?: {
    x: number;
    y: number;
    w: number;
    h: number;
    minElev: number;
    maxElev: number;
  };
}

function intersectRayBoxWithNormal(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dzPerSim: number,
  maxDist: number,
  rect: { x: number; y: number; w: number; h: number },
  minElev: number,
  maxElev: number
): { t: number; nx: number; ny: number; nz: number } | null {
  const invDx = Math.abs(dx) < 1e-8 ? 1e9 : 1 / dx;
  const invDy = Math.abs(dy) < 1e-8 ? 1e9 : 1 / dy;
  const invDz = Math.abs(dzPerSim) < 1e-8 ? 1e9 : 1 / dzPerSim;

  const tx1 = (rect.x - ox) * invDx;
  const tx2 = (rect.x + rect.w - ox) * invDx;
  const txMin = Math.min(tx1, tx2);
  const txMax = Math.max(tx1, tx2);

  const ty1 = (rect.y - oy) * invDy;
  const ty2 = (rect.y + rect.h - oy) * invDy;
  const tyMin = Math.min(ty1, ty2);
  const tyMax = Math.max(ty1, ty2);

  const tz1 = (minElev - oz) * invDz;
  const tz2 = (maxElev - oz) * invDz;
  const tzMin = Math.min(tz1, tz2);
  const tzMax = Math.max(tz1, tz2);

  const enterT = Math.max(txMin, tyMin, tzMin);
  const exitT = Math.min(txMax, tyMax, tzMax);

  if (exitT < 0 || enterT > exitT || enterT < 0.25 || enterT > maxDist) {
    return null;
  }

  if (enterT === txMin) {
    return { t: enterT, nx: dx >= 0 ? -1 : 1, ny: 0, nz: 0 };
  }
  if (enterT === tyMin) {
    return { t: enterT, nx: 0, ny: dy >= 0 ? -1 : 1, nz: 0 };
  }
  return { t: enterT, nx: 0, ny: 0, nz: dzPerSim >= 0 ? -1 : 1 };
}

/**
 * Casts a 3D ray against ground, walls, wood crates, metal containers, and platform slabs,
 * returning the hit point, outward surface normal, and surface bounds for flush blood decals.
 */
export function intersectRaySurfaceWithNormal3D(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dzPerSim: number,
  maxDist: number,
  map: TacticalMap
): SurfaceHit3D | null {
  let bestT = maxDist;
  let bestHit: SurfaceHit3D | null = null;

  if (dzPerSim < -1e-6 && oz > 0.01) {
    const tGround = -oz / dzPerSim;
    if (tGround > 0.25 && tGround < bestT) {
      bestT = tGround;
      bestHit = {
        x: ox + dx * tGround,
        y: oy + dy * tGround,
        z: 0,
        dist: tGround,
        nx: 0,
        ny: 0,
        nz: 1,
        material: 'concrete',
      };
    }
  }

  for (let i = 0; i < map.walls.length; i++) {
    const w = map.walls[i];
    const [wMin, wMax] = getWallVerticalBounds(w);
    const hit = intersectRayBoxWithNormal(
      ox,
      oy,
      oz,
      dx,
      dy,
      dzPerSim,
      bestT,
      w,
      wMin,
      wMax
    );
    if (hit && hit.t < bestT) {
      bestT = hit.t;
      bestHit = {
        x: ox + dx * hit.t,
        y: oy + dy * hit.t,
        z: oz + dzPerSim * hit.t,
        dist: hit.t,
        nx: hit.nx,
        ny: hit.ny,
        nz: hit.nz,
        material: w.material,
        boxBounds: {
          x: w.x,
          y: w.y,
          w: w.w,
          h: w.h,
          minElev: wMin,
          maxElev: wMax,
        },
      };
    }
  }

  for (let i = 0; i < map.platforms.length; i++) {
    const p = map.platforms[i];
    const slabMin = p.elevation - p.thickness;
    const hit = intersectRayBoxWithNormal(
      ox,
      oy,
      oz,
      dx,
      dy,
      dzPerSim,
      bestT,
      p,
      slabMin,
      p.elevation
    );
    if (hit && hit.t < bestT) {
      bestT = hit.t;
      bestHit = {
        x: ox + dx * hit.t,
        y: oy + dy * hit.t,
        z: oz + dzPerSim * hit.t,
        dist: hit.t,
        nx: hit.nx,
        ny: hit.ny,
        nz: hit.nz,
        material: p.material,
        boxBounds: {
          x: p.x,
          y: p.y,
          w: p.w,
          h: p.h,
          minElev: slabMin,
          maxElev: p.elevation,
        },
      };
    }
    const pillars = getPlatformPillars(p, map.platforms);
    for (let c = 0; c < pillars.length; c++) {
      const col = pillars[c];
      const cMin = col.minElev ?? 0;
      const cMax = col.maxElev ?? slabMin;
      const cHit = intersectRayBoxWithNormal(
        ox,
        oy,
        oz,
        dx,
        dy,
        dzPerSim,
        bestT,
        col,
        cMin,
        cMax
      );
      if (cHit && cHit.t < bestT) {
        bestT = cHit.t;
        bestHit = {
          x: ox + dx * cHit.t,
          y: oy + dy * cHit.t,
          z: oz + dzPerSim * cHit.t,
          dist: cHit.t,
          nx: cHit.nx,
          ny: cHit.ny,
          nz: cHit.nz,
          material: col.material,
          boxBounds: {
            x: col.x,
            y: col.y,
            w: col.w,
            h: col.h,
            minElev: cMin,
            maxElev: cMax,
          },
        };
      }
    }
  }

  for (let i = 0; i < map.ramps.length; i++) {
    const ramp = map.ramps[i];
    const broad = intersectRayRect(ox, oy, dx, dy, ramp);
    if (!broad || broad.tMin > bestT) continue;
    const steps = getRampStepBoxes(ramp);
    for (let s = 0; s < steps.length; s++) {
      const step = steps[s];
      const sMin = step.minElev ?? ramp.minElev;
      const sMax = step.maxElev ?? ramp.maxElev;
      const hit = intersectRayBoxWithNormal(
        ox,
        oy,
        oz,
        dx,
        dy,
        dzPerSim,
        bestT,
        step,
        sMin,
        sMax
      );
      if (hit && hit.t < bestT) {
        bestT = hit.t;
        bestHit = {
          x: ox + dx * hit.t,
          y: oy + dy * hit.t,
          z: oz + dzPerSim * hit.t,
          dist: hit.t,
          nx: hit.nx,
          ny: hit.ny,
          nz: hit.nz,
          material: step.material,
          boxBounds: {
            x: step.x,
            y: step.y,
            w: step.w,
            h: step.h,
            minElev: sMin,
            maxElev: sMax,
          },
        };
      }
    }
  }

  return bestHit;
}

export interface BulletEnvHit3D {
  stopDist: number;
  stopX: number;
  stopY: number;
  stopZ: number;
  hitWall: WallRect | null;
  hitMat: 'concrete' | 'wood' | 'metal' | null;
  wallbang: boolean;
  damageMult: number;
  wallbangPoint: { x: number; y: number; z: number; material: WallRect['material'] } | null;
}

/**
 * Shared 3D bullet raycast against ground (z=0), platform slabs, railings,
 * vertical wall bounds, and single-layer wood crate wallbang penetration.
 */
export function castBulletEnvironment3D(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dzPerSim: number,
  maxDist: number,
  penetrationPower: number,
  map: TacticalMap
): BulletEnvHit3D {
  let stopDist = maxDist;
  let hitWall: WallRect | null = null;
  let hitMat: 'concrete' | 'wood' | 'metal' | null = null;

  if (dzPerSim < -1e-6 && oz > 0.01) {
    const tGround = -oz / dzPerSim;
    if (tGround > 0 && tGround < stopDist) {
      stopDist = tGround;
      hitMat = 'concrete';
    }
  }

  for (let i = 0; i < map.platforms.length; i++) {
    const p = map.platforms[i];
    const slabMin = p.elevation - p.thickness;
    const tSlab = segmentIntersectsBox3D(
      ox,
      oy,
      oz,
      dx,
      dy,
      dzPerSim,
      stopDist,
      p,
      slabMin,
      p.elevation
    );
    if (tSlab !== null && tSlab > 0 && tSlab < stopDist) {
      stopDist = tSlab;
      hitWall = null;
      hitMat = p.material;
    }

    const railings = getPlatformRailings(p);
    for (let r = 0; r < railings.length; r++) {
      const rail = railings[r];
      const rMin = rail.minElev ?? p.elevation;
      const rMax = rail.maxElev ?? p.elevation + 1.02;
      const tRail = segmentIntersectsBox3D(
        ox,
        oy,
        oz,
        dx,
        dy,
        dzPerSim,
        stopDist,
        rail,
        rMin,
        rMax
      );
      if (tRail !== null && tRail > 0 && tRail < stopDist) {
        stopDist = tRail;
        hitWall = null;
        hitMat = 'metal';
      }
    }

    const pillars = getPlatformPillars(p, map.platforms);
    for (let c = 0; c < pillars.length; c++) {
      const col = pillars[c];
      const tCol = segmentIntersectsBox3D(
        ox,
        oy,
        oz,
        dx,
        dy,
        dzPerSim,
        stopDist,
        col,
        col.minElev ?? 0,
        col.maxElev ?? slabMin
      );
      if (tCol !== null && tCol > 0 && tCol < stopDist) {
        stopDist = tCol;
        hitWall = null;
        hitMat = col.material;
      }
    }
  }

  for (let i = 0; i < map.ramps.length; i++) {
    const ramp = map.ramps[i];
    const broad = intersectRayRect(ox, oy, dx, dy, ramp);
    if (!broad || broad.tMin > stopDist) continue;
    const steps = getRampStepBoxes(ramp);
    for (let s = 0; s < steps.length; s++) {
      const step = steps[s];
      const tStep = segmentIntersectsBox3D(
        ox,
        oy,
        oz,
        dx,
        dy,
        dzPerSim,
        stopDist,
        step,
        step.minElev ?? ramp.minElev,
        step.maxElev ?? ramp.maxElev
      );
      if (tStep !== null && tStep > 0 && tStep < stopDist) {
        stopDist = tStep;
        hitWall = null;
        hitMat = step.material;
      }
    }
  }

  const wallHits: Array<{ t: number; wall: WallRect }> = [];
  for (let i = 0; i < map.walls.length; i++) {
    const w = map.walls[i];
    const [wMin, wMax] = getWallVerticalBounds(w);
    const t = segmentIntersectsBox3D(ox, oy, oz, dx, dy, dzPerSim, stopDist, w, wMin, wMax);
    if (t !== null && t >= 0 && t < stopDist) {
      wallHits.push({ t, wall: w });
    }
  }
  wallHits.sort((a, b) => a.t - b.t);

  let wallbang = false;
  let damageMult = 1.0;
  let wallbangPoint: { x: number; y: number; z: number; material: WallRect['material'] } | null = null;

  for (let i = 0; i < wallHits.length; i++) {
    const wh = wallHits[i];
    if (wh.t >= stopDist) break;
    if (wh.wall.penetrable && penetrationPower >= 0.45 && !wallbang) {
      wallbang = true;
      damageMult *= penetrationPower * 0.65;
      wallbangPoint = {
        x: ox + dx * wh.t,
        y: oy + dy * wh.t,
        z: Math.max(0.03, oz + dzPerSim * wh.t),
        material: wh.wall.material,
      };
    } else {
      stopDist = wh.t;
      hitWall = wh.wall;
      hitMat = wh.wall.material;
      break;
    }
  }

  return {
    stopDist,
    stopX: ox + dx * stopDist,
    stopY: oy + dy * stopDist,
    stopZ: Math.max(0.03, oz + dzPerSim * stopDist),
    hitWall,
    hitMat,
    wallbang,
    damageMult,
    wallbangPoint,
  };
}


/**
 * Checks if a segment between (x1, y1) and (x2, y2) is blocked by solid walls or smoke clouds (2D ground height).
 */
export function hasLineOfSight(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  walls: WallRect[],
  smokes: SmokeCloud[],
  ignoreSmoke = false
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1) return true;
  const nx = dx / len;
  const ny = dy / len;

  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    const [wMin] = getWallVerticalBounds(w);
    if (wMin > 1.8) continue;
    const hit = intersectRayRect(x1, y1, nx, ny, w);
    if (hit && hit.tMin < len - 2) {
      return false;
    }
  }

  if (!ignoreSmoke) {
    for (let i = 0; i < smokes.length; i++) {
      const s = smokes[i];
      if (s.life <= 0) continue;
      const t = Math.max(0, Math.min(1, ((s.x - x1) * dx + (s.y - y1) * dy) / (len * len)));
      const px = x1 + t * dx;
      const py = y1 + t * dy;
      if (Math.hypot(px - s.x, py - s.y) < s.radius * 0.85) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Computes circle vs AABB collision push-out for smooth wall sliding (2D fallback).
 */
export function resolveCircleWalls(
  x: number,
  y: number,
  radius: number,
  walls: WallRect[],
  z = 0
): { x: number; y: number } {
  let rx = x;
  let ry = y;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      const [wMin, wMax] = getWallVerticalBounds(w);
      if (wMax <= z + 0.38 || wMin >= z + 1.86) continue;
      const out = pushCircleOutOfRect(rx, ry, radius, w);
      rx = out.x;
      ry = out.y;
    }
  }

  return { x: rx, y: ry };
}

/**
 * Casts a ray for a 2D visibility polygon (used for tactical fog-of-war at viewer elevation).
 */
export function castVisibilityPolygon(
  ox: number,
  oy: number,
  walls: WallRect[],
  maxDist: number,
  viewerZ = 0
): Array<{ x: number; y: number }> {
  const TWO_PI = Math.PI * 2;
  const normAngle = (a: number): number => {
    let r = a % TWO_PI;
    if (r < 0) r += TWO_PI;
    return r;
  };

  const nearbyWalls: WallRect[] = [];
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    const [wMin, wMax] = getWallVerticalBounds(w);
    if (wMax <= viewerZ + 1.55 || wMin >= viewerZ + 2.2) continue;
    if (
      w.x + w.w >= ox - maxDist &&
      w.x <= ox + maxDist &&
      w.y + w.h >= oy - maxDist &&
      w.y <= oy + maxDist
    ) {
      nearbyWalls.push(w);
    }
  }

  const rawAngles: number[] = [];
  const stepCount = 120;
  for (let i = 0; i < stepCount; i++) {
    rawAngles.push((i / stepCount) * TWO_PI);
  }

  for (let i = 0; i < nearbyWalls.length; i++) {
    const w = nearbyWalls[i];
    const corners = [
      [w.x, w.y],
      [w.x + w.w, w.y],
      [w.x + w.w, w.y + w.h],
      [w.x, w.y + w.h],
    ];
    for (let c = 0; c < 4; c++) {
      const a = Math.atan2(corners[c][1] - oy, corners[c][0] - ox);
      rawAngles.push(normAngle(a - 0.0009), normAngle(a), normAngle(a + 0.0009));
    }
  }

  rawAngles.sort((a, b) => a - b);

  const angles: number[] = [];
  for (let i = 0; i < rawAngles.length; i++) {
    if (angles.length === 0 || rawAngles[i] - angles[angles.length - 1] > 0.00005) {
      angles.push(rawAngles[i]);
    }
  }

  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < angles.length; i++) {
    const ang = angles[i];
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    let minT = maxDist;

    for (let j = 0; j < nearbyWalls.length; j++) {
      const hit = intersectRayRect(ox, oy, dx, dy, nearbyWalls[j]);
      if (hit && hit.tMin < minT) {
        minT = hit.tMin;
      }
    }
    pts.push({
      x: ox + dx * minT,
      y: oy + dy * minT,
    });
  }

  return pts;
}

/**
 * Finds shortest path between two 3D world positions using map NavWaypoints (A*).
 */
export function findWaypointPath(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  waypoints: NavWaypoint[],
  walls: WallRect[],
  map?: TacticalMap,
  sz = 0,
  tz = 0
): Array<{ x: number; y: number; z?: number }> {
  const clearDirect = map
    ? hasLineOfSight3D(sx, sy, sz + 1.1, tx, ty, tz + 1.1, map, [], true) &&
      Math.abs(tz - sz) < 0.7
    : hasLineOfSight(sx, sy, tx, ty, walls, [], true);

  if (clearDirect) {
    return [{ x: tx, y: ty, z: tz }];
  }

  const nearestWp = (px: number, py: number, pz: number): NavWaypoint | null => {
    let best: NavWaypoint | null = null;
    let bestScore = Infinity;
    for (const wp of waypoints) {
      const wz = wp.z ?? 0;
      const d = Math.hypot(wp.x - px, wp.y - py, (wz - pz) / SIM_TO_WORLD);
      const los = map
        ? hasLineOfSight3D(px, py, pz + 1.1, wp.x, wp.y, wz + 1.1, map, [], true)
        : hasLineOfSight(px, py, wp.x, wp.y, walls, [], true);
      const elevPenalty = Math.abs(wz - pz) > 0.7 ? 650 : 0;
      const score = (los ? d : d + 500) + elevPenalty;
      if (score < bestScore) {
        bestScore = score;
        best = wp;
      }
    }
    return best;
  };

  const startWp = nearestWp(sx, sy, sz);
  const endWp = nearestWp(tx, ty, tz);
  if (!startWp || !endWp) return [{ x: tx, y: ty, z: tz }];

  const open = new Set<number>([startWp.id]);
  const cameFrom = new Map<number, number>();
  const gScore = new Map<number, number>([[startWp.id, 0]]);
  const wpDist = (a: NavWaypoint, b: NavWaypoint) =>
    Math.hypot(b.x - a.x, b.y - a.y, ((b.z ?? 0) - (a.z ?? 0)) / SIM_TO_WORLD);
  const fScore = new Map<number, number>([[startWp.id, wpDist(startWp, endWp)]]);

  const wpById = new Map<number, NavWaypoint>(waypoints.map((w) => [w.id, w]));

  while (open.size > 0) {
    let currentId = -1;
    let lowestF = Infinity;
    for (const id of open) {
      const f = fScore.get(id) ?? Infinity;
      if (f < lowestF) {
        lowestF = f;
        currentId = id;
      }
    }

    if (currentId === endWp.id) {
      const path: Array<{ x: number; y: number; z?: number }> = [];
      let curr: number | undefined = currentId;
      while (curr !== undefined) {
        const w = wpById.get(curr);
        if (w) path.unshift({ x: w.x, y: w.y, z: w.z ?? 0 });
        curr = cameFrom.get(curr);
      }
      path.push({ x: tx, y: ty, z: tz });
      return path;
    }

    open.delete(currentId);
    const current = wpById.get(currentId);
    if (!current) break;

    for (const nId of current.neighbors) {
      const neighbor = wpById.get(nId);
      if (!neighbor) continue;
      const tentativeG = (gScore.get(currentId) ?? Infinity) + wpDist(current, neighbor);
      if (tentativeG < (gScore.get(nId) ?? Infinity)) {
        cameFrom.set(nId, currentId);
        gScore.set(nId, tentativeG);
        fScore.set(nId, tentativeG + wpDist(neighbor, endWp));
        open.add(nId);
      }
    }
  }

  return [{ x: tx, y: ty, z: tz }];
}
