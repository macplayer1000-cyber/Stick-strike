import React from 'react';
import {
  Crosshair,
  Flag,
  LifeBuoy,
  Shield,
  ShieldAlert,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { BotCommand, Team } from '../game/types';

interface BotCommandMenuProps {
  activeCommand: BotCommand;
  playerTeam: Team;
  hasSiteC: boolean;
  onSelectCommand: (cmd: BotCommand) => void;
  onClose: () => void;
}

interface CommandOption {
  id: BotCommand;
  keyHint: string;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
}

export const BOT_COMMAND_LABELS: Record<BotCommand, string> = {
  default: 'Auto Strategy',
  rush: 'Rush',
  defend_a: 'Defend A',
  defend_b: 'Defend B',
  defend_c: 'Defend C',
  help: 'Help Me',
};

export const BotCommandMenu: React.FC<BotCommandMenuProps> = ({
  activeCommand,
  playerTeam,
  hasSiteC,
  onSelectCommand,
  onClose,
}) => {
  const options: CommandOption[] = [
    {
      id: 'rush',
      keyHint: '1',
      label: 'Rush',
      subtitle:
        playerTeam === 'T'
          ? 'Teammates sprint & execute site together'
          : 'Teammates push forward aggressively',
      icon: <Zap className="h-4 w-4 text-amber-400" />,
    },
    {
      id: 'defend_a',
      keyHint: '2',
      label: 'Defend A',
      subtitle:
        playerTeam === 'T'
          ? 'Teammates rotate & lock down Site A'
          : 'Teammates stack & hold Site A angles',
      icon: <ShieldAlert className="h-4 w-4 text-sky-400" />,
    },
    {
      id: 'defend_b',
      keyHint: '3',
      label: 'Defend B',
      subtitle:
        playerTeam === 'T'
          ? 'Teammates rotate & lock down Site B'
          : 'Teammates stack & hold Site B angles',
      icon: <Crosshair className="h-4 w-4 text-sky-400" />,
    },
    ...(hasSiteC
      ? [
          {
            id: 'defend_c' as BotCommand,
            keyHint: '4',
            label: 'Defend C',
            subtitle:
              playerTeam === 'T'
                ? 'Teammates rotate & lock down Site C'
                : 'Teammates stack & hold Site C angles',
            icon: <Shield className="h-4 w-4 text-sky-400" />,
          },
        ]
      : []),
    {
      id: 'help',
      keyHint: hasSiteC ? '5' : '4',
      label: 'Help',
      subtitle: 'Teammates converge on your position fast',
      icon: <LifeBuoy className="h-4 w-4 text-rose-400" />,
    },
    {
      id: 'default',
      keyHint: hasSiteC ? '6' : '5',
      label: 'Auto Strategy',
      subtitle: 'Resume autonomous tactical AI',
      icon: <Sparkles className="h-4 w-4 text-emerald-400" />,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-lg border border-white/15 bg-[#12161f] p-4 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2">
            <Flag className="h-4 w-4 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide text-white leading-none">
                Tactical Bot Orders
              </h2>
              <div className="mt-0.5 text-[11px] text-slate-400">
                Press 1–{hasSiteC ? '6' : '5'} or tap · Z / Esc to close
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bot orders"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md border border-white/15 bg-white/5 text-slate-300 hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          {options.map((opt) => {
            const isActive = activeCommand === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onSelectCommand(opt.id);
                  onClose();
                }}
                className={`flex min-h-[50px] w-full items-center justify-between gap-3 rounded-md border px-3 py-2 text-left transition-colors ${
                  isActive
                    ? 'border-amber-400/70 bg-amber-500/15'
                    : 'border-white/10 bg-white/[0.04] hover:border-white/30 hover:bg-white/[0.09]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-white/10 bg-[#0b0e14]">
                    {opt.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-base font-bold tracking-wide text-white">
                        {opt.label}
                      </span>
                      {isActive && (
                        <span className="text-[11px] font-semibold text-amber-300">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[11px] text-slate-400">
                      {opt.subtitle}
                    </div>
                  </div>
                </div>
                <span className="font-mono-num flex h-6 w-6 shrink-0 items-center justify-center rounded border border-white/15 bg-[#0b0e14] text-xs font-bold text-slate-300">
                  {opt.keyHint}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
