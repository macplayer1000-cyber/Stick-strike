import { X } from 'lucide-react';
import React from 'react';
import { TACTICAL_MAPS } from '../game/maps';
import { GameModeType, MapId, MinimapSnapshot } from '../game/types';

interface MinimapProps {
  minimap: MinimapSnapshot;
  gameMode: GameModeType;
  onClose?: () => void;
}

const StaticMapLayer = React.memo(
  ({ mapId, showSites }: { mapId: MapId; showSites: boolean }) => {
    const map = TACTICAL_MAPS[mapId];
    return (
      <g>
        {/* Floor backdrop */}
        <rect
          x={0}
          y={0}
          width={map.width}
          height={map.height}
          fill="#0c121b"
        />

        {/* Ramps */}
        {map.ramps.map((r, idx) => (
          <rect
            key={`ramp-${idx}`}
            x={r.x}
            y={r.y}
            width={r.w}
            height={r.h}
            fill="rgba(71, 85, 105, 0.45)"
            stroke="rgba(148, 163, 184, 0.25)"
            strokeWidth={6}
          />
        ))}

        {/* Elevated platforms */}
        {map.platforms.map((p, idx) => (
          <rect
            key={`plat-${idx}`}
            x={p.x}
            y={p.y}
            width={p.w}
            height={p.h}
            fill="rgba(51, 65, 85, 0.55)"
            stroke="rgba(148, 163, 184, 0.35)"
            strokeWidth={8}
          />
        ))}

        {/* Walls and cover */}
        {map.walls.map((w, idx) => {
          const fill =
            w.material === 'wood'
              ? '#7c5836'
              : w.material === 'metal'
              ? '#4b5c70'
              : '#334155';
          const stroke =
            w.material === 'wood'
              ? '#a17449'
              : 'rgba(148, 163, 184, 0.32)';
          return (
            <rect
              key={`wall-${idx}`}
              x={w.x}
              y={w.y}
              width={w.w}
              height={w.h}
              fill={fill}
              stroke={stroke}
              strokeWidth={4}
            />
          );
        })}

        {/* Bombsites (Defusal mode) */}
        {showSites &&
          map.sites.map((site) => (
            <g key={`site-${site.id}`}>
              <rect
                x={site.x}
                y={site.y}
                width={site.w}
                height={site.h}
                fill="rgba(245, 158, 11, 0.14)"
                stroke="rgba(251, 191, 36, 0.55)"
                strokeWidth={10}
                strokeDasharray="24 14"
              />
              <text
                x={site.x + site.w * 0.5}
                y={site.y + site.h * 0.5}
                textAnchor="middle"
                dominantBaseline="central"
                fill="rgba(253, 224, 71, 0.85)"
                fontSize={120}
                fontWeight={800}
                fontFamily="ui-sans-serif, system-ui, sans-serif"
              >
                {site.id}
              </text>
            </g>
          ))}
      </g>
    );
  }
);

StaticMapLayer.displayName = 'StaticMapLayer';

export const Minimap: React.FC<MinimapProps> = ({ minimap, gameMode, onClose }) => {
  const map = TACTICAL_MAPS[minimap.mapId];
  const showSites = gameMode === 'defusal';
  const isFfa = gameMode === 'ffa';
  const hasAttackAlert = minimap.enemies.some((e) => e.revealedBy === 'attack');

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-3 sm:p-6 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[760px] overflow-hidden rounded-lg border border-white/20 bg-[#090d14]/95 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 bg-[#0f1520]/95 px-3.5 py-2 text-xs font-semibold uppercase tracking-wider">
          <div className="flex items-center gap-2.5">
            <span className="text-slate-100">{map.name} · Tactical Radar</span>
            {minimap.enemies.length > 0 ? (
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-mono-num ${
                  hasAttackAlert
                    ? 'bg-rose-500/25 text-rose-300 animate-pulse border border-rose-400/40'
                    : 'bg-rose-500/15 text-rose-300 border border-rose-400/25'
                }`}
              >
                {minimap.enemies.length} HOSTILE
              </span>
            ) : (
              <span className="text-[11px] text-slate-400">SECTOR CLEAR</span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-[11px] font-normal normal-case text-slate-400">
              Press M or Esc to close
            </span>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Radar"
                className="flex h-7 w-7 items-center justify-center rounded border border-white/15 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <svg
          viewBox={`0 0 ${map.width} ${map.height}`}
          className="block h-auto max-h-[70vh] w-full"
        >
        <StaticMapLayer mapId={minimap.mapId} showSites={showSites} />

        {/* C4 Bomb Marker */}
        {minimap.bomb && (
          <g transform={`translate(${minimap.bomb.x}, ${minimap.bomb.y})`}>
            {minimap.bomb.status === 'planted' && (
              <circle
                r={78}
                fill="rgba(244, 63, 94, 0.25)"
                stroke="#fb7185"
                strokeWidth={12}
                className="animate-pulse"
              />
            )}
            <rect
              x={-26}
              y={-26}
              width={52}
              height={52}
              transform="rotate(45)"
              fill={minimap.bomb.status === 'planted' ? '#f43f5e' : '#f59e0b'}
              stroke="#ffffff"
              strokeWidth={10}
            />
          </g>
        )}

        {/* Revealed Enemies (seen by team or attacking team) */}
        {minimap.enemies.map((enemy) => {
          const deg = (enemy.aimAngle * 180) / Math.PI;
          const isAttack = enemy.revealedBy === 'attack';
          return (
            <g
              key={enemy.id}
              transform={`translate(${enemy.x}, ${enemy.y})`}
              opacity={isAttack ? 0.45 + 0.55 * enemy.ttlRatio : 1}
            >
              {isAttack && (
                <>
                  <circle
                    r={95}
                    fill="rgba(239, 68, 68, 0.22)"
                    stroke="#f87171"
                    strokeWidth={12}
                    className="animate-pulse"
                  />
                  <circle
                    r={58}
                    fill="none"
                    stroke="rgba(254, 202, 202, 0.8)"
                    strokeWidth={8}
                    strokeDasharray="18 14"
                  />
                </>
              )}
              {!isAttack && (
                <g transform={`rotate(${deg})`}>
                  <polygon
                    points="56,0 14,-24 14,24"
                    fill="#ef4444"
                    stroke="#ffffff"
                    strokeWidth={6}
                  />
                </g>
              )}
              <circle
                r={isAttack ? 34 : 30}
                fill="#ef4444"
                stroke="#ffffff"
                strokeWidth={10}
              />
              {isAttack && (
                <text
                  y={3}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#ffffff"
                  fontSize={44}
                  fontWeight={900}
                >
                  !
                </text>
              )}
            </g>
          );
        })}

        {/* Teammates & Controlled Player */}
        {minimap.allies.map((ally) => {
          const deg = (ally.aimAngle * 180) / Math.PI;
          const baseColor = isFfa
            ? '#34d399'
            : ally.team === 'CT'
            ? '#38bdf8'
            : '#fbbf24';
          const fill = ally.isControlled ? '#34d399' : baseColor;

          return (
            <g key={ally.id} transform={`translate(${ally.x}, ${ally.y})`}>
              {/* Soft FOV cone for controlled player */}
              {ally.isControlled && (
                <g transform={`rotate(${deg})`}>
                  <path
                    d="M 0 0 L 185 -95 A 208 208 0 0 1 185 95 Z"
                    fill="rgba(52, 211, 153, 0.16)"
                  />
                </g>
              )}

              {/* Directional arrow */}
              <g transform={`rotate(${deg})`}>
                <polygon
                  points={
                    ally.isControlled
                      ? '62,0 18,-28 18,28'
                      : '50,0 14,-22 14,22'
                  }
                  fill={fill}
                  stroke="#090d14"
                  strokeWidth={6}
                />
              </g>

              {/* Carrier gold ring */}
              {ally.hasBomb && (
                <circle
                  r={46}
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth={9}
                />
              )}

              {/* Agent dot */}
              <circle
                r={ally.isControlled ? 34 : 28}
                fill={fill}
                stroke="#ffffff"
                strokeWidth={ally.isControlled ? 11 : 8}
              />
            </g>
          );
        })}
      </svg>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0f1520]/90 px-3.5 py-2 text-[11px] text-slate-300">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 ring-1 ring-white" />
              You
            </span>
            {!isFfa && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-400 ring-1 ring-white" />
                Teammates
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500 ring-1 ring-white" />
              Spotted / Attacking Enemy
            </span>
            {showSites && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rotate-45 bg-amber-400 ring-1 ring-white" />
                C4 Bomb
              </span>
            )}
          </div>
          <span className="text-[10px] text-slate-400">
            Reveals team sightlines &amp; attackers
          </span>
        </div>
      </div>
    </div>
  );
};
