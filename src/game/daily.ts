import { grantFreeCase } from './skins';
import { CaseId, CaseWalletState, MatchCompletionSummary } from './types';

export type DailyChallengeKind = 'kills' | 'headshots' | 'damage' | 'matches' | 'wins';

export interface DailyChallenge {
  id: string;
  kind: DailyChallengeKind;
  title: string;
  description: string;
  target: number;
  progress: number;
  rewardCredits: number;
  rewardCase: CaseId;
  completed: boolean;
  claimed: boolean;
}

export interface DailyState {
  dateKey: string;
  freeDropClaimed: boolean;
  freeDropCaseId: CaseId;
  freeDropCredits: number;
  challenges: DailyChallenge[];
}

export interface DailyMatchUpdate {
  state: DailyState;
  newlyCompleted: DailyChallenge[];
  totalBonusCredits: number;
  casesGranted: CaseId[];
}

const DAILY_STORAGE_KEY = 'stick_strike_daily_v1';

export function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickFrom<T>(arr: readonly T[], seed: number): T {
  return arr[seed % arr.length];
}

function createDailyState(dateKey: string): DailyState {
  const seed = hashString(`stick_strike_${dateKey}`);
  const freeDropCaseId: CaseId = seed % 3 === 0 ? 'dragonfire' : 'vanguard';
  const freeDropCredits = 40 + (seed % 4) * 15;

  const killTargets = [8, 12, 16] as const;
  const hsTargets = [2, 3, 5] as const;
  const dmgTargets = [650, 950, 1300] as const;

  const slot1: DailyChallenge = {
    id: `${dateKey}_kills`,
    kind: 'kills',
    title: 'Elimination Quota',
    description: `Score ${pickFrom(killTargets, seed)} eliminations across any mode`,
    target: pickFrom(killTargets, seed),
    progress: 0,
    rewardCredits: 120,
    rewardCase: 'vanguard',
    completed: false,
    claimed: false,
  };

  const slot2: DailyChallenge =
    (seed >> 3) % 2 === 0
      ? {
          id: `${dateKey}_hs`,
          kind: 'headshots',
          title: 'Crisp Headshots',
          description: `Land ${pickFrom(hsTargets, seed >> 4)} headshot eliminations`,
          target: pickFrom(hsTargets, seed >> 4),
          progress: 0,
          rewardCredits: 150,
          rewardCase: 'dragonfire',
          completed: false,
          claimed: false,
        }
      : {
          id: `${dateKey}_dmg`,
          kind: 'damage',
          title: 'Heavy Impact',
          description: `Deal ${pickFrom(dmgTargets, seed >> 5)} total damage`,
          target: pickFrom(dmgTargets, seed >> 5),
          progress: 0,
          rewardCredits: 140,
          rewardCase: 'dragonfire',
          completed: false,
          claimed: false,
        };

  const slot3: DailyChallenge =
    (seed >> 6) % 2 === 0
      ? {
          id: `${dateKey}_win`,
          kind: 'wins',
          title: 'Match Winner',
          description: 'Win 1 match in any mode',
          target: 1,
          progress: 0,
          rewardCredits: 180,
          rewardCase: (seed >> 8) % 3 === 0 ? 'sovereign' : 'dragonfire',
          completed: false,
          claimed: false,
        }
      : {
          id: `${dateKey}_matches`,
          kind: 'matches',
          title: 'Active Duty',
          description: 'Complete 2 matches in any mode',
          target: 2,
          progress: 0,
          rewardCredits: 150,
          rewardCase: 'vanguard',
          completed: false,
          claimed: false,
        };

  return {
    dateKey,
    freeDropClaimed: false,
    freeDropCaseId,
    freeDropCredits,
    challenges: [slot1, slot2, slot3],
  };
}

function saveDailyState(state: DailyState): void {
  try {
    localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function loadDailyState(): DailyState {
  const today = getLocalDateKey();
  try {
    const raw = localStorage.getItem(DAILY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DailyState>;
      if (
        parsed &&
        parsed.dateKey === today &&
        Array.isArray(parsed.challenges) &&
        parsed.challenges.length === 3
      ) {
        return {
          dateKey: today,
          freeDropClaimed: Boolean(parsed.freeDropClaimed),
          freeDropCaseId:
            parsed.freeDropCaseId === 'dragonfire' ||
            parsed.freeDropCaseId === 'sovereign'
              ? parsed.freeDropCaseId
              : 'vanguard',
          freeDropCredits:
            typeof parsed.freeDropCredits === 'number'
              ? parsed.freeDropCredits
              : 50,
          challenges: parsed.challenges,
        };
      }
    }
  } catch {
    // regenerate clean daily state
  }
  const fresh = createDailyState(today);
  saveDailyState(fresh);
  return fresh;
}

export function claimFreeDailyCase(): {
  claimed: boolean;
  caseId: CaseId;
  credits: number;
  daily: DailyState;
  wallet: CaseWalletState | null;
} {
  const state = loadDailyState();
  if (state.freeDropClaimed) {
    return {
      claimed: false,
      caseId: state.freeDropCaseId,
      credits: 0,
      daily: state,
      wallet: null,
    };
  }
  const next: DailyState = {
    ...state,
    freeDropClaimed: true,
  };
  saveDailyState(next);
  const wallet = grantFreeCase(state.freeDropCaseId, state.freeDropCredits);
  return {
    claimed: true,
    caseId: state.freeDropCaseId,
    credits: state.freeDropCredits,
    daily: next,
    wallet,
  };
}

export function recordMatchForDaily(summary: MatchCompletionSummary): DailyMatchUpdate {
  const state = loadDailyState();
  const newlyCompleted: DailyChallenge[] = [];
  const casesGranted: CaseId[] = [];
  let totalBonusCredits = 0;

  const updatedChallenges = state.challenges.map((ch) => {
    if (ch.completed) return ch;
    let delta = 0;
    if (ch.kind === 'kills') delta = Math.max(0, summary.kills);
    else if (ch.kind === 'headshots') delta = Math.max(0, summary.headshots ?? 0);
    else if (ch.kind === 'damage') delta = Math.max(0, summary.damageDealt ?? 0);
    else if (ch.kind === 'matches') delta = 1;
    else if (ch.kind === 'wins') delta = summary.won ? 1 : 0;

    if (delta <= 0) return ch;

    const nextProgress = Math.min(ch.target, ch.progress + delta);
    const completedNow = nextProgress >= ch.target;
    const nextCh: DailyChallenge = {
      ...ch,
      progress: nextProgress,
      completed: completedNow,
      claimed: completedNow,
    };

    if (completedNow) {
      newlyCompleted.push(nextCh);
      totalBonusCredits += ch.rewardCredits;
      casesGranted.push(ch.rewardCase);
      grantFreeCase(ch.rewardCase, ch.rewardCredits);
    }
    return nextCh;
  });

  const nextState: DailyState = {
    ...state,
    challenges: updatedChallenges,
  };
  saveDailyState(nextState);

  return {
    state: nextState,
    newlyCompleted,
    totalBonusCredits,
    casesGranted,
  };
}

export function hasUnclaimedDailyReward(state?: DailyState): boolean {
  const s = state ?? loadDailyState();
  return !s.freeDropClaimed;
}

export function getNextDailyResetLabel(): string {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setHours(24, 0, 0, 0);
  const diffMs = Math.max(0, tomorrow.getTime() - now.getTime());
  const totalMin = Math.ceil(diffMs / 60000);
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return `${hrs}h ${mins}m`;
}
