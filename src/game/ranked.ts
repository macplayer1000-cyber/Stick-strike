import { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  OWNER_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  handleFirestoreError,
  isOwnerAdmin,
} from './firebase';
import { MapId, Team } from './types';

export type RankTier =
  | 'Bronze'
  | 'Silver'
  | 'Gold'
  | 'Platinum'
  | 'Diamond'
  | 'Master'
  | 'Grandmaster';

export interface SeasonDoc {
  id: string;
  seasonNumber: number;
  name: string;
  theme: string;
  status: 'active' | 'archived';
  startingMmr: number;
  kFactor: number;
  visibility: 'public';
  createdByUid: string;
  createdByEmail: string;
  createdAtMs: number;
}

export interface RankedProfileDoc {
  id: string;
  uid: string;
  seasonId: string;
  displayName: string;
  mmr: number;
  peakMmr: number;
  tier: RankTier;
  wins: number;
  losses: number;
  kills: number;
  deaths: number;
  matchesPlayed: number;
  visibility: 'public';
  updatedAtMs: number;
}

export interface MatchRecordDoc {
  id: string;
  seasonId: string;
  ownerUid: string;
  displayName: string;
  mode: 'ranked' | 'casual';
  mapId: MapId;
  team: Team;
  won: boolean;
  ctScore: number;
  tScore: number;
  kills: number;
  deaths: number;
  mmrDelta: number;
  newMmr: number;
  createdAtMs: number;
}

export const SEASON_NAME_REGEX = /^[a-zA-Z0-9 :\-_!]+$/;

export function getTierForMmr(mmr: number): {
  tier: RankTier;
  color: string;
  badgeBg: string;
} {
  if (mmr >= 2200) {
    return {
      tier: 'Grandmaster',
      color: '#f43f5e',
      badgeBg: 'rgba(244, 63, 94, 0.18)',
    };
  }
  if (mmr >= 1900) {
    return {
      tier: 'Master',
      color: '#c084fc',
      badgeBg: 'rgba(192, 132, 252, 0.18)',
    };
  }
  if (mmr >= 1650) {
    return {
      tier: 'Diamond',
      color: '#38bdf8',
      badgeBg: 'rgba(56, 189, 248, 0.18)',
    };
  }
  if (mmr >= 1400) {
    return {
      tier: 'Platinum',
      color: '#2dd4bf',
      badgeBg: 'rgba(45, 212, 191, 0.18)',
    };
  }
  if (mmr >= 1150) {
    return {
      tier: 'Gold',
      color: '#fbbf24',
      badgeBg: 'rgba(251, 191, 36, 0.18)',
    };
  }
  if (mmr >= 900) {
    return {
      tier: 'Silver',
      color: '#cbd5e1',
      badgeBg: 'rgba(203, 213, 225, 0.16)',
    };
  }
  return {
    tier: 'Bronze',
    color: '#d97706',
    badgeBg: 'rgba(217, 119, 6, 0.18)',
  };
}

function toMs(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'number') return ts;
  return Date.now();
}

export function subscribeSeasons(
  onData: (seasons: SeasonDoc[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!auth.currentUser) {
    onData([]);
    return () => {};
  }
  const path = 'seasons';
  const q = query(
    collection(db, path),
    where('visibility', '==', 'public'),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => {
      if (snap.metadata.hasPendingWrites) {
        return;
      }
      const list: SeasonDoc[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          seasonNumber: Number(data.seasonNumber ?? 1),
          name: String(data.name ?? 'Season'),
          theme: String(data.theme ?? 'Competitive'),
          status: data.status === 'archived' ? 'archived' : 'active',
          startingMmr: Number(data.startingMmr ?? 1000),
          kFactor: Number(data.kFactor ?? 28),
          visibility: 'public',
          createdByUid: String(data.createdByUid ?? ''),
          createdByEmail: String(data.createdByEmail ?? ''),
          createdAtMs: toMs(data.createdAt),
        };
      });
      list.sort((a, b) => b.seasonNumber - a.seasonNumber);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped as Error);
      }
    }
  );
}

export async function createNewSeason(params: {
  user: User;
  seasonNumber: number;
  name: string;
  theme: string;
  startingMmr?: number;
  kFactor?: number;
  previousActiveSeasonId?: string | null;
}): Promise<string> {
  if (!isOwnerAdmin(params.user)) {
    throw new Error(
      `Only ${OWNER_ADMIN_EMAIL} can launch a new ranked season.`
    );
  }

  const cleanName = params.name
    .replace(/[^a-zA-Z0-9 :\-_!]/g, '')
    .trim()
    .slice(0, 60);
  const cleanTheme = params.theme.trim().slice(0, 40) || 'Competitive Split';
  if (cleanName.length < 2 || !SEASON_NAME_REGEX.test(cleanName)) {
    throw new Error(
      'Season name must be 2–60 characters (letters, numbers, spaces, : - _ !).'
    );
  }

  const seasonNum = Math.max(1, Math.min(9999, Math.round(params.seasonNumber)));
  const startingMmr = Math.max(
    500,
    Math.min(2500, Math.round(params.startingMmr ?? 1000))
  );
  const kFactor = Math.max(8, Math.min(60, Math.round(params.kFactor ?? 28)));
  const seasonId = `season_${seasonNum}_${Date.now()}`;

  const path = `seasons/${seasonId}`;
  try {
    const batch = writeBatch(db);
    if (params.previousActiveSeasonId) {
      const prevRef = doc(db, 'seasons', params.previousActiveSeasonId);
      batch.update(prevRef, { status: 'archived' });
    }
    const newRef = doc(db, 'seasons', seasonId);
    batch.set(newRef, {
      seasonNumber: seasonNum,
      name: cleanName,
      theme: cleanTheme,
      status: 'active',
      startingMmr,
      kFactor,
      visibility: 'public',
      createdByUid: params.user.uid,
      createdByEmail: OWNER_ADMIN_EMAIL,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return seasonId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchSeasonLeaderboard(
  seasonId: string
): Promise<RankedProfileDoc[]> {
  if (!auth.currentUser || !seasonId) {
    return [];
  }
  const path = 'rankedProfiles';
  try {
    const q = query(
      collection(db, path),
      where('visibility', '==', 'public'),
      where('seasonId', '==', seasonId),
      limit(60)
    );
    const snap = await getDocs(q);
    const rows: RankedProfileDoc[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: String(data.uid ?? ''),
        seasonId: String(data.seasonId ?? seasonId),
        displayName: String(data.displayName ?? 'Operator'),
        mmr: Number(data.mmr ?? 1000),
        peakMmr: Number(data.peakMmr ?? 1000),
        tier: (data.tier as RankTier) ?? 'Silver',
        wins: Number(data.wins ?? 0),
        losses: Number(data.losses ?? 0),
        kills: Number(data.kills ?? 0),
        deaths: Number(data.deaths ?? 0),
        matchesPlayed: Number(data.matchesPlayed ?? 0),
        visibility: 'public',
        updatedAtMs: toMs(data.updatedAt),
      };
    });
    rows.sort((a, b) => b.mmr - a.mmr || b.wins - a.wins);
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMyRecentMatches(
  uid: string
): Promise<MatchRecordDoc[]> {
  if (!auth.currentUser || !uid) {
    return [];
  }
  const path = 'matches';
  try {
    const q = query(
      collection(db, path),
      where('ownerUid', '==', uid),
      limit(20)
    );
    const snap = await getDocs(q);
    const rows: MatchRecordDoc[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        seasonId: String(data.seasonId ?? ''),
        ownerUid: String(data.ownerUid ?? uid),
        displayName: String(data.displayName ?? 'Operator'),
        mode: data.mode === 'casual' ? 'casual' : 'ranked',
        mapId: (data.mapId as MapId) ?? 'dust_yard',
        team: data.team === 'T' ? 'T' : 'CT',
        won: Boolean(data.won),
        ctScore: Number(data.ctScore ?? 0),
        tScore: Number(data.tScore ?? 0),
        kills: Number(data.kills ?? 0),
        deaths: Number(data.deaths ?? 0),
        mmrDelta: Number(data.mmrDelta ?? 0),
        newMmr: Number(data.newMmr ?? 1000),
        createdAtMs: toMs(data.createdAt),
      };
    });
    rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordRankedMatchResult(params: {
  user: User;
  season: SeasonDoc;
  displayName: string;
  mapId: MapId;
  team: Team;
  won: boolean;
  ctScore: number;
  tScore: number;
  kills: number;
  deaths: number;
}): Promise<{ mmrDelta: number; newMmr: number; tier: RankTier }> {
  const cleanHandle =
    params.displayName.replace(/\s+/g, ' ').trim().slice(0, 32) ||
    params.user.displayName?.slice(0, 32) ||
    'Operator';
  const profileId = `${params.season.id}_${params.user.uid}`;
  const profilePath = `rankedProfiles/${profileId}`;
  const matchId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  let prevMmr = params.season.startingMmr;
  let prevPeak = prevMmr;
  let prevWins = 0;
  let prevLosses = 0;
  let prevKills = 0;
  let prevDeaths = 0;
  let prevMatches = 0;
  let existsOnServer = false;

  try {
    const snap = await getDoc(doc(db, 'rankedProfiles', profileId));
    if (snap.exists()) {
      existsOnServer = true;
      const d = snap.data();
      prevMmr = Number(d.mmr ?? prevMmr);
      prevPeak = Number(d.peakMmr ?? prevMmr);
      prevWins = Number(d.wins ?? 0);
      prevLosses = Number(d.losses ?? 0);
      prevKills = Number(d.kills ?? 0);
      prevDeaths = Number(d.deaths ?? 0);
      prevMatches = Number(d.matchesPlayed ?? 0);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  const k = Math.max(8, Math.min(60, Math.round(params.season.kFactor)));
  const fragBonus = Math.min(8, Math.max(-4, Math.round((params.kills - params.deaths) * 0.6)));
  const rawDelta = params.won ? k + fragBonus : -Math.max(10, Math.round(k * 0.72) - fragBonus);
  const mmrDelta = Math.max(-55, Math.min(55, rawDelta));
  const newMmr = Math.max(0, Math.min(10000, prevMmr + mmrDelta));
  const newPeak = Math.max(prevPeak, newMmr);
  const tier = getTierForMmr(newMmr).tier;

  const wins = prevWins + (params.won ? 1 : 0);
  const losses = prevLosses + (params.won ? 0 : 1);
  const kills = prevKills + Math.max(0, Math.round(params.kills));
  const deaths = prevDeaths + Math.max(0, Math.round(params.deaths));
  const matchesPlayed = prevMatches + 1;

  try {
    const batch = writeBatch(db);
    const profileRef = doc(db, 'rankedProfiles', profileId);
    if (existsOnServer) {
      batch.update(profileRef, {
        displayName: cleanHandle,
        mmr: newMmr,
        peakMmr: newPeak,
        tier,
        wins,
        losses,
        kills,
        deaths,
        matchesPlayed,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(profileRef, {
        uid: params.user.uid,
        seasonId: params.season.id,
        displayName: cleanHandle,
        mmr: newMmr,
        peakMmr: newPeak,
        tier,
        wins,
        losses,
        kills,
        deaths,
        matchesPlayed,
        visibility: 'public',
        updatedAt: serverTimestamp(),
      });
    }

    const matchRef = doc(db, 'matches', matchId);
    batch.set(matchRef, {
      seasonId: params.season.id,
      ownerUid: params.user.uid,
      displayName: cleanHandle,
      mode: 'ranked',
      mapId: params.mapId,
      team: params.team,
      won: params.won,
      ctScore: Math.max(0, Math.min(30, Math.round(params.ctScore))),
      tScore: Math.max(0, Math.min(30, Math.round(params.tScore))),
      kills: Math.max(0, Math.round(params.kills)),
      deaths: Math.max(0, Math.round(params.deaths)),
      mmrDelta,
      newMmr,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return { mmrDelta, newMmr, tier };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export async function ensureInitialProfile(params: {
  user: User;
  season: SeasonDoc;
  displayName: string;
}): Promise<RankedProfileDoc> {
  const profileId = `${params.season.id}_${params.user.uid}`;
  const path = `rankedProfiles/${profileId}`;
  const ref = doc(db, 'rankedProfiles', profileId);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (snap.exists()) {
    const data = snap.data();
    return {
      id: snap.id,
      uid: String(data.uid),
      seasonId: String(data.seasonId),
      displayName: String(data.displayName),
      mmr: Number(data.mmr),
      peakMmr: Number(data.peakMmr),
      tier: (data.tier as RankTier) ?? 'Silver',
      wins: Number(data.wins),
      losses: Number(data.losses),
      kills: Number(data.kills),
      deaths: Number(data.deaths),
      matchesPlayed: Number(data.matchesPlayed),
      visibility: 'public',
      updatedAtMs: toMs(data.updatedAt),
    };
  }

  const cleanName =
    params.displayName.replace(/\s+/g, ' ').trim().slice(0, 32) ||
    params.user.displayName?.slice(0, 32) ||
    'Operator';
  const startMmr = Math.max(500, Math.min(2500, Math.round(params.season.startingMmr)));
  const tier = getTierForMmr(startMmr).tier;

  try {
    await setDoc(ref, {
      uid: params.user.uid,
      seasonId: params.season.id,
      displayName: cleanName,
      mmr: startMmr,
      peakMmr: startMmr,
      tier,
      wins: 0,
      losses: 0,
      kills: 0,
      deaths: 0,
      matchesPlayed: 0,
      visibility: 'public',
      updatedAt: serverTimestamp(),
    });
    return {
      id: profileId,
      uid: params.user.uid,
      seasonId: params.season.id,
      displayName: cleanName,
      mmr: startMmr,
      peakMmr: startMmr,
      tier,
      wins: 0,
      losses: 0,
      kills: 0,
      deaths: 0,
      matchesPlayed: 0,
      visibility: 'public',
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
