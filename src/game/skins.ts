import {
  CaseId,
  CaseWalletState,
  CharacterCustomization,
  HeadgearId,
  OwnedWeaponSkin,
  SkinRarity,
  StickInkId,
  Team,
  TeamCustomizations,
  VestSkinId,
  WeaponFinishId,
  WeaponId,
} from './types';
import { ALL_WEAPON_IDS } from './weapons';

export const CUSTOMIZATION_STORAGE_KEY = 'stick_strike_team_customizations';
const LEGACY_CUSTOMIZATION_STORAGE_KEY = 'stick_strike_customization';
export const CASE_WALLET_STORAGE_KEY = 'stick_strike_case_wallet_v1';

export interface VestOption {
  id: VestSkinId;
  label: string;
  color: string | null; // null = team default (#3b82f6 CT / #f59e0b T)
  swatch: string;
}

export interface HeadgearOption {
  id: HeadgearId;
  label: string;
}

export interface StickInkOption {
  id: StickInkId;
  label: string;
  color: string;
}

export interface WeaponFinishOption {
  id: WeaponFinishId;
  label: string;
  color: string | null; // null = factory standard
  swatch: string;
  accentSwatch: string;
  rarity: SkinRarity | 'default';
}

export interface SkinRarityMeta {
  id: SkinRarity;
  label: string;
  color: string;
  bgTint: string;
  weight: number;
  oddsLabel: string;
  sellCredits: number;
}

export interface CaseLootEntry {
  weaponId: WeaponId;
  finishId: WeaponFinishId;
  rarity: SkinRarity;
}

export interface WeaponCaseDef {
  id: CaseId;
  name: string;
  subtitle: string;
  price: number;
  accentColor: string;
  entries: CaseLootEntry[];
}

export const ALL_VEST_OPTIONS: VestOption[] = [
  { id: 'team_default', label: 'Team Issue', color: null, swatch: '#64748b' },
  { id: 'navy', label: 'SWAT Navy', color: '#1d4ed8', swatch: '#1d4ed8' },
  { id: 'arctic', label: 'Arctic White', color: '#e2e8f0', swatch: '#e2e8f0' },
  { id: 'cyan', label: 'Hyper Cyan', color: '#06b6d4', swatch: '#06b6d4' },
  { id: 'emerald', label: 'Emerald Spec', color: '#10b981', swatch: '#10b981' },
  { id: 'obsidian', label: 'Stealth Black', color: '#1e293b', swatch: '#1e293b' },
  { id: 'crimson', label: 'Crimson Red', color: '#ef4444', swatch: '#ef4444' },
  { id: 'sand', label: 'Desert Sand', color: '#d97706', swatch: '#d97706' },
  { id: 'violet', label: 'Nightshade', color: '#8b5cf6', swatch: '#8b5cf6' },
  { id: 'gold', label: 'Royal Gold', color: '#eab308', swatch: '#eab308' },
];

export const CT_VEST_OPTIONS: VestOption[] = [
  { id: 'team_default', label: 'CT Blue', color: null, swatch: '#3b82f6' },
  { id: 'navy', label: 'SWAT Navy', color: '#1d4ed8', swatch: '#1d4ed8' },
  { id: 'arctic', label: 'Arctic White', color: '#e2e8f0', swatch: '#e2e8f0' },
  { id: 'cyan', label: 'Hyper Cyan', color: '#06b6d4', swatch: '#06b6d4' },
  { id: 'emerald', label: 'Emerald Spec', color: '#10b981', swatch: '#10b981' },
  { id: 'obsidian', label: 'Stealth Black', color: '#1e293b', swatch: '#1e293b' },
];

export const T_VEST_OPTIONS: VestOption[] = [
  { id: 'team_default', label: 'T Amber', color: null, swatch: '#f59e0b' },
  { id: 'crimson', label: 'Crimson Red', color: '#ef4444', swatch: '#ef4444' },
  { id: 'sand', label: 'Desert Sand', color: '#d97706', swatch: '#d97706' },
  { id: 'obsidian', label: 'Stealth Black', color: '#1e293b', swatch: '#1e293b' },
  { id: 'violet', label: 'Nightshade', color: '#8b5cf6', swatch: '#8b5cf6' },
  { id: 'gold', label: 'Royal Gold', color: '#eab308', swatch: '#eab308' },
];

export const CT_HEADGEAR_OPTIONS: HeadgearOption[] = [
  { id: 'default', label: 'Ballistic Helmet' },
  { id: 'nvg', label: 'Night Vision' },
  { id: 'visor', label: 'Riot Visor' },
  { id: 'beret', label: 'Spec Beret' },
  { id: 'cap', label: 'SWAT Cap' },
  { id: 'halo', label: 'Gold Halo' },
];

export const T_HEADGEAR_OPTIONS: HeadgearOption[] = [
  { id: 'default', label: 'Bandana' },
  { id: 'mask', label: 'Balaclava' },
  { id: 'beanie', label: 'Stealth Beanie' },
  { id: 'shades', label: 'Aviator Shades' },
  { id: 'beret', label: 'Rebel Beret' },
  { id: 'halo', label: 'Gold Halo' },
];

export function getVestOptionsForTeam(team: Team): VestOption[] {
  return team === 'CT' ? CT_VEST_OPTIONS : T_VEST_OPTIONS;
}

export function getHeadgearOptionsForTeam(team: Team): HeadgearOption[] {
  return team === 'CT' ? CT_HEADGEAR_OPTIONS : T_HEADGEAR_OPTIONS;
}

export const INK_OPTIONS: StickInkOption[] = [
  { id: 'classic', label: 'Classic Ink', color: '#0f172a' },
  { id: 'chalk', label: 'Chalk White', color: '#f8fafc' },
  { id: 'neon_cyan', label: 'Neon Cyan', color: '#22d3ee' },
  { id: 'crimson', label: 'Crimson Ink', color: '#fb7185' },
];

export const WEAPON_FINISH_OPTIONS: WeaponFinishOption[] = [
  {
    id: 'standard',
    label: 'Factory Standard',
    color: null,
    swatch: '#475569',
    accentSwatch: '#1e293b',
    rarity: 'default',
  },
  {
    id: 'urban_camo',
    label: 'Urban Digital',
    color: '#64748b',
    swatch: '#64748b',
    accentSwatch: '#cbd5e1',
    rarity: 'mil_spec',
  },
  {
    id: 'cobalt',
    label: 'Cobalt Quartz',
    color: '#2563eb',
    swatch: '#2563eb',
    accentSwatch: '#60a5fa',
    rarity: 'mil_spec',
  },
  {
    id: 'olive_drab',
    label: 'Tactical Sage',
    color: '#4d6b3c',
    swatch: '#4d6b3c',
    accentSwatch: '#a3b18a',
    rarity: 'mil_spec',
  },
  {
    id: 'arctic',
    label: 'Arctic Frost',
    color: '#e2e8f0',
    swatch: '#e2e8f0',
    accentSwatch: '#38bdf8',
    rarity: 'restricted',
  },
  {
    id: 'hazard',
    label: 'Hazard Stripe',
    color: '#facc15',
    swatch: '#facc15',
    accentSwatch: '#18181b',
    rarity: 'restricted',
  },
  {
    id: 'emerald',
    label: 'Jade Gamma',
    color: '#10b981',
    swatch: '#10b981',
    accentSwatch: '#064e3b',
    rarity: 'restricted',
  },
  {
    id: 'crimson',
    label: 'Crimson Web',
    color: '#dc2626',
    swatch: '#dc2626',
    accentSwatch: '#18181b',
    rarity: 'classified',
  },
  {
    id: 'neon_pulse',
    label: 'Cyber Volt',
    color: '#06b6d4',
    swatch: '#06b6d4',
    accentSwatch: '#0f172a',
    rarity: 'classified',
  },
  {
    id: 'asiimov',
    label: 'Strike Orange',
    color: '#f97316',
    swatch: '#f97316',
    accentSwatch: '#f8fafc',
    rarity: 'covert',
  },
  {
    id: 'obsidian_ruby',
    label: 'Blood Ruby',
    color: '#9f1239',
    swatch: '#9f1239',
    accentSwatch: '#fb7185',
    rarity: 'covert',
  },
  {
    id: 'gold',
    label: 'Royal Gold',
    color: '#eab308',
    swatch: '#eab308',
    accentSwatch: '#fef08a',
    rarity: 'gold_rare',
  },
];

export const SKIN_RARITY_META: Record<SkinRarity, SkinRarityMeta> = {
  mil_spec: {
    id: 'mil_spec',
    label: 'Mil-Spec',
    color: '#3b82f6',
    bgTint: 'rgba(59, 130, 246, 0.14)',
    weight: 60,
    oddsLabel: '60%',
    sellCredits: 70,
  },
  restricted: {
    id: 'restricted',
    label: 'Restricted',
    color: '#a855f7',
    bgTint: 'rgba(168, 85, 247, 0.15)',
    weight: 22,
    oddsLabel: '22%',
    sellCredits: 140,
  },
  classified: {
    id: 'classified',
    label: 'Classified',
    color: '#ec4899',
    bgTint: 'rgba(236, 72, 153, 0.16)',
    weight: 11,
    oddsLabel: '11%',
    sellCredits: 260,
  },
  covert: {
    id: 'covert',
    label: 'Covert',
    color: '#ef4444',
    bgTint: 'rgba(239, 68, 68, 0.16)',
    weight: 5,
    oddsLabel: '5%',
    sellCredits: 480,
  },
  gold_rare: {
    id: 'gold_rare',
    label: 'Exceedingly Rare',
    color: '#eab308',
    bgTint: 'rgba(234, 179, 8, 0.18)',
    weight: 2,
    oddsLabel: '2%',
    sellCredits: 900,
  },
};

export const RARITY_ORDER: SkinRarity[] = [
  'gold_rare',
  'covert',
  'classified',
  'restricted',
  'mil_spec',
];

export const WEAPON_CASES: WeaponCaseDef[] = [
  {
    id: 'vanguard',
    name: 'Vanguard Tactical Case',
    subtitle: 'Frontline rifles, duty pistols & classic Jade / Gold Knife drops',
    price: 250,
    accentColor: '#3b82f6',
    entries: [
      { weaponId: 'glock', finishId: 'urban_camo', rarity: 'mil_spec' },
      { weaponId: 'usp', finishId: 'cobalt', rarity: 'mil_spec' },
      { weaponId: 'p2000', finishId: 'olive_drab', rarity: 'mil_spec' },
      { weaponId: 'mac10', finishId: 'urban_camo', rarity: 'mil_spec' },
      { weaponId: 'mp9', finishId: 'cobalt', rarity: 'mil_spec' },
      { weaponId: 'nova', finishId: 'olive_drab', rarity: 'mil_spec' },
      { weaponId: 'galil', finishId: 'olive_drab', rarity: 'mil_spec' },
      { weaponId: 'famas', finishId: 'cobalt', rarity: 'mil_spec' },
      { weaponId: 'ump45', finishId: 'hazard', rarity: 'restricted' },
      { weaponId: 'mp5sd', finishId: 'arctic', rarity: 'restricted' },
      { weaponId: 'xm1014', finishId: 'emerald', rarity: 'restricted' },
      { weaponId: 'deagle', finishId: 'cobalt', rarity: 'restricted' },
      { weaponId: 'm4a1s', finishId: 'emerald', rarity: 'classified' },
      { weaponId: 'ak47', finishId: 'crimson', rarity: 'classified' },
      { weaponId: 'sg553', finishId: 'neon_pulse', rarity: 'classified' },
      { weaponId: 'm4a4', finishId: 'asiimov', rarity: 'covert' },
      { weaponId: 'awp', finishId: 'asiimov', rarity: 'covert' },
      { weaponId: 'knife', finishId: 'emerald', rarity: 'gold_rare' },
      { weaponId: 'knife', finishId: 'gold', rarity: 'gold_rare' },
    ],
  },
  {
    id: 'dragonfire',
    name: 'Dragonfire Syndicate Case',
    subtitle: 'High-contrast Cyber Volt, Crimson Web & Blood Ruby finishes',
    price: 350,
    accentColor: '#ef4444',
    entries: [
      { weaponId: 'p250', finishId: 'urban_camo', rarity: 'mil_spec' },
      { weaponId: 'tec9', finishId: 'olive_drab', rarity: 'mil_spec' },
      { weaponId: 'cz75', finishId: 'cobalt', rarity: 'mil_spec' },
      { weaponId: 'bizon', finishId: 'urban_camo', rarity: 'mil_spec' },
      { weaponId: 'sawedoff', finishId: 'olive_drab', rarity: 'mil_spec' },
      { weaponId: 'mag7', finishId: 'cobalt', rarity: 'mil_spec' },
      { weaponId: 'dualies', finishId: 'hazard', rarity: 'restricted' },
      { weaponId: 'fiveseven', finishId: 'arctic', rarity: 'restricted' },
      { weaponId: 'mp7', finishId: 'emerald', rarity: 'restricted' },
      { weaponId: 'negev', finishId: 'hazard', rarity: 'restricted' },
      { weaponId: 'p90', finishId: 'neon_pulse', rarity: 'classified' },
      { weaponId: 'aug', finishId: 'emerald', rarity: 'classified' },
      { weaponId: 'r8', finishId: 'crimson', rarity: 'classified' },
      { weaponId: 'ak47', finishId: 'obsidian_ruby', rarity: 'covert' },
      { weaponId: 'deagle', finishId: 'obsidian_ruby', rarity: 'covert' },
      { weaponId: 'knife', finishId: 'crimson', rarity: 'gold_rare' },
      { weaponId: 'knife', finishId: 'obsidian_ruby', rarity: 'gold_rare' },
    ],
  },
  {
    id: 'sovereign',
    name: 'Operation Sovereign Case',
    subtitle: 'Precision snipers, heavy weapons & 24k Royal Gold collector editions',
    price: 500,
    accentColor: '#eab308',
    entries: [
      { weaponId: 'usp', finishId: 'urban_camo', rarity: 'mil_spec' },
      { weaponId: 'glock', finishId: 'cobalt', rarity: 'mil_spec' },
      { weaponId: 'scout', finishId: 'olive_drab', rarity: 'mil_spec' },
      { weaponId: 'm249', finishId: 'olive_drab', rarity: 'mil_spec' },
      { weaponId: 'g3sg1', finishId: 'urban_camo', rarity: 'mil_spec' },
      { weaponId: 'scar20', finishId: 'arctic', rarity: 'restricted' },
      { weaponId: 'm4a4', finishId: 'arctic', rarity: 'restricted' },
      { weaponId: 'm4a1s', finishId: 'cobalt', rarity: 'restricted' },
      { weaponId: 'scout', finishId: 'neon_pulse', rarity: 'classified' },
      { weaponId: 'awp', finishId: 'crimson', rarity: 'classified' },
      { weaponId: 'usp', finishId: 'neon_pulse', rarity: 'classified' },
      { weaponId: 'awp', finishId: 'obsidian_ruby', rarity: 'covert' },
      { weaponId: 'm4a1s', finishId: 'asiimov', rarity: 'covert' },
      { weaponId: 'deagle', finishId: 'gold', rarity: 'gold_rare' },
      { weaponId: 'ak47', finishId: 'gold', rarity: 'gold_rare' },
      { weaponId: 'awp', finishId: 'gold', rarity: 'gold_rare' },
      { weaponId: 'knife', finishId: 'gold', rarity: 'gold_rare' },
    ],
  },
];

export function getFinishOption(finishId: WeaponFinishId): WeaponFinishOption {
  return (
    WEAPON_FINISH_OPTIONS.find((w) => w.id === finishId) ??
    WEAPON_FINISH_OPTIONS[0]
  );
}

export function getWearLabel(wearFloat: number): string {
  if (wearFloat < 0.07) return 'Factory New';
  if (wearFloat < 0.15) return 'Minimal Wear';
  if (wearFloat < 0.38) return 'Field-Tested';
  return 'Well-Worn';
}

export const DEFAULT_CT_CUSTOMIZATION: CharacterCustomization = {
  callsign: '',
  vest: 'team_default',
  headgear: 'default',
  ink: 'classic',
  weaponFinish: 'standard',
  weaponFinishes: {},
};

export const DEFAULT_T_CUSTOMIZATION: CharacterCustomization = {
  callsign: '',
  vest: 'team_default',
  headgear: 'default',
  ink: 'classic',
  weaponFinish: 'standard',
  weaponFinishes: {},
};

export function getDefaultCustomizationForTeam(team: Team): CharacterCustomization {
  return team === 'CT'
    ? { ...DEFAULT_CT_CUSTOMIZATION, weaponFinishes: {} }
    : { ...DEFAULT_T_CUSTOMIZATION, weaponFinishes: {} };
}

export function getDefaultTeamCustomizations(): TeamCustomizations {
  return {
    CT: getDefaultCustomizationForTeam('CT'),
    T: getDefaultCustomizationForTeam('T'),
  };
}

export function resolveVestColor(
  skin: CharacterCustomization | undefined,
  team: Team
): string {
  const teamDefault = team === 'CT' ? '#3b82f6' : '#f59e0b';
  if (!skin) return teamDefault;
  const found = ALL_VEST_OPTIONS.find((v) => v.id === skin.vest);
  return found?.color ?? teamDefault;
}

export function resolveInkColor(skin: CharacterCustomization | undefined): string {
  if (!skin) return '#0f172a';
  const found = INK_OPTIONS.find((i) => i.id === skin.ink);
  return found?.color ?? '#0f172a';
}

export function resolveAgentWeaponFinishId(
  skin: CharacterCustomization | undefined,
  weaponId?: WeaponId
): WeaponFinishId {
  if (!skin) return 'standard';
  if (weaponId && skin.weaponFinishes && skin.weaponFinishes[weaponId]) {
    return skin.weaponFinishes[weaponId] as WeaponFinishId;
  }
  return skin.weaponFinish ?? 'standard';
}

export function resolveWeaponFinishColor(
  skin: CharacterCustomization | undefined,
  weaponId?: WeaponId
): string | null {
  const finishId = resolveAgentWeaponFinishId(skin, weaponId);
  const found = WEAPON_FINISH_OPTIONS.find((w) => w.id === finishId);
  return found?.color ?? null;
}

export function sanitizeCallsign(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 14);
}

function sanitizeWeaponFinishesMap(
  raw: unknown
): Partial<Record<WeaponId, WeaponFinishId>> {
  const out: Partial<Record<WeaponId, WeaponFinishId>> = {};
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Record<string, unknown>;
  for (const wid of ALL_WEAPON_IDS) {
    const val = obj[wid];
    if (
      typeof val === 'string' &&
      WEAPON_FINISH_OPTIONS.some((w) => w.id === val)
    ) {
      out[wid] = val as WeaponFinishId;
    }
  }
  return out;
}

function sanitizeSkinForTeam(
  raw: Partial<CharacterCustomization> | undefined,
  team: Team
): CharacterCustomization {
  const def = getDefaultCustomizationForTeam(team);
  if (!raw) return def;

  const validVests = getVestOptionsForTeam(team);
  const validHeadgear = getHeadgearOptionsForTeam(team);

  const vest = validVests.some((v) => v.id === raw.vest)
    ? (raw.vest as VestSkinId)
    : def.vest;
  const headgear = validHeadgear.some((h) => h.id === raw.headgear)
    ? (raw.headgear as HeadgearId)
    : def.headgear;
  const ink = INK_OPTIONS.some((i) => i.id === raw.ink)
    ? (raw.ink as StickInkId)
    : def.ink;
  const weaponFinish = WEAPON_FINISH_OPTIONS.some(
    (w) => w.id === raw.weaponFinish
  )
    ? (raw.weaponFinish as WeaponFinishId)
    : def.weaponFinish;
  const callsign =
    typeof raw.callsign === 'string' ? sanitizeCallsign(raw.callsign) : '';
  const weaponFinishes = sanitizeWeaponFinishesMap(raw.weaponFinishes);

  return { callsign, vest, headgear, ink, weaponFinish, weaponFinishes };
}

export function loadTeamCustomizations(): TeamCustomizations {
  let result: TeamCustomizations;
  try {
    const raw = window.localStorage.getItem(CUSTOMIZATION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TeamCustomizations>;
      result = {
        CT: sanitizeSkinForTeam(parsed.CT, 'CT'),
        T: sanitizeSkinForTeam(parsed.T, 'T'),
      };
    } else {
      const legacyRaw = window.localStorage.getItem(
        LEGACY_CUSTOMIZATION_STORAGE_KEY
      );
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw) as Partial<CharacterCustomization>;
        result = {
          CT: sanitizeSkinForTeam(legacy, 'CT'),
          T: sanitizeSkinForTeam(legacy, 'T'),
        };
      } else {
        result = getDefaultTeamCustomizations();
      }
    }
  } catch {
    result = getDefaultTeamCustomizations();
  }

  // Merge equipped case-unlocked weapon skins so they always apply in matches
  const wallet = loadCaseWallet();
  result.CT.weaponFinishes = { ...wallet.equippedByWeapon };
  result.T.weaponFinishes = { ...wallet.equippedByWeapon };
  return result;
}

export function saveTeamCustomizations(skins: TeamCustomizations): void {
  try {
    const clean: TeamCustomizations = {
      CT: sanitizeSkinForTeam(skins.CT, 'CT'),
      T: sanitizeSkinForTeam(skins.T, 'T'),
    };
    window.localStorage.setItem(CUSTOMIZATION_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function getDefaultCaseWallet(): CaseWalletState {
  return {
    credits: 1200,
    casesOwned: {
      vanguard: 2,
      dragonfire: 1,
      sovereign: 0,
    },
    inventory: [],
    equippedByWeapon: {},
  };
}

export function loadCaseWallet(): CaseWalletState {
  try {
    const raw = window.localStorage.getItem(CASE_WALLET_STORAGE_KEY);
    if (!raw) {
      const initial = getDefaultCaseWallet();
      saveCaseWallet(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<CaseWalletState>;
    const credits =
      typeof parsed.credits === 'number' && Number.isFinite(parsed.credits)
        ? Math.max(0, Math.floor(parsed.credits))
        : 1200;
    const casesOwned: Record<CaseId, number> = {
      vanguard: Math.max(0, Math.floor(parsed.casesOwned?.vanguard ?? 0)),
      dragonfire: Math.max(0, Math.floor(parsed.casesOwned?.dragonfire ?? 0)),
      sovereign: Math.max(0, Math.floor(parsed.casesOwned?.sovereign ?? 0)),
    };
    const inventory: OwnedWeaponSkin[] = Array.isArray(parsed.inventory)
      ? parsed.inventory.filter(
          (item): item is OwnedWeaponSkin =>
            Boolean(item) &&
            typeof item.instanceId === 'string' &&
            ALL_WEAPON_IDS.includes(item.weaponId) &&
            WEAPON_FINISH_OPTIONS.some((w) => w.id === item.finishId) &&
            item.rarity in SKIN_RARITY_META
        )
      : [];
    const equippedByWeapon = sanitizeWeaponFinishesMap(parsed.equippedByWeapon);
    return { credits, casesOwned, inventory, equippedByWeapon };
  } catch {
    return getDefaultCaseWallet();
  }
}

export function saveCaseWallet(wallet: CaseWalletState): void {
  try {
    window.localStorage.setItem(CASE_WALLET_STORAGE_KEY, JSON.stringify(wallet));
  } catch {
    // Ignore storage quota errors
  }
}

export function getUnlockedFinishIds(wallet: CaseWalletState): Set<WeaponFinishId> {
  const unlocked = new Set<WeaponFinishId>(['standard']);
  for (const item of wallet.inventory) {
    unlocked.add(item.finishId);
  }
  return unlocked;
}

function rollEntryForCase(caseDef: WeaponCaseDef): CaseLootEntry {
  const presentRarities = RARITY_ORDER.filter((r) =>
    caseDef.entries.some((e) => e.rarity === r)
  );
  const totalWeight = presentRarities.reduce(
    (sum, r) => sum + SKIN_RARITY_META[r].weight,
    0
  );
  let rRoll = Math.random() * totalWeight;
  let chosenRarity: SkinRarity = presentRarities[presentRarities.length - 1];
  for (const rarity of presentRarities) {
    rRoll -= SKIN_RARITY_META[rarity].weight;
    if (rRoll <= 0) {
      chosenRarity = rarity;
      break;
    }
  }
  const pool = caseDef.entries.filter((e) => e.rarity === chosenRarity);
  return pool[Math.floor(Math.random() * pool.length)];
}

export interface CaseOpenResult {
  wallet: CaseWalletState;
  drop: OwnedWeaponSkin;
  reelStrip: CaseLootEntry[];
  winIndex: number;
}

export function openWeaponCase(caseId: CaseId): CaseOpenResult | null {
  const caseDef = WEAPON_CASES.find((c) => c.id === caseId);
  if (!caseDef) return null;

  const wallet = loadCaseWallet();
  const ownedCount = wallet.casesOwned[caseId] ?? 0;

  if (ownedCount > 0) {
    wallet.casesOwned = {
      ...wallet.casesOwned,
      [caseId]: ownedCount - 1,
    };
  } else if (wallet.credits >= caseDef.price) {
    wallet.credits -= caseDef.price;
  } else {
    return null;
  }

  const winningEntry = rollEntryForCase(caseDef);
  const wearFloat = Number((0.01 + Math.random() * 0.36).toFixed(4));
  const drop: OwnedWeaponSkin = {
    instanceId: `skin_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    weaponId: winningEntry.weaponId,
    finishId: winningEntry.finishId,
    rarity: winningEntry.rarity,
    wearFloat,
    obtainedAt: Date.now(),
    caseId,
  };

  const winIndex = 36;
  const totalSlots = 45;
  const reelStrip: CaseLootEntry[] = [];
  for (let i = 0; i < totalSlots; i++) {
    if (i === winIndex) {
      reelStrip.push(winningEntry);
    } else {
      reelStrip.push(rollEntryForCase(caseDef));
    }
  }

  const nextWallet: CaseWalletState = {
    ...wallet,
    inventory: [drop, ...wallet.inventory],
  };
  saveCaseWallet(nextWallet);

  return {
    wallet: nextWallet,
    drop,
    reelStrip,
    winIndex,
  };
}

export function equipOwnedSkin(
  weaponId: WeaponId,
  finishId: WeaponFinishId
): CaseWalletState {
  const wallet = loadCaseWallet();
  const nextEquipped = { ...wallet.equippedByWeapon };
  if (finishId === 'standard') {
    delete nextEquipped[weaponId];
  } else {
    nextEquipped[weaponId] = finishId;
  }
  const nextWallet: CaseWalletState = {
    ...wallet,
    equippedByWeapon: nextEquipped,
  };
  saveCaseWallet(nextWallet);

  const teamSkins = loadTeamCustomizations();
  teamSkins.CT.weaponFinishes = { ...nextEquipped };
  teamSkins.T.weaponFinishes = { ...nextEquipped };
  saveTeamCustomizations(teamSkins);

  return nextWallet;
}

export function sellOwnedSkin(instanceId: string): {
  wallet: CaseWalletState;
  creditsEarned: number;
} | null {
  const wallet = loadCaseWallet();
  const idx = wallet.inventory.findIndex((i) => i.instanceId === instanceId);
  if (idx < 0) return null;

  const target = wallet.inventory[idx];
  const creditsEarned = SKIN_RARITY_META[target.rarity].sellCredits;
  const nextInventory = wallet.inventory.filter((i) => i.instanceId !== instanceId);

  const stillOwnsSame = nextInventory.some(
    (i) => i.weaponId === target.weaponId && i.finishId === target.finishId
  );
  const nextEquipped = { ...wallet.equippedByWeapon };
  if (!stillOwnsSame && nextEquipped[target.weaponId] === target.finishId) {
    delete nextEquipped[target.weaponId];
  }

  const nextWallet: CaseWalletState = {
    ...wallet,
    credits: wallet.credits + creditsEarned,
    inventory: nextInventory,
    equippedByWeapon: nextEquipped,
  };
  saveCaseWallet(nextWallet);

  const teamSkins = loadTeamCustomizations();
  teamSkins.CT.weaponFinishes = { ...nextEquipped };
  teamSkins.T.weaponFinishes = { ...nextEquipped };
  saveTeamCustomizations(teamSkins);

  return { wallet: nextWallet, creditsEarned };
}

export interface MatchRewardGrant {
  creditsEarned: number;
  caseGranted: CaseId | null;
  wallet: CaseWalletState;
}

export function awardMatchCaseRewards(params: {
  won: boolean;
  kills: number;
  isRanked: boolean;
}): MatchRewardGrant {
  const wallet = loadCaseWallet();
  const creditsEarned =
    (params.isRanked ? 180 : 120) +
    Math.min(35, params.kills) * 12 +
    (params.won ? 110 : 30);

  let caseGranted: CaseId | null = null;
  if (params.won || params.kills >= 10) {
    const r = Math.random();
    if (params.won && (params.isRanked || r < 0.22)) {
      caseGranted = 'sovereign';
    } else if (r < 0.58) {
      caseGranted = 'dragonfire';
    } else {
      caseGranted = 'vanguard';
    }
  }

  const nextCases = { ...wallet.casesOwned };
  if (caseGranted) {
    nextCases[caseGranted] = (nextCases[caseGranted] ?? 0) + 1;
  }

  const nextWallet: CaseWalletState = {
    ...wallet,
    credits: wallet.credits + creditsEarned,
    casesOwned: nextCases,
  };
  saveCaseWallet(nextWallet);

  return {
    creditsEarned,
    caseGranted,
    wallet: nextWallet,
  };
}

export function grantFreeCase(caseId: CaseId, bonusCredits = 0): CaseWalletState {
  const wallet = loadCaseWallet();
  const nextWallet: CaseWalletState = {
    ...wallet,
    credits: wallet.credits + Math.max(0, Math.round(bonusCredits)),
    casesOwned: {
      ...wallet.casesOwned,
      [caseId]: (wallet.casesOwned[caseId] ?? 0) + 1,
    },
  };
  saveCaseWallet(nextWallet);
  return nextWallet;
}
