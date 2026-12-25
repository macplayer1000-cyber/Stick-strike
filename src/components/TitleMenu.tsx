import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  ChevronLeft,
  Crosshair,
  Lock,
  PackageOpen,
  Palette,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { hasUnclaimedDailyReward } from '../game/daily';
import {
  INK_OPTIONS,
  WEAPON_FINISH_OPTIONS,
  getDefaultCustomizationForTeam,
  getHeadgearOptionsForTeam,
  getUnlockedFinishIds,
  getVestOptionsForTeam,
  loadCaseWallet,
  loadTeamCustomizations,
  resolveInkColor,
  resolveVestColor,
  resolveWeaponFinishColor,
  sanitizeCallsign,
  saveTeamCustomizations,
} from '../game/skins';
import {
  BloodSetting,
  BotDifficulty,
  CaseWalletState,
  CharacterCustomization,
  ControlMode,
  GameModeType,
  MapId,
  MatchConfig,
  Team,
  TeamCustomizations,
  VisualSettings,
  WeaponCategory,
  WeaponId,
} from '../game/types';
import { CaseArmoryModal } from './CaseArmoryModal';
import {
  ALL_WEAPON_IDS,
  WEAPONS,
  loadCustomWeaponNames,
  saveCustomWeaponNames,
} from '../game/weapons';

interface TitleMenuProps {
  onStartBotMatch: (config: MatchConfig) => void;
  onOpenRanked: () => void;
  rankedOpen: boolean;
  rankedLabel: string;
  muted: boolean;
  onToggleMute: () => void;
  controlMode: ControlMode;
  onChangeControlMode: (mode: ControlMode) => void;
  visualSettings: VisualSettings;
  onChangeVisualSettings: (next: VisualSettings) => void;
}

type MenuView =
  | 'HOME'
  | 'MODE_SELECT'
  | 'BOT_SETUP'
  | 'CUSTOMIZE'
  | 'SETTINGS';

const MAP_CARDS: Array<{ id: MapId; name: string; meta: string }> = [
  { id: 'dust_yard', name: 'Dust Yard', meta: '2 Sites · Long A · Mid' },
  { id: 'mirage_court', name: 'Mirage Court', meta: '2 Sites · Fast Mid' },
  { id: 'inferno_alley', name: 'Inferno Alley', meta: '2 Sites · Banana Chokes' },
  { id: 'nuke_silo', name: 'Nuke Silo', meta: '2 Sites · Steel Vent' },
  { id: 'haven_shrine', name: 'Haven Shrine', meta: 'A · B · C Sites · Monastery' },
  { id: 'lotus_ruins', name: 'Lotus Ruins', meta: 'A · B · C Sites · Temple' },
];

export const TitleMenu: React.FC<TitleMenuProps> = ({
  onStartBotMatch,
  onOpenRanked,
  rankedOpen,
  rankedLabel,
  muted,
  onToggleMute,
  controlMode,
  onChangeControlMode,
  visualSettings,
  onChangeVisualSettings,
}) => {
  const [view, setView] = useState<MenuView>('HOME');
  const [gameMode, setGameMode] = useState<GameModeType>('defusal');
  const [team, setTeam] = useState<Team>('CT');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('tactical');
  const [mapId, setMapId] = useState<MapId>('dust_yard');
  const [targetWins, setTargetWins] = useState<number>(13);
  const [targetKills, setTargetKills] = useState<number>(25);
  const [teamSkins, setTeamSkins] = useState<TeamCustomizations>(() =>
    loadTeamCustomizations()
  );
  const [editTeam, setEditTeam] = useState<Team>('CT');
  const [customizeTab, setCustomizeTab] = useState<'operator' | 'weapons'>('operator');
  const [customWeaponNames, setCustomWeaponNames] = useState<
    Partial<Record<WeaponId, string>>
  >(() => loadCustomWeaponNames());
  const [weaponFilter, setWeaponFilter] = useState<'all' | WeaponCategory>('all');
  const [caseModalOpen, setCaseModalOpen] = useState(false);
  const [caseWallet, setCaseWallet] = useState<CaseWalletState>(() =>
    loadCaseWallet()
  );
  const [dailyDropReady, setDailyDropReady] = useState<boolean>(() =>
    hasUnclaimedDailyReward()
  );

  const unlockedFinishes = useMemo(
    () => getUnlockedFinishIds(caseWallet),
    [caseWallet]
  );
  const totalCasesOwned = useMemo(
    () =>
      Object.values(caseWallet.casesOwned).reduce((sum, n) => sum + n, 0),
    [caseWallet.casesOwned]
  );

  const selectGameMode = (nextMode: GameModeType) => {
    setGameMode(nextMode);
    if (nextMode === 'tdm') {
      setTargetKills(25);
    } else if (nextMode === 'ffa') {
      setTargetKills(20);
    }
  };

  const activeSkin = teamSkins[editTeam];
  const vestOptions = getVestOptionsForTeam(editTeam);
  const headgearOptions = getHeadgearOptionsForTeam(editTeam);

  const updateTeamSkin = (patch: Partial<CharacterCustomization>) => {
    setTeamSkins((prev) => {
      const next: TeamCustomizations = {
        ...prev,
        [editTeam]: {
          ...prev[editTeam],
          ...patch,
        },
      };
      saveTeamCustomizations(next);
      return next;
    });
  };

  const updateWeaponName = (id: WeaponId, val: string) => {
    setCustomWeaponNames((prev) => {
      const next: Partial<Record<WeaponId, string>> = {
        ...prev,
        [id]: val.slice(0, 20),
      };
      saveCustomWeaponNames(next);
      return next;
    });
  };

  const resetAllWeaponNames = () => {
    setCustomWeaponNames({});
    saveCustomWeaponNames({});
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (rankedOpen) return;
      if (caseModalOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setCaseModalOpen(false);
        }
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        if (e.key === 'Escape') {
          target.blur();
        }
        return;
      }

      if (e.key === 'Enter' || e.key === ' ') {
        if (view === 'HOME') {
          e.preventDefault();
          setView('MODE_SELECT');
        } else if (view === 'BOT_SETUP') {
          e.preventDefault();
          onStartBotMatch({
            playerTeam: team,
            difficulty,
            mapId,
            targetWins,
            targetKills,
            gameMode,
            teamSize: 4,
            playerSkins: teamSkins,
          });
        }
      } else if (e.key === 'Escape' && view !== 'HOME') {
        e.preventDefault();
        setView(view === 'BOT_SETUP' ? 'MODE_SELECT' : 'HOME');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    rankedOpen,
    caseModalOpen,
    view,
    team,
    difficulty,
    mapId,
    targetWins,
    targetKills,
    gameMode,
    teamSkins,
    onStartBotMatch,
  ]);

  const previewVest = resolveVestColor(activeSkin, editTeam);
  const previewInk = resolveInkColor(activeSkin);
  const previewWeapon =
    resolveWeaponFinishColor(activeSkin) ??
    (editTeam === 'CT' ? '#0f172a' : '#92400e');
  const previewCollar = editTeam === 'CT' ? '#3b82f6' : '#f59e0b';
  const previewName = sanitizeCallsign(activeSkin.callsign);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between bg-gradient-to-r from-[#0d1016]/95 via-[#0d1016]/75 to-[#0d1016]/25 p-5 sm:p-10">
      {/* Top utility row */}
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-medium tracking-wide text-slate-400">
          Tactical Stickfigure Arena · Defusal · Deathmatch · Free-For-All
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCaseWallet(loadCaseWallet());
              setCaseModalOpen(true);
            }}
            className="flex min-h-[40px] items-center gap-2 rounded-md border border-amber-400/45 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/25 focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0"
          >
            <PackageOpen className="h-4 w-4 text-amber-400" />
            <span className="font-mono-num">
              Cases ({totalCasesOwned}) · {caseWallet.credits} CR
            </span>
            {dailyDropReady && (
              <span className="ml-0.5 h-2 w-2 rounded-full bg-emerald-400 animate-pulse" aria-label="Free daily drop available" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setEditTeam(team);
              setView(view === 'CUSTOMIZE' ? 'HOME' : 'CUSTOMIZE');
            }}
            className={`flex min-h-[40px] items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0 ${
              view === 'CUSTOMIZE'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-white/15 bg-black/40 text-slate-200 hover:bg-white/10'
            }`}
          >
            <Palette className="h-4 w-4" />
            <span>Customize</span>
          </button>
          <button
            type="button"
            onClick={() => setView(view === 'SETTINGS' ? 'HOME' : 'SETTINGS')}
            className={`flex min-h-[40px] items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0 ${
              view === 'SETTINGS'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-white/15 bg-black/40 text-slate-200 hover:bg-white/10'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Settings</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md border border-white/15 bg-black/40 p-2 text-slate-200 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Main Content Area (Left-anchored with generous negative space) */}
      <div
        className={`my-auto w-full ${
          view === 'CUSTOMIZE'
            ? customizeTab === 'weapons'
              ? 'max-w-2xl'
              : 'max-w-xl'
            : view === 'BOT_SETUP'
            ? 'max-w-xl'
            : 'max-w-lg'
        }`}
      >
        {/* Bespoke inline SVG Title Lockup */}
        {view !== 'CUSTOMIZE' && (
          <div className="mb-5">
            <svg
              viewBox="0 0 420 92"
              className="h-14 w-auto sm:h-18"
              aria-label="Stick Strike"
            >
              <circle
                cx="42"
                cy="46"
                r="28"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2.5"
              />
              <line x1="42" y1="10" x2="42" y2="24" stroke="#f59e0b" strokeWidth="2.5" />
              <line x1="42" y1="68" x2="42" y2="82" stroke="#f59e0b" strokeWidth="2.5" />
              <line x1="6" y1="46" x2="20" y2="46" stroke="#f59e0b" strokeWidth="2.5" />
              <line x1="64" y1="46" x2="78" y2="46" stroke="#f59e0b" strokeWidth="2.5" />
              <circle cx="40" cy="34" r="6" fill="#f8fafc" />
              <line
                x1="40"
                y1="40"
                x2="40"
                y2="54"
                stroke="#f8fafc"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <line
                x1="40"
                y1="44"
                x2="57"
                y2="44"
                stroke="#f8fafc"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <line
                x1="40"
                y1="54"
                x2="34"
                y2="65"
                stroke="#f8fafc"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <line
                x1="40"
                y1="54"
                x2="47"
                y2="65"
                stroke="#f8fafc"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <text
                x="96"
                y="52"
                fill="#f8fafc"
                fontFamily="Barlow Condensed, sans-serif"
                fontWeight="800"
                fontSize="48"
                letterSpacing="2"
              >
                STICK STRIKE
              </text>
              <text
                x="98"
                y="74"
                fill="#94a3b8"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontWeight="600"
                fontSize="13"
                letterSpacing="1.2"
              >
                RECOIL · ECONOMY · DEFUSAL
              </text>
            </svg>
          </div>
        )}

        {view === 'HOME' && (
          <div className="space-y-4">
            <p className="max-w-md text-sm leading-relaxed text-slate-300 sm:text-base">
              Precision spray patterns, wallbang cover, and multi-story arenas across 4v4 Bomb Defusal, Team Deathmatch, and 8-player Free-For-All.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setView('MODE_SELECT')}
                className="inline-flex min-h-[48px] items-center gap-3 rounded-md bg-amber-500 px-8 py-3 font-display text-2xl font-bold tracking-wide text-slate-950 transition-transform hover:bg-amber-400 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-white whitespace-nowrap shrink-0"
              >
                <Play className="h-5 w-5 fill-slate-950" />
                <span>Play</span>
              </button>
              <button
                type="button"
                onClick={onOpenRanked}
                className="inline-flex min-h-[48px] items-center gap-2.5 rounded-md border border-blue-400/50 bg-blue-500/20 px-5 py-3 font-display text-xl font-bold tracking-wide text-blue-100 transition-colors hover:bg-blue-500/30 focus-visible:outline-2 focus-visible:outline-blue-400 whitespace-nowrap shrink-0"
              >
                <Trophy className="h-5 w-5 text-amber-300" />
                <span>Ranked Seasons</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditTeam(team);
                  setView('CUSTOMIZE');
                }}
                className="inline-flex min-h-[48px] items-center gap-2.5 rounded-md border border-white/20 bg-white/5 px-5 py-3 font-display text-xl font-bold tracking-wide text-slate-100 transition-colors hover:border-amber-400/60 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0"
              >
                <Palette className="h-5 w-5 text-amber-400" />
                <span>Customize CT / T</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCaseWallet(loadCaseWallet());
                  setCaseModalOpen(true);
                }}
                className="inline-flex min-h-[48px] items-center gap-2.5 rounded-md border border-amber-400/50 bg-amber-500/15 px-5 py-3 font-display text-xl font-bold tracking-wide text-amber-100 transition-colors hover:bg-amber-500/25 focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0"
              >
                <PackageOpen className="h-5 w-5 text-amber-400" />
                <span>Cases & Armory</span>
                {dailyDropReady && (
                  <span className="rounded bg-emerald-400/20 px-1.5 py-0.5 font-sans text-[10px] font-bold uppercase tracking-wider text-emerald-300 border border-emerald-400/40">
                    Free
                  </span>
                )}
              </button>
            </div>
          </div>
        )}

        {view === 'MODE_SELECT' && (
          <div className="max-h-[calc(100vh-12rem)] space-y-2.5 overflow-y-auto rounded-lg border border-white/15 bg-[#131720]/95 p-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-2xl font-bold tracking-wide text-white">
                Select Game Mode
              </h2>
              <button
                type="button"
                onClick={() => setView('HOME')}
                className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-slate-400 hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenRanked}
              className="flex w-full items-center justify-between rounded-md border border-blue-400/45 bg-blue-500/15 p-3.5 text-left transition-colors hover:bg-blue-500/25 focus-visible:outline-2 focus-visible:outline-blue-400"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-blue-500 text-slate-950">
                  <Trophy className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-display text-xl font-bold tracking-wide text-white">
                    Ranked Competitive
                  </div>
                  <div className="text-xs text-slate-300">
                    {rankedLabel}
                  </div>
                </div>
              </div>
              <span className="text-xs font-semibold text-blue-300 whitespace-nowrap shrink-0">
                Open Ranked
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                selectGameMode('defusal');
                setView('BOT_SETUP');
              }}
              className="flex w-full items-center justify-between rounded-md border border-amber-500/40 bg-amber-500/10 p-3.5 text-left transition-colors hover:bg-amber-500/20 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-amber-500 text-slate-950">
                  <Bot className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-display text-xl font-bold tracking-wide text-white">
                    Bomb Defusal · 4v4
                  </div>
                  <div className="text-xs text-slate-300">
                    Round-based C4 plant & defuse with tactical economy across 6 maps
                  </div>
                </div>
              </div>
              <span className="text-xs font-semibold text-amber-400 whitespace-nowrap shrink-0">
                Configure
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                selectGameMode('tdm');
                setView('BOT_SETUP');
              }}
              className="flex w-full items-center justify-between rounded-md border border-emerald-400/40 bg-emerald-500/10 p-3.5 text-left transition-colors hover:bg-emerald-500/20 focus-visible:outline-2 focus-visible:outline-emerald-400"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-emerald-500 text-slate-950">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-display text-xl font-bold tracking-wide text-white">
                    Team Deathmatch · 4v4
                  </div>
                  <div className="text-xs text-slate-300">
                    Instant respawns, free loadouts anytime & +20 HP per kill
                  </div>
                </div>
              </div>
              <span className="text-xs font-semibold text-emerald-300 whitespace-nowrap shrink-0">
                Configure
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                selectGameMode('ffa');
                setView('BOT_SETUP');
              }}
              className="flex w-full items-center justify-between rounded-md border border-rose-400/40 bg-rose-500/10 p-3.5 text-left transition-colors hover:bg-rose-500/20 focus-visible:outline-2 focus-visible:outline-rose-400"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-rose-500 text-slate-950">
                  <Crosshair className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-display text-xl font-bold tracking-wide text-white">
                    Free-For-All · 8 Players
                  </div>
                  <div className="text-xs text-slate-300">
                    Every operator for themselves · Fast respawns & all-weapon armory
                  </div>
                </div>
              </div>
              <span className="text-xs font-semibold text-rose-300 whitespace-nowrap shrink-0">
                Configure
              </span>
            </button>
          </div>
        )}

        {view === 'BOT_SETUP' && (
          <div className="max-h-[calc(100vh-11rem)] space-y-4 overflow-y-auto rounded-lg border border-white/15 bg-[#131720]/95 p-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-2xl font-bold tracking-wide text-white">
                Match Setup
              </h2>
              <button
                type="button"
                onClick={() => setView('MODE_SELECT')}
                className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-slate-400 hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
            </div>

            {/* Game Mode */}
            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-400">
                Game Mode
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'defusal', label: 'Bomb Defusal' },
                    { id: 'tdm', label: 'Team DM' },
                    { id: 'ffa', label: 'Free-For-All' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => selectGameMode(m.id)}
                    className={`min-h-[42px] rounded-md border px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      gameMode === m.id
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Side (CT/T for Defusal & TDM, Skin selector note for FFA) */}
            {gameMode !== 'ffa' ? (
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-400">
                  <span>Your Side</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditTeam(team);
                      setView('CUSTOMIZE');
                    }}
                    className="text-amber-400 hover:text-amber-300"
                  >
                    Customize {team} Skin
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTeam('CT')}
                    className={`min-h-[44px] rounded-md border px-3 py-2 text-sm font-semibold transition-colors ${
                      team === 'CT'
                        ? 'border-blue-400 bg-blue-500/20 text-blue-200'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    Counter-Terrorists
                  </button>
                  <button
                    type="button"
                    onClick={() => setTeam('T')}
                    className={`min-h-[44px] rounded-md border px-3 py-2 text-sm font-semibold transition-colors ${
                      team === 'T'
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    Terrorists
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-300">
                <span>8-Operator Brawl · All operators hostile · Free loadouts</span>
                <button
                  type="button"
                  onClick={() => {
                    setEditTeam(team);
                    setView('CUSTOMIZE');
                  }}
                  className="font-semibold text-amber-400 hover:text-amber-300 whitespace-nowrap shrink-0 ml-2"
                >
                  Customize Skin
                </button>
              </div>
            )}

            {/* Map (6 maps including 3-site arenas) */}
            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-400">
                Tactical Map · 6 Arenas
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {MAP_CARDS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMapId(m.id)}
                    className={`min-h-[52px] rounded-md border px-3 py-2 text-left transition-colors ${
                      mapId === m.id
                        ? 'border-amber-400 bg-amber-500/15 text-white'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="text-sm font-semibold leading-tight">
                      {m.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400 leading-tight">
                      {m.meta}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Difficulty & Match Length */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 text-xs font-medium text-slate-400">
                  Bot Difficulty
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['recruit', 'tactical', 'elite'] as BotDifficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDifficulty(d)}
                      className={`min-h-[40px] rounded-md border px-2 py-1.5 text-xs font-semibold capitalize transition-colors ${
                        difficulty === d
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-xs font-medium text-slate-400">
                  First To
                </div>
                {gameMode === 'defusal' ? (
                  <>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[5, 7, 13].map((wins) => (
                        <button
                          key={wins}
                          type="button"
                          onClick={() => setTargetWins(wins)}
                          className={`min-h-[40px] rounded-md border px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                            targetWins === wins
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                              : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {wins} Rounds
                        </button>
                      ))}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      Teams & points switch after Round {Math.ceil(targetWins / 2)}
                    </div>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    {(gameMode === 'tdm' ? [25, 40] : [20, 30]).map((kills) => (
                      <button
                        key={kills}
                        type="button"
                        onClick={() => setTargetKills(kills)}
                        className={`min-h-[40px] rounded-md border px-2 py-1.5 text-xs font-semibold transition-colors ${
                          targetKills === kills
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {kills} Kills
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onStartBotMatch({
                  playerTeam: team,
                  difficulty,
                  mapId,
                  targetWins,
                  targetKills,
                  gameMode,
                  teamSize: 4,
                  playerSkins: teamSkins,
                })
              }
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md bg-amber-500 px-6 py-3 font-display text-xl font-bold tracking-wide text-slate-950 transition-colors hover:bg-amber-400"
            >
              <Play className="h-5 w-5 fill-slate-950" />
              <span>Start Match</span>
            </button>
          </div>
        )}

        {view === 'CUSTOMIZE' && (
          <div className="max-h-[calc(100vh-8.5rem)] space-y-4 overflow-y-auto rounded-lg border border-white/15 bg-[#131720]/95 p-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-wide text-white leading-none">
                  Armory & Appearance
                </h2>
                <div className="mt-1 text-xs text-slate-400">
                  Separate CT / T operator looks & custom weapon names · Zero stat upgrades
                </div>
              </div>
              <button
                type="button"
                onClick={() => setView('HOME')}
                className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-slate-400 hover:text-white whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
            </div>

            {/* Sub-tab switch: Operator Skins vs Rename Guns */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCustomizeTab('operator')}
                className={`min-h-[40px] rounded-md border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  customizeTab === 'operator'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                Operator Skins
              </button>
              <button
                type="button"
                onClick={() => setCustomizeTab('weapons')}
                className={`min-h-[40px] rounded-md border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  customizeTab === 'weapons'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                Rename Guns ({ALL_WEAPON_IDS.length})
              </button>
            </div>

            {customizeTab === 'operator' ? (
              <>
                {/* CT vs T Profile Tabs */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditTeam('CT')}
                    className={`min-h-[42px] rounded-md border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      editTeam === 'CT'
                        ? 'border-blue-400 bg-blue-500/20 text-blue-100'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    Counter-Terrorists (CT)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditTeam('T')}
                    className={`min-h-[42px] rounded-md border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      editTeam === 'T'
                        ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    Terrorists (T)
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-[160px_1fr]">
              {/* Live Human Operator Preview */}
              <div className="flex flex-col items-center justify-between rounded-md border border-white/10 bg-[#0c0f16] p-3">
                <div className="mb-1.5 text-[11px] font-semibold text-slate-300">
                  {editTeam === 'CT' ? 'CT Operator Look' : 'T Striker Look'}
                </div>

                <svg
                  viewBox="-40 -52 94 94"
                  className="h-36 w-36"
                  aria-label={`${editTeam} operator preview`}
                >
                  <rect x="-40" y="-52" width="94" height="94" fill="#cfd6df" rx="4" />
                  <ellipse cx="0" cy="27" rx="19" ry="6.5" fill="rgba(0,0,0,0.22)" />

                  {previewName && (
                    <text
                      x="0"
                      y="-38"
                      textAnchor="middle"
                      fill="#0f172a"
                      fontSize="9"
                      fontWeight="700"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {previewName}
                    </text>
                  )}

                  {/* Legs (Cargo Trousers + Knee Pads + Combat Boots) */}
                  <polygon points="-8,4 -1,4 -5,24 -12,24" fill={previewInk} />
                  <polygon points="1,4 8,4 12,24 5,24" fill={previewInk} />
                  <rect x="-10" y="13" width="5.5" height="4" rx="1" fill="#1e293b" />
                  <rect x="4.5" y="13" width="5.5" height="4" rx="1" fill="#1e293b" />
                  <rect x="-13" y="23" width="8.5" height="4.2" rx="1.4" fill="#111827" />
                  <rect x="5" y="23" width="9.5" height="4.2" rx="1.4" fill="#111827" />

                  {/* Tactical Belt */}
                  <rect x="-8.5" y="2" width="17" height="3.5" rx="1" fill="#1e293b" />

                  {/* Athletic Torso + Shirt Shoulders + Contoured Vest + Collar */}
                  <path
                    d="M -9,-13 Q 0,-15 9,-13 L 7.5,3 L -7.5,3 Z"
                    fill={editTeam === 'CT' ? '#263244' : '#3b3830'}
                  />
                  <polygon points="-6.5,-11 6.5,-11 6,2 -6,2" fill={previewVest} />
                  <rect x="-5.5" y="-5" width="11" height="4.5" rx="1" fill="#1e293b" />
                  <rect x="-4.5" y="-14" width="9" height="3.2" rx="1" fill={previewCollar} />
                  {/* Neck */}
                  <rect x="-2.8" y="-17.5" width="5.6" height="4" fill="#dcb191" />

                  {/* Human Arms (Sleeves, Skin Forearms, Tactical Gloves) */}
                  <path
                    d="M -7,-11 L 4,-8 L 16,-9"
                    fill="none"
                    stroke={editTeam === 'CT' ? '#263244' : '#3b3830'}
                    strokeWidth="4.2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 4,-8 L 16,-9"
                    fill="none"
                    stroke="#dcb191"
                    strokeWidth="3.4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 5,-10 L 14,-7 L 23,-9"
                    fill="none"
                    stroke={editTeam === 'CT' ? '#263244' : '#3b3830'}
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 14,-7 L 23,-9"
                    fill="none"
                    stroke="#dcb191"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                  <circle cx="16.5" cy="-9" r="2.2" fill="#1e293b" />
                  <circle cx="23" cy="-9" r="2.2" fill="#1e293b" />

                  {editTeam === 'CT' ? (
                    <g>
                      <rect x="8" y="-12.5" width="26" height="5.5" fill={previewWeapon} rx="1" />
                      <rect x="34" y="-11" width="11" height="2.6" fill="#334155" />
                      <rect x="20" y="-7" width="4" height="5.5" fill="#1e293b" />
                    </g>
                  ) : (
                    <g>
                      <rect x="6" y="-12" width="10" height="5" fill={previewWeapon} />
                      <rect x="16" y="-12.5" width="18" height="5.5" fill="#1e293b" />
                      <rect x="34" y="-11" width="12" height="2.6" fill="#334155" />
                      <rect x="22" y="-7" width="4.5" height="6.5" fill={previewWeapon} />
                    </g>
                  )}

                  {/* Human Head + Face + Headgear */}
                  {activeSkin.headgear === 'mask' ? (
                    <g>
                      <ellipse cx="0" cy="-23.5" rx="7.6" ry="8.8" fill="#18181b" />
                      <rect x="0.5" y="-25.5" width="6.5" height="3.2" rx="1" fill="#dcb191" />
                      <circle cx="3.2" cy="-23.9" r="0.9" fill="#0f172a" />
                      <circle cx="5.8" cy="-23.9" r="0.9" fill="#0f172a" />
                    </g>
                  ) : (
                    <g>
                      {/* Ears */}
                      <ellipse cx="-7.2" cy="-23.2" rx="1.4" ry="2.2" fill="#cf9e7d" />
                      {/* Skull & Jaw */}
                      <ellipse cx="0" cy="-23.8" rx="7.4" ry="8.6" fill="#dcb191" />
                      {/* Hair */}
                      <path
                        d="M -7.4,-24.5 A 7.4 7.8 0 0 1 6.8,-26.5 Q 0,-28.5 -7.4,-24.5 Z"
                        fill="#2a1f1a"
                      />
                      {/* Eyes, Brow, Nose & Mouth */}
                      <rect x="1" y="-26.2" width="5.2" height="1" rx="0.4" fill="#2a1f1a" />
                      <circle cx="2.5" cy="-24.3" r="1" fill="#1e293b" />
                      <circle cx="5.4" cy="-24.3" r="1" fill="#1e293b" />
                      <path d="M 4.4,-23.5 L 6.2,-21.4 L 4.4,-21.2" fill="none" stroke="#b98768" strokeWidth="1.1" />
                      <line x1="2.2" y1="-18.6" x2="5.4" y2="-18.6" stroke="#9c6658" strokeWidth="1.1" strokeLinecap="round" />

                      {activeSkin.headgear === 'beret' && (
                        <g transform="translate(-1,-31.5) rotate(-10)">
                          <ellipse
                            cx="0"
                            cy="0"
                            rx="9.5"
                            ry="4"
                            fill={editTeam === 'CT' ? '#0f766e' : '#991b1b'}
                          />
                          <rect x="2" y="-1.5" width="2.4" height="2.4" fill="#facc15" />
                        </g>
                      )}
                      {activeSkin.headgear === 'cap' && (
                        <g>
                          <path d="M -7.6 -25 A 7.6 7.6 0 0 1 7.6 -25 Z" fill="#1e3a8a" />
                          <rect x="1" y="-26.5" width="10.5" height="2.4" fill="#0f172a" />
                        </g>
                      )}
                      {activeSkin.headgear === 'beanie' && (
                        <g>
                          <path d="M -8 -25 A 8 8 0 0 1 8 -25 Z" fill="#27272a" />
                          <rect x="-8" y="-27.2" width="16" height="3" rx="1" fill="#52525b" />
                        </g>
                      )}
                      {activeSkin.headgear === 'nvg' && (
                        <g>
                          <path d="M -8.2 -24.5 A 8.2 8.2 0 0 1 8.2 -24.5 Z" fill="#1e293b" />
                          <rect x="0.5" y="-27.5" width="9" height="4.2" fill="#0f172a" />
                          <rect x="1.6" y="-26.4" width="2.6" height="2.6" fill="#22c55e" />
                          <rect x="5.4" y="-26.4" width="2.6" height="2.6" fill="#22c55e" />
                        </g>
                      )}
                      {activeSkin.headgear === 'shades' && (
                        <g>
                          <rect x="0.6" y="-25.4" width="3.2" height="2.4" fill="#0f172a" />
                          <rect x="4.4" y="-25.4" width="3.2" height="2.4" fill="#0f172a" />
                          <rect x="3.5" y="-24.8" width="1.2" height="0.9" fill="#0f172a" />
                        </g>
                      )}
                      {activeSkin.headgear === 'visor' && (
                        <g>
                          <path d="M -8 -24.8 A 8 8 0 0 1 8 -24.8 Z" fill="#1e3a8a" />
                          <rect x="0" y="-25.6" width="8.5" height="3.2" rx="1" fill="#22d3ee" opacity="0.85" />
                        </g>
                      )}
                      {activeSkin.headgear === 'halo' && (
                        <ellipse
                          cx="0"
                          cy="-36"
                          rx="8"
                          ry="2.5"
                          fill="none"
                          stroke="#facc15"
                          strokeWidth="2.2"
                        />
                      )}
                      {activeSkin.headgear === 'default' && editTeam === 'CT' && (
                        <g>
                          <path d="M -8.2 -24.5 A 8.2 8.2 0 0 1 8.2 -24.5 Z" fill="#1e3a8a" />
                          <rect x="2" y="-25.2" width="5" height="2.6" fill="#38bdf8" />
                        </g>
                      )}
                      {activeSkin.headgear === 'default' && editTeam === 'T' && (
                        <rect x="-7.6" y="-28" width="15.2" height="3.4" rx="1" fill="#d97706" />
                      )}
                    </g>
                  )}
                </svg>

                <div className="mt-2 text-center text-[11px] text-slate-400">
                  {editTeam === 'CT'
                    ? 'CT exclusive gear & rifle finish'
                    : 'T exclusive gear & rifle finish'}
                </div>
              </div>

              {/* Cosmetic Controls */}
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="operator-callsign"
                    className="mb-1 block text-xs font-medium text-slate-400"
                  >
                    {editTeam} Callsign (Optional)
                  </label>
                  <input
                    id="operator-callsign"
                    type="text"
                    maxLength={14}
                    value={activeSkin.callsign}
                    onChange={(e) => updateTeamSkin({ callsign: e.target.value })}
                    placeholder={editTeam === 'CT' ? 'CT Callsign (Default: You)' : 'T Callsign (Default: You)'}
                    className="min-h-[40px] w-full rounded-md border border-white/15 bg-[#0b0e14] px-3 py-1.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="mb-1 text-xs font-medium text-slate-400">
                    {editTeam} Vest Color
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {vestOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateTeamSkin({ vest: opt.id })}
                        className={`flex min-h-[38px] items-center gap-2 rounded-md border px-2 py-1 text-left text-[11px] font-semibold transition-colors ${
                          activeSkin.vest === opt.id
                            ? 'border-amber-400 bg-amber-500/15 text-white'
                            : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <span
                          className="h-3 w-3 shrink-0 rounded-sm border border-white/25"
                          style={{ backgroundColor: opt.swatch }}
                        />
                        <span className="truncate">{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1 text-xs font-medium text-slate-400">
                    {editTeam} Headgear
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {headgearOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateTeamSkin({ headgear: opt.id })}
                        className={`min-h-[38px] rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                          activeSkin.headgear === opt.id
                            ? 'border-amber-400 bg-amber-500/15 text-white'
                            : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 text-xs font-medium text-slate-400">
                      Uniform Trousers
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {INK_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateTeamSkin({ ink: opt.id })}
                          className={`flex min-h-[36px] items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                            activeSkin.ink === opt.id
                              ? 'border-amber-400 bg-amber-500/15 text-white'
                              : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-sm border border-white/30"
                            style={{ backgroundColor: opt.color }}
                          />
                          <span className="truncate">{opt.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-400">
                      <span>Global Weapon Finish</span>
                      <button
                        type="button"
                        onClick={() => {
                          setCaseWallet(loadCaseWallet());
                          setCaseModalOpen(true);
                        }}
                        className="font-semibold text-amber-300 hover:text-amber-200"
                      >
                        Armory ({Object.keys(caseWallet.equippedByWeapon).length} equipped)
                      </button>
                    </div>
                    <div className="grid max-h-[164px] grid-cols-2 gap-1.5 overflow-y-auto pr-0.5">
                      {WEAPON_FINISH_OPTIONS.map((opt) => {
                        const unlocked = unlockedFinishes.has(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              if (!unlocked) {
                                setCaseWallet(loadCaseWallet());
                                setCaseModalOpen(true);
                                return;
                              }
                              updateTeamSkin({ weaponFinish: opt.id });
                            }}
                            className={`flex min-h-[34px] items-center justify-between gap-1.5 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                              activeSkin.weaponFinish === opt.id
                                ? 'border-amber-400 bg-amber-500/15 text-white'
                                : unlocked
                                ? 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                                : 'border-white/10 bg-black/30 text-slate-500 hover:border-amber-400/40'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-sm border border-white/25"
                                style={{ backgroundColor: opt.swatch }}
                              />
                              <span className="truncate">{opt.label}</span>
                            </span>
                            {!unlocked && (
                              <Lock className="h-3 w-3 shrink-0 text-slate-500" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
              </>
            ) : (
              <div className="space-y-3">
                {/* Category Filter Tabs */}
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All (35)' },
                      { id: 'pistol', label: 'Pistols' },
                      { id: 'smg', label: 'SMGs' },
                      { id: 'shotgun', label: 'Shotguns' },
                      { id: 'lmg', label: 'LMGs' },
                      { id: 'rifle', label: 'Rifles' },
                      { id: 'sniper', label: 'Snipers' },
                      { id: 'melee', label: 'Melee' },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setWeaponFilter(cat.id)}
                      className={`min-h-[36px] rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        weaponFilter === cat.id
                          ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {/* Scrollable Weapon Name Inputs */}
                <div className="grid max-h-[340px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                  {ALL_WEAPON_IDS.filter(
                    (id) => weaponFilter === 'all' || WEAPONS[id].category === weaponFilter
                  ).map((id) => {
                    const def = WEAPONS[id];
                    const customVal = customWeaponNames[id] ?? '';
                    return (
                      <div
                        key={id}
                        className="rounded-md border border-white/10 bg-[#0b0e14] p-2.5"
                      >
                        <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-slate-300 truncate">
                            Default: {def.name}
                          </span>
                          <span className="font-mono-num text-slate-400 whitespace-nowrap shrink-0">
                            {def.teamRestriction ? `${def.teamRestriction} · ` : ''}
                            {def.price > 0 ? `$${def.price}` : 'Free'}
                          </span>
                        </div>
                        <input
                          type="text"
                          maxLength={20}
                          value={customVal}
                          onChange={(e) => updateWeaponName(id, e.target.value)}
                          onBlur={(e) => {
                            const trimmed = e.target.value.trim();
                            if (!trimmed || trimmed === def.name) {
                              updateWeaponName(id, '');
                            } else if (trimmed !== e.target.value) {
                              updateWeaponName(id, trimmed);
                            }
                          }}
                          placeholder={def.name}
                          aria-label={`Custom name for ${def.name}`}
                          className="min-h-[40px] w-full rounded border border-white/15 bg-[#131720] px-2.5 py-1.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-3">
              {customizeTab === 'operator' ? (
                <button
                  type="button"
                  onClick={() => {
                    const next: TeamCustomizations = {
                      ...teamSkins,
                      [editTeam]: getDefaultCustomizationForTeam(editTeam),
                    };
                    setTeamSkins(next);
                    saveTeamCustomizations(next);
                  }}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md border border-white/15 px-3.5 py-2 text-xs font-semibold text-slate-300 transition-colors hover:bg-white/10 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset {editTeam}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={resetAllWeaponNames}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md border border-white/15 px-3.5 py-2 text-xs font-semibold text-slate-300 transition-colors hover:bg-white/10 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Gun Names</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setView('BOT_SETUP')}
                className="min-h-[42px] rounded-md bg-amber-500 px-5 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
              >
                Done & Setup Match
              </button>
            </div>
          </div>
        )}

        {view === 'SETTINGS' && (
          <div className="max-h-[calc(100vh-8.5rem)] space-y-4 overflow-y-auto rounded-lg border border-white/15 bg-[#131720]/95 p-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-2xl font-bold tracking-wide text-white">
                Game & Input Settings
              </h2>
              <button
                type="button"
                onClick={() => setView('HOME')}
                className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-slate-400 hover:text-white whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-400">
                Blood Effects
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    { id: 'off', label: 'Off' },
                    { id: 'low', label: 'Low' },
                    { id: 'normal', label: 'Normal' },
                    { id: 'high', label: 'High' },
                  ] as ReadonlyArray<{ id: BloodSetting; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onChangeVisualSettings({ ...visualSettings, blood: item.id })
                    }
                    className={`min-h-[42px] rounded-md border px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      visualSettings.blood === item.id
                        ? 'border-rose-400 bg-rose-500/20 text-rose-100'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-400">
                Ragdoll Physics
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { value: true, label: 'On · Physics Knockback' },
                    { value: false, label: 'Off · Static Bodies' },
                  ] as const
                ).map((item) => (
                  <button
                    key={String(item.value)}
                    type="button"
                    onClick={() =>
                      onChangeVisualSettings({ ...visualSettings, ragdolls: item.value })
                    }
                    className={`min-h-[42px] rounded-md border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      visualSettings.ragdolls === item.value
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-400">
                3D Camera Mode (V)
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'first_person', label: 'First Person' },
                    { id: 'tactical', label: 'Tactical 3D' },
                    { id: 'action', label: 'Low Angle 3D' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onChangeVisualSettings({
                        ...visualSettings,
                        cameraView: item.id,
                      })
                    }
                    className={`min-h-[42px] rounded-md border px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      (visualSettings.cameraView ?? 'first_person') === item.id
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-400">
                Control Scheme
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'auto', label: 'Auto' },
                    { id: 'desktop', label: 'PC Mouse' },
                    { id: 'touch', label: 'Mobile Touch' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeControlMode(item.id)}
                    className={`min-h-[42px] rounded-md border px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      controlMode === item.id
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 text-xs text-slate-300">
              <div>
                PC: WASD Move · Mouse Look (Click to Lock) · Shift Quiet Walk · Left Click Shoot · Right Click Scope · V Camera Mode · R Reload · F/I Inspect · M Radar · B Buy · Z Bot Orders · E Plant/Defuse · 1-4 Slots · G Utility
              </div>
              <div>
                Mobile: Left Stick Move (inner ring walks) · Right Stick Look & Auto-Fire · Action buttons for Reload, Buy, Orders, Utility & Bomb
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Single flat control hint line */}
      <div className="text-xs text-slate-400">
        WASD Move · Mouse Look & Fire · V Camera Mode · Shift Walk · R Reload · F/I Inspect · M Radar · B Buy · Z Bot Orders · E Plant / Defuse
      </div>

      {caseModalOpen && (
        <CaseArmoryModal
          onClose={() => {
            setCaseModalOpen(false);
            setCaseWallet(loadCaseWallet());
            setTeamSkins(loadTeamCustomizations());
            setDailyDropReady(hasUnclaimedDailyReward());
          }}
          onWalletUpdated={(nextWallet) => {
            setCaseWallet(nextWallet);
            setTeamSkins(loadTeamCustomizations());
            setDailyDropReady(hasUnclaimedDailyReward());
          }}
        />
      )}
    </div>
  );
};
