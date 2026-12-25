import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Flag,
  Pause,
  Radar,
  Shield,
  ShoppingBag,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { HudSnapshot, KillFeedEntry } from '../game/types';
import { WEAPONS, getWeaponShortName } from '../game/weapons';
import { BOT_COMMAND_LABELS } from './BotCommandMenu';

function formatKillWeapon(wId: KillFeedEntry['weaponId']): string {
  if (wId === 'c4') return 'C4';
  if (wId === 'he') return 'HE';
  if (wId === 'molotov') return 'Molotov';
  if (wId === 'incendiary') return 'Incendiary';
  return getWeaponShortName(wId);
}

const KillWeaponIcon: React.FC<{ weaponId: KillFeedEntry['weaponId'] }> = ({
  weaponId,
}) => {
  if (weaponId === 'c4') {
    return (
      <svg viewBox="0 0 24 14" className="h-3.5 w-5 shrink-0 text-amber-300" aria-hidden="true">
        <rect x="4" y="2" width="16" height="10" rx="1.5" fill="currentColor" opacity="0.9" />
        <rect x="7" y="4.5" width="10" height="3" rx="0.5" fill="#0f131a" />
        <circle cx="15.5" cy="9.5" r="1" fill="#ef4444" />
      </svg>
    );
  }
  if (weaponId === 'he' || weaponId === 'molotov' || weaponId === 'incendiary') {
    const color = weaponId === 'he' ? 'text-emerald-300' : 'text-orange-400';
    return (
      <svg viewBox="0 0 18 14" className={`h-3.5 w-4 shrink-0 ${color}`} aria-hidden="true">
        {weaponId === 'he' ? (
          <>
            <path d="M6 2h6v2H6z" fill="currentColor" />
            <ellipse cx="9" cy="8.5" rx="4.5" ry="4.5" fill="currentColor" />
            <path d="M12 2.5l2.5-1" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </>
        ) : (
          <path
            d="M9 1.5c1.8 2.2 4 4.1 4 7a4 4 0 1 1-8 0c0-1.6.9-3.1 2-4.2.1 1.1.8 1.9 1.5 2-.1-1.7.1-3.3.5-4.8z"
            fill="currentColor"
          />
        )}
      </svg>
    );
  }
  const cat = WEAPONS[weaponId]?.category ?? 'rifle';
  if (cat === 'melee') {
    return (
      <svg viewBox="0 0 24 14" className="h-3.5 w-5 shrink-0 text-slate-200" aria-hidden="true">
        <path d="M3 9.5L8.5 7l2 2L5 11.5z" fill="#94a3b8" />
        <path d="M9.5 6.8L20.5 2.5 18 7.2 11 8.8z" fill="currentColor" />
      </svg>
    );
  }
  if (cat === 'pistol') {
    return (
      <svg viewBox="0 0 24 14" className="h-3.5 w-5 shrink-0 text-slate-200" aria-hidden="true">
        <path d="M4 4h14v3.2h-4.5l-1.5 1H9.5L8.2 12H5.2l1.1-4.8H4z" fill="currentColor" />
      </svg>
    );
  }
  if (cat === 'sniper') {
    return (
      <svg viewBox="0 0 32 14" className="h-3.5 w-7 shrink-0 text-slate-100" aria-hidden="true">
        <rect x="11" y="2.2" width="7" height="2" rx="0.5" fill="currentColor" />
        <path d="M2 6h28v1.6H19l-1 1.8h-2.5l-.8 3.1h-2.2l.4-3.1H9.5L4 11H2V6z" fill="currentColor" />
      </svg>
    );
  }
  if (cat === 'shotgun') {
    return (
      <svg viewBox="0 0 30 14" className="h-3.5 w-6 shrink-0 text-slate-100" aria-hidden="true">
        <path d="M2 5.2h25v2.2h-8v1.4h-6l-.9 3h-2.2l.4-3H7.2L3 10.5H2z" fill="currentColor" />
        <rect x="16" y="7.8" width="5.5" height="1.5" rx="0.5" fill="#94a3b8" />
      </svg>
    );
  }
  if (cat === 'smg') {
    return (
      <svg viewBox="0 0 26 14" className="h-3.5 w-5.5 shrink-0 text-slate-100" aria-hidden="true">
        <path d="M3 5h19v2.4h-5.5l-.8 4.6h-2l.4-4.6h-3l-.9 4.2H8l.5-4.2H5.2L3 9V5z" fill="currentColor" />
      </svg>
    );
  }
  if (cat === 'lmg') {
    return (
      <svg viewBox="0 0 30 14" className="h-3.5 w-6.5 shrink-0 text-slate-100" aria-hidden="true">
        <path d="M2 4.5h25v2.6h-6.5v1.6h-3v3.3h-3.2V8.7H9.5l-.8 3.1H6.5l.5-3.1H3.5L2 9.8z" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 30 14" className="h-3.5 w-6.5 shrink-0 text-slate-100" aria-hidden="true">
      <path d="M2 5.2h25.5v1.9h-9.2l-.7 4.4h-2l.3-4.4h-4.4l-.8 4.1H8.6l.5-4.1H5.8L2.8 10H2z" fill="currentColor" />
    </svg>
  );
};

const HeadshotIcon: React.FC = () => (
  <svg
    viewBox="0 0 16 16"
    className="h-3.5 w-3.5 shrink-0 text-rose-400"
    aria-label="Headshot"
  >
    <circle cx="8" cy="8" r="5.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <path d="M8 1.2v2.4M8 12.4v2.4M1.2 8h2.4M12.4 8h2.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <circle cx="8" cy="8" r="1.4" fill="currentColor" />
  </svg>
);

const WallbangIcon: React.FC = () => (
  <svg
    viewBox="0 0 16 16"
    className="h-3.5 w-3.5 shrink-0 text-amber-300"
    aria-label="Wallbang"
  >
    <rect x="6.5" y="2" width="3" height="12" rx="0.5" fill="currentColor" opacity="0.5" />
    <path d="M1.5 8h11.5M10.5 5.3L14 8l-3.5 2.7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  radarOpen: boolean;
  onToggleMute: () => void;
  onOpenPause: () => void;
  onOpenBuyMenu: () => void;
  onOpenCommandMenu: () => void;
  onToggleRadar: () => void;
  onCycleSpectate: (dir: 1 | -1) => void;
  onTakeControl: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  radarOpen,
  onToggleMute,
  onOpenPause,
  onOpenBuyMenu,
  onOpenCommandMenu,
  onToggleRadar,
  onCycleSpectate,
  onTakeControl,
}) => {
  const { player, bomb } = hud;
  const isDm = hud.gameMode !== 'defusal';
  const isFfa = hud.gameMode === 'ffa';
  const ffaLeader = hud.ffaStandings[0] ?? null;
  const activeOrderLabel =
    !isFfa && hud.teamCommand !== 'default'
      ? BOT_COMMAND_LABELS[hud.teamCommand]
      : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Row: Scoreboard Cluster & Kill Feed */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Location, Round / Mode & Live Money Earned */}
        <div className="flex flex-col items-start gap-1.5">
          <div className="hidden sm:flex flex-col gap-0.5 rounded-md bg-[#0f131a]/80 px-3 py-2 text-xs border border-white/10">
            <div className="flex items-center gap-2 font-semibold text-slate-200">
              <span>{player.callout}</span>
              {(player.onLadder || player.elevation > 0.35) && (
                <span className="font-mono-num text-[11px] font-semibold text-sky-300">
                  {player.onLadder
                    ? `· Ladder +${player.elevation.toFixed(1)}m`
                    : player.elevation >= 4.0
                    ? `· Roof +${player.elevation.toFixed(1)}m`
                    : `· 2F +${player.elevation.toFixed(1)}m`}
                </span>
              )}
            </div>
            <div className="font-mono-num text-[11px] text-slate-400">
              {isFfa
                ? `Free-For-All · First to ${hud.targetKills} Kills`
                : hud.gameMode === 'tdm'
                ? `Team Deathmatch · First to ${hud.targetKills} Kills`
                : `Round ${hud.roundNumber} · First to ${hud.targetWins}`}
            </div>
            {!isDm && hud.halftimeAfter > 0 && (
              <div className="font-mono-num text-[10px] font-semibold text-sky-300">
                {hud.halftimeSwitched
                  ? '2nd Half · Teams & Points Switched'
                  : `Switch sides after R${hud.halftimeAfter}`}
              </div>
            )}
            {hud.mode === 'ranked' && (
              <div className="mt-0.5 font-mono-num text-[11px] font-semibold text-amber-300">
                Ranked · {hud.seasonName ?? 'Season'}
              </div>
            )}
            {activeOrderLabel && (
              <div className="mt-0.5 text-[11px] font-semibold text-amber-300">
                Order: {activeOrderLabel}
              </div>
            )}
            {player.alive && hud.controllingBotName && (
              <div className="mt-0.5 text-[11px] font-semibold text-emerald-300">
                Controlling: {hud.controllingBotName}
              </div>
            )}
          </div>
          {player.recentMoneyGain && (
            <div className="rounded-md border border-emerald-400/40 bg-[#0f131a]/92 px-3 py-1 text-xs font-semibold text-emerald-300 shadow-sm whitespace-nowrap">
              {isDm ? (
                <span className="text-slate-200">{player.recentMoneyGain.reason}</span>
              ) : (
                <>
                  <span className="font-mono-num font-bold">
                    +${player.recentMoneyGain.amount.toLocaleString()}
                  </span>
                  <span className="mx-1.5 text-slate-500">·</span>
                  <span className="text-slate-200">{player.recentMoneyGain.reason}</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Top-Center: Score & Timer */}
        {isFfa ? (
          <div className="mx-auto flex items-center gap-3 rounded-md border border-white/15 bg-[#0f131a]/88 px-3.5 py-1.5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-emerald-400">
                You #{player.ffaRank}/{player.ffaTotal}
              </span>
              <span className="font-mono-num text-xl font-bold text-emerald-300">
                {player.kills}
              </span>
            </div>

            <div className="h-6 w-px bg-white/15" />

            <div className="min-w-[74px] text-center">
              <div
                className={`font-mono-num text-lg font-bold ${
                  hud.phaseTimeLeft < 15 ? 'text-rose-400' : 'text-white'
                }`}
              >
                {formatClock(hud.phaseTimeLeft)}
              </div>
              <div className="text-[10px] font-medium text-slate-400">
                First to {hud.targetKills}
              </div>
            </div>

            <div className="h-6 w-px bg-white/15" />

            <div className="flex items-center gap-2">
              <span className="font-mono-num text-xl font-bold text-amber-300">
                {ffaLeader?.kills ?? 0}
              </span>
              <span className="max-w-[78px] truncate text-[11px] font-semibold text-amber-400">
                {ffaLeader?.isPlayer ? 'Leading' : ffaLeader?.name ?? 'Leader'}
              </span>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex items-center gap-3 rounded-md border border-white/15 bg-[#0f131a]/88 px-3.5 py-1.5">
            <div className="flex items-center gap-2">
              <span
                className={`text-[11px] font-semibold ${
                  player.team === 'CT'
                    ? 'text-blue-300 underline decoration-blue-400 decoration-2 underline-offset-4'
                    : 'text-blue-400/80'
                }`}
              >
                CT
              </span>
              <span className="font-mono-num text-xl font-bold text-blue-300">
                {hud.ctScore}
              </span>
              {!isDm && (
                <span className="font-mono-num text-[11px] text-slate-400">
                  ({hud.ctAlive})
                </span>
              )}
            </div>

            <div className="h-6 w-px bg-white/15" />

            <div className="min-w-[68px] text-center">
              {bomb.status === 'planted' && !isDm ? (
                <div className="font-mono-num text-base font-bold text-rose-400">
                  C4 {bomb.detonateTimer.toFixed(1)}s
                </div>
              ) : (
                <div
                  className={`font-mono-num text-lg font-bold ${
                    hud.roundPhase === 'BUY_FREEZE'
                      ? 'text-amber-400'
                      : hud.phaseTimeLeft < 15
                      ? 'text-rose-400'
                      : 'text-white'
                  }`}
                >
                  {formatClock(hud.phaseTimeLeft)}
                </div>
              )}
              <div className="text-[10px] font-medium text-slate-400">
                {isDm
                  ? `First to ${hud.targetKills}`
                  : hud.roundPhase === 'BUY_FREEZE'
                  ? 'Buy Phase'
                  : bomb.status === 'planted'
                  ? `Site ${bomb.site} Armed`
                  : 'Live'}
              </div>
            </div>

            <div className="h-6 w-px bg-white/15" />

            <div className="flex items-center gap-2">
              {!isDm && (
                <span className="font-mono-num text-[11px] text-slate-400">
                  ({hud.tAlive})
                </span>
              )}
              <span className="font-mono-num text-xl font-bold text-amber-300">
                {hud.tScore}
              </span>
              <span
                className={`text-[11px] font-semibold ${
                  player.team === 'T'
                    ? 'text-amber-300 underline decoration-amber-400 decoration-2 underline-offset-4'
                    : 'text-amber-400/80'
                }`}
              >
                T
              </span>
            </div>
          </div>
        )}

        {/* Top-Right: Quick Action Buttons + Kill Feed */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            {player.canBuy && (
              <button
                type="button"
                onClick={onOpenBuyMenu}
                className="flex min-h-[42px] sm:min-h-[38px] items-center gap-1.5 rounded-md border border-amber-400/50 bg-amber-500/90 px-2.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>{isDm ? 'Loadout (B)' : 'Buy (B)'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleRadar}
              className={`flex min-h-[42px] sm:min-h-[38px] items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                radarOpen
                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                  : 'border-white/15 bg-[#0f131a]/85 text-slate-200 hover:bg-white/15'
              }`}
            >
              <Radar className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Radar (M)</span>
              <span className="sm:hidden">Radar</span>
            </button>
            {!isFfa && (
              <button
                type="button"
                onClick={onOpenCommandMenu}
                className={`flex min-h-[42px] sm:min-h-[38px] items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  activeOrderLabel
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                    : 'border-white/15 bg-[#0f131a]/85 text-slate-200 hover:bg-white/15'
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {activeOrderLabel ? `${activeOrderLabel} (Z)` : 'Orders (Z)'}
                </span>
                <span className="sm:hidden">
                  {activeOrderLabel ?? 'Orders'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="flex min-h-[42px] min-w-[42px] sm:min-h-[38px] sm:min-w-[38px] items-center justify-center rounded-md border border-white/15 bg-[#0f131a]/85 text-slate-200 hover:bg-white/15"
            >
              {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onOpenPause}
              aria-label="Pause"
              className="flex min-h-[42px] min-w-[42px] sm:min-h-[38px] sm:min-w-[38px] items-center justify-center rounded-md border border-white/15 bg-[#0f131a]/85 text-slate-200 hover:bg-white/15"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          {/* Kill feed */}
          <div className="hidden sm:flex flex-col items-end gap-1">
            {hud.killFeed.map((k) => {
              const killerCls = isFfa
                ? k.killerId === 'you'
                  ? 'text-emerald-300 font-semibold'
                  : 'text-slate-200 font-semibold'
                : k.killerTeam === 'CT'
                ? 'text-blue-300 font-semibold'
                : 'text-amber-300 font-semibold';
              const victimCls = isFfa
                ? k.victimId === 'you'
                  ? 'text-rose-300 font-semibold'
                  : 'text-slate-300 font-semibold'
                : k.victimTeam === 'CT'
                ? 'text-blue-300 font-semibold'
                : 'text-amber-300 font-semibold';
              return (
                <div
                  key={k.id}
                  className={`flex items-center gap-1.5 rounded bg-[#0f131a]/88 px-2.5 py-1 text-xs border ${
                    k.killerId === 'you'
                      ? 'border-amber-400/55'
                      : k.victimId === 'you'
                      ? 'border-rose-500/55'
                      : 'border-white/10'
                  }`}
                >
                  <span className={killerCls}>{k.killerName}</span>
                  <span
                    title={formatKillWeapon(k.weaponId)}
                    className="flex items-center gap-1 rounded bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300"
                  >
                    <KillWeaponIcon weaponId={k.weaponId} />
                    <span>{formatKillWeapon(k.weaponId)}</span>
                    {k.wallbang && <WallbangIcon />}
                    {k.headshot && <HeadshotIcon />}
                  </span>
                  <span className={victimCls}>{k.victimName}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Center contextual prompts (Respawn / Spectate / Takeover / Plant / Defuse) */}
      <div className="my-auto flex flex-col items-center gap-2">
        {player.alive && hud.controllingBotName && (
          <div className="sm:hidden rounded-md border border-emerald-400/40 bg-[#0f131a]/88 px-3 py-1 text-xs font-semibold text-emerald-300">
            Controlling {hud.controllingBotName}
          </div>
        )}

        {player.alive && isDm && player.spawnProtected && (
          <div className="rounded-md border border-sky-400/40 bg-[#0f131a]/85 px-3 py-1 text-xs font-semibold text-sky-300">
            Spawn Protection Active · Ends on fire
          </div>
        )}

        {!player.alive && isDm && (
          <div className="rounded-md border border-white/15 bg-[#0f131a]/92 px-5 py-3 text-center shadow-lg">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Eliminated
            </div>
            <div className="mt-0.5 font-mono-num text-xl font-bold text-amber-300">
              Respawning in {player.respawnTimer.toFixed(1)}s
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              Press B on respawn to swap loadout anytime
            </div>
          </div>
        )}

        {!player.alive && hud.spectatingName && (
          <div className="pointer-events-auto flex flex-col items-center gap-2 rounded-md border border-white/15 bg-[#0f131a]/92 px-4 py-2.5 shadow-lg">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
              {hud.spectateCount > 1 && (
                <button
                  type="button"
                  onClick={() => onCycleSpectate(-1)}
                  aria-label="Spectate previous teammate"
                  className="flex min-h-[40px] cursor-pointer items-center gap-1 rounded border border-white/15 bg-white/5 px-2.5 text-xs font-semibold text-slate-200 hover:bg-white/15 whitespace-nowrap"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Prev</span>
                </button>
              )}
              <div className="px-2 text-center">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Spectating
                </div>
                <div className="text-sm font-bold text-white whitespace-nowrap">
                  {hud.spectatingName}
                </div>
              </div>
              {hud.spectateCount > 1 && (
                <button
                  type="button"
                  onClick={() => onCycleSpectate(1)}
                  aria-label="Spectate next teammate"
                  className="flex min-h-[40px] cursor-pointer items-center gap-1 rounded border border-white/15 bg-white/5 px-2.5 text-xs font-semibold text-slate-200 hover:bg-white/15 whitespace-nowrap"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}
            </div>
            {hud.canTakeControl && (
              <button
                type="button"
                onClick={onTakeControl}
                className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-amber-400/60 bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
              >
                <UserCheck className="h-4 w-4" />
                <span>Take Control (E)</span>
              </button>
            )}
          </div>
        )}

        {/* CS2-style Round Damage Recap on death or round end */}
        {hud.damageRecap.length > 0 &&
          (!player.alive || hud.roundPhase === 'ROUND_END') && (
            <div className="w-[min(92vw,340px)] rounded-md border border-white/15 bg-[#0d1118]/92 px-3 py-2 text-left shadow-xl">
              <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <span>Damage Recap</span>
                <span className="flex gap-3">
                  <span className="text-emerald-400">Given</span>
                  <span className="text-rose-400">Taken</span>
                </span>
              </div>
              <div className="space-y-1">
                {hud.damageRecap.slice(0, 5).map((entry) => (
                  <div
                    key={entry.opponentId}
                    className={`flex items-center justify-between rounded px-2 py-1 text-[11px] ${
                      entry.killedByOpponent
                        ? 'bg-rose-500/15 border border-rose-500/30'
                        : entry.killedOpponent
                        ? 'bg-emerald-500/10 border border-emerald-500/20'
                        : 'bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span
                        className={`truncate font-semibold ${
                          entry.opponentTeam === 'CT'
                            ? 'text-blue-200'
                            : 'text-amber-200'
                        }`}
                      >
                        {entry.opponentName}
                      </span>
                      {entry.killedByOpponent && (
                        <span className="shrink-0 rounded bg-rose-500/30 px-1 py-0.2 text-[9px] font-bold uppercase text-rose-200">
                          KO
                        </span>
                      )}
                      {!entry.killedByOpponent && entry.killedOpponent && (
                        <span className="shrink-0 rounded bg-emerald-500/25 px-1 py-0.2 text-[9px] font-bold uppercase text-emerald-200">
                          Elim
                        </span>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-3 font-mono-num text-[11px]">
                      <span
                        className={
                          entry.given > 0
                            ? 'font-bold text-emerald-300'
                            : 'text-slate-600'
                        }
                      >
                        {entry.given > 0
                          ? `${entry.given}${entry.givenHeadshots > 0 ? '*' : ''} (${entry.givenHits})`
                          : '—'}
                      </span>
                      <span
                        className={
                          entry.taken > 0
                            ? 'font-bold text-rose-300'
                            : 'text-slate-600'
                        }
                      >
                        {entry.taken > 0
                          ? `${entry.taken}${entry.takenHeadshots > 0 ? '*' : ''} (${entry.takenHits})`
                          : '—'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-1 text-[9px] text-slate-500">
                * includes headshot · (hits)
              </div>
            </div>
          )}

        {bomb.plantProgress > 0 && (
          <div className="w-56 rounded-md border border-amber-400/40 bg-[#0f131a]/90 p-2.5 text-center">
            <div className="mb-1 text-xs font-semibold text-amber-300">
              Planting C4...
            </div>
            <div className="h-2 w-full overflow-hidden rounded bg-slate-800">
              <div
                className="h-full bg-amber-400"
                style={{ width: `${Math.min(100, bomb.plantProgress * 100)}%` }}
              />
            </div>
          </div>
        )}

        {bomb.defuseProgress > 0 && (
          <div className="w-56 rounded-md border border-blue-400/40 bg-[#0f131a]/90 p-2.5 text-center">
            <div className="mb-1 text-xs font-semibold text-blue-300">
              Defusing C4...
            </div>
            <div className="h-2 w-full overflow-hidden rounded bg-slate-800">
              <div
                className="h-full bg-blue-400"
                style={{
                  width: `${Math.min(100, (bomb.defuseProgress / bomb.defuseMax) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        {player.canPlant && bomb.plantProgress === 0 && (
          <div className="rounded bg-[#0f131a]/85 px-3 py-1 text-xs font-semibold text-amber-300 border border-amber-500/30">
            Hold E to Plant C4
          </div>
        )}
        {player.canDefuse && bomb.defuseProgress === 0 && (
          <div className="rounded bg-[#0f131a]/85 px-3 py-1 text-xs font-semibold text-blue-300 border border-blue-500/30">
            Hold E to Defuse C4
          </div>
        )}
      </div>

      {/* Bottom Row: Health / Armor / Economy (Left) & Weapon / Ammo / Recoil (Right) */}
      <div className="flex items-end justify-between gap-2">
        {/* Bottom Left */}
        <div className="flex items-center gap-3 rounded-md border border-white/15 bg-[#0f131a]/88 px-3.5 py-2">
          <div>
            <div className="text-[10px] font-medium text-slate-400">HP</div>
            <div
              className={`font-mono-num text-2xl font-bold leading-none ${
                player.hp <= 25 ? 'text-rose-400' : 'text-white'
              }`}
            >
              {player.hp}
            </div>
          </div>

          <div className="h-7 w-px bg-white/15" />

          <div className="flex items-center gap-1.5">
            <Shield
              className={`h-4 w-4 ${
                player.armor > 0 ? 'text-blue-400' : 'text-slate-600'
              }`}
            />
            <div>
              <div className="font-mono-num text-sm font-bold leading-none text-slate-200">
                {player.armor}
              </div>
              <div className="text-[10px] text-slate-400">
                {player.hasHelmet ? 'Helmet' : 'Vest'}
              </div>
            </div>
          </div>

          <div className="h-7 w-px bg-white/15" />

          <div>
            {isDm ? (
              <>
                <div className="text-[10px] font-medium text-slate-400">K / D</div>
                <div className="font-mono-num text-base font-bold leading-none text-white">
                  {player.kills} <span className="text-slate-500">/</span> {player.deaths}
                </div>
                <div className="mt-0.5 font-mono-num text-[10px] text-emerald-400 whitespace-nowrap">
                  {isFfa ? `Rank #${player.ffaRank}/${player.ffaTotal}` : '+20 HP on Kill'}
                </div>
              </>
            ) : (
              <>
                <div className="text-[10px] font-medium text-slate-400">Cash</div>
                <div className="font-mono-num text-base font-bold leading-none text-emerald-400">
                  ${player.money.toLocaleString()}
                </div>
                <div className="mt-0.5 font-mono-num text-[10px] text-slate-400 whitespace-nowrap">
                  Made ${player.totalMoneyEarned.toLocaleString()}
                </div>
              </>
            )}
          </div>

          {!isDm && player.hasBomb && (
            <div className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300 border border-rose-500/40">
              C4
            </div>
          )}
          {!isDm && player.hasDefuseKit && (
            <div className="rounded bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-bold text-blue-300 border border-blue-500/40">
              KIT
            </div>
          )}
        </div>

        {/* Bottom Right */}
        <div className="flex items-center gap-3 rounded-md border border-white/15 bg-[#0f131a]/88 px-3.5 py-2">
          <div className="text-right">
            <div className="flex items-center justify-end gap-2">
              <span className="font-display text-lg font-bold tracking-wide text-white leading-none">
                {player.weaponName}
              </span>
              {player.utilities.length > 0 && (
                <span className="text-[11px] text-slate-400">
                  ·{' '}
                  {player.utilities
                    .map((u) =>
                      u === 'smoke'
                        ? 'Smoke'
                        : u === 'flash'
                        ? 'Flash'
                        : u === 'he'
                        ? 'HE'
                        : u === 'incendiary'
                        ? 'Incend'
                        : 'Molly'
                    )
                    .join(', ')}
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center justify-end gap-2">
              <span className="text-[10px] text-slate-400">Recoil</span>
              <div className="h-1.5 w-16 overflow-hidden rounded bg-slate-800">
                <div
                  className={`h-full transition-all duration-75 ${
                    player.recoilPercent > 65
                      ? 'bg-rose-400'
                      : player.recoilPercent > 30
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
                  }`}
                  style={{ width: `${player.recoilPercent}%` }}
                />
              </div>
            </div>
          </div>

          <div className="h-7 w-px bg-white/15" />

          <div className="min-w-[66px] text-right">
            {player.magSize > 0 ? (
              <>
                <div className="font-mono-num text-xl font-bold leading-none text-white">
                  {player.reloading ? (
                    <span className="text-sm text-amber-400">RLD</span>
                  ) : (
                    <>
                      <span
                        className={
                          player.ammoInMag <= Math.ceil(player.magSize * 0.25)
                            ? 'text-rose-400'
                            : 'text-white'
                        }
                      >
                        {player.ammoInMag}
                      </span>
                      <span className="text-xs text-slate-400">
                        /{player.reserveAmmo}
                      </span>
                    </>
                  )}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">
                  1-3 Swap · Space Climb · M Radar · F/I Inspect · G Util
                </div>
              </>
            ) : (
              <div className="font-mono-num text-sm font-bold text-slate-300">
                MELEE
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
