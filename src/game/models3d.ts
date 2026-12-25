import * as THREE from 'three';
import {
  resolveInkColor,
  resolveVestColor,
  resolveWeaponFinishColor,
} from './skins';
import {
  CharacterCustomization,
  MapId,
  TacticalMap,
  Team,
  UtilityId,
  WeaponFinishId,
  WeaponId,
} from './types';
import { WEAPONS } from './weapons';
import { getPlatformRailings, getWallVerticalBounds } from './visibility';

export const SIM_TO_WORLD = 0.04;

export interface MapAtmosphere {
  skyColor: number;
  zenithColor: string;
  horizonColor: string;
  sunGlowColor: string;
  fogNear: number;
  fogFar: number;
  outerGroundColor: string;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
}

export const MAP_ATMOSPHERES: Record<MapId, MapAtmosphere> = {
  dust_yard: {
    skyColor: 0xd9cab3,
    zenithColor: '#4f79a8',
    horizonColor: '#d9cab3',
    sunGlowColor: '#fff3d6',
    fogNear: 90,
    fogFar: 235,
    outerGroundColor: '#b7a487',
    sunColor: 0xfff1d6,
    sunIntensity: 1.7,
    hemiSky: 0xdfeeff,
    hemiGround: 0x7c6a53,
  },
  mirage_court: {
    skyColor: 0xcbd7e6,
    zenithColor: '#3f6ca1',
    horizonColor: '#cbd7e6',
    sunGlowColor: '#fff7e8',
    fogNear: 90,
    fogFar: 235,
    outerGroundColor: '#a69d8e',
    sunColor: 0xfff5e4,
    sunIntensity: 1.65,
    hemiSky: 0xd8ecff,
    hemiGround: 0x706a5f,
  },
  inferno_alley: {
    skyColor: 0xd9c2ad,
    zenithColor: '#4d6f96',
    horizonColor: '#d9c2ad',
    sunGlowColor: '#ffe3bf',
    fogNear: 88,
    fogFar: 230,
    outerGroundColor: '#a89078',
    sunColor: 0xffe4c4,
    sunIntensity: 1.68,
    hemiSky: 0xffe8d6,
    hemiGround: 0x6f5a46,
  },
  nuke_silo: {
    skyColor: 0x9aa9b8,
    zenithColor: '#344b66',
    horizonColor: '#9aa9b8',
    sunGlowColor: '#e2eeff',
    fogNear: 84,
    fogFar: 220,
    outerGroundColor: '#6d7782',
    sunColor: 0xf4f8ff,
    sunIntensity: 1.52,
    hemiSky: 0xcbe0f5,
    hemiGround: 0x48505a,
  },
  haven_shrine: {
    skyColor: 0xc6d3db,
    zenithColor: '#436e96',
    horizonColor: '#c6d3db',
    sunGlowColor: '#fff4de',
    fogNear: 94,
    fogFar: 245,
    outerGroundColor: '#968f7f',
    sunColor: 0xfff2dc,
    sunIntensity: 1.62,
    hemiSky: 0xdcebf7,
    hemiGround: 0x676054,
  },
  lotus_ruins: {
    skyColor: 0x9eb8b2,
    zenithColor: '#3a6875',
    horizonColor: '#9eb8b2',
    sunGlowColor: '#eefcf4',
    fogNear: 92,
    fogFar: 240,
    outerGroundColor: '#6f826c',
    sunColor: 0xfff3d9,
    sunIntensity: 1.58,
    hemiSky: 0xd2ede7,
    hemiGround: 0x4c5d48,
  },
};

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !mesh.geometry.userData?.shared) {
      mesh.geometry.dispose();
    }
    const mat = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (Array.isArray(mat)) {
      for (const m of mat) {
        disposeMaterialTextures(m);
        m.dispose();
      }
    } else if (mat) {
      disposeMaterialTextures(mat);
      mat.dispose();
    }
  });
}

function disposeMaterialTextures(mat: THREE.Material): void {
  const std = mat as THREE.MeshStandardMaterial;
  if (std.map && !std.map.userData?.shared) std.map.dispose();
  if (std.bumpMap && !std.bumpMap.userData?.shared) std.bumpMap.dispose();
  if (std.roughnessMap && !std.roughnessMap.userData?.shared) std.roughnessMap.dispose();
}

function configureTexture(
  tex: THREE.CanvasTexture,
  anisotropy: number,
  repX = 1,
  repY = 1,
  isColor = true
): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createSkyDomeTexture(mapId: MapId): THREE.CanvasTexture {
  const atm = MAP_ATMOSPHERES[mapId];
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Multi-stop realistic Rayleigh atmospheric sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, atm.zenithColor);
  grad.addColorStop(0.28, atm.zenithColor);
  grad.addColorStop(0.47, atm.horizonColor);
  grad.addColorStop(0.515, atm.sunGlowColor);
  grad.addColorStop(0.56, atm.horizonColor);
  grad.addColorStop(1, atm.outerGroundColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizon atmospheric scattering band
  const horizonHaze = ctx.createLinearGradient(0, h * 0.36, 0, h * 0.56);
  horizonHaze.addColorStop(0, 'rgba(255,255,255,0)');
  horizonHaze.addColorStop(0.62, 'rgba(255,248,236,0.16)');
  horizonHaze.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = horizonHaze;
  ctx.fillRect(0, h * 0.36, w, h * 0.2);

  // Solar corona & crisp sun disc positioned along directional key azimuth
  const sunX = 680;
  const sunY = 176;
  const sunCorona = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 220);
  sunCorona.addColorStop(0, '#ffffff');
  sunCorona.addColorStop(0.055, atm.sunGlowColor);
  sunCorona.addColorStop(0.24, 'rgba(255,246,225,0.34)');
  sunCorona.addColorStop(0.6, 'rgba(255,242,214,0.08)');
  sunCorona.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sunCorona;
  ctx.fillRect(0, 0, w, h);

  // Layered realistic stratus & cumulus cloud decks with sunlit tops & shaded undersides
  const cloudOpacity = mapId === 'nuke_silo' ? 0.22 : mapId === 'dust_yard' ? 0.12 : 0.16;
  for (let c = 0; c < 26; c++) {
    const cx = ((c * 149 + 67) % (w - 80)) + 40;
    const cy = 96 + ((c * 37) % 124);
    const puffs = 4 + (c % 4);
    const baseSpan = 34 + (c % 5) * 14;
    for (let p = 0; p < puffs; p++) {
      const px = cx + (p - puffs * 0.5) * (baseSpan * 0.42);
      const py = cy + Math.sin(p * 1.4 + c) * 6;
      const rx = baseSpan * (0.48 + (p % 2) * 0.22);
      const ry = 8 + (p % 3) * 4.5;

      // Cool shaded cloud underside
      const underGrad = ctx.createRadialGradient(px, py + 3, 2, px, py + 3, rx);
      underGrad.addColorStop(0, `rgba(110, 128, 152, ${cloudOpacity * 0.65})`);
      underGrad.addColorStop(1, 'rgba(110, 128, 152, 0)');
      ctx.fillStyle = underGrad;
      ctx.beginPath();
      ctx.ellipse(px, py + 3, rx * 0.96, ry * 0.95, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sunlit bright cloud crown
      const topGrad = ctx.createRadialGradient(px, py - 2, 2, px, py - 2, rx);
      topGrad.addColorStop(0, `rgba(255, 252, 245, ${cloudOpacity})`);
      topGrad.addColorStop(0.55, `rgba(255, 250, 242, ${cloudOpacity * 0.5})`);
      topGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = topGrad;
      ctx.beginPath();
      ctx.ellipse(px, py - 2, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createScorchDecalTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 120);
  grad.addColorStop(0, 'rgba(12, 13, 16, 0.92)');
  grad.addColorStop(0.32, 'rgba(24, 24, 28, 0.72)');
  grad.addColorStop(0.68, 'rgba(38, 36, 34, 0.28)');
  grad.addColorStop(1, 'rgba(38, 36, 34, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Radial blast soot rays
  ctx.strokeStyle = 'rgba(15, 15, 18, 0.42)';
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + Math.sin(i * 3.1) * 0.12;
    const len = 62 + (i % 5) * 14;
    ctx.lineWidth = 2 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 14, 128 + Math.sin(a) * 14);
    ctx.lineTo(128 + Math.cos(a) * len, 128 + Math.sin(a) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createSoftParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.42, 'rgba(255,255,255,0.65)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createBloodSplatterTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const cx = 128;
  const cy = 128;

  // Soft outer wet halo
  const halo = ctx.createRadialGradient(cx, cy, 12, cx, cy, 108);
  halo.addColorStop(0, 'rgba(95, 10, 10, 0.96)');
  halo.addColorStop(0.55, 'rgba(145, 18, 18, 0.85)');
  halo.addColorStop(0.85, 'rgba(175, 24, 24, 0.32)');
  halo.addColorStop(1, 'rgba(175, 24, 24, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    const lobe = 62 + Math.sin(i * 3.1) * 18 + Math.cos(i * 5.7) * 14;
    const px = cx + Math.cos(ang) * lobe;
    const py = cy + Math.sin(ang) * lobe;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Jagged spray tendrils + satellite droplets
  for (let i = 0; i < 26; i++) {
    const ang = i * 2.39996;
    const dist = 36 + (i % 7) * 11;
    const r = 4 + (i % 5) * 3.2;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(120, 14, 14, 0.92)' : 'rgba(165, 20, 20, 0.86)';
    ctx.beginPath();
    ctx.ellipse(
      cx + Math.cos(ang) * dist,
      cy + Math.sin(ang) * dist,
      r * 1.45,
      r * 0.78,
      ang,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // Deep arterial core
  ctx.fillStyle = 'rgba(68, 6, 8, 0.95)';
  ctx.beginPath();
  ctx.ellipse(cx - 4, cy + 2, 26, 20, 0.4, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createBloodWallDripTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Upper impact splash centered around (128, 86)
  const cx = 128;
  const cy = 84;
  ctx.fillStyle = 'rgba(115, 14, 16, 0.95)';
  ctx.beginPath();
  for (let i = 0; i < 22; i++) {
    const ang = (i / 22) * Math.PI * 2;
    const rad = 36 + Math.sin(i * 4.2) * 14 + Math.cos(i * 2.7) * 10;
    const px = cx + Math.cos(ang) * rad * 1.15;
    const py = cy + Math.sin(ang) * rad * 0.85;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Radial spray droplets above & around impact
  for (let i = 0; i < 20; i++) {
    const ang = i * 2.39996;
    const d = 32 + (i % 6) * 10;
    const r = 2.5 + (i % 4) * 2.2;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(145, 18, 18, 0.88)' : 'rgba(90, 10, 12, 0.92)';
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(ang) * d, cy + Math.sin(ang) * d * 0.8, r * 1.4, r * 0.75, ang, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gravity drip trails running downward (-Y in 3D plane corresponds to +Y on canvas)
  const drips: Array<[number, number, number, number]> = [
    [94, 86, 8, 134],
    [112, 92, 11, 152],
    [129, 88, 13, 160],
    [147, 94, 9, 138],
    [164, 84, 7, 112],
  ];
  for (const [dx, sy, w, len] of drips) {
    const dripGrad = ctx.createLinearGradient(dx, sy, dx, sy + len);
    dripGrad.addColorStop(0, 'rgba(85, 9, 11, 0.96)');
    dripGrad.addColorStop(0.6, 'rgba(128, 14, 16, 0.9)');
    dripGrad.addColorStop(1, 'rgba(155, 22, 22, 0.78)');
    ctx.fillStyle = dripGrad;
    ctx.beginPath();
    ctx.roundRect(dx - w * 0.5, sy, w, len, w * 0.5);
    ctx.fill();
    // Rounded drop bulb at bottom tip
    ctx.beginPath();
    ctx.arc(dx, sy + len - w * 0.25, w * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dark coagulated center
  ctx.fillStyle = 'rgba(58, 5, 7, 0.96)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 20, 16, 0.2, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createBloodStreakTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 128);

  const grad = ctx.createLinearGradient(16, 64, 240, 64);
  grad.addColorStop(0, 'rgba(90, 10, 12, 0.92)');
  grad.addColorStop(0.45, 'rgba(130, 16, 18, 0.86)');
  grad.addColorStop(0.85, 'rgba(150, 20, 20, 0.42)');
  grad.addColorStop(1, 'rgba(150, 20, 20, 0)');
  ctx.fillStyle = grad;

  for (let s = 0; s < 5; s++) {
    const sy = 36 + s * 13;
    const sh = 7 + (s % 2) * 5;
    ctx.beginPath();
    ctx.ellipse(122 + (s % 3) * 14, sy, 86 - s * 8, sh, (s - 2) * 0.04, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createBloodPoolTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 118);
  grad.addColorStop(0, 'rgba(54, 4, 7, 0.97)');
  grad.addColorStop(0.62, 'rgba(105, 10, 12, 0.93)');
  grad.addColorStop(0.92, 'rgba(138, 16, 18, 0.78)');
  grad.addColorStop(1, 'rgba(138, 16, 18, 0)');
  ctx.fillStyle = grad;

  ctx.beginPath();
  for (let i = 0; i < 32; i++) {
    const ang = (i / 32) * Math.PI * 2;
    const rad = 88 + Math.sin(i * 3.0) * 14 + Math.cos(i * 5.0) * 9;
    const px = 128 + Math.cos(ang) * rad;
    const py = 128 + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createFloorTexturePair(
  baseHex: string,
  accentHex: string,
  anisotropy: number,
  repX: number,
  repY: number,
  mapId?: MapId
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 512;
  const cColor = document.createElement('canvas');
  cColor.width = size;
  cColor.height = size;
  const ctx = cColor.getContext('2d')!;

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const bCtx = cBump.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const rCtx = cRough.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#848484';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = mapId === 'nuke_silo' ? '#cccccc' : '#e0e0e0';
  rCtx.fillRect(0, 0, size, size);

  // Soft organic weathering patches (wind-blown dust, worn paths, damp concrete patches)
  for (let p = 0; p < 22; p++) {
    const px = (p * 173 + 41) % size;
    const py = (p * 229 + 83) % size;
    const pr = 42 + (p % 5) * 26;
    const dark = p % 2 === 0;
    const g = ctx.createRadialGradient(px, py, 4, px, py, pr);
    g.addColorStop(0, dark ? 'rgba(0,0,0,0.085)' : 'rgba(255,250,240,0.065)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);

    // Subtle glossy/scuffed variation in roughnessMap for realistic grazing sun sheen
    const rg = rCtx.createRadialGradient(px, py, 4, px, py, pr);
    rg.addColorStop(0, dark ? 'rgba(135,135,135,0.45)' : 'rgba(245,245,245,0.38)');
    rg.addColorStop(1, 'rgba(200,200,200,0)');
    rCtx.fillStyle = rg;
    rCtx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }

  // Multi-scale mineral aggregate, pebbles & grit
  for (let i = 0; i < 3400; i++) {
    const x = (i * 97 + ((i >> 4) * 31)) % size;
    const y = (i * 193 + ((i >> 3) * 19)) % size;
    const s = (i % 4) + 1;
    const dark = i % 3 !== 0;
    ctx.fillStyle = dark ? 'rgba(0,0,0,0.055)' : 'rgba(255,255,255,0.045)';
    ctx.fillRect(x, y, s, s);
    bCtx.fillStyle = dark ? 'rgba(48,48,48,0.22)' : 'rgba(225,225,225,0.18)';
    bCtx.fillRect(x, y, s, s);
  }

  // Paved flagstone / cobblestone / concrete slab seams tailored to map aesthetic
  const tile = mapId === 'inferno_alley' ? 64 : 128;
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2.5;
  bCtx.strokeStyle = '#2e2e2e';
  bCtx.lineWidth = 3.5;
  rCtx.strokeStyle = '#f2f2f2';
  rCtx.lineWidth = 3;

  for (let y = 0; y < size; y += tile) {
    const rowShift = (y / tile) % 2 === 1 ? tile * 0.5 : 0;
    for (let x = -tile; x < size + tile; x += tile) {
      const rx = x + rowShift;
      const hash = Math.abs(Math.imul(x + 17, 73856093) ^ Math.imul(y + 29, 19349663));
      ctx.globalAlpha = 0.03 + (hash % 4) * 0.015;
      ctx.fillStyle = hash % 2 === 0 ? '#000000' : '#ffffff';
      ctx.fillRect(rx + 2, y + 2, tile - 4, tile - 4);

      ctx.globalAlpha = 0.28;
      ctx.strokeRect(rx + 1, y + 1, tile - 2, tile - 2);
      bCtx.strokeRect(rx + 1, y + 1, tile - 2, tile - 2);
      rCtx.strokeRect(rx + 1, y + 1, tile - 2, tile - 2);
    }
  }
  ctx.globalAlpha = 1;

  // Fine hairline concrete/stone cracks
  ctx.strokeStyle = 'rgba(18, 16, 14, 0.26)';
  ctx.lineWidth = 1.4;
  bCtx.strokeStyle = '#262626';
  bCtx.lineWidth = 1.6;
  for (let c = 0; c < 7; c++) {
    let cx = (c * 83 + 29) % size;
    let cy = (c * 137 + 53) % size;
    ctx.beginPath();
    bCtx.beginPath();
    ctx.moveTo(cx, cy);
    bCtx.moveTo(cx, cy);
    for (let seg = 0; seg < 6; seg++) {
      cx += Math.cos(c * 1.9 + seg * 0.85) * 18;
      cy += Math.sin(c * 1.3 + seg * 1.15) * 16;
      ctx.lineTo(cx, cy);
      bCtx.lineTo(cx, cy);
    }
    ctx.stroke();
    bCtx.stroke();
  }

  // Industrial safety lane striping on Nuke Silo
  if (mapId === 'nuke_silo') {
    ctx.fillStyle = 'rgba(234, 179, 8, 0.16)';
    ctx.fillRect(0, 0, size, 10);
    rCtx.fillStyle = '#9c9c9c';
    rCtx.fillRect(0, 0, size, 10);
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(cColor), anisotropy, repX, repY, true),
    bump: configureTexture(new THREE.CanvasTexture(cBump), anisotropy, repX, repY, false),
    roughnessMap: configureTexture(new THREE.CanvasTexture(cRough), anisotropy, repX, repY, false),
  };
}

function createConcreteWallTexturePair(
  anisotropy: number
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 512;
  const cColor = document.createElement('canvas');
  cColor.width = size;
  cColor.height = size;
  const ctx = cColor.getContext('2d')!;

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const bCtx = cBump.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const rCtx = cRough.getContext('2d')!;

  ctx.fillStyle = '#6c737d';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#848484';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dedede';
  rCtx.fillRect(0, 0, size, size);

  // Mottled stucco/plaster tonal variation
  for (let p = 0; p < 28; p++) {
    const px = (p * 139 + 17) % size;
    const py = (p * 197 + 43) % size;
    const pr = 36 + (p % 4) * 24;
    const g = ctx.createRadialGradient(px, py, 2, px, py, pr);
    g.addColorStop(0, p % 2 === 0 ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);

    const rg = rCtx.createRadialGradient(px, py, 2, px, py, pr);
    rg.addColorStop(0, p % 2 === 0 ? 'rgba(170,170,170,0.4)' : 'rgba(245,245,245,0.4)');
    rg.addColorStop(1, 'rgba(220,220,220,0)');
    rCtx.fillStyle = rg;
    rCtx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }

  // Vertical weathering: parapet rainwater drip streaks + rising ground dampness/dust
  const grime = ctx.createLinearGradient(0, 0, 0, size);
  grime.addColorStop(0, 'rgba(15, 18, 24, 0.14)');
  grime.addColorStop(0.18, 'rgba(255,255,255,0.05)');
  grime.addColorStop(0.72, 'rgba(0,0,0,0)');
  grime.addColorStop(1, 'rgba(14, 12, 10, 0.28)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, 0, size, size);

  for (let s = 0; s < 16; s++) {
    const sx = (s * 43 + 11) % size;
    const sw = 4 + (s % 4) * 3;
    const sh = 55 + (s % 5) * 32;
    const sg = ctx.createLinearGradient(sx, 0, sx, sh);
    sg.addColorStop(0, 'rgba(18, 18, 20, 0.2)');
    sg.addColorStop(1, 'rgba(18, 18, 20, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx, 0, sw, sh);
  }

  // Formwork seams & tie-rod dimples
  for (let y = 0; y < size; y += 128) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fillRect(0, y, size, 3.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, y + 3.5, size, 2.5);
    bCtx.fillStyle = '#363636';
    bCtx.fillRect(0, y, size, 4);

    for (let x = 64; x < size; x += 128) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.arc(x, y + 64, 4.5, 0, Math.PI * 2);
      ctx.fill();
      bCtx.fillStyle = '#282828';
      bCtx.beginPath();
      bCtx.arc(x, y + 64, 4.5, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  // Masonry micro-pitting & plaster texture
  for (let i = 0; i < 2400; i++) {
    const x = (i * 89 + ((i >> 3) * 17)) % size;
    const y = (i * 167 + ((i >> 4) * 23)) % size;
    const d = i % 2 === 0;
    ctx.fillStyle = d ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, y, 2.5, 2.5);
    bCtx.fillStyle = d ? 'rgba(35,35,35,0.22)' : 'rgba(228,228,228,0.16)';
    bCtx.fillRect(x, y, 2.5, 2.5);
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(cColor), anisotropy, 1, 1, true),
    bump: configureTexture(new THREE.CanvasTexture(cBump), anisotropy, 1, 1, false),
    roughnessMap: configureTexture(new THREE.CanvasTexture(cRough), anisotropy, 1, 1, false),
  };
}

function createWoodCrateTexturePair(
  anisotropy: number
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 512;
  const cColor = document.createElement('canvas');
  cColor.width = size;
  cColor.height = size;
  const ctx = cColor.getContext('2d')!;

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const bCtx = cBump.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const rCtx = cRough.getContext('2d')!;

  ctx.fillStyle = '#966d44';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 64) {
    ctx.fillStyle = y % 128 === 0 ? '#a3784d' : '#8c643c';
    ctx.fillRect(0, y, size, 60);
    // Fine organic wood grain fibers
    for (let g = 0; g < 9; g++) {
      ctx.fillStyle = g % 2 === 0 ? 'rgba(54, 32, 14, 0.16)' : 'rgba(220, 178, 128, 0.08)';
      ctx.fillRect(0, y + 4 + g * 6, size, 2);
      bCtx.fillStyle = g % 2 === 0 ? '#6e6e6e' : '#9c9c9c';
      bCtx.fillRect(0, y + 4 + g * 6, size, 1.5);
    }
    ctx.fillStyle = '#432b16';
    ctx.fillRect(0, y + 60, size, 4);

    bCtx.fillStyle = '#262626';
    bCtx.fillRect(0, y + 60, size, 4);
  }

  // Outer timber frame & diagonal brace
  ctx.strokeStyle = '#684729';
  ctx.lineWidth = 42;
  ctx.strokeRect(21, 21, size - 42, size - 42);
  bCtx.strokeStyle = '#b4b4b4';
  bCtx.lineWidth = 42;
  bCtx.strokeRect(21, 21, size - 42, size - 42);

  ctx.beginPath();
  ctx.moveTo(28, 28);
  ctx.lineTo(size - 28, size - 28);
  ctx.lineWidth = 34;
  ctx.stroke();

  // Corner steel brackets & rivets (smooth metal roughness contrast)
  const corners = [
    [6, 6],
    [size - 44, 6],
    [6, size - 44],
    [size - 44, size - 44],
  ];
  for (const [bx, by] of corners) {
    ctx.fillStyle = '#2d3748';
    ctx.fillRect(bx, by, 38, 38);
    bCtx.fillStyle = '#d8d8d8';
    bCtx.fillRect(bx, by, 38, 38);
    rCtx.fillStyle = '#666666';
    rCtx.fillRect(bx, by, 38, 38);
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(bx + 10, by + 10, 3, 0, Math.PI * 2);
    ctx.arc(bx + 28, by + 28, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Weathered tactical crate stencil
  ctx.fillStyle = 'rgba(24, 21, 18, 0.46)';
  ctx.font = '800 30px monospace';
  ctx.fillText('ORD-04 // NATO', 64, 92);

  return {
    map: configureTexture(new THREE.CanvasTexture(cColor), anisotropy, 1, 1, true),
    bump: configureTexture(new THREE.CanvasTexture(cBump), anisotropy, 1, 1, false),
    roughnessMap: configureTexture(new THREE.CanvasTexture(cRough), anisotropy, 1, 1, false),
  };
}

function createMetalContainerTexturePair(
  anisotropy: number
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 512;
  const cColor = document.createElement('canvas');
  cColor.width = size;
  cColor.height = size;
  const ctx = cColor.getContext('2d')!;

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const bCtx = cBump.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const rCtx = cRough.getContext('2d')!;

  ctx.fillStyle = '#526071';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#707070';
  rCtx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 32) {
    ctx.fillStyle = '#3b4757';
    ctx.fillRect(x, 0, 14, size);
    ctx.fillStyle = '#6b7c91';
    ctx.fillRect(x + 14, 0, 6, size);

    bCtx.fillStyle = '#383838';
    bCtx.fillRect(x, 0, 14, size);
    bCtx.fillStyle = '#e0e0e0';
    bCtx.fillRect(x + 14, 0, 10, size);

    rCtx.fillStyle = '#8e8e8e';
    rCtx.fillRect(x, 0, 14, size);
  }

  // Subtle chipped paint / weathered edge oxidation
  for (let s = 0; s < 160; s++) {
    const sx = (s * 73) % size;
    const sy = (s * 131) % size;
    ctx.fillStyle = s % 3 === 0 ? 'rgba(120, 62, 34, 0.22)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(sx, sy, 6 + (s % 4) * 3, 2);
    rCtx.fillStyle = '#c8c8c8';
    rCtx.fillRect(sx, sy, 6 + (s % 4) * 3, 2);
  }

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, size - 18, size - 18);
  bCtx.strokeStyle = '#ececec';
  bCtx.lineWidth = 18;
  bCtx.strokeRect(9, 9, size - 18, size - 18);

  return {
    map: configureTexture(new THREE.CanvasTexture(cColor), anisotropy, 1, 1, true),
    bump: configureTexture(new THREE.CanvasTexture(cBump), anisotropy, 1, 1, false),
    roughnessMap: configureTexture(new THREE.CanvasTexture(cRough), anisotropy, 1, 1, false),
  };
}

function createGroundAoTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(10, 12, 16, 0.42)');
  grad.addColorStop(0.35, 'rgba(10, 12, 16, 0.18)');
  grad.addColorStop(1, 'rgba(10, 12, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(8, 10, 14, 0.56)');
  grad.addColorStop(0.55, 'rgba(8, 10, 14, 0.25)');
  grad.addColorStop(1, 'rgba(8, 10, 14, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSitePadTexture(siteId: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Subtle weathered chalk/paint fill
  ctx.fillStyle = 'rgba(205, 42, 42, 0.08)';
  ctx.fillRect(14, 14, 484, 484);

  ctx.strokeStyle = 'rgba(220, 48, 48, 0.65)';
  ctx.lineWidth = 10;
  ctx.setLineDash([28, 18]);
  ctx.strokeRect(18, 18, 476, 476);
  ctx.setLineDash([]);

  // Corner hazard ticks
  ctx.fillStyle = 'rgba(234, 168, 28, 0.68)';
  const corners = [
    [12, 12],
    [468, 12],
    [12, 468],
    [468, 468],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillRect(cx, cy, 32, 32);
  }

  ctx.fillStyle = 'rgba(205, 38, 38, 0.42)';
  ctx.font = '900 220px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(siteId, 256, 266);

  // Wear scuffs across painted site decal for weathered Source-2 spray-paint look
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.12 + (i % 4) * 0.08})`;
    ctx.fillRect((i * 89) % 490, (i * 137) % 490, 14 + (i % 5) * 6, 4 + (i % 3) * 3);
  }
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSpawnRingTexture(color: string, label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 128, 112, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.25;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(128, 128, 104, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = color;
  ctx.font = '800 54px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 130);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function scaleBoxUVs(
  geo: THREE.BoxGeometry,
  ww: number,
  wh: number,
  wd: number,
  tileSize = 4.2
): THREE.BoxGeometry {
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  // BoxGeometry face vertex order: +X(0..3), -X(4..7), +Y(8..11), -Y(12..15), +Z(16..19), -Z(20..23)
  const faceDims: Array<[number, number]> = [
    [wd, wh],
    [wd, wh],
    [ww, wd],
    [ww, wd],
    [ww, wh],
    [ww, wh],
  ];
  for (let f = 0; f < 6; f++) {
    const sx = Math.max(0.45, faceDims[f][0] / tileSize);
    const sy = Math.max(0.45, faceDims[f][1] / tileSize);
    const base = f * 4;
    for (let v = 0; v < 4; v++) {
      uv.setXY(base + v, uv.getX(base + v) * sx, uv.getY(base + v) * sy);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

export function buildMapGroup3D(
  map: TacticalMap,
  anisotropy: number
): THREE.Group {
  const group = new THREE.Group();
  const atm = MAP_ATMOSPHERES[map.id];
  const worldW = map.width * SIM_TO_WORLD;
  const worldH = map.height * SIM_TO_WORLD;

  // 1. Extended outer terrain so the arena never floats in a void
  const outerGeo = new THREE.PlaneGeometry(580, 580);
  const outerPair = createFloorTexturePair(
    atm.outerGroundColor,
    'rgba(0,0,0,0.18)',
    anisotropy,
    64,
    64
  );
  const outerMat = new THREE.MeshStandardMaterial({
    map: outerPair.map,
    bumpMap: outerPair.bump,
    bumpScale: 0.035,
    roughnessMap: outerPair.roughnessMap,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });
  const outerGround = new THREE.Mesh(outerGeo, outerMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(worldW * 0.5, -0.06, worldH * 0.5);
  outerGround.receiveShadow = true;
  group.add(outerGround);

  // Outer perimeter compound silhouettes & thematic CS2 skyline landmarks
  const silhouetteMat = new THREE.MeshStandardMaterial({
    color: map.id === 'nuke_silo' ? 0x46515e : map.id === 'lotus_ruins' ? 0x566454 : 0x766c5f,
    roughness: 0.9,
    metalness: 0.08,
  });
  const skylineTrimMat = new THREE.MeshStandardMaterial({
    color: map.id === 'nuke_silo' ? 0x293442 : map.id === 'inferno_alley' ? 0x8f4c38 : 0x574e44,
    roughness: 0.8,
    metalness: 0.14,
  });
  const outerOffsets: Array<[number, number, number, number, number]> = [
    [-34, worldH * 0.22, 22, 20, 30],
    [-40, worldH * 0.72, 26, 26, 36],
    [worldW + 34, worldH * 0.28, 24, 22, 32],
    [worldW + 40, worldH * 0.78, 28, 29, 34],
    [worldW * 0.25, -32, 34, 21, 20],
    [worldW * 0.74, -36, 40, 28, 22],
    [worldW * 0.22, worldH + 32, 32, 20, 22],
    [worldW * 0.76, worldH + 36, 38, 27, 24],
  ];
  for (let bi = 0; bi < outerOffsets.length; bi++) {
    const [ox, oz, bw, bh, bd] = outerOffsets[bi];
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), silhouetteMat);
    bldg.position.set(ox, bh * 0.5 - 0.06, oz);
    group.add(bldg);

    // Rooftop parapet cap & penthouse/HVAC blocks for authentic skyline silhouette
    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(bw + 0.8, 0.75, bd + 0.8),
      skylineTrimMat
    );
    parapet.position.set(ox, bh + 0.3, oz);
    group.add(parapet);

    const hvac = new THREE.Mesh(
      new THREE.BoxGeometry(bw * 0.32, 2.2, bd * 0.28),
      skylineTrimMat
    );
    hvac.position.set(ox + (bi % 2 === 0 ? -bw * 0.18 : bw * 0.18), bh + 1.4, oz);
    group.add(hvac);

    if (bi % 3 === 0) {
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.22, 9.5, 6),
        skylineTrimMat
      );
      mast.position.set(ox, bh + 4.8, oz);
      group.add(mast);
    }
  }

  // Signature horizon landmarks outside arena bounds matching each CS2 map theme
  if (map.id === 'nuke_silo') {
    for (const [cx, cz] of [[-52, worldH * 0.48], [-58, worldH * 0.66]]) {
      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(11.5, 16.5, 36, 18),
        silhouetteMat
      );
      tower.position.set(cx, 17.9, cz);
      group.add(tower);
    }
  } else if (map.id === 'dust_yard' || map.id === 'mirage_court') {
    for (const [dx, dz, hTower] of [[worldW + 46, worldH * 0.48, 32], [-44, worldH * 0.45, 29]]) {
      const minaret = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, hTower, 12), silhouetteMat);
      minaret.position.set(dx, hTower * 0.5, dz);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 8), skylineTrimMat);
      dome.position.set(dx, hTower + 0.6, dz);
      group.add(minaret, dome);
    }
  }

  // 2. Arena Playable Floor
  const floorPair = createFloorTexturePair(
    map.floorColor,
    'rgba(24,24,27,0.4)',
    anisotropy,
    Math.round(map.width / 160),
    Math.round(map.height / 160),
    map.id
  );
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorPair.map,
    bumpMap: floorPair.bump,
    bumpScale: 0.052,
    roughnessMap: floorPair.roughnessMap,
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.28,
  });
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(worldW, worldH), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(worldW * 0.5, 0, worldH * 0.5);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // 3. Bombsite Pads & Tactical Beacon Floodlight Masts
  const floodPoleMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.75,
  });
  const floodLampMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde047,
    emissiveIntensity: 2.1,
    roughness: 0.2,
  });

  for (const s of map.sites) {
    const sw = s.w * SIM_TO_WORLD;
    const sh = s.h * SIM_TO_WORLD;
    const sx = (s.x + s.w * 0.5) * SIM_TO_WORLD;
    const sz = (s.y + s.h * 0.5) * SIM_TO_WORLD;
    const padTex = createSitePadTexture(s.id);
    padTex.anisotropy = anisotropy;
    const padMat = new THREE.MeshStandardMaterial({
      map: padTex,
      transparent: true,
      depthWrite: false,
      roughness: 0.95,
      metalness: 0.0,
      envMapIntensity: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const padMesh = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), padMat);
    padMesh.rotation.x = -Math.PI / 2;
    padMesh.position.set(sx, 0.012, sz);
    padMesh.receiveShadow = true;
    group.add(padMesh);
  }

  // Corner floodlight towers outside playable corners for crisp skyline atmosphere
  const cornerMasts: Array<[number, number, number]> = [
    [1.6, 1.6, Math.PI * 0.25],
    [worldW - 1.6, 1.6, -Math.PI * 0.25],
    [1.6, worldH - 1.6, Math.PI * 0.75],
    [worldW - 1.6, worldH - 1.6, -Math.PI * 0.75],
  ];
  for (const [mx, mz, yaw] of cornerMasts) {
    const mast = new THREE.Group();
    mast.position.set(mx, 0, mz);
    mast.rotation.y = yaw;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 10.8, 8), floodPoleMat);
    pole.position.y = 5.4;
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.38, 0.34), floodPoleMat);
    head.position.set(0, 10.7, 0.22);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.24, 0.09), floodLampMat);
    lens.position.set(0, 10.65, 0.4);
    mast.add(pole, head, lens);
    group.add(mast);
  }

  // 4. Spawn Zone Markings
  const ctAnchor = map.ctSpawns[0];
  const ctTex = createSpawnRingTexture('rgba(59, 130, 246, 0.85)', 'CT');
  ctTex.anisotropy = anisotropy;
  const ctSpawnPad = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 6.8),
    new THREE.MeshStandardMaterial({
      map: ctTex,
      transparent: true,
      depthWrite: false,
      roughness: 0.95,
      metalness: 0.0,
      envMapIntensity: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  ctSpawnPad.rotation.x = -Math.PI / 2;
  ctSpawnPad.position.set(
    (ctAnchor.x + 40) * SIM_TO_WORLD,
    0.016,
    (ctAnchor.y + 40) * SIM_TO_WORLD
  );
  group.add(ctSpawnPad);

  const tAnchor = map.tSpawns[0];
  const tTex = createSpawnRingTexture('rgba(245, 158, 11, 0.85)', 'T');
  tTex.anisotropy = anisotropy;
  const tSpawnPad = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 6.8),
    new THREE.MeshStandardMaterial({
      map: tTex,
      transparent: true,
      depthWrite: false,
      roughness: 0.95,
      metalness: 0.0,
      envMapIntensity: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  tSpawnPad.rotation.x = -Math.PI / 2;
  tSpawnPad.position.set(
    (tAnchor.x - 40) * SIM_TO_WORLD,
    0.016,
    (tAnchor.y - 40) * SIM_TO_WORLD
  );
  group.add(tSpawnPad);

  // 5. Composite 3D Walls, Wood Crates, Metal Containers & Ambient Occlusion Grounding
  const concretePair = createConcreteWallTexturePair(anisotropy);
  const concreteColorMap: Record<MapId, number> = {
    dust_yard: 0xdecbb0,
    mirage_court: 0xdfd2be,
    inferno_alley: 0xd9be9f,
    nuke_silo: 0xb6c2cf,
    haven_shrine: 0xd2c7b4,
    lotus_ruins: 0xb5c2ae,
  };
  const concreteTrimColorMap: Record<MapId, number> = {
    dust_yard: 0x7a654f,
    mirage_court: 0x6f5b4a,
    inferno_alley: 0x5c4738,
    nuke_silo: 0x334155,
    haven_shrine: 0x4b443b,
    lotus_ruins: 0x435140,
  };
  const concreteMat = new THREE.MeshStandardMaterial({
    map: concretePair.map,
    bumpMap: concretePair.bump,
    bumpScale: 0.075,
    roughnessMap: concretePair.roughnessMap,
    color: concreteColorMap[map.id],
    roughness: 0.88,
    metalness: 0.04,
  });
  const concreteTrimMat = new THREE.MeshStandardMaterial({
    color: concreteTrimColorMap[map.id],
    roughness: 0.74,
    metalness: 0.16,
  });

  const woodPair = createWoodCrateTexturePair(anisotropy);
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodPair.map,
    bumpMap: woodPair.bump,
    bumpScale: 0.085,
    roughnessMap: woodPair.roughnessMap,
    roughness: 0.78,
    metalness: 0.08,
  });
  const woodStrapMat = new THREE.MeshStandardMaterial({
    color: 0x3e4b5e,
    roughness: 0.36,
    metalness: 0.76,
  });

  const metalPair = createMetalContainerTexturePair(anisotropy);
  const metalMat = new THREE.MeshPhysicalMaterial({
    map: metalPair.map,
    bumpMap: metalPair.bump,
    bumpScale: 0.09,
    roughnessMap: metalPair.roughnessMap,
    color: map.id === 'nuke_silo' ? 0x64748b : 0x526275,
    roughness: 0.42,
    metalness: 0.7,
    clearcoat: 0.24,
    clearcoatRoughness: 0.4,
  });
  const metalRedMat = new THREE.MeshPhysicalMaterial({
    map: metalPair.map,
    bumpMap: metalPair.bump,
    bumpScale: 0.09,
    roughnessMap: metalPair.roughnessMap,
    color: 0x99423a,
    roughness: 0.42,
    metalness: 0.64,
    clearcoat: 0.28,
    clearcoatRoughness: 0.38,
  });
  const metalBlueMat = new THREE.MeshPhysicalMaterial({
    map: metalPair.map,
    bumpMap: metalPair.bump,
    bumpScale: 0.09,
    roughnessMap: metalPair.roughnessMap,
    color: 0x3b638a,
    roughness: 0.42,
    metalness: 0.64,
    clearcoat: 0.28,
    clearcoatRoughness: 0.38,
  });
  const metalCapMat = new THREE.MeshStandardMaterial({
    color: 0x263142,
    roughness: 0.32,
    metalness: 0.84,
  });

  const windowRecessMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.25,
    metalness: 0.45,
  });
  const shutterWoodMat = new THREE.MeshStandardMaterial({
    color: map.id === 'dust_yard' || map.id === 'mirage_court' ? 0x4f687a : 0x593d28,
    roughness: 0.74,
    metalness: 0.06,
  });
  const acUnitMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.48,
    metalness: 0.42,
  });

  // Soft floor ambient occlusion skirt material around every grounded obstacle
  const aoTex = createGroundAoTexture();
  aoTex.anisotropy = anisotropy;
  const wallAoMat = new THREE.MeshBasicMaterial({
    map: aoTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const addGroundAoSkirt = (
    parent: THREE.Group,
    wBox: number,
    dBox: number,
    skirtSpan = 0.82
  ) => {
    const front = new THREE.Mesh(new THREE.PlaneGeometry(wBox + skirtSpan * 0.4, skirtSpan), wallAoMat);
    front.rotation.x = -Math.PI / 2;
    front.position.set(0, 0.009, dBox * 0.5 + skirtSpan * 0.5);

    const back = new THREE.Mesh(new THREE.PlaneGeometry(wBox + skirtSpan * 0.4, skirtSpan), wallAoMat);
    back.rotation.set(-Math.PI / 2, 0, Math.PI);
    back.position.set(0, 0.009, -(dBox * 0.5 + skirtSpan * 0.5));

    const right = new THREE.Mesh(new THREE.PlaneGeometry(dBox + skirtSpan * 0.4, skirtSpan), wallAoMat);
    right.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    right.position.set(wBox * 0.5 + skirtSpan * 0.5, 0.009, 0);

    const left = new THREE.Mesh(new THREE.PlaneGeometry(dBox + skirtSpan * 0.4, skirtSpan), wallAoMat);
    left.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
    left.position.set(-(wBox * 0.5 + skirtSpan * 0.5), 0.009, 0);

    parent.add(front, back, right, left);
  };

  for (const w of map.walls) {
    const ww = w.w * SIM_TO_WORLD;
    const wd = w.h * SIM_TO_WORLD;
    const cx = (w.x + w.w * 0.5) * SIM_TO_WORLD;
    const cz = (w.y + w.h * 0.5) * SIM_TO_WORLD;
    const [minElev, maxElev] = getWallVerticalBounds(w);
    const wh = Math.max(0.25, maxElev - minElev);

    if (w.material === 'wood') {
      const crateGroup = new THREE.Group();
      crateGroup.position.set(cx, minElev, cz);

      const bodyGeo = scaleBoxUVs(
        new THREE.BoxGeometry(ww, wh, wd),
        ww,
        wh,
        wd,
        2.3
      );
      const body = new THREE.Mesh(bodyGeo, woodMat);
      body.position.y = wh * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      crateGroup.add(body);

      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(ww + 0.08, 0.12, wd + 0.08),
        woodMat
      );
      lid.position.y = wh - 0.05;
      lid.castShadow = true;
      lid.receiveShadow = true;
      crateGroup.add(lid);

      const band = new THREE.Mesh(
        new THREE.BoxGeometry(ww + 0.09, 0.1, wd + 0.09),
        woodStrapMat
      );
      band.position.y = 0.08;
      crateGroup.add(band);

      if (wh >= 2.25) {
        const midStrap = new THREE.Mesh(
          new THREE.BoxGeometry(ww + 0.085, 0.11, wd + 0.085),
          woodStrapMat
        );
        midStrap.position.y = wh * 0.5;
        crateGroup.add(midStrap);
      }

      if (minElev < 0.05) {
        addGroundAoSkirt(crateGroup, ww, wd, 0.55);
      }

      group.add(crateGroup);
    } else if (w.material === 'metal') {
      const boxGroup = new THREE.Group();
      boxGroup.position.set(cx, minElev, cz);

      const isContainerColor =
        map.id === 'nuke_silo' || (ww >= 2.6 && wd >= 1.8 && wh >= 3.2);
      const variantHash = Math.abs(Math.round(w.x + w.y)) % 3;
      const bodyMat =
        isContainerColor && variantHash === 0
          ? metalRedMat
          : isContainerColor && variantHash === 1
            ? metalBlueMat
            : metalMat;

      const bodyGeo = scaleBoxUVs(
        new THREE.BoxGeometry(ww, wh, wd),
        ww,
        wh,
        wd,
        3.2
      );
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.y = wh * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      boxGroup.add(body);

      const topFrame = new THREE.Mesh(
        new THREE.BoxGeometry(ww + 0.1, 0.16, wd + 0.1),
        metalCapMat
      );
      topFrame.position.y = wh - 0.05;
      topFrame.castShadow = true;
      topFrame.receiveShadow = true;
      boxGroup.add(topFrame);

      const baseFrame = new THREE.Mesh(
        new THREE.BoxGeometry(ww + 0.08, 0.14, wd + 0.08),
        metalCapMat
      );
      baseFrame.position.y = 0.085;
      boxGroup.add(baseFrame);

      if (wh >= 4.8) {
        const stackSeam = new THREE.Mesh(
          new THREE.BoxGeometry(ww + 0.11, 0.18, wd + 0.11),
          metalCapMat
        );
        stackSeam.position.y = wh * 0.5;
        stackSeam.castShadow = true;
        boxGroup.add(stackSeam);
      }

      if (minElev < 0.05) {
        addGroundAoSkirt(boxGroup, ww, wd, 0.68);
      }

      group.add(boxGroup);
    } else {
      const wallGroup = new THREE.Group();
      wallGroup.position.set(cx, minElev, cz);
      const isHoriz = ww >= wd;

      const bodyGeo = scaleBoxUVs(
        new THREE.BoxGeometry(ww, wh, wd),
        ww,
        wh,
        wd,
        4.4
      );
      const body = new THREE.Mesh(bodyGeo, concreteMat);
      body.position.y = wh * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      wallGroup.add(body);

      const capMargin = isHoriz ? 0.16 : 0.13;
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(ww + capMargin, 0.22, wd + capMargin),
        concreteTrimMat
      );
      cap.position.y = wh + 0.06;
      cap.castShadow = true;
      cap.receiveShadow = true;
      wallGroup.add(cap);

      const plinthMargin = isHoriz ? 0.12 : 0.09;
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(ww + plinthMargin, 0.24, wd + plinthMargin),
        concreteTrimMat
      );
      plinth.position.y = 0.12;
      plinth.receiveShadow = true;
      wallGroup.add(plinth);

      if (minElev < 0.05) {
        addGroundAoSkirt(wallGroup, ww, wd, 0.85);
      }

      // Multi-story CS2 architectural cornice belt & parapet frieze on tall walls
      if (wh >= 4.5) {
        const beltMargin = isHoriz ? 0.14 : 0.11;
        const belt = new THREE.Mesh(
          new THREE.BoxGeometry(ww + beltMargin, 0.22, wd + beltMargin),
          concreteTrimMat
        );
        belt.position.y = wh * 0.54;
        belt.castShadow = true;
        belt.receiveShadow = true;
        wallGroup.add(belt);
      }

      if (wh >= 6.8) {
        const friezeMargin = isHoriz ? 0.12 : 0.1;
        const frieze = new THREE.Mesh(
          new THREE.BoxGeometry(ww + friezeMargin, 0.18, wd + friezeMargin),
          concreteTrimMat
        );
        frieze.position.y = wh - 0.72;
        frieze.receiveShadow = true;
        wallGroup.add(frieze);

        // Structural masonry pilasters & elevated 2nd-story facade reliefs (y >= 4.1m, zero player collision impact)
        const span = isHoriz ? ww : wd;
        const depthSpan = isHoriz ? wd : ww;
        if (span >= 10) {
          const pilasterCount = Math.min(8, Math.floor(span / 8.5));
          const pThickness = depthSpan + 0.18;
          const pH = wh - 0.24;
          for (let pi = 1; pi <= pilasterCount; pi++) {
            const frac = pi / (pilasterCount + 1) - 0.5;
            const offset = frac * (span - 2.4);
            const pilaster = new THREE.Mesh(
              new THREE.BoxGeometry(
                isHoriz ? 0.42 : pThickness,
                pH,
                isHoriz ? pThickness : 0.42
              ),
              concreteTrimMat
            );
            pilaster.position.set(isHoriz ? offset : 0, pH * 0.5 + 0.12, isHoriz ? 0 : offset);
            pilaster.castShadow = true;
            pilaster.receiveShadow = true;
            wallGroup.add(pilaster);
          }

          // Upper-story shuttered windows / exterior AC units between pilasters
          const bayCount = Math.min(5, Math.floor(span / 9.5));
          const winY = Math.max(4.4, wh * 0.67);
          const faceOut = depthSpan * 0.5 + 0.06;
          for (let bi = 1; bi <= bayCount; bi++) {
            const frac = (bi - 0.5) / bayCount - 0.5;
            const bayOff = frac * (span - 3.6);
            if (bi % 2 === 1) {
              // Shuttered / armored upper window on both exposed building faces
              const frame = new THREE.Mesh(
                new THREE.BoxGeometry(isHoriz ? 1.45 : depthSpan + 0.18, 1.85, isHoriz ? depthSpan + 0.18 : 1.45),
                concreteTrimMat
              );
              frame.position.set(isHoriz ? bayOff : 0, winY, isHoriz ? 0 : bayOff);
              const pane = new THREE.Mesh(
                new THREE.BoxGeometry(isHoriz ? 1.1 : depthSpan + 0.22, 1.5, isHoriz ? depthSpan + 0.22 : 1.1),
                windowRecessMat
              );
              pane.position.copy(frame.position);
              const sill = new THREE.Mesh(
                new THREE.BoxGeometry(isHoriz ? 1.65 : depthSpan + 0.34, 0.16, isHoriz ? depthSpan + 0.34 : 1.65),
                shutterWoodMat
              );
              sill.position.set(frame.position.x, winY - 0.94, frame.position.z);
              sill.castShadow = true;
              wallGroup.add(frame, pane, sill);
            } else {
              // Mounted exterior HVAC condenser unit high above play lanes
              const sideSign = bi % 4 === 0 ? 1 : -1;
              const ac = new THREE.Mesh(
                new THREE.BoxGeometry(isHoriz ? 1.1 : 0.48, 0.78, isHoriz ? 0.48 : 1.1),
                acUnitMat
              );
              ac.position.set(
                isHoriz ? bayOff : sideSign * (faceOut + 0.18),
                winY - 0.4,
                isHoriz ? sideSign * (faceOut + 0.18) : bayOff
              );
              ac.castShadow = true;
              const grille = new THREE.Mesh(
                new THREE.CylinderGeometry(0.24, 0.24, 0.08, 10),
                windowRecessMat
              );
              if (isHoriz) grille.rotation.x = Math.PI / 2;
              else grille.rotation.z = Math.PI / 2;
              grille.position.set(
                ac.position.x + (isHoriz ? 0 : sideSign * 0.23),
                ac.position.y,
                ac.position.z + (isHoriz ? sideSign * 0.23 : 0)
              );
              wallGroup.add(ac, grille);
            }
          }
        }
      }

      group.add(wallGroup);
    }
  }

  // 6. Multi-Story Walkable Building Platforms, Pillars & Safety Railings
  const railSteelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.42,
    metalness: 0.72,
  });
  const ladderRailMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.38,
    metalness: 0.45,
  });
  const ladderRungMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.35,
    metalness: 0.75,
  });

  for (const p of map.platforms) {
    const pw = p.w * SIM_TO_WORLD;
    const pd = p.h * SIM_TO_WORLD;
    const px = (p.x + p.w * 0.5) * SIM_TO_WORLD;
    const pz = (p.y + p.h * 0.5) * SIM_TO_WORLD;
    const deckMat =
      p.material === 'wood' ? woodMat : p.material === 'metal' ? metalMat : concreteMat;
    const trimMat =
      p.material === 'wood' ? woodStrapMat : p.material === 'metal' ? metalCapMat : concreteTrimMat;

    const slabGroup = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(pw, p.thickness, pd), deckMat);
    slab.position.set(px, p.elevation - p.thickness * 0.5, pz);
    slab.castShadow = true;
    slab.receiveShadow = true;
    slabGroup.add(slab);

    // Architectural rim fascia recessed slightly below deck surface to prevent Z-fighting
    const fascia = new THREE.Mesh(
      new THREE.BoxGeometry(pw + 0.12, p.thickness * 0.44, pd + 0.12),
      trimMat
    );
    fascia.position.set(px, p.elevation - p.thickness * 0.28, pz);
    fascia.castShadow = true;
    fascia.receiveShadow = true;
    slabGroup.add(fascia);

    // Corner support pillars down to lower deck or ground
    if (p.pillars !== false) {
      let baseSupport = 0;
      for (const other of map.platforms) {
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
      const pillarH = Math.max(0.4, p.elevation - p.thickness - baseSupport);
      const colInset = 0.24;
      const corners: Array<[number, number]> = [
        [px - pw * 0.5 + colInset, pz - pd * 0.5 + colInset],
        [px + pw * 0.5 - colInset, pz - pd * 0.5 + colInset],
        [px - pw * 0.5 + colInset, pz + pd * 0.5 - colInset],
        [px + pw * 0.5 - colInset, pz + pd * 0.5 - colInset],
      ];
      for (const [cx, cz] of corners) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, pillarH, 0.28), trimMat);
        col.position.set(cx, baseSupport + pillarH * 0.5, cz);
        col.castShadow = true;
        col.receiveShadow = true;
        slabGroup.add(col);
      }
    }

    // Perimeter safety railings with crisp gaps at stairs & ladders
    const railings = getPlatformRailings(p);
    for (const r of railings) {
      const rw = r.w * SIM_TO_WORLD;
      const rd = r.h * SIM_TO_WORLD;
      const rx = (r.x + r.w * 0.5) * SIM_TO_WORLD;
      const rz = (r.y + r.h * 0.5) * SIM_TO_WORLD;
      const railH = 1.02;
      const alongX = rw >= rd;
      const length = alongX ? rw : rd;
      const dirYOffset = alongX ? 0.005 : 0;

      // Top & mid rails (slight height stagger prevents N/S vs E/W corner overlap)
      const topBar = new THREE.Mesh(
        new THREE.BoxGeometry(alongX ? length : 0.078, 0.07, alongX ? 0.078 : length),
        railSteelMat
      );
      topBar.position.set(rx, p.elevation + railH - 0.035 + dirYOffset, rz);
      topBar.castShadow = true;
      slabGroup.add(topBar);

      const midBar = new THREE.Mesh(
        new THREE.BoxGeometry(alongX ? length : 0.056, 0.05, alongX ? 0.056 : length),
        railSteelMat
      );
      midBar.position.set(rx, p.elevation + railH * 0.5 + dirYOffset, rz);
      slabGroup.add(midBar);

      // Vertical posts along the segment (tucked cleanly beneath topBar)
      const postCount = Math.max(2, Math.round(length / 1.35) + 1);
      const postH = railH - 0.06;
      for (let pi = 0; pi < postCount; pi++) {
        const frac = postCount === 1 ? 0.5 : pi / (postCount - 1);
        const offset = (frac - 0.5) * Math.max(0.05, length - 0.16);
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.066, postH, 0.066),
          railSteelMat
        );
        post.position.set(
          alongX ? rx + offset : rx,
          p.elevation + postH * 0.5,
          alongX ? rz : rz + offset
        );
        post.castShadow = true;
        slabGroup.add(post);
      }
    }

    group.add(slabGroup);
  }

  // 7. Stepped Staircases & Access Ramps
  for (const r of map.ramps) {
    const rw = r.w * SIM_TO_WORLD;
    const rd = r.h * SIM_TO_WORLD;
    const rx = (r.x + r.w * 0.5) * SIM_TO_WORLD;
    const rz = (r.y + r.h * 0.5) * SIM_TO_WORLD;
    const steps = r.steps ?? 10;
    const totalRise = r.maxElev - r.minElev;
    const stepMat =
      r.material === 'wood' ? woodMat : r.material === 'metal' ? metalMat : concreteMat;
    const stringerMat =
      r.material === 'wood' ? woodStrapMat : r.material === 'metal' ? metalCapMat : concreteTrimMat;

    const stairGroup = new THREE.Group();
    const isNS = r.dir === 'N' || r.dir === 'S';
    const runLen = isNS ? rd : rw;
    const treadSize = runLen / steps;

    for (let s = 0; s < steps; s++) {
      const frac = (s + 1) / steps;
      const stepElev = r.minElev + frac * totalRise;
      const stepH = Math.max(0.18, stepElev - r.minElev);
      const tPos = (s + 0.5) / steps - 0.5;
      const sign = r.dir === 'S' || r.dir === 'E' ? 1 : -1;
      const offset = tPos * runLen * sign;

      const sideInset = s % 2 === 0 ? 0.14 : 0.146;
      const tread = new THREE.Mesh(
        new THREE.BoxGeometry(
          isNS ? rw - sideInset : treadSize,
          stepH,
          isNS ? treadSize : rd - sideInset
        ),
        stepMat
      );
      tread.position.set(
        isNS ? rx : rx + offset,
        r.minElev + stepH * 0.5,
        isNS ? rz + offset : rz
      );
      tread.castShadow = true;
      tread.receiveShadow = true;
      stairGroup.add(tread);
    }

    // Sloped side stringers / handrails
    const slopeLen = Math.hypot(runLen, totalRise);
    const slopeAngle = Math.atan2(totalRise, runLen);
    const dirSign = r.dir === 'S' || r.dir === 'E' ? 1 : -1;
    const halfSpan = (isNS ? rw : rd) * 0.5 - 0.05;
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(isNS ? 0.08 : slopeLen, 0.09, isNS ? slopeLen : 0.08),
        stringerMat
      );
      rail.position.set(
        isNS ? rx + side * halfSpan : rx,
        r.minElev + totalRise * 0.5 + 0.85,
        isNS ? rz : rz + side * halfSpan
      );
      if (isNS) {
        rail.rotation.x = -dirSign * slopeAngle;
      } else {
        rail.rotation.z = dirSign * slopeAngle;
      }
      rail.castShadow = true;
      stairGroup.add(rail);
    }

    group.add(stairGroup);
  }

  // 8. Climbable Industrial Ladders
  for (const l of map.ladders) {
    const height = Math.max(0.6, l.maxElev - l.minElev);
    const lx = (l.x + l.w * 0.5) * SIM_TO_WORLD;
    const lz = (l.y + l.h * 0.5) * SIM_TO_WORLD;
    const ladderGroup = new THREE.Group();

    // Place ladder flush against the building face it climbs onto
    const pushOut = 0.22;
    let faceX = lx;
    let faceZ = lz;
    let rotY = 0;
    if (l.faceDir === 'N') {
      faceZ = l.y * SIM_TO_WORLD + 0.14;
      rotY = 0;
    } else if (l.faceDir === 'S') {
      faceZ = (l.y + l.h) * SIM_TO_WORLD - 0.14;
      rotY = Math.PI;
    } else if (l.faceDir === 'W') {
      faceX = l.x * SIM_TO_WORLD + 0.14;
      rotY = Math.PI / 2;
    } else {
      faceX = (l.x + l.w) * SIM_TO_WORLD - 0.14;
      rotY = -Math.PI / 2;
    }
    void pushOut;

    ladderGroup.position.set(faceX, l.minElev, faceZ);
    ladderGroup.rotation.y = rotY;

    const railHeight = height + 0.42;
    for (const sx of [-0.28, 0.28]) {
      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, railHeight, 8),
        ladderRailMat
      );
      rail.position.set(sx, railHeight * 0.5, 0);
      rail.castShadow = true;
      ladderGroup.add(rail);
    }

    const rungCount = Math.max(3, Math.floor(height / 0.32));
    for (let ri = 0; ri < rungCount; ri++) {
      const ry = 0.26 + ri * (height / rungCount);
      const rung = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8),
        ladderRungMat
      );
      rung.rotation.z = Math.PI / 2;
      rung.position.set(0, ry, 0);
      rung.castShadow = true;
      ladderGroup.add(rung);
    }

    group.add(ladderGroup);
  }

  return group;
}

// ---------------------------------------------------------------------------
// Composite 3D Weapons (35 unique silhouettes, finish-aware, realistic proportions)
// ---------------------------------------------------------------------------
function createKnifeBladeGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.018);
  shape.lineTo(0.15, -0.02);
  shape.quadraticCurveTo(0.21, -0.014, 0.25, 0.008); // sharp curved belly to tip
  shape.lineTo(0.19, 0.022); // clip-point bevel
  shape.lineTo(0.0, 0.022);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.004);
  return geo;
}

const weaponFinishTexCache = new Map<string, THREE.CanvasTexture>();

function normalizeFinishId(finishInput: string | null): WeaponFinishId {
  if (!finishInput || finishInput === 'standard') return 'standard';
  if (finishInput === '#eab308') return 'gold';
  if (finishInput === '#f97316') return 'asiimov';
  if (finishInput === '#dc2626') return 'crimson';
  if (finishInput === '#10b981') return 'emerald';
  if (finishInput === '#2563eb') return 'cobalt';
  if (finishInput === '#64748b') return 'urban_camo';
  if (finishInput === '#4d6b3c') return 'olive_drab';
  if (finishInput === '#e2e8f0') return 'arctic';
  if (finishInput === '#facc15') return 'hazard';
  if (finishInput === '#06b6d4') return 'neon_pulse';
  if (finishInput === '#9f1239') return 'obsidian_ruby';
  return finishInput as WeaponFinishId;
}

function getWeaponFinishTexture(finishId: WeaponFinishId): THREE.CanvasTexture | null {
  if (finishId === 'standard') return null;
  const cached = weaponFinishTexCache.get(finishId);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (finishId === 'urban_camo') {
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 0, size, size);
    const cols = ['#334155', '#94a3b8', '#cbd5e1', '#475569'];
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = cols[i % cols.length];
      const x = ((i * 37) % 112);
      const y = ((i * 53) % 112);
      ctx.fillRect(x, y, 16 + (i % 3) * 8, 10 + (i % 2) * 8);
    }
  } else if (finishId === 'cobalt') {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, '#1d4ed8');
    g.addColorStop(0.5, '#3b82f6');
    g.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(191, 219, 254, 0.25)';
    ctx.lineWidth = 2;
    for (let i = -size; i < size * 2; i += 22) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 64, size);
      ctx.stroke();
    }
  } else if (finishId === 'olive_drab') {
    ctx.fillStyle = '#4d6b3c';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#3a4f2d';
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      ctx.ellipse((i * 43) % size, (i * 29) % size, 18, 9, i * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (finishId === 'arctic') {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#bae6fd';
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      const x = (i * 41) % size;
      const y = (i * 57) % size;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 28, y + 8);
      ctx.lineTo(x + 12, y + 26);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.lineTo(size, 84);
    ctx.stroke();
  } else if (finishId === 'hazard') {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#18181b';
    for (let i = -size; i < size * 2; i += 28) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 14, 0);
      ctx.lineTo(i - 50, size);
      ctx.lineTo(i - 64, size);
      ctx.closePath();
      ctx.fill();
    }
  } else if (finishId === 'emerald') {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, '#047857');
    g.addColorStop(0.5, '#10b981');
    g.addColorStop(1, '#065f46');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(167, 243, 208, 0.28)';
    ctx.lineWidth = 3;
    for (let i = 16; i < size; i += 28) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i - 18);
      ctx.stroke();
    }
  } else if (finishId === 'crimson') {
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2.4;
    for (let y = 0; y <= size; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, (y + 44) % size);
      ctx.stroke();
    }
    for (let x = 0; x <= size; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo((x + 36) % size, size);
      ctx.stroke();
    }
  } else if (finishId === 'neon_pulse') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 4;
    for (let i = -32; i < size + 32; i += 28) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 48, size);
      ctx.stroke();
    }
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, size - 16, size - 16);
  } else if (finishId === 'asiimov') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.lineTo(size, 64);
    ctx.lineTo(size, 96);
    ctx.lineTo(0, 48);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 96, size, 16);
    ctx.fillRect(72, 0, 22, 34);
  } else if (finishId === 'obsidian_ruby') {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, '#18181b');
    g.addColorStop(0.45, '#9f1239');
    g.addColorStop(0.85, '#e11d48');
    g.addColorStop(1, '#18181b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  } else if (finishId === 'gold') {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, '#ca8a04');
    g.addColorStop(0.45, '#facc15');
    g.addColorStop(0.7, '#fde047');
    g.addColorStop(1, '#b45309');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.userData = { shared: true };
  tex.needsUpdate = true;
  weaponFinishTexCache.set(finishId, tex);
  return tex;
}

export function buildWeaponMesh3D(
  weaponId: WeaponId,
  finishColor: string | null
): THREE.Group {
  const def = WEAPONS[weaponId];
  const group = new THREE.Group();
  const magGroup = new THREE.Group();
  const boltGroup = new THREE.Group();
  group.add(magGroup);
  group.add(boltGroup);
  group.userData = { magGroup, boltGroup };

  const finishId = normalizeFinishId(finishColor);
  const finishTex = getWeaponFinishTexture(finishId);
  const paletteByFinish: Record<WeaponFinishId, string | null> = {
    standard: null,
    urban_camo: '#94a3b8',
    cobalt: '#2563eb',
    olive_drab: '#4d6b3c',
    arctic: '#f1f5f9',
    hazard: '#facc15',
    emerald: '#10b981',
    crimson: '#dc2626',
    neon_pulse: '#22d3ee',
    asiimov: '#f97316',
    obsidian_ruby: '#be123c',
    gold: '#eab308',
  };
  const resolvedHex = paletteByFinish[finishId] ?? (finishColor && finishColor.startsWith('#') ? finishColor : null);
  const finishHex = resolvedHex ? new THREE.Color(resolvedHex) : null;
  const isGold = finishId === 'gold';
  const isAsiimov = finishId === 'asiimov';
  const isNeon = finishId === 'neon_pulse';

  const makeMat = (
    defaultColor: number,
    roughness = 0.38,
    metalness = 0.62,
    useFinish = false
  ) =>
    new THREE.MeshStandardMaterial({
      color:
        useFinish && finishHex
          ? finishTex
            ? 0xffffff
            : finishHex
          : defaultColor,
      map: useFinish ? finishTex : null,
      roughness: useFinish && isGold ? 0.2 : roughness,
      metalness: useFinish && isGold ? 0.9 : metalness,
    });

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: finishHex
      ? finishTex
        ? 0xffffff
        : isAsiimov
        ? 0xf8fafc
        : finishHex
      : new THREE.Color(def.color),
    map: finishTex,
    emissive: isNeon ? new THREE.Color(0x0891b2) : new THREE.Color(0x000000),
    emissiveIntensity: isNeon ? 0.35 : 0,
    roughness: isGold ? 0.18 : isNeon ? 0.26 : 0.34,
    metalness: isGold ? 0.94 : 0.72,
    clearcoat: finishHex ? 0.38 : 0.12,
    clearcoatRoughness: 0.24,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x161c26,
    roughness: 0.32,
    metalness: 0.86,
  });
  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x2f3a4a,
    roughness: 0.38,
    metalness: 0.76,
  });
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: finishHex ? (finishTex ? 0xffffff : isAsiimov ? 0xf8fafc : finishHex) : 0xd4dde8,
    map: finishTex,
    roughness: 0.16,
    metalness: 0.94,
    clearcoat: 0.4,
    clearcoatRoughness: 0.15,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: isAsiimov ? 0xf97316 : finishHex ?? 0x111827,
    roughness: 0.4,
    metalness: isGold ? 0.88 : 0.45,
  });
  const polymerMat = new THREE.MeshStandardMaterial({
    color: 0x16191e,
    roughness: 0.82,
    metalness: 0.06,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: isAsiimov ? 0xf97316 : finishId === 'arctic' ? 0xcbd5e1 : 0x76451e,
    roughness: 0.64,
    metalness: 0.06,
  });
  const oliveMat = makeMat(0x3f5a26, 0.56, 0.22, true);
  const tanMat = makeMat(0xb69c74, 0.6, 0.18, true);
  const smokedMagMat = new THREE.MeshPhysicalMaterial({
    color: 0x785a3c,
    roughness: 0.22,
    metalness: 0.14,
    transparent: true,
    opacity: 0.84,
    clearcoat: 0.35,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xddb052,
    roughness: 0.24,
    metalness: 0.9,
  });
  const opticLensMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.42,
    roughness: 0.08,
    metalness: 0.35,
    clearcoat: 0.9,
    clearcoatRoughness: 0.06,
  });

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rotZ = 0,
    rotX = 0,
    rotY = 0,
    target: THREE.Group = group
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rotZ || rotX || rotY) m.rotation.set(rotX, rotY, rotZ);
    m.castShadow = true;
    target.add(m);
    return m;
  };

  const addCyl = (
    rt: number,
    rb: number,
    len: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    axis: 'x' | 'y' | 'z' = 'x',
    segs = 10,
    target: THREE.Group = group
  ) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, len, segs), mat);
    if (axis === 'x') m.rotation.z = Math.PI / 2;
    else if (axis === 'z') m.rotation.x = Math.PI / 2;
    m.position.set(x, y, z);
    m.castShadow = true;
    target.add(m);
    return m;
  };

  const addCurvedMag = (
    x: number,
    y: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    tilt = -0.22
  ) => {
    const top = addBox(w, h * 0.56, d, x, y, 0, mat, tilt * 0.55, 0, 0, magGroup);
    const bot = addBox(
      w,
      h * 0.52,
      d,
      x + Math.sin(-tilt) * h * 0.34,
      y - h * 0.45,
      0,
      mat,
      tilt * 1.45,
      0,
      0,
      magGroup
    );
    return [top, bot];
  };

  const addBipod = (x: number, y: number, folded = true) => {
    if (folded) {
      addCyl(0.011, 0.011, 0.16, x - 0.06, y - 0.032, -0.032, darkMetalMat, 'x', 6);
      addCyl(0.011, 0.011, 0.16, x - 0.06, y - 0.032, 0.032, darkMetalMat, 'x', 6);
    } else {
      const l = addBox(0.02, 0.14, 0.02, x, y - 0.06, -0.055, darkMetalMat, -0.2, 0.35);
      const r = addBox(0.02, 0.14, 0.02, x, y - 0.06, 0.055, darkMetalMat, -0.2, -0.35);
      void l;
      void r;
    }
  };

  const addScope = (
    x: number,
    y: number,
    len: number,
    rad: number,
    ringSpan = 0.08
  ) => {
    addBox(0.024, 0.032, 0.032, x - ringSpan * 0.5, y - rad * 0.85, 0, darkMetalMat);
    addBox(0.024, 0.032, 0.032, x + ringSpan * 0.5, y - rad * 0.85, 0, darkMetalMat);
    addCyl(rad, rad * 0.9, len, x, y, 0, darkMetalMat, 'x', 12);
    addCyl(rad * 1.18, rad * 1.05, len * 0.24, x + len * 0.42, y, 0, darkMetalMat, 'x', 12);
    addCyl(rad * 1.12, rad, len * 0.2, x - len * 0.42, y, 0, darkMetalMat, 'x', 12);
    addCyl(rad * 0.86, rad * 0.86, 0.016, x + len * 0.54, y, 0, opticLensMat, 'x', 12);
  };

  // =========================================================================
  // 1. MELEE
  // =========================================================================
  if (weaponId === 'knife') {
    addCyl(0.023, 0.026, 0.15, 0.04, 0, 0, polymerMat, 'x', 10);
    addCyl(0.026, 0.026, 0.022, -0.04, 0, 0, gunmetalMat, 'x', 10); // pommel
    addBox(0.018, 0.085, 0.042, 0.12, 0.002, 0, accentMat); // crossguard
    const blade = new THREE.Mesh(createKnifeBladeGeometry(), chromeMat);
    blade.position.set(0.13, 0.004, 0);
    blade.castShadow = true;
    group.add(blade);
    return group;
  }

  // =========================================================================
  // 2. PISTOLS (10 distinct models)
  // =========================================================================
  if (def.category === 'pistol') {
    if (weaponId === 'dualies') {
      // Twin Beretta-style pistols held side by side
      for (const sideZ of [-0.14, 0.02]) {
        addBox(0.26, 0.042, 0.04, 0.11, 0.01, sideZ, polymerMat);
        addBox(0.24, 0.036, 0.042, 0.1, 0.038, sideZ, bodyMat, 0, 0, 0, boltGroup);
        addCyl(0.014, 0.014, 0.09, 0.24, 0.042, sideZ, chromeMat, 'x', 8);
        addBox(0.056, 0.125, 0.038, 0.02, -0.04, sideZ, accentMat, 0.24);
        addBox(0.042, 0.06, 0.032, -0.004, -0.098, sideZ, darkMetalMat, 0.24, 0, 0, magGroup);
      }
      return group;
    }

    if (weaponId === 'r8') {
      // Heavy 6-shot revolver with fluted cylinder, wood grip & vented barrel rib
      addBox(0.14, 0.055, 0.042, 0.08, 0.02, 0, gunmetalMat);
      addCyl(0.042, 0.042, 0.085, 0.1, 0.035, 0, darkMetalMat, 'x', 12, boltGroup); // cylinder
      addBox(0.18, 0.054, 0.034, 0.23, 0.042, 0, bodyMat); // heavy full-underlug barrel
      addBox(0.16, 0.016, 0.028, 0.22, 0.074, 0, darkMetalMat); // top rib
      addBox(0.058, 0.13, 0.038, 0.0, -0.042, 0, woodMat, 0.34); // walnut revolver grip
      addBox(0.024, 0.024, 0.018, 0.01, 0.058, 0, chromeMat); // hammer spur
      return group;
    }

    if (weaponId === 'deagle') {
      // Massive brushed chrome Desert Eagle with triangular heavy barrel & black grip
      addBox(0.24, 0.05, 0.046, 0.1, 0.008, 0, darkMetalMat);
      addBox(0.32, 0.058, 0.05, 0.14, 0.046, 0, chromeMat, 0, 0, 0, boltGroup);
      addBox(0.22, 0.018, 0.036, 0.19, 0.079, 0, darkMetalMat); // top rail
      addBox(0.072, 0.14, 0.046, 0.01, -0.045, 0, polymerMat, 0.24);
      addBox(0.052, 0.08, 0.034, -0.01, -0.105, 0, darkMetalMat, 0.24, 0, 0, magGroup);
      addCyl(0.02, 0.02, 0.05, 0.31, 0.046, 0, darkMetalMat, 'x', 8); // big .50 bore
      return group;
    }

    if (weaponId === 'tec9') {
      // Perforated tubular barrel shroud + forward-mounted extended stick magazine
      addBox(0.22, 0.058, 0.048, 0.09, 0.024, 0, polymerMat);
      addBox(0.2, 0.038, 0.044, 0.09, 0.054, 0, bodyMat, 0, 0, 0, boltGroup);
      addCyl(0.024, 0.024, 0.17, 0.27, 0.045, 0, darkMetalMat, 'x', 10); // barrel shroud
      addCyl(0.027, 0.027, 0.02, 0.22, 0.045, 0, gunmetalMat, 'x', 10);
      addCyl(0.027, 0.027, 0.02, 0.28, 0.045, 0, gunmetalMat, 'x', 10);
      addBox(0.044, 0.17, 0.036, 0.17, -0.07, 0, darkMetalMat, -0.14, 0, 0, magGroup); // forward stick mag
      addBox(0.056, 0.125, 0.04, 0.01, -0.04, 0, polymerMat, 0.2);
      return group;
    }

    if (weaponId === 'cz75') {
      // Machine pistol with spare mag mounted forward as foregrip + extended mag
      addBox(0.25, 0.046, 0.042, 0.1, 0.012, 0, bodyMat);
      addBox(0.26, 0.04, 0.04, 0.11, 0.042, 0, darkMetalMat, 0, 0, 0, boltGroup);
      addCyl(0.014, 0.014, 0.06, 0.26, 0.042, 0, chromeMat, 'x', 8);
      addBox(0.058, 0.14, 0.038, 0.01, -0.048, 0, polymerMat, 0.22);
      addBox(0.044, 0.07, 0.032, -0.008, -0.105, 0, darkMetalMat, 0.22, 0, 0, magGroup);
      addBox(0.042, 0.12, 0.034, 0.175, -0.055, 0, darkMetalMat, -0.18); // forward spare mag grip
      return group;
    }

    if (weaponId === 'usp') {
      // Tactical USP-S with two-tone slide, tall sights & matte suppressor
      addBox(0.25, 0.05, 0.044, 0.1, 0.01, 0, polymerMat);
      addBox(0.26, 0.044, 0.046, 0.11, 0.042, 0, bodyMat, 0, 0, 0, boltGroup);
      addBox(0.02, 0.016, 0.016, 0.22, 0.068, 0, chromeMat, 0, 0, 0, boltGroup); // tall front sight
      addBox(0.062, 0.128, 0.042, 0.015, -0.042, 0, accentMat, 0.22);
      addBox(0.046, 0.068, 0.034, -0.005, -0.098, 0, darkMetalMat, 0.22, 0, 0, magGroup);
      addCyl(0.023, 0.023, 0.21, 0.35, 0.038, 0, darkMetalMat, 'x', 12); // suppressor
      addCyl(0.025, 0.025, 0.02, 0.26, 0.038, 0, chromeMat, 'x', 12);
      return group;
    }

    if (weaponId === 'fiveseven') {
      // Long sleek FN 5.7 polymer-shrouded slide + tall mag base
      addBox(0.28, 0.052, 0.044, 0.12, 0.012, 0, polymerMat);
      addBox(0.29, 0.04, 0.046, 0.125, 0.044, 0, bodyMat, 0, 0, 0, boltGroup);
      addBox(0.064, 0.135, 0.042, 0.015, -0.045, 0, gunmetalMat, 0.2);
      addBox(0.058, 0.046, 0.04, -0.005, -0.105, 0, darkMetalMat, 0.2, 0, 0, magGroup); // tall mag floorplate
      return group;
    }

    if (weaponId === 'p250') {
      // Compact two-tone silver slide over dark polymer lower
      addBox(0.23, 0.048, 0.044, 0.095, 0.01, 0, polymerMat);
      addBox(0.24, 0.042, 0.045, 0.1, 0.042, 0, finishHex ? bodyMat : gunmetalMat, 0, 0, 0, boltGroup);
      addBox(0.06, 0.12, 0.042, 0.012, -0.038, 0, polymerMat, 0.22);
      addBox(0.046, 0.06, 0.032, -0.005, -0.092, 0, darkMetalMat, 0.22, 0, 0, magGroup);
      return group;
    }

    if (weaponId === 'glock') {
      // Boxy flat-top Glock with angled grip & extended 20rd mag base
      addBox(0.25, 0.046, 0.044, 0.1, 0.01, 0, polymerMat);
      addBox(0.26, 0.044, 0.045, 0.105, 0.044, 0, finishHex ? bodyMat : darkMetalMat, 0, 0, 0, boltGroup);
      addBox(0.062, 0.135, 0.042, 0.01, -0.044, 0, polymerMat, 0.28);
      addBox(0.052, 0.052, 0.036, -0.012, -0.106, 0, accentMat, 0.28, 0, 0, magGroup);
      return group;
    }

    // p2000: Compact rounded duty pistol
    addBox(0.235, 0.05, 0.044, 0.1, 0.01, 0, polymerMat);
    addBox(0.24, 0.04, 0.044, 0.105, 0.041, 0, bodyMat, 0, 0, 0, boltGroup);
    addCyl(0.015, 0.015, 0.05, 0.24, 0.04, 0, darkMetalMat, 'x', 8);
    addBox(0.062, 0.122, 0.04, 0.015, -0.04, 0, accentMat, 0.2);
    addBox(0.046, 0.06, 0.032, -0.002, -0.094, 0, darkMetalMat, 0.2, 0, 0, magGroup);
    return group;
  }

  // =========================================================================
  // 3. SHOTGUNS (4 distinct models)
  // =========================================================================
  if (weaponId === 'nova') {
    // Classic pump-action: walnut stock + ribbed walnut pump + long tube mag
    addBox(0.23, 0.09, 0.05, -0.09, -0.01, 0, woodMat, 0.12);
    addBox(0.27, 0.082, 0.064, 0.13, 0.025, 0, bodyMat);
    addBox(0.058, 0.11, 0.044, 0.01, -0.04, 0, woodMat, 0.36);
    addCyl(0.019, 0.019, 0.62, 0.54, 0.045, 0, darkMetalMat, 'x', 10); // barrel
    addCyl(0.016, 0.016, 0.5, 0.48, 0.012, 0, gunmetalMat, 'x', 10); // tube mag
    addCyl(0.03, 0.03, 0.22, 0.41, 0.01, 0, woodMat, 'x', 10, boltGroup); // wooden pump
    return group;
  }

  if (weaponId === 'sawedoff') {
    // Chopped pistol-grip wood stock + stubby barrel + short tube
    addBox(0.11, 0.08, 0.048, -0.02, -0.025, 0, woodMat, 0.48);
    addBox(0.24, 0.082, 0.064, 0.12, 0.024, 0, gunmetalMat);
    addCyl(0.021, 0.021, 0.36, 0.41, 0.044, 0, darkMetalMat, 'x', 10);
    addCyl(0.017, 0.017, 0.28, 0.37, 0.012, 0, darkMetalMat, 'x', 10);
    addCyl(0.031, 0.031, 0.16, 0.33, 0.012, 0, woodMat, 'x', 10, boltGroup);
    return group;
  }

  if (weaponId === 'mag7') {
    // Boxy CQB SWAT shotgun with vertical box mag in grip & flat carry rail
    addBox(0.32, 0.105, 0.072, 0.15, 0.022, 0, bodyMat);
    addBox(0.22, 0.03, 0.048, 0.16, 0.085, 0, darkMetalMat); // flat carry rail
    addBox(0.17, 0.075, 0.068, 0.38, 0.018, 0, polymerMat, 0, 0, 0, boltGroup); // chunky forend
    addBox(0.072, 0.155, 0.048, 0.05, -0.06, 0, polymerMat, 0.18); // grip
    addBox(0.064, 0.11, 0.044, 0.035, -0.125, 0, darkMetalMat, 0.18, 0, 0, magGroup); // exposed box mag
    addBox(0.22, 0.048, 0.048, 0.52, 0.035, 0, darkMetalMat); // squared heavy barrel shroud
    return group;
  }

  if (weaponId === 'xm1014') {
    // Tactical semi-auto shotgun with collapsible stock, shell saddle & rail
    addCyl(0.022, 0.022, 0.2, -0.07, 0.015, 0, darkMetalMat, 'x', 8);
    addBox(0.08, 0.125, 0.048, -0.15, -0.008, 0, polymerMat); // buttplate
    addBox(0.3, 0.084, 0.066, 0.14, 0.025, 0, bodyMat);
    addBox(0.05, 0.018, 0.014, 0.18, 0.032, 0.038, chromeMat, 0, 0, 0, boltGroup); // bolt handle
    addBox(0.14, 0.042, 0.078, 0.13, 0.022, 0, accentMat); // side shell saddle
    addBox(0.062, 0.125, 0.044, 0.02, -0.055, 0, polymerMat, 0.26);
    addBox(0.24, 0.062, 0.062, 0.4, 0.02, 0, polymerMat); // ribbed forend
    addCyl(0.018, 0.018, 0.58, 0.56, 0.044, 0, darkMetalMat, 'x', 10);
    addCyl(0.016, 0.016, 0.48, 0.52, 0.014, 0, gunmetalMat, 'x', 10);
    return group;
  }

  // =========================================================================
  // 4. LMGs (2 distinct models)
  // =========================================================================
  if (weaponId === 'negev') {
    // Compact Israeli SAW: huge ammo drum, ventilated barrel shroud, skeleton stock & bipod
    addBox(0.22, 0.028, 0.046, -0.08, 0.03, 0, darkMetalMat);
    addBox(0.22, 0.024, 0.042, -0.09, -0.03, 0, darkMetalMat, -0.18);
    addBox(0.03, 0.11, 0.052, -0.18, 0.0, 0, polymerMat);
    addBox(0.36, 0.105, 0.078, 0.16, 0.024, 0, bodyMat);
    addBox(0.055, 0.02, 0.022, 0.2, 0.036, -0.044, darkMetalMat, 0, 0, 0, boltGroup);
    addBox(0.064, 0.13, 0.046, 0.03, -0.06, 0, polymerMat, 0.24);
    addCyl(0.072, 0.072, 0.12, 0.19, -0.08, 0, gunmetalMat, 'z', 14, magGroup); // 150rd drum
    addBox(0.28, 0.078, 0.072, 0.46, 0.028, 0, gunmetalMat); // ventilated shroud
    addCyl(0.022, 0.022, 0.34, 0.72, 0.036, 0, darkMetalMat, 'x', 10);
    addBipod(0.56, -0.01, true);
    return group;
  }

  if (weaponId === 'm249') {
    // Classic M249 SAW: green/slate ammo box, brass belt link, heat shield & carry handle
    addBox(0.23, 0.095, 0.056, -0.09, 0.0, 0, polymerMat);
    addBox(0.38, 0.115, 0.084, 0.17, 0.028, 0, bodyMat);
    addBox(0.055, 0.02, 0.022, 0.2, 0.038, -0.046, darkMetalMat, 0, 0, 0, boltGroup);
    addBox(0.14, 0.025, 0.025, 0.18, 0.12, -0.03, darkMetalMat); // carry handle
    addBox(0.064, 0.13, 0.046, 0.02, -0.06, 0, polymerMat, 0.22);
    addBox(0.135, 0.15, 0.13, 0.19, -0.095, 0, oliveMat, 0, 0, 0, magGroup); // 100rd box mag
    addBox(0.05, 0.045, 0.024, 0.18, 0.035, 0.052, brassMat, 0, 0, 0, magGroup); // visible brass ammo belt
    addBox(0.28, 0.082, 0.076, 0.48, 0.032, 0, darkMetalMat); // perforated heat shield
    addCyl(0.024, 0.024, 0.36, 0.76, 0.04, 0, darkMetalMat, 'x', 10);
    addBipod(0.6, -0.01, true);
    return group;
  }

  // =========================================================================
  // 5. SMGs (7 distinct models)
  // =========================================================================
  if (weaponId === 'mac10') {
    // Boxy sheet-metal brick with grip-fed stick mag + folded wire stock
    addBox(0.28, 0.095, 0.062, 0.15, 0.03, 0, bodyMat);
    addCyl(0.014, 0.014, 0.04, 0.18, 0.088, 0, darkMetalMat, 'y', 8, boltGroup); // top cocking knob
    addBox(0.2, 0.02, 0.052, -0.02, 0.07, 0, gunmetalMat); // folded wire stock
    addBox(0.06, 0.145, 0.044, 0.09, -0.05, 0, polymerMat, 0.12);
    addBox(0.046, 0.13, 0.036, 0.07, -0.14, 0, darkMetalMat, 0.12, 0, 0, magGroup); // stick mag out of grip
    addCyl(0.022, 0.022, 0.14, 0.35, 0.035, 0, darkMetalMat, 'x', 10);
    return group;
  }

  if (weaponId === 'mp9') {
    // Sleek polymer machine pistol with integrated vertical foregrip & translucent mag
    addBox(0.28, 0.088, 0.062, 0.14, 0.028, 0, bodyMat);
    addBox(0.048, 0.02, 0.028, 0.04, 0.055, 0, darkMetalMat, 0, 0, 0, boltGroup);
    addBox(0.2, 0.026, 0.04, -0.07, 0.032, 0, polymerMat); // folding skeleton stock
    addBox(0.06, 0.13, 0.044, 0.08, -0.055, 0, polymerMat, 0.22);
    addBox(0.046, 0.14, 0.036, 0.06, -0.14, 0, smokedMagMat, 0.22, 0, 0, magGroup); // translucent stick mag
    addBox(0.044, 0.105, 0.038, 0.25, -0.048, 0, polymerMat, -0.08); // integrated foregrip
    addCyl(0.017, 0.017, 0.14, 0.34, 0.035, 0, darkMetalMat, 'x', 8);
    return group;
  }

  if (weaponId === 'ump45') {
    // Chunky HK polymer receiver + long straight vertical .45 mag + folding stock
    addBox(0.22, 0.065, 0.046, -0.09, 0.01, 0, polymerMat);
    addBox(0.04, 0.11, 0.05, -0.19, -0.005, 0, polymerMat);
    addBox(0.32, 0.095, 0.068, 0.15, 0.025, 0, bodyMat);
    addBox(0.045, 0.018, 0.022, 0.24, 0.058, -0.038, darkMetalMat, 0, 0, 0, boltGroup); // HK slap handle
    addBox(0.062, 0.13, 0.044, 0.03, -0.055, 0, polymerMat, 0.24);
    addBox(0.056, 0.21, 0.04, 0.17, -0.095, 0, darkMetalMat, -0.06, 0, 0, magGroup); // straight .45 mag
    addBox(0.18, 0.072, 0.064, 0.38, 0.024, 0, polymerMat);
    addCyl(0.018, 0.018, 0.16, 0.53, 0.034, 0, darkMetalMat, 'x', 8);
    return group;
  }

  if (weaponId === 'bizon') {
    // AK receiver + triangle folding stock + unmistakable fat helical drum under barrel
    addBox(0.21, 0.028, 0.044, -0.08, 0.035, 0, darkMetalMat);
    addBox(0.21, 0.024, 0.044, -0.09, -0.02, 0, darkMetalMat, -0.2);
    addBox(0.032, 0.11, 0.05, -0.18, 0.005, 0, darkMetalMat);
    addBox(0.32, 0.082, 0.064, 0.14, 0.026, 0, bodyMat);
    addBox(0.045, 0.016, 0.022, 0.2, 0.036, -0.038, chromeMat, 0, 0, 0, boltGroup);
    addBox(0.06, 0.125, 0.044, 0.02, -0.055, 0, polymerMat, 0.25);
    addCyl(0.045, 0.045, 0.28, 0.33, -0.028, 0, gunmetalMat, 'x', 12, magGroup); // helical drum tube!
    addCyl(0.017, 0.017, 0.22, 0.46, 0.034, 0, darkMetalMat, 'x', 8);
    return group;
  }

  if (weaponId === 'mp7') {
    // Compact HK PDW: grip-fed mag + vertical foregrip + micro reflex sight + telescoping rails
    addBox(0.3, 0.092, 0.062, 0.14, 0.028, 0, bodyMat);
    addBox(0.045, 0.022, 0.028, 0.03, 0.055, 0, darkMetalMat, 0, 0, 0, boltGroup);
    addBox(0.18, 0.06, 0.052, -0.06, 0.018, 0, darkMetalMat);
    addBox(0.06, 0.13, 0.044, 0.06, -0.055, 0, polymerMat, 0.2);
    addBox(0.046, 0.135, 0.038, 0.04, -0.14, 0, darkMetalMat, 0.2, 0, 0, magGroup); // grip-fed mag
    addBox(0.042, 0.095, 0.036, 0.25, -0.045, 0, polymerMat, -0.06); // foregrip
    addBox(0.065, 0.032, 0.036, 0.14, 0.09, 0, darkMetalMat); // micro reflex optic
    addCyl(0.016, 0.016, 0.18, 0.37, 0.034, 0, darkMetalMat, 'x', 8);
    return group;
  }

  if (weaponId === 'mp5sd') {
    // Classic MP5SD: solid A2 stock + curved steel mag + thick ribbed integrated suppressor
    addBox(0.22, 0.09, 0.052, -0.09, 0.0, 0, polymerMat);
    addBox(0.3, 0.082, 0.064, 0.14, 0.026, 0, bodyMat);
    addBox(0.045, 0.018, 0.022, 0.24, 0.056, -0.036, darkMetalMat, 0, 0, 0, boltGroup);
    addBox(0.06, 0.125, 0.044, 0.02, -0.055, 0, polymerMat, 0.24);
    addCurvedMag(0.16, -0.065, 0.046, 0.17, 0.038, darkMetalMat, -0.2);
    addCyl(0.035, 0.035, 0.34, 0.45, 0.028, 0, darkMetalMat, 'x', 12); // integrated SD suppressor
    addBox(0.024, 0.038, 0.024, 0.32, 0.072, 0, darkMetalMat); // front drum sight
    return group;
  }

  if (weaponId === 'p90') {
    // Futuristic FN P90 bullpup with horizontal top translucent 50rd mag & thumbhole chassis
    addBox(0.46, 0.115, 0.068, 0.12, 0.012, 0, bodyMat);
    addBox(0.16, 0.048, 0.06, -0.05, 0.01, 0, polymerMat); // buttplate
    addBox(0.056, 0.105, 0.044, 0.19, -0.045, 0, polymerMat, 0.28); // forward thumb grip
    addBox(0.3, 0.032, 0.052, 0.12, 0.082, 0, smokedMagMat, 0, 0, 0, magGroup); // iconic horizontal top 50rd mag!
    addBox(0.04, 0.022, 0.02, 0.22, 0.048, -0.038, darkMetalMat, 0, 0, 0, boltGroup);
    addBox(0.08, 0.052, 0.042, 0.29, 0.088, 0, darkMetalMat); // tall reflex optic bridge
    addCyl(0.017, 0.017, 0.14, 0.41, 0.03, 0, darkMetalMat, 'x', 8);
    return group;
  }

  // =========================================================================
  // 6. RIFLES (7 distinct models)
  // =========================================================================
  if (weaponId === 'galil') {
    // Tubular folding skeleton stock + long curved 35rd mag + ventilated handguard + bipod
    addBox(0.22, 0.024, 0.044, -0.08, 0.035, 0, gunmetalMat);
    addBox(0.22, 0.022, 0.044, -0.09, -0.02, 0, gunmetalMat, -0.18);
    addBox(0.035, 0.105, 0.05, -0.18, 0.005, 0, polymerMat);
    addBox(0.34, 0.086, 0.066, 0.15, 0.024, 0, bodyMat);
    addBox(0.048, 0.022, 0.024, 0.22, 0.042, -0.038, chromeMat, 0, 0, 0, boltGroup);
    addBox(0.06, 0.13, 0.044, 0.02, -0.058, 0, polymerMat, 0.26);
    addCurvedMag(0.18, -0.068, 0.054, 0.19, 0.042, darkMetalMat, -0.22);
    addBox(0.23, 0.072, 0.064, 0.42, 0.024, 0, polymerMat);
    addCyl(0.018, 0.018, 0.28, 0.66, 0.035, 0, darkMetalMat, 'x', 8);
    addBipod(0.5, -0.012, true);
    return group;
  }

  if (weaponId === 'famas') {
    // Bullpup with tall full-length carrying handle arch + rear mag + oversized trigger guard
    addBox(0.46, 0.1, 0.068, 0.09, 0.015, 0, bodyMat);
    addBox(0.045, 0.125, 0.066, -0.13, 0.0, 0, polymerMat); // rear buttpad
    addBox(0.34, 0.036, 0.044, 0.12, 0.105, 0, polymerMat); // iconic long carry handle!
    addBox(0.04, 0.02, 0.018, 0.14, 0.078, 0, darkMetalMat, 0, 0, 0, boltGroup);
    addBox(0.036, 0.05, 0.04, -0.02, 0.075, 0, polymerMat);
    addBox(0.036, 0.05, 0.04, 0.26, 0.075, 0, polymerMat);
    addBox(0.058, 0.125, 0.044, 0.12, -0.052, 0, polymerMat, 0.22); // forward pistol grip
    addBox(0.058, 0.16, 0.042, -0.04, -0.075, 0, darkMetalMat, -0.08, 0, 0, magGroup); // bullpup rear mag
    addCyl(0.017, 0.017, 0.26, 0.44, 0.034, 0, darkMetalMat, 'x', 8);
    return group;
  }

  if (weaponId === 'ak47') {
    // Classic Kalashnikov: slanted walnut stock, banana mag, two-piece wood handguard + gas tube
    addBox(0.23, 0.095, 0.052, -0.1, -0.012, 0, woodMat, 0.16);
    addBox(0.35, 0.086, 0.066, 0.16, 0.025, 0, bodyMat);
    addBox(0.052, 0.022, 0.024, 0.22, 0.036, -0.04, chromeMat, 0, 0, 0, boltGroup); // AK charging handle
    addBox(0.062, 0.13, 0.046, 0.03, -0.058, 0, woodMat, 0.28);
    addCurvedMag(0.19, -0.068, 0.056, 0.19, 0.044, gunmetalMat, -0.28); // steep banana mag
    addBox(0.24, 0.074, 0.064, 0.44, 0.022, 0, woodMat); // iconic wooden handguard
    addCyl(0.014, 0.014, 0.2, 0.44, 0.064, 0, darkMetalMat, 'x', 8); // exposed gas tube
    addCyl(0.018, 0.018, 0.34, 0.7, 0.036, 0, darkMetalMat, 'x', 8);
    addBox(0.024, 0.046, 0.02, 0.78, 0.062, 0, darkMetalMat); // front sight post
    return group;
  }

  if (weaponId === 'm4a1s') {
    // Sleek blacked-out carbine with short straight 20rd mag, slim shroud, holo sight & suppressor
    addBox(0.21, 0.09, 0.05, -0.09, 0.005, 0, polymerMat);
    addBox(0.34, 0.084, 0.066, 0.16, 0.024, 0, bodyMat);
    addBox(0.045, 0.02, 0.032, 0.02, 0.054, 0, darkMetalMat, 0, 0, 0, boltGroup); // charging handle
    addBox(0.062, 0.128, 0.044, 0.03, -0.058, 0, polymerMat, 0.26);
    addBox(0.056, 0.13, 0.04, 0.19, -0.065, 0, gunmetalMat, -0.05, 0, 0, magGroup); // 20rd straight short mag
    addCyl(0.032, 0.032, 0.24, 0.44, 0.026, 0, darkMetalMat, 'x', 10); // slim round handguard
    addBox(0.07, 0.042, 0.042, 0.16, 0.084, 0, darkMetalMat); // EOTech-style holo sight
    addCyl(0.028, 0.028, 0.28, 0.78, 0.03, 0, darkMetalMat, 'x', 12); // long suppressor!
    return group;
  }

  if (weaponId === 'm4a4') {
    // Classic quad-rail M4 with crane stock, vertical foregrip, curved STANAG mag & A2 sight
    addBox(0.22, 0.1, 0.056, -0.09, 0.005, 0, accentMat);
    addBox(0.34, 0.086, 0.068, 0.16, 0.024, 0, bodyMat);
    addBox(0.045, 0.02, 0.032, 0.02, 0.054, 0, darkMetalMat, 0, 0, 0, boltGroup);
    addBox(0.062, 0.128, 0.044, 0.03, -0.058, 0, polymerMat, 0.26);
    addCurvedMag(0.19, -0.066, 0.056, 0.175, 0.042, gunmetalMat, -0.12);
    addBox(0.24, 0.076, 0.068, 0.44, 0.026, 0, gunmetalMat); // quad-rail handguard
    addBox(0.042, 0.095, 0.038, 0.42, -0.045, 0, polymerMat); // vertical foregrip!
    addBox(0.04, 0.05, 0.024, 0.56, 0.058, 0, darkMetalMat); // A2 triangle front sight
    addCyl(0.017, 0.017, 0.26, 0.68, 0.035, 0, darkMetalMat, 'x', 8);
    return group;
  }

  if (weaponId === 'sg553') {
    // Swiss Krieg-553: ribbed handguard, translucent smoked curved mag & tactical ACOG scope
    addBox(0.21, 0.085, 0.048, -0.09, 0.005, 0, polymerMat);
    addBox(0.35, 0.088, 0.068, 0.16, 0.025, 0, bodyMat);
    addBox(0.045, 0.02, 0.022, 0.22, 0.038, -0.038, darkMetalMat, 0, 0, 0, boltGroup);
    addBox(0.062, 0.128, 0.044, 0.03, -0.058, 0, polymerMat, 0.25);
    addCurvedMag(0.19, -0.068, 0.056, 0.18, 0.042, smokedMagMat, -0.18);
    addBox(0.23, 0.074, 0.066, 0.43, 0.025, 0, polymerMat);
    addCyl(0.018, 0.018, 0.26, 0.66, 0.035, 0, darkMetalMat, 'x', 8);
    addScope(0.16, 0.096, 0.18, 0.028, 0.06);
    return group;
  }

  if (weaponId === 'aug') {
    // Olive-green bullpup chassis, rear mag, angled front grip & elevated Swarovski tube optic
    addBox(0.5, 0.11, 0.07, 0.11, 0.014, 0, oliveMat);
    addBox(0.048, 0.125, 0.068, -0.13, 0.0, 0, polymerMat);
    addBox(0.042, 0.018, 0.022, 0.24, 0.054, -0.04, darkMetalMat, 0, 0, 0, boltGroup);
    addBox(0.058, 0.125, 0.044, 0.14, -0.052, 0, oliveMat, 0.24);
    addBox(0.044, 0.1, 0.036, 0.34, -0.048, 0, polymerMat, -0.18); // angled folding foregrip
    addCurvedMag(0.0, -0.075, 0.056, 0.17, 0.042, smokedMagMat, -0.12); // rear bullpup mag
    addCyl(0.017, 0.017, 0.28, 0.5, 0.036, 0, darkMetalMat, 'x', 8);
    addScope(0.17, 0.108, 0.2, 0.024, 0.08);
    return group;
  }

  // =========================================================================
  // 7. SNIPERS (4 distinct models)
  // =========================================================================
  if (weaponId === 'scout') {
    // Sleek lightweight grey polymer stock, thin floating barrel & forward scout scope
    addBox(0.23, 0.09, 0.054, -0.08, -0.004, 0, bodyMat);
    addBox(0.4, 0.084, 0.066, 0.18, 0.024, 0, bodyMat);
    addBox(0.05, 0.018, 0.028, 0.16, 0.048, -0.042, chromeMat, 0, 0, 0, boltGroup); // bolt handle
    addBox(0.06, 0.12, 0.046, 0.03, -0.052, 0, polymerMat, 0.3);
    addBox(0.068, 0.075, 0.044, 0.22, -0.034, 0, darkMetalMat, 0, 0, 0, magGroup);
    addBox(0.24, 0.062, 0.06, 0.44, 0.016, 0, polymerMat);
    addCyl(0.015, 0.017, 0.42, 0.72, 0.038, 0, darkMetalMat, 'x', 8); // thin floating barrel
    addBipod(0.48, -0.01, true);
    addScope(0.25, 0.095, 0.24, 0.028, 0.09);
    return group;
  }

  if (weaponId === 'awp') {
    // Iconic OD green AWM thumbhole chassis, heavy fluted barrel, box muzzle brake & huge scope
    addBox(0.25, 0.115, 0.058, -0.1, 0.0, 0, oliveMat);
    addBox(0.09, 0.036, 0.056, -0.12, 0.068, 0, polymerMat); // cheek riser
    addBox(0.42, 0.092, 0.072, 0.18, 0.022, 0, oliveMat);
    addBox(0.055, 0.02, 0.032, 0.14, 0.048, -0.045, chromeMat, 0, 0, 0, boltGroup); // bolt handle
    addBox(0.062, 0.128, 0.048, 0.04, -0.055, 0, oliveMat, 0.26);
    addBox(0.072, 0.11, 0.046, 0.22, -0.055, 0, darkMetalMat, -0.06, 0, 0, magGroup); // AWM 5rd mag
    addBox(0.28, 0.068, 0.064, 0.46, 0.018, 0, oliveMat);
    addCyl(0.022, 0.024, 0.48, 0.78, 0.04, 0, darkMetalMat, 'x', 10); // heavy barrel
    addBox(0.068, 0.054, 0.052, 1.03, 0.04, 0, darkMetalMat); // iconic rectangular muzzle brake!
    addBipod(0.54, -0.014, true);
    addScope(0.2, 0.108, 0.34, 0.038, 0.12);
    return group;
  }

  if (weaponId === 'g3sg1') {
    // Classic HK G3SG1: solid black stock, wide fluted handguard, 20rd mag & claw-mount scope
    addBox(0.24, 0.098, 0.054, -0.09, 0.0, 0, polymerMat);
    addBox(0.4, 0.088, 0.068, 0.18, 0.024, 0, bodyMat);
    addBox(0.045, 0.018, 0.024, 0.32, 0.058, -0.04, darkMetalMat, 0, 0, 0, boltGroup);
    addBox(0.062, 0.128, 0.044, 0.02, -0.058, 0, polymerMat, 0.26);
    addBox(0.068, 0.175, 0.044, 0.18, -0.075, 0, darkMetalMat, -0.05, 0, 0, magGroup); // long 20rd .308 mag
    addBox(0.28, 0.074, 0.068, 0.48, 0.022, 0, polymerMat); // wide G3 handguard
    addCyl(0.019, 0.019, 0.38, 0.78, 0.036, 0, darkMetalMat, 'x', 10);
    addBipod(0.55, -0.014, true);
    addScope(0.18, 0.104, 0.28, 0.034, 0.1);
    return group;
  }

  // scar20: Two-tone desert-tan/slate monolithic SCAR chassis + UGG-boot stock + precision barrel
  addBox(0.25, 0.112, 0.058, -0.1, 0.005, 0, tanMat);
  addBox(0.1, 0.032, 0.054, -0.11, 0.07, 0, polymerMat); // cheekpiece
  addBox(0.54, 0.096, 0.072, 0.24, 0.026, 0, tanMat); // long monolithic upper receiver
  addBox(0.048, 0.02, 0.026, 0.22, 0.046, -0.042, darkMetalMat, 0, 0, 0, boltGroup);
  addBox(0.062, 0.128, 0.044, 0.02, -0.058, 0, polymerMat, 0.25);
  addBox(0.068, 0.165, 0.044, 0.18, -0.07, 0, tanMat, -0.04, 0, 0, magGroup); // 20rd SSR mag
  addBox(0.042, 0.095, 0.038, 0.42, -0.046, 0, polymerMat); // vertical grip
  addCyl(0.021, 0.023, 0.44, 0.71, 0.034, 0, darkMetalMat, 'x', 10);
  addBox(0.058, 0.046, 0.044, 0.94, 0.034, 0, darkMetalMat); // muzzle brake
  addScope(0.2, 0.112, 0.32, 0.036, 0.11);
  return group;
}

// ---------------------------------------------------------------------------
// Composite 3D Human Tactical Operator Rig (Live & Ragdoll)
// ---------------------------------------------------------------------------
export interface AgentRig3D {
  root: THREE.Group;
  playerRing: THREE.Mesh;
  hips: THREE.Group;
  legLPivot: THREE.Group;
  legRPivot: THREE.Group;
  kneeLPivot: THREE.Group;
  kneeRPivot: THREE.Group;
  aimPivot: THREE.Group;
  armLPivot: THREE.Group;
  armRPivot: THREE.Group;
  elbowLPivot: THREE.Group;
  elbowRPivot: THREE.Group;
  weaponMount: THREE.Group;
  muzzleFlash: THREE.Group;
  headGroup: THREE.Group;
  c4Backpack: THREE.Group;
  reloadRing: THREE.Mesh;
  blindRing: THREE.Mesh;
  callsignSprite: THREE.Sprite | null;
  inkMat: THREE.MeshStandardMaterial;
  vestMat: THREE.MeshStandardMaterial;
  collarMat: THREE.MeshStandardMaterial;
  headMat: THREE.MeshStandardMaterial;
  currentWeaponKey: string;
  weaponGroup: THREE.Group | null;
  skinKey: string;
}

const HUMAN_SKIN_TONES = [0xe4b898, 0xd49d7a, 0xebc2a6, 0xbb8059, 0x8f5a3d, 0xc9916d];
const HUMAN_HAIR_TONES = [0x221915, 0x36261b, 0x17181d, 0x4c3625, 0x2d221c];
const HUMAN_IRIS_TONES = [0x283848, 0x3f2d1f, 0x2f4338, 0x1f252e, 0x4d3a27];

function hashSkinSeed(team: Team, skin?: CharacterCustomization): number {
  const seedStr = `${team}_${skin?.callsign ?? ''}_${skin?.headgear ?? 'def'}_${skin?.vest ?? 'def'}_${skin?.ink ?? ''}`;
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickDeterministicTone(
  palette: number[],
  team: Team,
  skin?: CharacterCustomization,
  salt = 0
): number {
  return palette[(hashSkinSeed(team, skin) + salt * 7) % palette.length];
}

function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let cachedClothTex: THREE.CanvasTexture | null = null;
function getTacticalClothBumpTexture(): THREE.CanvasTexture {
  if (cachedClothTex) return cachedClothTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(10421);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  // Ripstop crosshatch grid
  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = y % 16 === 0 ? '#5e5e5e' : y % 8 === 0 ? '#707070' : '#909090';
    ctx.fillRect(0, y, size, y % 16 === 0 ? 2 : 1);
  }
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = x % 16 === 0 ? 'rgba(65,65,65,0.65)' : x % 8 === 0 ? 'rgba(90,90,90,0.4)' : 'rgba(205,205,205,0.28)';
    ctx.fillRect(x, 0, x % 16 === 0 ? 2 : 1, size);
  }
  // Subtle fabric micro-grain and soft wrinkle creases
  for (let i = 0; i < 1800; i++) {
    const v = 105 + Math.floor(rand() * 48);
    ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }
  ctx.strokeStyle = 'rgba(55,55,55,0.24)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    const y0 = rand() * size;
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(size * 0.35, y0 + (rand() - 0.5) * 24, size * 0.65, y0 + (rand() - 0.5) * 24, size, y0 + (rand() - 0.5) * 16);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
  tex.userData.shared = true;
  tex.needsUpdate = true;
  cachedClothTex = tex;
  return tex;
}

const cachedUniformAlbedo: Partial<Record<'trousers' | 'CT' | 'T', THREE.CanvasTexture>> = {};
function getUniformCamoAlbedo(kind: 'trousers' | 'CT' | 'T'): THREE.CanvasTexture {
  const existing = cachedUniformAlbedo[kind];
  if (existing) return existing;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(kind === 'CT' ? 4011 : kind === 'T' ? 8821 : 3307);

  // Near-white neutral modulation for trousers so custom inkColor & hit-flash stay exact
  if (kind === 'trousers') {
    ctx.fillStyle = '#ececec';
    ctx.fillRect(0, 0, size, size);
    const tones = ['rgba(170,175,180,0.34)', 'rgba(205,208,212,0.28)', 'rgba(135,140,148,0.24)'];
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = tones[i % tones.length];
      ctx.beginPath();
      ctx.ellipse(rand() * size, rand() * size, 12 + rand() * 30, 8 + rand() * 20, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle tactical seam lines
    ctx.strokeStyle = 'rgba(105,110,118,0.32)';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, size - 20, size - 20);
    ctx.beginPath();
    ctx.moveTo(size * 0.5, 0);
    ctx.lineTo(size * 0.5, size);
    ctx.stroke();
  } else if (kind === 'CT') {
    // Urban tactical slate-navy BDU multicam
    ctx.fillStyle = '#d8e0ea';
    ctx.fillRect(0, 0, size, size);
    const blobs = ['rgba(145,160,180,0.42)', 'rgba(92,108,132,0.36)', 'rgba(198,208,220,0.38)', 'rgba(65,78,98,0.3)'];
    for (let i = 0; i < 64; i++) {
      ctx.fillStyle = blobs[i % blobs.length];
      ctx.beginPath();
      ctx.ellipse(rand() * size, rand() * size, 10 + rand() * 28, 6 + rand() * 16, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Arid olive/khaki tactical camo for T side
    ctx.fillStyle = '#e5dfd1';
    ctx.fillRect(0, 0, size, size);
    const blobs = ['rgba(148,134,104,0.42)', 'rgba(104,96,74,0.38)', 'rgba(192,182,154,0.38)', 'rgba(72,66,54,0.32)'];
    for (let i = 0; i < 68; i++) {
      ctx.fillStyle = blobs[i % blobs.length];
      ctx.beginPath();
      ctx.ellipse(rand() * size, rand() * size, 11 + rand() * 28, 6 + rand() * 18, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Fine fabric weave cross-threads
  ctx.fillStyle = 'rgba(0,0,0,0.05)';
  for (let y = 0; y < size; y += 4) ctx.fillRect(0, y, size, 1);
  for (let x = 0; x < size; x += 4) ctx.fillRect(x, 0, 1, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.5);
  tex.userData.shared = true;
  tex.needsUpdate = true;
  cachedUniformAlbedo[kind] = tex;
  return tex;
}

let cachedCarrierTex: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } | null = null;
function getPlateCarrierTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  if (cachedCarrierTex) return cachedCarrierTex;
  const size = 256;
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const mCtx = cMap.getContext('2d')!;

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const bCtx = cBump.getContext('2d')!;

  const rand = seededRand(5519);
  mCtx.fillStyle = '#e6e6e6';
  mCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#6c6c6c';
  bCtx.fillRect(0, 0, size, size);

  // Ballistic Cordura weave noise
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const d = Math.floor(rand() * 34);
    mCtx.fillStyle = `rgba(${210 + d * 0.5},${210 + d * 0.5},${210 + d * 0.5},0.22)`;
    mCtx.fillRect(x, y, 2, 2);
    bCtx.fillStyle = `rgba(${90 + d * 2},${90 + d * 2},${90 + d * 2},0.3)`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Horizontal MOLLE webbing rows & vertical bar-tack stitches
  for (let y = 26; y < size - 16; y += 36) {
    mCtx.fillStyle = 'rgba(0,0,0,0.16)';
    mCtx.fillRect(0, y, size, 16);
    mCtx.fillStyle = 'rgba(255,255,255,0.1)';
    mCtx.fillRect(0, y + 1, size, 2);

    bCtx.fillStyle = '#b4b4b4';
    bCtx.fillRect(0, y, size, 15);
    bCtx.fillStyle = '#3f3f3f';
    bCtx.fillRect(0, y + 15, size, 3);

    for (let x = 22; x < size; x += 36) {
      mCtx.fillStyle = 'rgba(0,0,0,0.34)';
      mCtx.fillRect(x, y - 1, 3, 18);
      bCtx.fillStyle = '#2c2c2c';
      bCtx.fillRect(x, y, 3, 16);
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.userData.shared = true;
  map.needsUpdate = true;

  const bump = new THREE.CanvasTexture(cBump);
  bump.colorSpace = THREE.NoColorSpace;
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.userData.shared = true;
  bump.needsUpdate = true;

  cachedCarrierTex = { map, bump };
  return cachedCarrierTex;
}

let cachedSkinTex: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } | null = null;
function getHumanSkinTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  if (cachedSkinTex) return cachedSkinTex;
  const size = 128;
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const mCtx = cMap.getContext('2d')!;

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const bCtx = cBump.getContext('2d')!;

  const rand = seededRand(9021);
  mCtx.fillStyle = '#f5f2ef';
  mCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle organic skin tone mottling & warm subsurface variation
  for (let i = 0; i < 60; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 14;
    const warm = i % 2 === 0;
    mCtx.fillStyle = warm ? 'rgba(225,188,175,0.14)' : 'rgba(205,190,180,0.1)';
    mCtx.beginPath();
    mCtx.arc(x, y, r, 0, Math.PI * 2);
    mCtx.fill();
  }
  // Micro pores
  for (let i = 0; i < 1200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const b = 108 + Math.floor(rand() * 44);
    bCtx.fillStyle = `rgba(${b},${b},${b},0.28)`;
    bCtx.fillRect(x, y, 1.5, 1.5);
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.userData.shared = true;
  map.needsUpdate = true;

  const bump = new THREE.CanvasTexture(cBump);
  bump.colorSpace = THREE.NoColorSpace;
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.userData.shared = true;
  bump.needsUpdate = true;

  cachedSkinTex = { map, bump };
  return cachedSkinTex;
}

let cachedLeatherBump: THREE.CanvasTexture | null = null;
function getLeatherGrainBump(): THREE.CanvasTexture {
  if (cachedLeatherBump) return cachedLeatherBump;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(7123);
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1400; i++) {
    const v = 90 + Math.floor(rand() * 90);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, 1 + rand() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.userData.shared = true;
  tex.needsUpdate = true;
  cachedLeatherBump = tex;
  return tex;
}

function createLatheProfile(
  points: Array<[number, number]>,
  segments = 14
): THREE.LatheGeometry {
  const vecs = points.map(([r, y]) => new THREE.Vector2(Math.max(0.002, r), y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  geo.computeVertexNormals();
  return geo;
}

// Reusable anatomical geometry builders (fast in software GL, smooth silhouettes)
let cachedRigGeos: {
  thigh: THREE.LatheGeometry;
  shin: THREE.LatheGeometry;
  upperArm: THREE.LatheGeometry;
  forearm: THREE.LatheGeometry;
  torso: THREE.LatheGeometry;
  abdomen: THREE.LatheGeometry;
  pelvis: THREE.LatheGeometry;
  neck: THREE.LatheGeometry;
  sapiPlate: THREE.ExtrudeGeometry;
  fpForearmL: THREE.LatheGeometry;
  fpForearmR: THREE.LatheGeometry;
  bootShaft: THREE.LatheGeometry;
} | null = null;

function getAgentAnatomicalGeos() {
  if (cachedRigGeos) return cachedRigGeos;
  cachedRigGeos = {
    thigh: createLatheProfile([
      [0.062, -0.36],
      [0.068, -0.28],
      [0.078, -0.18],
      [0.089, -0.08],
      [0.094, 0.0],
    ], 12),
    shin: createLatheProfile([
      [0.049, -0.31],
      [0.056, -0.22],
      [0.071, -0.13],
      [0.069, -0.05],
      [0.062, 0.0],
    ], 12),
    upperArm: createLatheProfile([
      [0.048, -0.24],
      [0.054, -0.17],
      [0.061, -0.09],
      [0.063, -0.02],
      [0.052, 0.02],
    ], 10),
    forearm: createLatheProfile([
      [0.032, -0.22],
      [0.036, -0.15],
      [0.046, -0.07],
      [0.048, -0.02],
      [0.042, 0.01],
    ], 10),
    torso: createLatheProfile([
      [0.148, -0.16],
      [0.162, -0.08],
      [0.182, 0.02],
      [0.194, 0.09],
      [0.174, 0.14],
      [0.118, 0.165],
    ], 14),
    abdomen: createLatheProfile([
      [0.144, -0.11],
      [0.141, -0.03],
      [0.148, 0.05],
      [0.158, 0.12],
    ], 14),
    pelvis: createLatheProfile([
      [0.142, -0.08],
      [0.162, -0.02],
      [0.164, 0.05],
      [0.149, 0.1],
    ], 14),
    neck: createLatheProfile([
      [0.072, -0.06],
      [0.061, -0.01],
      [0.055, 0.05],
      [0.058, 0.085],
    ], 12),
    sapiPlate: createSapiPlateGeometry(0.285, 0.33, 0.038),
    fpForearmL: createLatheProfile([
      [0.049, -0.18],
      [0.052, -0.12],
      [0.046, -0.02],
      [0.035, 0.1],
      [0.031, 0.18],
    ], 12),
    fpForearmR: createLatheProfile([
      [0.048, -0.165],
      [0.051, -0.11],
      [0.046, -0.02],
      [0.035, 0.09],
      [0.031, 0.165],
    ], 12),
    bootShaft: createLatheProfile([
      [0.058, -0.065],
      [0.061, -0.02],
      [0.059, 0.03],
      [0.064, 0.058],
    ], 10),
  };
  for (const geo of Object.values(cachedRigGeos)) {
    geo.userData.shared = true;
  }
  return cachedRigGeos;
}

function createSapiPlateGeometry(w: number, h: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hw = w * 0.5;
  const hh = h * 0.5;
  const cutW = hw * 0.6;
  const cutY = hh * 0.64;
  shape.moveTo(-cutW, hh);
  shape.lineTo(cutW, hh);
  shape.lineTo(hw, cutY);
  shape.lineTo(hw, -hh + 0.024);
  shape.lineTo(hw - 0.024, -hh);
  shape.lineTo(-hw + 0.024, -hh);
  shape.lineTo(-hw, -hh + 0.024);
  shape.lineTo(-hw, cutY);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function createNoseGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.032);
  shape.lineTo(0.034, -0.018);
  shape.lineTo(0.022, -0.028);
  shape.lineTo(0, -0.022);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function addHeadgear3D(
  headGroup: THREE.Group,
  headgear: CharacterCustomization['headgear'] | undefined,
  team: Team,
  hairMat: THREE.MeshStandardMaterial
): void {
  const hg = headgear ?? 'default';
  const clothBump = getTacticalClothBumpTexture();
  const leatherBump = getLeatherGrainBump();

  const darkGearMat = new THREE.MeshStandardMaterial({
    color: 0x1b222e,
    bumpMap: leatherBump,
    bumpScale: 0.008,
    roughness: 0.54,
    metalness: 0.34,
  });
  const polymerMat = new THREE.MeshStandardMaterial({
    color: 0x262f3f,
    roughness: 0.48,
    metalness: 0.28,
  });

  // Reusable high-cut FAST ballistic helmet shell with rim trim & side rails
  const addFastHelmet = (shellColor: number, withCover = false) => {
    const shellMat = new THREE.MeshStandardMaterial({
      color: shellColor,
      map: withCover ? getUniformCamoAlbedo(team) : undefined,
      bumpMap: clothBump,
      bumpScale: withCover ? 0.016 : 0.006,
      roughness: withCover ? 0.78 : 0.54,
      metalness: withCover ? 0.08 : 0.24,
    });
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.165, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.57),
      shellMat
    );
    helmet.scale.set(1.09, 1.03, 0.96);
    helmet.position.set(-0.01, 0.028, 0);
    helmet.castShadow = true;
    headGroup.add(helmet);

    // Rubberized lower edge trim
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.159, 0.011, 6, 20),
      darkGearMat
    );
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(1.09, 0.95, 1);
    rim.position.set(-0.01, 0.036, 0);
    headGroup.add(rim);

    // ARC accessory rails on both temples
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.026, 0.02), polymerMat);
    railL.position.set(-0.01, 0.048, -0.154);
    const railR = railL.clone();
    railR.position.z = 0.154;
    headGroup.add(railL, railR);

    // NVG front mounting shroud
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.048, 0.068), polymerMat);
    shroud.position.set(0.162, 0.085, 0);
    shroud.rotation.z = -0.25;
    headGroup.add(shroud);

    // Rear helmet counterweight pouch
    const counter = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.058, 0.115), darkGearMat);
    counter.position.set(-0.172, 0.042, 0);
    headGroup.add(counter);

    // Sleek protective ear-pro cups (non-radio)
    const earCupL = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.034, 12), darkGearMat);
    earCupL.rotation.x = Math.PI / 2;
    earCupL.position.set(-0.016, -0.008, -0.144);
    const earCupR = earCupL.clone();
    earCupR.position.z = 0.144;
    headGroup.add(earCupL, earCupR);

    // Chinstrap webbing along jaw sides
    const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.14, 0.012), darkGearMat);
    strapL.position.set(0.028, -0.042, -0.112);
    strapL.rotation.z = 0.28;
    const strapR = strapL.clone();
    strapR.position.z = 0.112;
    headGroup.add(strapL, strapR);
  };

  // Natural short tactical hair whenever crown or back of skull is visible
  const showExposedHair =
    hg === 'shades' ||
    hg === 'halo' ||
    hg === 'beret' ||
    (hg === 'default' && team === 'T');

  if (showExposedHair) {
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.148, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    hairCap.scale.set(1.06, 1.09, 0.94);
    hairCap.position.set(-0.01, 0.026, 0);
    hairCap.rotation.z = 0.18;
    hairCap.castShadow = true;
    headGroup.add(hairCap);

    // Subtle textured front fade & back nape hair
    const backHair = new THREE.Mesh(
      new THREE.CylinderGeometry(0.128, 0.102, 0.118, 12, 1, false, Math.PI * 0.52, Math.PI * 0.96),
      hairMat
    );
    backHair.position.set(-0.032, -0.026, 0);
    headGroup.add(backHair);
  }

  if (hg === 'nvg') {
    addFastHelmet(0x1f2937, true);
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.044, 0.1), darkGearMat);
    mount.position.set(0.17, 0.064, 0);
    headGroup.add(mount);

    const nvgLensMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 1.05,
      roughness: 0.18,
      metalness: 0.25,
    });
    const tubeL = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.088, 10), darkGearMat);
    tubeL.rotation.z = Math.PI / 2;
    tubeL.position.set(0.205, 0.048, -0.042);
    const lensL = new THREE.Mesh(new THREE.CircleGeometry(0.019, 10), nvgLensMat);
    lensL.rotation.y = Math.PI / 2;
    lensL.position.set(0.25, 0.048, -0.042);
    const tubeR = tubeL.clone();
    tubeR.position.z = 0.042;
    const lensR = lensL.clone();
    lensR.position.z = 0.042;
    headGroup.add(tubeL, lensL, tubeR, lensR);
  } else if (hg === 'visor') {
    addFastHelmet(0x273549, false);
    const shield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.174, 0.172, 0.118, 16, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
      new THREE.MeshPhysicalMaterial({
        color: 0x1e405a,
        roughness: 0.12,
        metalness: 0.35,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      })
    );
    shield.rotation.y = Math.PI / 2;
    shield.position.set(0.016, 0.008, 0);
    headGroup.add(shield);
  } else if (hg === 'beret') {
    const beretMat = new THREE.MeshStandardMaterial({
      color: team === 'CT' ? 0x0f5f58 : 0x7f1d1d,
      bumpMap: clothBump,
      bumpScale: 0.014,
      roughness: 0.9,
    });
    const beretBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.146, 0.016, 6, 18),
      darkGearMat
    );
    beretBand.rotation.x = Math.PI / 2;
    beretBand.scale.set(1.06, 0.95, 1);
    beretBand.position.set(-0.008, 0.105, 0);
    const beret = new THREE.Mesh(
      new THREE.SphereGeometry(0.168, 16, 10),
      beretMat
    );
    beret.scale.set(1.08, 0.34, 0.98);
    beret.position.set(-0.022, 0.132, 0.028);
    beret.rotation.set(0.24, 0, 0.16);
    beret.castShadow = true;
    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.036, 0.034),
      new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.82, roughness: 0.25 })
    );
    badge.position.set(0.142, 0.128, 0.01);
    headGroup.add(beretBand, beret, badge);
  } else if (hg === 'cap') {
    const capMat = new THREE.MeshStandardMaterial({
      color: team === 'CT' ? 0x1e334f : 0x44403c,
      bumpMap: clothBump,
      bumpScale: 0.015,
      roughness: 0.86,
    });
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.156, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.54),
      capMat
    );
    crown.scale.set(1.06, 1.03, 0.95);
    crown.position.set(-0.006, 0.032, 0);
    crown.castShadow = true;
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.14, 0.014, 14, 1, false, -Math.PI * 0.42, Math.PI * 0.84),
      darkGearMat
    );
    brim.rotation.y = Math.PI / 2;
    brim.position.set(0.115, 0.056, 0);
    brim.rotation.z = -0.14;
    headGroup.add(crown, brim);
  } else if (hg === 'beanie') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.158, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.MeshStandardMaterial({
        color: 0x26262a,
        bumpMap: clothBump,
        bumpScale: 0.022,
        roughness: 0.94,
      })
    );
    dome.scale.set(1.06, 1.08, 0.95);
    dome.position.set(-0.008, 0.026, 0);
    const cuff = new THREE.Mesh(
      new THREE.TorusGeometry(0.148, 0.028, 8, 18),
      new THREE.MeshStandardMaterial({
        color: 0x3f3f46,
        bumpMap: clothBump,
        bumpScale: 0.022,
        roughness: 0.95,
      })
    );
    cuff.rotation.x = Math.PI / 2;
    cuff.scale.set(1.05, 0.95, 1);
    cuff.position.set(-0.006, 0.044, 0);
    headGroup.add(dome, cuff);
  } else if (hg === 'shades') {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.6 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b1220,
      roughness: 0.08,
      metalness: 0.78,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.038, 0.056), glassMat);
    lensL.position.set(0.148, 0.017, -0.046);
    lensL.rotation.y = 0.16;
    const lensR = lensL.clone();
    lensR.position.z = 0.046;
    lensR.rotation.y = -0.16;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.01, 0.036), frameMat);
    bridge.position.set(0.152, 0.024, 0);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.009, 0.01), frameMat);
    armL.position.set(0.075, 0.022, -0.118);
    const armR = armL.clone();
    armR.position.z = 0.118;
    headGroup.add(lensL, lensR, bridge, armL, armR);
  } else if (hg === 'mask') {
    const balaclavaMat = new THREE.MeshStandardMaterial({
      color: team === 'CT' ? 0x18202c : 0x201d1a,
      bumpMap: clothBump,
      bumpScale: 0.018,
      roughness: 0.92,
      metalness: 0.02,
    });
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.148, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      balaclavaMat
    );
    hood.scale.set(1.06, 1.08, 0.94);
    hood.position.set(-0.006, 0.028, 0);
    const lowerWrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.132, 0.106, 0.138, 14),
      balaclavaMat
    );
    lowerWrap.scale.set(1.07, 1, 0.92);
    lowerWrap.position.set(0.014, -0.068, 0);
    const neckGaiter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.088, 0.075, 14),
      balaclavaMat
    );
    neckGaiter.position.set(0.0, -0.135, 0);
    const backHood = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.114, 0.125, 12, 1, false, Math.PI * 0.48, Math.PI * 1.04),
      balaclavaMat
    );
    backHood.position.set(-0.018, -0.02, 0);
    headGroup.add(hood, lowerWrap, neckGaiter, backHood);
  } else if (hg === 'halo') {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.165, 0.02, 8, 22),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xeab308,
        emissiveIntensity: 0.85,
        roughness: 0.2,
        metalness: 0.85,
      })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.258;
    headGroup.add(halo);
  } else if (team === 'CT') {
    // Realistic CT high-cut ballistic helmet with wrap-around goggles on brow
    addFastHelmet(0x283548, true);

    const strap = new THREE.Mesh(
      new THREE.TorusGeometry(0.162, 0.014, 6, 18),
      darkGearMat
    );
    strap.rotation.x = Math.PI / 2;
    strap.scale.set(1.08, 0.95, 1);
    strap.position.set(-0.008, 0.062, 0);
    headGroup.add(strap);

    const goggleHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.169, 0.169, 0.056, 14, 1, true, -Math.PI * 0.28, Math.PI * 0.56),
      darkGearMat
    );
    goggleHousing.rotation.y = Math.PI / 2;
    goggleHousing.position.set(0.012, 0.062, 0);
    const goggleLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.172, 0.172, 0.044, 14, 1, true, -Math.PI * 0.25, Math.PI * 0.5),
      new THREE.MeshPhysicalMaterial({
        color: 0x1f364d,
        roughness: 0.1,
        metalness: 0.65,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        side: THREE.DoubleSide,
      })
    );
    goggleLens.rotation.y = Math.PI / 2;
    goggleLens.position.set(0.014, 0.062, 0);
    headGroup.add(goggleHousing, goggleLens);
  } else {
    // Realistic T tactical headband + wrapped shemagh neck scarf
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0x8a5228,
      bumpMap: clothBump,
      bumpScale: 0.018,
      roughness: 0.9,
    });
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.048, 16),
      bandMat
    );
    band.scale.set(1.06, 1, 0.95);
    band.position.set(-0.006, 0.05, 0);
    const knot = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.036, 0.038),
      bandMat
    );
    knot.position.set(-0.178, 0.042, 0.018);
    knot.rotation.y = 0.28;
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.098, 0.032, 8, 14),
      new THREE.MeshStandardMaterial({
        color: 0x786854,
        bumpMap: clothBump,
        bumpScale: 0.022,
        roughness: 0.94,
      })
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0.005, -0.142, 0);
    headGroup.add(band, knot, scarf);
  }
}

function createCallsignSprite(name: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.beginPath();
  ctx.roundRect(18, 12, 220, 40, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.6, 0.4, 1);
  sprite.position.set(0, 2.28, 0);
  return sprite;
}

export function createAgentRig3D(
  team: Team,
  skin?: CharacterCustomization,
  isRagdoll = false
): AgentRig3D {
  const root = new THREE.Group();
  const geos = getAgentAnatomicalGeos();

  const vestHex = resolveVestColor(skin, team);
  const teamAccentHex = team === 'CT' ? '#3b82f6' : '#f59e0b';
  const inkHex = resolveInkColor(skin);
  const seed = hashSkinSeed(team, skin);
  const clothBump = getTacticalClothBumpTexture();
  const carrierTex = getPlateCarrierTextures();
  const skinTex = getHumanSkinTextures();
  const leatherBump = getLeatherGrainBump();

  const skinToneHex = pickDeterministicTone(HUMAN_SKIN_TONES, team, skin, 1);
  const hairToneHex = pickDeterministicTone(HUMAN_HAIR_TONES, team, skin, 2);
  const irisToneHex = pickDeterministicTone(HUMAN_IRIS_TONES, team, skin, 3);
  const hasBeard = (seed % 10) < 5 && skin?.headgear !== 'mask';

  // Uniform trousers / BDU fabric (preserves customized ink & hit-flash feedback)
  const inkMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(inkHex),
    map: getUniformCamoAlbedo('trousers'),
    bumpMap: clothBump,
    bumpScale: 0.022,
    roughness: 0.86,
    metalness: 0.03,
  });
  const shirtTone = team === 'CT' ? 0x38495f : 0x5c5545;
  const shirtMat = new THREE.MeshStandardMaterial({
    color: shirtTone,
    map: getUniformCamoAlbedo(team),
    bumpMap: clothBump,
    bumpScale: 0.024,
    roughness: 0.88,
    metalness: 0.03,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(vestHex),
    map: carrierTex.map,
    bumpMap: carrierTex.bump,
    bumpScale: 0.028,
    roughness: 0.68,
    metalness: 0.12,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(teamAccentHex),
    bumpMap: clothBump,
    bumpScale: 0.012,
    roughness: 0.62,
    metalness: 0.1,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: skinToneHex,
    map: skinTex.map,
    bumpMap: skinTex.bump,
    bumpScale: 0.008,
    roughness: 0.66,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairToneHex,
    bumpMap: clothBump,
    bumpScale: 0.014,
    roughness: 0.9,
    metalness: 0.03,
  });
  const gearMat = new THREE.MeshStandardMaterial({
    color: team === 'CT' ? 0x1d2430 : 0x2a2520,
    bumpMap: clothBump,
    bumpScale: 0.016,
    roughness: 0.66,
    metalness: 0.16,
  });
  const bootLeatherMat = new THREE.MeshStandardMaterial({
    color: team === 'CT' ? 0x151922 : 0x292018,
    bumpMap: leatherBump,
    bumpScale: 0.018,
    roughness: 0.48,
    metalness: 0.12,
  });
  const rubberSoleMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d12,
    roughness: 0.92,
    metalness: 0.04,
  });
  const metalBuckleMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.34,
    metalness: 0.78,
  });

  // Deterministic animation phase offset so squads don't breathe/sway in unison
  root.userData.phaseOffset = ((seed % 1000) / 1000) * Math.PI * 2;

  // Soft ground contact shadow disc beneath live operators
  if (!isRagdoll) {
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.22, 1.22),
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.018;
    root.add(contactShadow);
  }

  // Ground player ring
  const playerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.66, 0.78, 28),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(teamAccentHex),
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      side: THREE.DoubleSide,
    })
  );
  playerRing.rotation.x = -Math.PI / 2;
  playerRing.position.y = 0.032;
  playerRing.visible = false;
  root.add(playerRing);

  const hips = new THREE.Group();
  hips.position.y = isRagdoll ? 0 : 0.78;
  root.add(hips);

  // Articulated Anatomical Human Legs (Lathe thighs/calves + contoured pads + multi-part combat boots)
  const buildLeg = (sideZ: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(0, 0, sideZ);

    const thigh = new THREE.Mesh(geos.thigh, inkMat);
    thigh.scale.set(1.06, 1, 0.96);
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    legPivot.add(thigh);

    // Rounded cargo pocket on outer thigh
    const cargoPocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.095, 0.125, 0.03),
      inkMat
    );
    cargoPocket.position.set(-0.004, -0.19, sideZ > 0 ? 0.072 : -0.072);
    legPivot.add(cargoPocket);
    const pocketFlap = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.032, 0.034),
      gearMat
    );
    pocketFlap.position.set(-0.004, -0.138, sideZ > 0 ? 0.073 : -0.073);
    legPivot.add(pocketFlap);

    // Molded tactical drop-leg holster on right thigh
    if (sideZ > 0) {
      const holster = new THREE.Mesh(
        new THREE.BoxGeometry(0.076, 0.138, 0.044),
        gearMat
      );
      holster.position.set(0.01, -0.19, 0.088);
      const legStrap = new THREE.Mesh(
        new THREE.TorusGeometry(0.084, 0.009, 6, 14),
        gearMat
      );
      legStrap.rotation.x = Math.PI / 2;
      legStrap.position.set(0, -0.2, 0);
      legPivot.add(holster, legStrap);
    }

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.36, 0);
    legPivot.add(kneePivot);

    const kneeJoint = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 10, 8),
      inkMat
    );
    kneePivot.add(kneeJoint);

    // Contoured molded curved knee pad
    const kneePad = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      gearMat
    );
    kneePad.scale.set(0.68, 1.05, 0.96);
    kneePad.position.set(0.038, -0.012, 0);
    kneePivot.add(kneePad);

    const shin = new THREE.Mesh(geos.shin, inkMat);
    shin.scale.set(1.06, 1, 0.96);
    shin.position.set(-0.004, 0, 0);
    shin.castShadow = true;
    kneePivot.add(shin);

    // Multi-part combat boot (contoured shaft + padded collar + upper + lace tongue + heel + sole)
    const bootShaft = new THREE.Mesh(geos.bootShaft, bootLeatherMat);
    bootShaft.position.set(0, -0.315, 0);
    bootShaft.castShadow = true;
    kneePivot.add(bootShaft);

    const bootUpper = new THREE.Mesh(
      new THREE.BoxGeometry(0.165, 0.068, 0.104),
      bootLeatherMat
    );
    bootUpper.position.set(0.04, -0.37, 0);
    bootUpper.castShadow = true;
    kneePivot.add(bootUpper);

    const toeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 10, 8),
      bootLeatherMat
    );
    toeCap.scale.set(1.3, 0.68, 0.98);
    toeCap.position.set(0.125, -0.378, 0);
    kneePivot.add(toeCap);

    const heelCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 10, 8),
      bootLeatherMat
    );
    heelCap.scale.set(0.95, 0.72, 0.96);
    heelCap.position.set(-0.038, -0.376, 0);
    kneePivot.add(heelCap);

    const laceRidge = new THREE.Mesh(
      new THREE.BoxGeometry(0.088, 0.038, 0.056),
      gearMat
    );
    laceRidge.position.set(0.055, -0.335, 0);
    laceRidge.rotation.z = -0.52;
    kneePivot.add(laceRidge);

    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.248, 0.028, 0.114),
      rubberSoleMat
    );
    sole.position.set(0.048, -0.405, 0);
    sole.castShadow = true;
    kneePivot.add(sole);

    return { legPivot, kneePivot };
  };

  const legL = buildLeg(-0.11);
  const legR = buildLeg(0.11);
  const legLPivot = legL.legPivot;
  const legRPivot = legR.legPivot;
  const kneeLPivot = legL.kneePivot;
  const kneeRPivot = legR.kneePivot;
  hips.add(legLPivot, legRPivot);

  // Sculpted Pelvis & Duty Belt with Tactical Pouches
  const pelvis = new THREE.Mesh(geos.pelvis, inkMat);
  pelvis.scale.set(0.76, 1, 1.12);
  pelvis.position.y = 0.02;
  pelvis.castShadow = true;
  hips.add(pelvis);

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.156, 0.158, 0.058, 16),
    gearMat
  );
  belt.scale.set(0.78, 1, 1.15);
  belt.position.y = 0.09;
  belt.castShadow = true;
  hips.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.048, 0.068), metalBuckleMat);
  buckle.position.set(0.122, 0.09, 0);
  hips.add(buckle);

  // Belt utility / IFAK medical / dump pouches (clean, zero radio)
  const dumpPouch = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.105, 0.09), gearMat);
  dumpPouch.position.set(-0.115, 0.05, -0.09);
  const ifakPouch = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.09, 0.11), gearMat);
  ifakPouch.position.set(-0.118, 0.055, 0.075);
  const pistolMagPouch = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.085, 0.062), gearMat);
  pistolMagPouch.position.set(0.015, 0.065, -0.175);
  hips.add(dumpPouch, ifakPouch, pistolMagPouch);

  // Athletic tapered lower abdomen connecting hips to ribcage
  const abdomen = new THREE.Mesh(geos.abdomen, shirtMat);
  abdomen.scale.set(0.77, 1, 1.12);
  abdomen.position.y = 0.22;
  abdomen.castShadow = true;
  hips.add(abdomen);

  const aimPivot = new THREE.Group();
  aimPivot.position.y = 0.42;
  hips.add(aimPivot);

  // Sculpted athletic ribcage / chest / trapezius
  const chest = new THREE.Mesh(geos.torso, shirtMat);
  chest.scale.set(0.78, 1, 1.15);
  chest.position.set(0, -0.02, 0);
  chest.castShadow = true;
  chest.receiveShadow = true;
  aimPivot.add(chest);

  // Contoured Beveled SAPI Plate Carrier (front & back ballistic plates + cummerbund + shoulder pads)
  const frontPlate = new THREE.Mesh(geos.sapiPlate, vestMat);
  frontPlate.rotation.y = Math.PI / 2;
  frontPlate.position.set(0.132, -0.05, 0);
  frontPlate.castShadow = true;
  frontPlate.receiveShadow = true;
  aimPivot.add(frontPlate);

  const backPlate = new THREE.Mesh(geos.sapiPlate, vestMat);
  backPlate.rotation.y = Math.PI / 2;
  backPlate.position.set(-0.132, -0.05, 0);
  backPlate.castShadow = true;
  aimPivot.add(backPlate);

  const cummerbund = new THREE.Mesh(
    new THREE.CylinderGeometry(0.168, 0.164, 0.14, 16),
    vestMat
  );
  cummerbund.scale.set(0.78, 1, 1.18);
  cummerbund.position.set(0, -0.14, 0);
  cummerbund.castShadow = true;
  aimPivot.add(cummerbund);

  const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.044, 0.072), vestMat);
  strapL.position.set(0, 0.125, -0.118);
  const strapR = strapL.clone();
  strapR.position.z = 0.118;
  aimPivot.add(strapL, strapR);

  // 3 distinct rifle magazine pouches with retention flaps & pull-tabs
  for (let i = -1; i <= 1; i++) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.13, 0.064), gearMat);
    pouch.position.set(0.166, -0.125, i * 0.074);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.036, 0.066), vestMat);
    flap.position.set(0.168, -0.078, i * 0.074);
    const magTop = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.034, 0.042), metalBuckleMat);
    magTop.position.set(0.165, -0.052, i * 0.074);
    aimPivot.add(pouch, flap, magTop);
  }

  // Upper chest admin pouch & Velcro team patch (NO radio/antenna)
  const adminPouch = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.078, 0.13), gearMat);
  adminPouch.position.set(0.158, 0.035, 0);
  const teamPatch = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.042, 0.068), collarMat);
  teamPatch.position.set(0.178, 0.04, 0);
  aimPivot.add(adminPouch, teamPatch);

  // Tactical hydration pack / field pack on back (distinguishes CT vs T silhouette from behind)
  const backPack = new THREE.Mesh(
    new THREE.BoxGeometry(team === 'CT' ? 0.078 : 0.105, team === 'CT' ? 0.28 : 0.24, team === 'CT' ? 0.17 : 0.21),
    gearMat
  );
  backPack.position.set(team === 'CT' ? -0.188 : -0.198, -0.05, 0);
  backPack.castShadow = true;
  aimPivot.add(backPack);

  // Collar & sculpted anatomical neck
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.092, 0.118, 0.062, 14),
    collarMat
  );
  collar.position.set(0, 0.145, 0);
  aimPivot.add(collar);

  const neck = new THREE.Mesh(geos.neck, headMat);
  neck.position.set(0, 0.22, 0);
  neck.castShadow = true;
  aimPivot.add(neck);

  // C4 Backpack (shown when carrying bomb)
  const c4Backpack = new THREE.Group();
  c4Backpack.position.set(-0.22, -0.04, 0);
  const packBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.28, 0.23),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, bumpMap: clothBump, bumpScale: 0.016, roughness: 0.78 })
  );
  packBody.castShadow = true;
  const packLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.036, 0.055, 0.075),
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.4,
    })
  );
  packLed.position.set(-0.068, 0.065, 0);
  c4Backpack.add(packBody, packLed);
  c4Backpack.visible = false;
  aimPivot.add(c4Backpack);

  // Articulated Anatomical Human Arms (deltoid + Lathe sleeve + rolled cuff + Lathe forearm + glove + fingers)
  const buildArm = (sideZ: number, yawToGrip: number, lenScale: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(isRagdoll ? 0 : 0.02, 0.095, sideZ);

    const shoulder = new THREE.Mesh(
      new THREE.SphereGeometry(0.072, 10, 8),
      shirtMat
    );
    shoulder.scale.set(1.04, 1.0, 0.96);
    shoulder.castShadow = true;
    armPivot.add(shoulder);

    // Shoulder Velcro unit patch
    const armPatch = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.044, 0.012), collarMat);
    armPatch.position.set(0.02, -0.045, sideZ > 0 ? 0.064 : -0.064);
    armPivot.add(armPatch);

    if (isRagdoll) {
      const upper = new THREE.Mesh(geos.upperArm, shirtMat);
      upper.scale.y = lenScale;
      upper.castShadow = true;
      armPivot.add(upper);

      const cuff = new THREE.Mesh(
        new THREE.TorusGeometry(0.052, 0.012, 6, 12),
        shirtMat
      );
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, -0.225 * lenScale, 0);
      armPivot.add(cuff);

      const elbowPivot = new THREE.Group();
      elbowPivot.position.set(0, -0.245 * lenScale, 0);
      armPivot.add(elbowPivot);

      const forearm = new THREE.Mesh(geos.forearm, headMat);
      forearm.scale.y = lenScale;
      forearm.castShadow = true;
      elbowPivot.add(forearm);

      const glove = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.064, 0.064), gearMat);
      glove.position.set(0, -0.235 * lenScale, 0);
      elbowPivot.add(glove);

      const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.036, 0.052), headMat);
      fingers.position.set(0, -0.275 * lenScale, 0);
      elbowPivot.add(fingers);

      return { armPivot, elbowPivot };
    }

    const upper = new THREE.Mesh(geos.upperArm, shirtMat);
    upper.scale.y = lenScale;
    upper.rotation.z = Math.PI / 2 + 0.16;
    upper.rotation.y = yawToGrip;
    upper.position.set(0.0, 0.0, 0.0);
    upper.castShadow = true;
    armPivot.add(upper);

    // Rolled sleeve cuff seated smoothly near elbow
    const cuffDist = 0.21 * lenScale;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.051, 0.011, 6, 12), shirtMat);
    cuff.rotation.y = Math.PI / 2 + yawToGrip;
    cuff.position.set(
      cuffDist * Math.cos(yawToGrip),
      -0.034,
      -cuffDist * Math.sin(yawToGrip)
    );
    armPivot.add(cuff);

    const elbowDist = 0.23 * lenScale;
    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(
      elbowDist * Math.cos(yawToGrip),
      -0.038,
      -elbowDist * Math.sin(yawToGrip)
    );
    armPivot.add(elbowPivot);

    const elbowPad = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), shirtMat);
    elbowPivot.add(elbowPad);

    const forearmYaw = yawToGrip * 0.45;
    const forearm = new THREE.Mesh(geos.forearm, headMat);
    forearm.scale.y = lenScale;
    forearm.rotation.z = Math.PI / 2;
    forearm.rotation.y = forearmYaw;
    forearm.castShadow = true;
    elbowPivot.add(forearm);

    const wristDist = 0.215 * lenScale;
    const wristX = wristDist * Math.cos(forearmYaw);
    const wristZ = -wristDist * Math.sin(forearmYaw);

    // Tactical watch on left wrist
    if (sideZ < 0) {
      const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.024, 12), gearMat);
      watch.rotation.z = -Math.PI / 2;
      watch.rotation.y = forearmYaw;
      watch.position.set(0.175 * lenScale * Math.cos(forearmYaw), 0, -0.175 * lenScale * Math.sin(forearmYaw));
      elbowPivot.add(watch);
    }

    // Contoured fingerless tactical glove + carbon knuckle strip + wrapped fingers
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.056, 0.054), gearMat);
    glove.rotation.y = forearmYaw;
    glove.position.set(wristX, 0, wristZ);
    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 0.054), metalBuckleMat);
    knuckle.rotation.y = forearmYaw;
    knuckle.position.set((wristDist + 0.02) * Math.cos(forearmYaw), 0.02, -(wristDist + 0.02) * Math.sin(forearmYaw));
    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.044, 0.044), headMat);
    fingers.rotation.y = forearmYaw;
    fingers.position.set((wristDist + 0.036) * Math.cos(forearmYaw), -0.008, -(wristDist + 0.036) * Math.sin(forearmYaw));
    elbowPivot.add(glove, knuckle, fingers);

    return { armPivot, elbowPivot };
  };

  const armL = buildArm(-0.218, -0.27, 1.04);
  const armR = buildArm(0.218, 0.29, 0.92);
  const armLPivot = armL.armPivot;
  const armRPivot = armR.armPivot;
  const elbowLPivot = armL.elbowPivot;
  const elbowRPivot = armR.elbowPivot;

  aimPivot.add(armLPivot, armRPivot);

  // Weapon Mount + 3D Muzzle Flash Starburst
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.32, 0.04, 0.03);
  aimPivot.add(weaponMount);

  const muzzleFlash = new THREE.Group();
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.92,
  });
  const flashCore = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 6), flashMat);
  flashCore.rotation.z = -Math.PI / 2;
  flashCore.position.x = 0.2;
  const flashHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 8),
    new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0.65,
    })
  );
  muzzleFlash.add(flashCore, flashHalo);
  muzzleFlash.visible = false;
  weaponMount.add(muzzleFlash);

  // Sculpted Anatomical Human Head (cranium, cheek/brow ridge, tapered nose, recessed sockets, almond iris eyes, ears, jaw/beard, lips)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.37, 0);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.138, 18, 14), headMat);
  cranium.scale.set(1.06, 1.12, 0.91);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const browRidge = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), headMat);
  browRidge.scale.set(0.88, 0.42, 1.85);
  browRidge.position.set(0.112, 0.044, 0);
  headGroup.add(browRidge);

  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.072, 0.112, 14), headMat);
  jaw.scale.set(1.1, 1, 0.85);
  jaw.position.set(0.032, -0.068, 0);
  jaw.castShadow = true;
  headGroup.add(jaw);

  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), headMat);
  chin.scale.set(1.12, 0.86, 0.9);
  chin.position.set(0.09, -0.104, 0);
  headGroup.add(chin);

  if (hasBeard) {
    const beardMat = new THREE.MeshStandardMaterial({
      color: hairToneHex,
      bumpMap: clothBump,
      bumpScale: 0.018,
      roughness: 0.94,
    });
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 10, -Math.PI * 0.45, Math.PI * 0.9, Math.PI * 0.48, Math.PI * 0.46), beardMat);
    beard.scale.set(1.14, 0.98, 0.88);
    beard.position.set(0.038, -0.044, 0);
    headGroup.add(beard);
  }

  // Contoured ears
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), headMat);
  earL.scale.set(0.62, 1.24, 0.34);
  earL.position.set(-0.014, -0.012, -0.124);
  const earR = earL.clone();
  earR.position.z = 0.124;
  headGroup.add(earL, earR);

  // Sculpted tapered nose bridge & tip
  const nose = new THREE.Mesh(createNoseGeometry(), headMat);
  nose.position.set(0.142, -0.014, 0);
  headGroup.add(nose);

  // Recessed subtle eye socket shadow + almond eyes + colored iris + specular glint + shaped brows
  const socketMat = new THREE.MeshStandardMaterial({ color: 0x3b2820, roughness: 0.9, transparent: true, opacity: 0.36 });
  const socketL = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), socketMat);
  socketL.scale.set(0.55, 0.72, 1.15);
  socketL.position.set(0.126, 0.018, -0.046);
  const socketR = socketL.clone();
  socketR.position.z = 0.046;
  headGroup.add(socketL, socketR);

  const browL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.011, 0.05), hairMat);
  browL.position.set(0.136, 0.038, -0.046);
  browL.rotation.x = 0.1;
  const browR = browL.clone();
  browR.position.z = 0.046;
  browR.rotation.x = -0.1;
  headGroup.add(browL, browR);

  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xedeff2, roughness: 0.32 });
  const irisMat = new THREE.MeshStandardMaterial({ color: irisToneHex, roughness: 0.22 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0b0e14 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), scleraMat);
  eyeL.scale.set(0.85, 0.72, 1.12);
  eyeL.position.set(0.131, 0.017, -0.046);
  const irisL = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), irisMat);
  irisL.position.set(0.141, 0.017, -0.046);
  const pupilL = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), pupilMat);
  pupilL.position.set(0.149, 0.017, -0.046);
  const eyeR = eyeL.clone();
  eyeR.position.z = 0.046;
  const irisR = irisL.clone();
  irisR.position.z = 0.046;
  const pupilR = pupilL.clone();
  pupilR.position.z = 0.046;
  headGroup.add(eyeL, irisL, pupilL, eyeR, irisR, pupilR);

  // Subtle natural lips
  const lipMat = new THREE.MeshStandardMaterial({ color: hasBeard ? 0x5c3c34 : 0x9b6456, roughness: 0.78 });
  const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.036, 4, 8), lipMat);
  mouth.rotation.x = Math.PI / 2;
  mouth.position.set(0.131, -0.068, 0);
  headGroup.add(mouth);

  addHeadgear3D(headGroup, skin?.headgear, team, hairMat);
  aimPivot.add(headGroup);

  // Reload & Flashblind rings above head
  const reloadRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.25, 0.03, 6, 16),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc })
  );
  reloadRing.position.set(0, 2.08, 0);
  reloadRing.rotation.x = Math.PI / 2;
  reloadRing.visible = false;
  root.add(reloadRing);

  const blindRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.27, 0.032, 6, 16),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  blindRing.position.set(0, 2.15, 0);
  blindRing.rotation.x = Math.PI / 2;
  blindRing.visible = false;
  root.add(blindRing);

  let callsignSprite: THREE.Sprite | null = null;
  if (!isRagdoll && skin?.callsign) {
    callsignSprite = createCallsignSprite(skin.callsign);
    root.add(callsignSprite);
  }

  return {
    root,
    playerRing,
    hips,
    legLPivot,
    legRPivot,
    kneeLPivot,
    kneeRPivot,
    aimPivot,
    armLPivot,
    armRPivot,
    elbowLPivot,
    elbowRPivot,
    weaponMount,
    muzzleFlash,
    headGroup,
    c4Backpack,
    reloadRing,
    blindRing,
    callsignSprite,
    inkMat,
    vestMat,
    collarMat,
    headMat,
    currentWeaponKey: '',
    weaponGroup: null,
    skinKey: JSON.stringify(skin ?? { team }),
  };
}

export interface FirstPersonViewmodel3D {
  root: THREE.Group;
  swayGroup: THREE.Group;
  actionGroup: THREE.Group;
  weaponMount: THREE.Group;
  muzzleFlash: THREE.Group;
  leftArmGroup: THREE.Group;
  rightArmGroup: THREE.Group;
  inkMat: THREE.MeshStandardMaterial;
  sleeveMat: THREE.MeshStandardMaterial;
  gloveMat: THREE.MeshStandardMaterial;
  weaponGroup: THREE.Group | null;
  currentWeaponKey: string;
}

function buildFpArticulatedHand(
  gloveMat: THREE.MeshStandardMaterial,
  knuckleMat: THREE.MeshStandardMaterial,
  skinMat: THREE.MeshStandardMaterial,
  isLeft: boolean
): THREE.Group {
  const hand = new THREE.Group();
  const side = isLeft ? -1 : 1;

  // Contoured palm/back of glove
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.048, 0.072), gloveMat);
  const knuckleGuard = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.046, 4, 8), knuckleMat);
  knuckleGuard.rotation.z = Math.PI / 2;
  knuckleGuard.position.set(0, 0.022, -0.022);
  hand.add(palm, knuckleGuard);

  // 4 distinct articulated wrapped fingers (fingerless glove proximal + skin tips)
  const fingerOffsets = [-0.022, -0.007, 0.008, 0.022];
  for (let i = 0; i < 4; i++) {
    const fLen = i === 1 || i === 2 ? 0.036 : 0.031;
    const prox = new THREE.Mesh(new THREE.CapsuleGeometry(0.0075, fLen * 0.55, 4, 6), gloveMat);
    prox.position.set(fingerOffsets[i], 0.006, -0.044);
    prox.rotation.x = 1.25;
    const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0068, fLen * 0.5, 4, 6), skinMat);
    tip.position.set(fingerOffsets[i] - side * 0.002, -0.012, -0.056);
    tip.rotation.x = 2.05;
    hand.add(prox, tip);
  }

  // Opposable thumb angled inward around grip
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.032, 4, 6), skinMat);
  thumb.position.set(-side * 0.038, 0.014, -0.018);
  thumb.rotation.set(0.85, 0, side * 0.65);
  hand.add(thumb);

  return hand;
}

export function createFirstPersonViewmodel3D(): FirstPersonViewmodel3D {
  const root = new THREE.Group();
  const swayGroup = new THREE.Group();
  swayGroup.position.set(0.22, -0.22, -0.34);
  root.add(swayGroup);

  const actionGroup = new THREE.Group();
  swayGroup.add(actionGroup);

  const geos = getAgentAnatomicalGeos();
  const clothBump = getTacticalClothBumpTexture();
  const skinTex = getHumanSkinTextures();
  const leatherBump = getLeatherGrainBump();

  const inkMat = new THREE.MeshStandardMaterial({
    color: 0xdcb191,
    map: skinTex.map,
    bumpMap: skinTex.bump,
    bumpScale: 0.008,
    roughness: 0.64,
    metalness: 0.02,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: 0x2a3b52,
    map: getUniformCamoAlbedo('CT'),
    bumpMap: clothBump,
    bumpScale: 0.02,
    roughness: 0.84,
    metalness: 0.04,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x1a202c,
    bumpMap: leatherBump,
    bumpScale: 0.014,
    roughness: 0.56,
    metalness: 0.16,
  });
  const knuckleMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.3,
    metalness: 0.62,
  });
  const humanSkinMat = new THREE.MeshStandardMaterial({
    color: 0xdfb494,
    map: skinTex.map,
    bumpMap: skinTex.bump,
    bumpScale: 0.008,
    roughness: 0.62,
    metalness: 0.02,
  });

  // Weapon mount rotated +PI/2 around Y so +X barrel points straight along camera -Z
  const weaponMount = new THREE.Group();
  weaponMount.rotation.y = Math.PI / 2;
  weaponMount.scale.setScalar(0.86);
  actionGroup.add(weaponMount);

  const muzzleFlash = new THREE.Group();
  const flashCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.34, 6),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.92,
    })
  );
  flashCore.rotation.z = -Math.PI / 2;
  flashCore.position.x = 0.16;
  const flashHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 8, 8),
    new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0.68,
    })
  );
  muzzleFlash.add(flashCore, flashHalo);
  muzzleFlash.visible = false;
  weaponMount.add(muzzleFlash);

  // Left human support arm (anatomical Lathe forearm + rolled BDU cuff + watch + articulated gloved hand)
  const leftArmGroup = new THREE.Group();
  const lForearm = new THREE.Mesh(geos.fpForearmL, humanSkinMat);
  lForearm.position.set(-0.22, -0.14, 0.04);
  lForearm.rotation.set(0.95, 0.15, -0.62);
  const lSleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.06, 0.15, 14),
    sleeveMat
  );
  lSleeve.position.set(-0.29, -0.18, 0.12);
  lSleeve.rotation.copy(lForearm.rotation);
  const lCuff = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.011, 6, 14), sleeveMat);
  lCuff.position.set(-0.255, -0.16, 0.085);
  lCuff.rotation.set(lForearm.rotation.x + Math.PI / 2, lForearm.rotation.y, lForearm.rotation.z);
  const lWatch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, 0.024, 14),
    knuckleMat
  );
  lWatch.position.set(-0.14, -0.1, -0.06);
  lWatch.rotation.copy(lForearm.rotation);
  const lDial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.008, 12),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15, metalness: 0.8 })
  );
  lDial.position.set(-0.132, -0.065, -0.062);
  lDial.rotation.set(0.3, 0, 0.4);
  const lHand = buildFpArticulatedHand(gloveMat, knuckleMat, humanSkinMat, true);
  lHand.position.set(-0.04, -0.045, -0.155);
  lHand.rotation.set(0.08, 0.35, -0.15);
  leftArmGroup.add(lForearm, lSleeve, lCuff, lWatch, lDial, lHand);
  actionGroup.add(leftArmGroup);

  // Right human trigger arm (anatomical Lathe forearm + rolled BDU cuff + articulated gloved hand)
  const rightArmGroup = new THREE.Group();
  const rForearm = new THREE.Mesh(geos.fpForearmR, humanSkinMat);
  rForearm.position.set(0.11, -0.15, 0.14);
  rForearm.rotation.set(1.02, -0.12, 0.38);
  const rSleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.06, 0.15, 14),
    sleeveMat
  );
  rSleeve.position.set(0.16, -0.19, 0.21);
  rSleeve.rotation.copy(rForearm.rotation);
  const rCuff = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.011, 6, 14), sleeveMat);
  rCuff.position.set(0.135, -0.17, 0.175);
  rCuff.rotation.set(rForearm.rotation.x + Math.PI / 2, rForearm.rotation.y, rForearm.rotation.z);
  const rHand = buildFpArticulatedHand(gloveMat, knuckleMat, humanSkinMat, false);
  rHand.position.set(0.005, -0.06, -0.012);
  rHand.rotation.set(0.05, -0.2, 0.12);
  rightArmGroup.add(rForearm, rSleeve, rCuff, rHand);
  actionGroup.add(rightArmGroup);

  return {
    root,
    swayGroup,
    actionGroup,
    weaponMount,
    muzzleFlash,
    leftArmGroup,
    rightArmGroup,
    inkMat,
    sleeveMat,
    gloveMat,
    weaponGroup: null,
    currentWeaponKey: '',
  };
}

// ---------------------------------------------------------------------------
// 3D C4 Pack & Grenade Canister Models
// ---------------------------------------------------------------------------
export function buildC4Pack3D(): {
  group: THREE.Group;
  ledMat: THREE.MeshStandardMaterial;
  haloMesh: THREE.Mesh;
} {
  const group = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.18, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.2 })
  );
  body.position.y = 0.09;
  body.castShadow = true;
  group.add(body);

  const strap = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.2, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 })
  );
  strap.position.set(-0.14, 0.09, 0);
  group.add(strap);

  const keypad = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.03, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.4 })
  );
  keypad.position.set(0.1, 0.19, 0);
  group.add(keypad);

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.5,
  });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), ledMat);
  led.position.set(0.16, 0.21, -0.07);
  group.add(led);

  const haloMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.65, 24),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      side: THREE.DoubleSide,
    })
  );
  haloMesh.rotation.x = -Math.PI / 2;
  haloMesh.position.y = 0.038;
  group.add(haloMesh);

  return { group, ledMat, haloMesh };
}

export function buildGrenadeMesh3D(type: UtilityId): THREE.Group {
  const group = new THREE.Group();
  const colorMap: Record<UtilityId, number> = {
    smoke: 0x64748b,
    flash: 0xf8fafc,
    he: 0x4d7c0f,
    molotov: 0xf97316,
    incendiary: 0x334155,
  };
  const stripeMap: Record<UtilityId, number> = {
    smoke: 0x94a3b8,
    flash: 0x3b82f6,
    he: 0xa3e635,
    molotov: 0xfef08a,
    incendiary: 0xfb923c,
  };

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.28, 10),
    new THREE.MeshStandardMaterial({
      color: colorMap[type],
      roughness: 0.4,
      metalness: type === 'molotov' ? 0.1 : 0.6,
    })
  );
  body.position.y = 0.14;
  body.castShadow = true;
  group.add(body);

  const stripe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.106, 0.106, 0.07, 10),
    new THREE.MeshStandardMaterial({
      color: stripeMap[type],
      emissive: type === 'molotov' || type === 'incendiary' ? stripeMap[type] : 0x000000,
      emissiveIntensity: 0.6,
      roughness: 0.35,
    })
  );
  stripe.position.y = 0.18;
  group.add(stripe);

  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.06, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 })
  );
  cap.position.y = 0.29;
  group.add(cap);

  return group;
}
