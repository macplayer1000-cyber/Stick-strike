import React from 'react';
import { DailyMatchUpdate } from '../game/daily';
import { MatchRewardGrant, WEAPON_CASES } from '../game/skins';
import {
  BloodSetting,
  ControlMode,
  HudSnapshot,
  VisualSettings,
} from '../game/types';

interface MatchOverlaysProps {
  hud: HudSnapshot;
  showScoreboard: boolean;
  controlMode: ControlMode;
  onChangeControlMode: (mode: ControlMode) => void;
  visualSettings: VisualSettings;
  onChangeVisualSettings: (next: VisualSettings) => void;
  lastRankedResult?: {
    mmrDelta: number;
    newMmr: number;
    tier: string;
    seasonName: string;
  } | null;
  lastMatchReward?: MatchRewardGrant | null;
  lastDailyUpdate?: DailyMatchUpdate | null;
  onResume: () => void;
  onRestartMatch: () => void;
  onMainMenu: () => void;
}

export const MatchOverlays: React.FC<MatchOverlaysProps> = ({
  hud,
  showScoreboard,
  controlMode,
  onChangeControlMode,
  visualSettings,
  onChangeVisualSettings,
  lastRankedResult,
  lastMatchReward,
  lastDailyUpdate,
  onResume,
  onRestartMatch,
  onMainMenu,
}) => {
  const ctPlayers = hud.agentsSummary.filter((a) => a.team === 'CT');
  const tPlayers = hud.agentsSummary.filter((a) => a.team === 'T');
  const isDm = hud.gameMode !== 'defusal';
  const isFfa = hud.gameMode === 'ffa';
  const ffaWon = isFfa && hud.matchWinnerId === 'you';

  return (
    <>
      {/* Round End Banner (Defusal only) */}
      {!isDm &&
        hud.screen === 'PLAYING' &&
        hud.roundPhase === 'ROUND_END' &&
        hud.roundWinner && (
          <div className="pointer-events-none fixed inset-x-0 top-24 z-20 flex justify-center px-4">
            <div
              className={`rounded-md border px-6 py-3 text-center shadow-xl ${
                hud.roundWinner === 'CT'
                  ? 'border-blue-400/50 bg-[#0d1526]/95 text-blue-200'
                  : 'border-amber-400/50 bg-[#1f160c]/95 text-amber-200'
              }`}
            >
              <div className="font-display text-2xl font-bold tracking-wide">
                {hud.roundWinner === 'CT'
                  ? 'Counter-Terrorists Win Round'
                  : 'Terrorists Win Round'}
              </div>
              <div className="text-xs text-slate-300">{hud.roundEndReason}</div>
              <div className="mt-1 font-mono-num text-xs font-semibold text-emerald-300">
                +${hud.player.roundMoneyEarned.toLocaleString()} earned this round · $
                {hud.player.totalMoneyEarned.toLocaleString()} total made
              </div>
              {!hud.halftimeSwitched &&
                hud.halftimeAfter > 0 &&
                hud.roundNumber === hud.halftimeAfter && (
                  <div className="mt-1.5 text-xs font-bold uppercase tracking-wider text-sky-300">
                    Halftime Next — Teams & Points Switch Next Round
                  </div>
                )}
            </div>
          </div>
        )}

      {/* Halftime Side & Points Switch Banner */}
      {!isDm &&
        hud.screen === 'PLAYING' &&
        hud.roundPhase !== 'ROUND_END' &&
        hud.sideSwitchBanner && (
          <div className="pointer-events-none fixed inset-x-0 top-24 z-20 flex justify-center px-4">
            <div className="rounded-md border border-sky-400/55 bg-[#0e1626]/95 px-6 py-3 text-center shadow-xl">
              <div className="font-display text-2xl font-bold tracking-wide text-sky-200">
                Halftime · Teams & Points Switched
              </div>
              <div className="mt-0.5 text-xs font-medium text-slate-200">
                You are now{' '}
                <span
                  className={
                    hud.player.team === 'CT'
                      ? 'font-bold text-blue-300'
                      : 'font-bold text-amber-300'
                  }
                >
                  {hud.player.team === 'CT' ? 'Counter-Terrorists' : 'Terrorists'}
                </span>{' '}
                · Score: CT {hud.ctScore} — {hud.tScore} T · Pistol Round ($800)
              </div>
            </div>
          </div>
        )}

      {/* Tab Scoreboard */}
      {hud.screen === 'PLAYING' && showScoreboard && (
        <div className="pointer-events-none fixed inset-0 z-25 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-2xl rounded-lg border border-white/15 bg-[#12161f]/95 p-5 text-slate-100">
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
              <div className="font-display text-2xl font-bold tracking-wide">
                {isFfa
                  ? 'Free-For-All Standings'
                  : hud.gameMode === 'tdm'
                  ? 'Team Deathmatch Scoreboard'
                  : 'Match Scoreboard'}
              </div>
              <div className="font-mono-num text-sm text-slate-300">
                {isFfa
                  ? `First to ${hud.targetKills} Kills`
                  : hud.gameMode === 'tdm'
                  ? `CT ${hud.ctScore} — ${hud.tScore} T · First to ${hud.targetKills}`
                  : `CT ${hud.ctScore} — ${hud.tScore} T`}
              </div>
            </div>

            {isFfa ? (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-1.5 w-8">#</th>
                    <th className="py-1.5">Operator</th>
                    <th className="py-1.5 text-right">K</th>
                    <th className="py-1.5 text-right">D</th>
                    <th className="py-1.5 text-right">DMG</th>
                  </tr>
                </thead>
                <tbody>
                  {hud.ffaStandings.map((a, idx) => (
                    <tr
                      key={a.id}
                      className={`border-b border-white/5 ${
                        a.isPlayer ? 'bg-emerald-500/15 font-semibold text-emerald-200' : ''
                      } ${!a.alive ? 'opacity-65' : ''}`}
                    >
                      <td className="py-1.5 font-mono-num text-slate-400">{idx + 1}</td>
                      <td className="py-1.5 text-slate-100">
                        {a.name} {!a.alive ? '(Respawning)' : ''}
                      </td>
                      <td className="py-1.5 text-right font-mono-num font-bold">{a.kills}</td>
                      <td className="py-1.5 text-right font-mono-num">{a.deaths}</td>
                      <td className="py-1.5 text-right font-mono-num">{a.damageDealt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              [
                { label: 'Counter-Terrorists', list: ctPlayers, color: 'text-blue-400' },
                { label: 'Terrorists', list: tPlayers, color: 'text-amber-400' },
              ].map((group) => (
                <div key={group.label} className="mb-3 last:mb-0">
                  <div className={`mb-1 text-xs font-bold ${group.color}`}>
                    {group.label}
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-slate-400">
                        <th className="py-1.5">Operator</th>
                        <th className="py-1.5 text-right">K</th>
                        <th className="py-1.5 text-right">D</th>
                        <th className="py-1.5 text-right">DMG</th>
                        {!isDm && <th className="py-1.5 text-right">Cash</th>}
                        {!isDm && <th className="py-1.5 text-right">Earned</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {group.list
                        .slice()
                        .sort((a, b) => b.kills - a.kills)
                        .map((a) => (
                          <tr
                            key={a.id}
                            className={`border-b border-white/5 ${
                              a.isPlayer ? 'bg-white/[0.06] font-semibold' : ''
                            } ${!a.alive ? 'opacity-55' : ''}`}
                          >
                            <td className="py-1.5 text-slate-100">
                              {a.name}{' '}
                              {!a.alive ? (isDm ? '(Respawning)' : '(Dead)') : ''}
                            </td>
                            <td className="py-1.5 text-right font-mono-num">{a.kills}</td>
                            <td className="py-1.5 text-right font-mono-num">{a.deaths}</td>
                            <td className="py-1.5 text-right font-mono-num">{a.damageDealt}</td>
                            {!isDm && (
                              <td className="py-1.5 text-right font-mono-num text-emerald-400">
                                ${a.money.toLocaleString()}
                              </td>
                            )}
                            {!isDm && (
                              <td className="py-1.5 text-right font-mono-num text-slate-300">
                                ${a.moneyEarned.toLocaleString()}
                              </td>
                            )}
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {hud.screen === 'PAUSED' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-lg border border-white/15 bg-[#12161f] p-6 text-slate-100 shadow-2xl">
            <div>
              <h2 className="font-display text-3xl font-bold tracking-wide text-white">
                Match Paused
              </h2>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-400">
                Blood Effects
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(['off', 'low', 'normal', 'high'] as BloodSetting[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() =>
                      onChangeVisualSettings({ ...visualSettings, blood: lvl })
                    }
                    className={`min-h-[38px] rounded border px-2 py-1 text-xs font-semibold capitalize whitespace-nowrap shrink-0 ${
                      visualSettings.blood === lvl
                        ? 'border-rose-400 bg-rose-500/20 text-rose-100'
                        : 'border-white/10 bg-white/5 text-slate-300'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-400">
                Ragdoll Physics
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { value: true, label: 'On' },
                    { value: false, label: 'Off' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() =>
                      onChangeVisualSettings({
                        ...visualSettings,
                        ragdolls: opt.value,
                      })
                    }
                    className={`min-h-[38px] rounded border px-2 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                      visualSettings.ragdolls === opt.value
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/10 bg-white/5 text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-400">
                3D Camera Mode (V)
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'first_person', label: 'First Person' },
                    { id: 'tactical', label: 'Tactical 3D' },
                    { id: 'action', label: 'Low Angle' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      onChangeVisualSettings({
                        ...visualSettings,
                        cameraView: opt.id,
                      })
                    }
                    className={`min-h-[38px] rounded border px-1.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                      (visualSettings.cameraView ?? 'first_person') === opt.id
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/10 bg-white/5 text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-400">
                Control Mode
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['auto', 'desktop', 'touch'] as ControlMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onChangeControlMode(m)}
                    className={`min-h-[38px] rounded border px-2 py-1 text-xs font-semibold capitalize whitespace-nowrap shrink-0 ${
                      controlMode === m
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/10 bg-white/5 text-slate-300'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={onResume}
                className="min-h-[44px] w-full rounded-md bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                Resume Match
              </button>
              <button
                type="button"
                onClick={onRestartMatch}
                className="min-h-[44px] w-full rounded-md border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
              >
                {hud.mode === 'ranked' ? 'Restart Ranked Match' : 'Restart Match'}
              </button>
              <button
                type="button"
                onClick={onMainMenu}
                className="min-h-[44px] w-full rounded-md border border-white/10 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/5"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Over Modal */}
      {hud.screen === 'MATCH_OVER' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-lg space-y-5 rounded-lg border border-white/15 bg-[#12161f] p-6 text-slate-100 shadow-2xl">
            <div className="text-center">
              <div className="text-xs font-semibold text-slate-400">
                {isFfa
                  ? 'Free-For-All Complete'
                  : hud.gameMode === 'tdm'
                  ? 'Team Deathmatch Complete'
                  : 'Match Complete'}
              </div>
              <h2
                className={`mt-1 font-display text-4xl font-extrabold tracking-wide ${
                  isFfa
                    ? ffaWon
                      ? 'text-emerald-400'
                      : 'text-amber-300'
                    : hud.matchWinner === hud.player.team
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                {isFfa
                  ? ffaWon
                    ? 'Victory'
                    : `${hud.matchWinnerName ?? 'Leader'} Wins`
                  : hud.matchWinner === hud.player.team
                  ? 'Victory'
                  : 'Defeat'}
              </h2>
              <div className="mt-1 font-mono-num text-lg font-bold text-slate-200">
                {isFfa
                  ? `You placed #${hud.player.ffaRank}/${hud.player.ffaTotal} · ${hud.player.kills} Kills`
                  : `CT ${hud.ctScore} — ${hud.tScore} T`}
              </div>
              {hud.mode === 'ranked' && lastRankedResult && (
                <div className="mt-2 rounded border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs">
                  <div className="text-slate-300">{lastRankedResult.seasonName}</div>
                  <div className="mt-0.5 font-mono-num text-sm font-bold">
                    <span
                      className={
                        lastRankedResult.mmrDelta >= 0
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }
                    >
                      {lastRankedResult.mmrDelta >= 0
                        ? `+${lastRankedResult.mmrDelta}`
                        : lastRankedResult.mmrDelta}{' '}
                      MMR
                    </span>
                    <span className="mx-1.5 text-slate-500">·</span>
                    <span className="text-white">
                      {lastRankedResult.tier} ({lastRankedResult.newMmr})
                    </span>
                  </div>
                </div>
              )}
              {!isDm && (
                <div className="mt-1 font-mono-num text-sm font-semibold text-emerald-400">
                  Total Money Made: ${hud.player.totalMoneyEarned.toLocaleString()}
                </div>
              )}
              {lastMatchReward && (
                <div className="mt-2 rounded border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs">
                  <span className="font-mono-num font-bold text-amber-300">
                    +{lastMatchReward.creditsEarned} Credits Earned
                  </span>
                  {lastMatchReward.caseGranted && (
                    <>
                      <span className="mx-1.5 text-slate-500">·</span>
                      <span className="font-semibold text-emerald-300">
                        Bonus Drop:{' '}
                        {WEAPON_CASES.find(
                          (c) => c.id === lastMatchReward.caseGranted
                        )?.name ?? 'Weapon Case'}
                      </span>
                    </>
                  )}
                </div>
              )}
              {lastDailyUpdate && (
                <div className="mt-2 rounded border border-white/10 bg-black/30 p-2.5 text-left">
                  <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <span>Daily Challenges</span>
                    {lastDailyUpdate.newlyCompleted.length > 0 && (
                      <span className="text-emerald-300">
                        +{lastDailyUpdate.totalBonusCredits} CR ·{' '}
                        {lastDailyUpdate.casesGranted.length} Case
                        {lastDailyUpdate.casesGranted.length === 1 ? '' : 's'} Unlocked
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                    {lastDailyUpdate.state.challenges.map((ch) => {
                      const pct = Math.min(
                        100,
                        Math.round((ch.progress / Math.max(1, ch.target)) * 100)
                      );
                      return (
                        <div key={ch.id} className="rounded bg-white/[0.04] px-2 py-1">
                          <div className="flex items-center justify-between gap-1 text-[10px]">
                            <span className="truncate font-semibold text-slate-200">
                              {ch.title}
                            </span>
                            <span
                              className={`font-mono-num shrink-0 font-bold ${
                                ch.completed ? 'text-emerald-300' : 'text-amber-300'
                              }`}
                            >
                              {ch.completed ? 'Done' : `${ch.progress}/${ch.target}`}
                            </span>
                          </div>
                          <div className="mt-1 h-1 w-full overflow-hidden rounded bg-slate-800">
                            <div
                              className={`h-full ${
                                ch.completed ? 'bg-emerald-400' : 'bg-amber-400'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="max-h-60 overflow-y-auto rounded border border-white/10 bg-black/25 p-3">
              {isFfa ? (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400">
                      <th className="py-1 w-7">#</th>
                      <th className="py-1">Operator</th>
                      <th className="py-1 text-right">K</th>
                      <th className="py-1 text-right">D</th>
                      <th className="py-1 text-right">DMG</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hud.ffaStandings.map((a, idx) => (
                      <tr
                        key={a.id}
                        className={`border-b border-white/5 ${
                          a.isPlayer ? 'bg-emerald-500/15 font-bold text-emerald-200' : ''
                        }`}
                      >
                        <td className="py-1.5 font-mono-num text-slate-400">{idx + 1}</td>
                        <td className="py-1.5">{a.name}</td>
                        <td className="py-1.5 text-right font-mono-num">{a.kills}</td>
                        <td className="py-1.5 text-right font-mono-num">{a.deaths}</td>
                        <td className="py-1.5 text-right font-mono-num">{a.damageDealt}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400">
                      <th className="py-1">Operator</th>
                      <th className="py-1">Team</th>
                      <th className="py-1 text-right">K</th>
                      <th className="py-1 text-right">D</th>
                      <th className="py-1 text-right">DMG</th>
                      {!isDm && <th className="py-1 text-right">Earned</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {hud.agentsSummary
                      .slice()
                      .sort((a, b) => b.kills - a.kills)
                      .map((a) => (
                        <tr
                          key={a.id}
                          className={`border-b border-white/5 ${
                            a.isPlayer ? 'bg-white/10 font-bold' : ''
                          }`}
                        >
                          <td className="py-1.5">{a.name}</td>
                          <td
                            className={`py-1.5 font-semibold ${
                              a.team === 'CT' ? 'text-blue-400' : 'text-amber-400'
                            }`}
                          >
                            {a.team}
                          </td>
                          <td className="py-1.5 text-right font-mono-num">{a.kills}</td>
                          <td className="py-1.5 text-right font-mono-num">{a.deaths}</td>
                          <td className="py-1.5 text-right font-mono-num">
                            {a.damageDealt}
                          </td>
                          {!isDm && (
                            <td className="py-1.5 text-right font-mono-num text-emerald-400">
                              ${a.moneyEarned.toLocaleString()}
                            </td>
                          )}
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={onRestartMatch}
                className="min-h-[46px] flex-1 rounded-md bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={onMainMenu}
                className="min-h-[46px] flex-1 rounded-md border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
