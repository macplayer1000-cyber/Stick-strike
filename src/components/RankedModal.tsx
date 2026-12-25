import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ChevronLeft,
  Crown,
  History,
  LogIn,
  LogOut,
  Play,
  Swords,
  Trophy,
} from 'lucide-react';
import {
  OWNER_ADMIN_EMAIL,
  isOwnerAdmin,
  signInWithGoogle,
  signOutAccount,
} from '../game/firebase';
import {
  MatchRecordDoc,
  RankedProfileDoc,
  SEASON_NAME_REGEX,
  SeasonDoc,
  createNewSeason,
  fetchMyRecentMatches,
  fetchSeasonLeaderboard,
  getTierForMmr,
} from '../game/ranked';
import type { MapId, Team } from '../game/types';

const MAP_OPTIONS: Array<{ id: MapId; label: string }> = [
  { id: 'dust_yard', label: 'Dust Yard' },
  { id: 'mirage_court', label: 'Mirage Court' },
  { id: 'inferno_alley', label: 'Inferno Alley' },
  { id: 'nuke_silo', label: 'Nuke Silo' },
  { id: 'haven_shrine', label: 'Haven Shrine (3 Sites)' },
  { id: 'lotus_ruins', label: 'Lotus Ruins (3 Sites)' },
];

interface RankedModalProps {
  user: User | null;
  authReady: boolean;
  seasons: SeasonDoc[];
  activeSeason: SeasonDoc | null;
  myProfile: RankedProfileDoc | null;
  onStartRankedMatch: (params: {
    playerTeam: Team;
    mapId: MapId;
    targetWins: number;
  }) => void;
  onClose: () => void;
}

type TabId = 'play' | 'leaderboard' | 'history';

export const RankedModal: React.FC<RankedModalProps> = ({
  user,
  authReady,
  seasons,
  activeSeason,
  myProfile,
  onStartRankedMatch,
  onClose,
}) => {
  const [tab, setTab] = useState<TabId>('play');
  const [rankedTeam, setRankedTeam] = useState<Team>('CT');
  const [rankedMap, setRankedMap] = useState<MapId>('dust_yard');
  const [rankedWins, setRankedWins] = useState<5 | 7 | 13>(13);

  // Auth & Season Admin State
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showSeasonAdmin, setShowSeasonAdmin] = useState(false);
  const [seasonNumberInput, setSeasonNumberInput] = useState<number>(
    (seasons[0]?.seasonNumber ?? 0) + 1
  );
  const [seasonNameInput, setSeasonNameInput] = useState('Season 1: Ignition');
  const [seasonThemeInput, setSeasonThemeInput] = useState('Tactical Split');
  const [seasonStartMmr, setSeasonStartMmr] = useState<number>(1000);
  const [seasonKFactor, setSeasonKFactor] = useState<number>(28);
  const [seasonBusy, setSeasonBusy] = useState(false);
  const [seasonFeedback, setSeasonFeedback] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Leaderboard & History State
  const [selectedSeasonId, setSelectedSeasonId] = useState<string>(
    activeSeason?.id ?? seasons[0]?.id ?? ''
  );
  const [leaderboard, setLeaderboard] = useState<RankedProfileDoc[]>([]);
  const [lbLoading, setLbLoading] = useState(false);
  const [historyRows, setHistoryRows] = useState<MatchRecordDoc[]>([]);
  const [histLoading, setHistLoading] = useState(false);

  const isOwner = isOwnerAdmin(user);

  useEffect(() => {
    setSeasonNumberInput((seasons[0]?.seasonNumber ?? 0) + 1);
    setSeasonNameInput(`Season ${(seasons[0]?.seasonNumber ?? 0) + 1}: Strike`);
    if (!user) {
      setSelectedSeasonId('');
      setLeaderboard([]);
      return;
    }
    if (!selectedSeasonId && (activeSeason || seasons[0])) {
      setSelectedSeasonId(activeSeason?.id ?? seasons[0].id);
    }
  }, [seasons, activeSeason, selectedSeasonId, user]);

  useEffect(() => {
    if (tab !== 'leaderboard' || !authReady || !user || !selectedSeasonId) {
      setLeaderboard([]);
      return;
    }
    let active = true;
    setLbLoading(true);
    fetchSeasonLeaderboard(selectedSeasonId)
      .then((rows) => {
        if (active) setLeaderboard(rows);
      })
      .catch(() => {
        if (active) setLeaderboard([]);
      })
      .finally(() => {
        if (active) setLbLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tab, authReady, user, selectedSeasonId]);

  useEffect(() => {
    if (tab !== 'history' || !user) {
      setHistoryRows([]);
      return;
    }
    let active = true;
    setHistLoading(true);
    fetchMyRecentMatches(user.uid)
      .then((rows) => {
        if (active) setHistoryRows(rows);
      })
      .catch(() => {
        if (active) setHistoryRows([]);
      })
      .finally(() => {
        if (active) setHistLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tab, user]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In cancelled or failed.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOutAccount();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLaunchSeason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isOwner) return;
    setSeasonFeedback(null);
    const trimmedName = seasonNameInput.trim();
    if (trimmedName.length < 2 || !SEASON_NAME_REGEX.test(trimmedName)) {
      setSeasonFeedback({
        kind: 'err',
        text: 'Use 2–60 characters: letters, numbers, spaces, : - _ !',
      });
      return;
    }

    setSeasonBusy(true);
    try {
      const createdId = await createNewSeason({
        user,
        seasonNumber: seasonNumberInput,
        name: trimmedName,
        theme: seasonThemeInput.trim() || 'Competitive Split',
        startingMmr: seasonStartMmr,
        kFactor: seasonKFactor,
        previousActiveSeasonId: activeSeason?.id ?? null,
      });
      setSelectedSeasonId(createdId);
      setShowSeasonAdmin(false);
      setSeasonFeedback({
        kind: 'ok',
        text: `${trimmedName} is now live for Ranked play.`,
      });
    } catch (err) {
      setSeasonFeedback({
        kind: 'err',
        text:
          err instanceof Error ? err.message : 'Failed to create ranked season.',
      });
    } finally {
      setSeasonBusy(false);
    }
  };

  const myTierMeta = myProfile ? getTierForMmr(myProfile.mmr) : null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-3 sm:p-6">
      <div className="flex max-h-[calc(100vh-2rem)] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-white/15 bg-[#12161f] text-slate-100 shadow-2xl">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0d1017] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[40px] items-center gap-1 rounded border border-white/15 bg-white/5 px-3 text-xs font-semibold text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <div>
              <h2 className="font-display text-2xl font-bold tracking-wide text-white leading-none">
                Ranked Competitive & Seasons
              </h2>
              <div className="mt-0.5 text-xs text-slate-400">
                {!user
                  ? 'Sign in with Google to compete for seasonal MMR'
                  : activeSeason
                  ? `Active: ${activeSeason.name} · ${activeSeason.theme}`
                  : 'No active Ranked season yet'}
              </div>
            </div>
          </div>

          {/* Google Account & Rank Summary */}
          <div className="flex items-center gap-2.5">
            {authReady && user ? (
              <div className="flex items-center gap-2.5 rounded border border-white/12 bg-[#141a24] px-3 py-1.5">
                <div className="text-right">
                  <div className="flex items-center justify-end gap-1.5 text-xs font-semibold text-white">
                    {isOwner && <Crown className="h-3.5 w-3.5 text-amber-400" />}
                    <span className="max-w-[140px] truncate">
                      {user.displayName || user.email}
                    </span>
                  </div>
                  <div className="font-mono-num text-[11px] text-slate-400">
                    {myProfile && myTierMeta ? (
                      <>
                        <span style={{ color: myTierMeta.color }}>
                          {myTierMeta.tier}
                        </span>
                        <span> · {myProfile.mmr} MMR</span>
                      </>
                    ) : activeSeason ? (
                      'Unranked · Play 1 match'
                    ) : (
                      user.email
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={authBusy}
                  aria-label="Sign out"
                  className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={authBusy || !authReady}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-blue-400/50 bg-blue-500/20 px-3.5 py-2 text-xs font-semibold text-blue-100 hover:bg-blue-500/30 whitespace-nowrap shrink-0"
              >
                <LogIn className="h-4 w-4" />
                <span>{authBusy ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#10141d] px-5 py-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('play')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                tab === 'play'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Swords className="h-4 w-4" />
              <span>Play Ranked</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('leaderboard')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                tab === 'leaderboard'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Trophy className="h-4 w-4" />
              <span>Ranked Standings</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                tab === 'history'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <History className="h-4 w-4" />
              <span>Match History</span>
            </button>
          </div>

          {isOwner && (
            <button
              type="button"
              onClick={() => setShowSeasonAdmin((prev) => !prev)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                showSeasonAdmin
                  ? 'border-amber-400 bg-amber-500 text-slate-950'
                  : 'border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
              }`}
            >
              <Crown className="h-3.5 w-3.5" />
              <span>New Season</span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {(authError || seasonFeedback) && (
            <div
              className={`flex items-center justify-between gap-3 rounded border px-3.5 py-2.5 text-xs ${
                seasonFeedback?.kind === 'ok' && !authError
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-rose-400/40 bg-rose-500/15 text-rose-200'
              }`}
            >
              <span>{authError || seasonFeedback?.text}</span>
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  setSeasonFeedback(null);
                }}
                className="text-xs font-semibold underline whitespace-nowrap shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Owner-Only Season Creation Panel */}
          {isOwner && showSeasonAdmin && (
            <form
              onSubmit={handleLaunchSeason}
              className="space-y-3 rounded-lg border border-amber-400/40 bg-[#171b26] p-4"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <div>
                  <div className="flex items-center gap-1.5 font-display text-lg font-bold tracking-wide text-amber-300">
                    <Crown className="h-4 w-4" />
                    <span>Owner Season Control · {OWNER_ADMIN_EMAIL}</span>
                  </div>
                  <div className="text-xs text-slate-400">
                    Launching a new season archives the previous active season and starts fresh seasonal rankings.
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Season Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={seasonNameInput}
                    onChange={(e) => setSeasonNameInput(e.target.value)}
                    placeholder="Season 1: Ignition"
                    className="min-h-[40px] w-full rounded border border-white/15 bg-[#0c0f16] px-3 text-sm text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Theme Subtitle
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={seasonThemeInput}
                    onChange={(e) => setSeasonThemeInput(e.target.value)}
                    placeholder="Tactical Split"
                    className="min-h-[40px] w-full rounded border border-white/15 bg-[#0c0f16] px-3 text-sm text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Season #
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={9999}
                      value={seasonNumberInput}
                      onChange={(e) =>
                        setSeasonNumberInput(Number(e.target.value) || 1)
                      }
                      className="font-mono-num min-h-[40px] w-full rounded border border-white/15 bg-[#0c0f16] px-3 text-sm text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Start MMR
                    </label>
                    <input
                      type="number"
                      min={500}
                      max={2500}
                      step={50}
                      value={seasonStartMmr}
                      onChange={(e) =>
                        setSeasonStartMmr(Number(e.target.value) || 1000)
                      }
                      className="font-mono-num min-h-[40px] w-full rounded border border-white/15 bg-[#0c0f16] px-3 text-sm text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      MMR Gain (K)
                    </label>
                    <input
                      type="number"
                      min={8}
                      max={60}
                      value={seasonKFactor}
                      onChange={(e) =>
                        setSeasonKFactor(Number(e.target.value) || 28)
                      }
                      className="font-mono-num min-h-[40px] w-full rounded border border-white/15 bg-[#0c0f16] px-3 text-sm text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowSeasonAdmin(false)}
                  className="min-h-[40px] rounded border border-white/15 px-4 text-xs font-semibold text-slate-300 hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={seasonBusy}
                  className="min-h-[40px] rounded bg-amber-500 px-5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  {seasonBusy ? 'Launching...' : 'Launch Competitive Season'}
                </button>
              </div>
            </form>
          )}

          {tab === 'play' ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-amber-400/35 bg-gradient-to-br from-amber-500/12 to-[#141925] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <div className="font-display text-2xl font-bold tracking-wide text-white">
                      Ranked 4v4 Bomb Defusal
                    </div>
                    <div className="text-xs text-slate-300">
                      {!user
                        ? 'Sign in with Google to view active seasons, earn MMR, and climb Ranked standings.'
                        : activeSeason
                        ? `${activeSeason.name} · Elite Tactical Bots · Win rounds and frag out to climb MMR.`
                        : 'No active competitive season yet. Wait for the league owner to launch a season.'}
                    </div>
                  </div>
                  {myProfile && myTierMeta && (
                    <div className="rounded border border-white/15 bg-[#0c0f16] px-3 py-1.5 text-right">
                      <div
                        className="text-xs font-bold"
                        style={{ color: myTierMeta.color }}
                      >
                        {myTierMeta.tier}
                      </div>
                      <div className="font-mono-num text-xs text-slate-300">
                        {myProfile.mmr} MMR · {myProfile.wins}W-{myProfile.losses}L
                      </div>
                    </div>
                  )}
                </div>

                {/* Team Selection */}
                <div>
                  <div className="mb-1.5 text-xs font-medium text-slate-400">
                    Starting Side
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRankedTeam('CT')}
                      className={`min-h-[44px] rounded-md border px-3 py-2 text-sm font-semibold transition-colors ${
                        rankedTeam === 'CT'
                          ? 'border-blue-400 bg-blue-500/20 text-blue-200'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      Counter-Terrorists
                    </button>
                    <button
                      type="button"
                      onClick={() => setRankedTeam('T')}
                      className={`min-h-[44px] rounded-md border px-3 py-2 text-sm font-semibold transition-colors ${
                        rankedTeam === 'T'
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      Terrorists
                    </button>
                  </div>
                </div>

                {/* Map Selection */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-400">
                      Competitive Map
                    </label>
                    <select
                      value={rankedMap}
                      onChange={(e) => setRankedMap(e.target.value as MapId)}
                      className="min-h-[42px] w-full rounded border border-white/15 bg-[#0c0f16] px-3 text-sm text-white focus:border-amber-400 focus:outline-none"
                    >
                      {MAP_OPTIONS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-400">
                      Match Target
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([5, 7, 13] as const).map((wins) => (
                        <button
                          key={wins}
                          type="button"
                          onClick={() => setRankedWins(wins)}
                          className={`min-h-[42px] rounded border px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                            rankedWins === wins
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                              : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          First to {wins}
                        </button>
                      ))}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      Teams & points switch after Round {Math.ceil(rankedWins / 2)}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!user || !activeSeason}
                  onClick={() =>
                    onStartRankedMatch({
                      playerTeam: rankedTeam,
                      mapId: rankedMap,
                      targetWins: rankedWins,
                    })
                  }
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded bg-amber-500 px-5 text-base font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Play className="h-5 w-5 fill-slate-950" />
                  <span>
                    {!user
                      ? 'Google Sign-In Required'
                      : !activeSeason
                      ? 'Season Pending'
                      : 'Start Ranked Match'}
                  </span>
                </button>
              </div>
            </div>
          ) : tab === 'leaderboard' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-medium text-slate-400">
                    Season:
                  </label>
                  <select
                    value={selectedSeasonId}
                    onChange={(e) => setSelectedSeasonId(e.target.value)}
                    className="min-h-[38px] rounded border border-white/15 bg-[#0c0f16] px-3 text-xs font-semibold text-white focus:border-amber-400 focus:outline-none"
                  >
                    {seasons.length === 0 ? (
                      <option value="">No Seasons Launched</option>
                    ) : (
                      seasons.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.status === 'active' ? 'Active' : 'Archived'})
                        </option>
                      ))
                    )}
                  </select>
                </div>
                {!isOwner && (
                  <div className="text-xs text-slate-400">
                    New seasons can only be added by the league owner.
                  </div>
                )}
              </div>

              <div className="overflow-x-auto rounded-lg border border-white/10 bg-[#0e121a]">
                {!user ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    Sign in with Google to view seasonal Ranked standings.
                  </div>
                ) : lbLoading ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    Loading seasonal standings...
                  </div>
                ) : leaderboard.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    No ranked matches recorded in this season yet.
                  </div>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-slate-400">
                        <th className="px-4 py-2.5">#</th>
                        <th className="px-4 py-2.5">Operator</th>
                        <th className="px-4 py-2.5">Tier</th>
                        <th className="px-4 py-2.5 text-right">MMR</th>
                        <th className="px-4 py-2.5 text-right">W-L</th>
                        <th className="px-4 py-2.5 text-right">K/D</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboard.map((row, idx) => {
                        const meta = getTierForMmr(row.mmr);
                        const kd =
                          row.deaths > 0
                            ? (row.kills / row.deaths).toFixed(2)
                            : row.kills.toFixed(2);
                        return (
                          <tr
                            key={row.id}
                            className={`border-b border-white/5 ${
                              user && row.uid === user.uid ? 'bg-amber-500/10' : ''
                            }`}
                          >
                            <td className="px-4 py-2.5 font-mono-num text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="px-4 py-2.5 font-semibold text-white">
                              {row.displayName}
                              {user && row.uid === user.uid ? ' (You)' : ''}
                            </td>
                            <td
                              className="px-4 py-2.5 font-semibold"
                              style={{ color: meta.color }}
                            >
                              {meta.tier}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono-num font-bold text-white">
                              {row.mmr}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono-num text-slate-300">
                              {row.wins}-{row.losses}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono-num text-slate-300">
                              {kd}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {!user ? (
                <div className="rounded-lg border border-white/10 bg-[#0e121a] p-8 text-center text-xs text-slate-400">
                  Sign in with Google to view your personal Ranked match history.
                </div>
              ) : histLoading ? (
                <div className="rounded-lg border border-white/10 bg-[#0e121a] p-8 text-center text-xs text-slate-400">
                  Loading match history...
                </div>
              ) : historyRows.length === 0 ? (
                <div className="rounded-lg border border-white/10 bg-[#0e121a] p-8 text-center text-xs text-slate-400">
                  No Ranked matches played on this account yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {historyRows.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded border border-white/10 bg-[#0e121a] px-4 py-2.5 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2 font-semibold">
                          <span
                            className={
                              m.won ? 'text-emerald-400' : 'text-rose-400'
                            }
                          >
                            {m.won ? 'Victory' : 'Defeat'}
                          </span>
                          <span className="text-slate-500">·</span>
                          <span className="text-white">
                            {MAP_OPTIONS.find((opt) => opt.id === m.mapId)?.label ??
                              m.mapId}
                          </span>
                          <span className="text-slate-500">·</span>
                          <span className="text-slate-300">{m.team}</span>
                        </div>
                        <div className="mt-0.5 font-mono-num text-[11px] text-slate-400">
                          Score {m.ctScore}-{m.tScore} · {m.kills}K / {m.deaths}D
                        </div>
                      </div>
                      <div className="text-right font-mono-num">
                        <div
                          className={`font-bold ${
                            m.mmrDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {m.mmrDelta >= 0 ? `+${m.mmrDelta}` : m.mmrDelta} MMR
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Rating {m.newMmr}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
