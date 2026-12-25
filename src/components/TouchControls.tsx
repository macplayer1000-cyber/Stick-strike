import React, { useRef, useState } from 'react';
import { ArrowUp, Crosshair, Flame, RefreshCw, ShieldAlert } from 'lucide-react';
import { EquippedSlot, HudSnapshot } from '../game/types';
import { WEAPONS } from '../game/weapons';

interface TouchControlsProps {
  hud: HudSnapshot;
  isFirstPerson?: boolean;
  onMove: (mx: number, my: number, walk: boolean) => void;
  onAim: (angle: number | null) => void;
  onLookRate?: (yawRate: number, pitchRate: number) => void;
  onFire: (firing: boolean, edge?: boolean) => void;
  onReload: () => void;
  onUseHold: (held: boolean) => void;
  onJumpHold?: (held: boolean) => void;
  onScope: () => void;
  onCycleWeapon: (nextSlot: EquippedSlot) => void;
  onThrowUtility: () => void;
}

const STICK_RADIUS = 50;

export const TouchControls: React.FC<TouchControlsProps> = ({
  hud,
  isFirstPerson = true,
  onMove,
  onAim,
  onLookRate,
  onFire,
  onReload,
  onUseHold,
  onJumpHold,
  onScope,
  onCycleWeapon,
  onThrowUtility,
}) => {
  const movePointerId = useRef<number | null>(null);
  const aimPointerId = useRef<number | null>(null);
  const moveCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const aimCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [moveOffset, setMoveOffset] = useState({ x: 0, y: 0 });
  const [aimOffset, setAimOffset] = useState({ x: 0, y: 0 });
  const [fireHeld, setFireHeld] = useState(false);

  const handleMoveDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    moveCenter.current = {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5,
    };
    movePointerId.current = e.pointerId;
    updateMoveStick(e.clientX, e.clientY);
  };

  const handleMoveMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (movePointerId.current !== e.pointerId) return;
    updateMoveStick(e.clientX, e.clientY);
  };

  const handleMoveUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (movePointerId.current !== e.pointerId) return;
    movePointerId.current = null;
    setMoveOffset({ x: 0, y: 0 });
    onMove(0, 0, false);
  };

  const updateMoveStick = (cx: number, cy: number) => {
    const dx = cx - moveCenter.current.x;
    const dy = cy - moveCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(STICK_RADIUS, dist);
    const ang = Math.atan2(dy, dx);
    const ox = dist > 2 ? Math.cos(ang) * clamped : 0;
    const oy = dist > 2 ? Math.sin(ang) * clamped : 0;
    setMoveOffset({ x: ox, y: oy });

    const norm = clamped / STICK_RADIUS;
    const walk = norm > 0.08 && norm < 0.52;
    onMove(ox / STICK_RADIUS, oy / STICK_RADIUS, walk);
  };

  const handleAimDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    aimCenter.current = {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5,
    };
    aimPointerId.current = e.pointerId;
    updateAimStick(e.clientX, e.clientY, true);
  };

  const handleAimMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (aimPointerId.current !== e.pointerId) return;
    updateAimStick(e.clientX, e.clientY, false);
  };

  const handleAimUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (aimPointerId.current !== e.pointerId) return;
    aimPointerId.current = null;
    setAimOffset({ x: 0, y: 0 });
    onLookRate?.(0, 0);
    if (!fireHeld) onFire(false);
  };

  const updateAimStick = (cx: number, cy: number, isDown: boolean) => {
    const dx = cx - aimCenter.current.x;
    const dy = cy - aimCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(STICK_RADIUS, dist);
    const ang = Math.atan2(dy, dx);
    const ox = dist > 4 ? Math.cos(ang) * clamped : 0;
    const oy = dist > 4 ? Math.sin(ang) * clamped : 0;
    setAimOffset({ x: ox, y: oy });

    if (isFirstPerson) {
      if (dist > 5) {
        onLookRate?.((ox / STICK_RADIUS) * 3.1, (-oy / STICK_RADIUS) * 1.9);
      } else {
        onLookRate?.(0, 0);
      }
    } else if (dist > 6) {
      onAim(ang);
    }

    // Outer ring auto-fire for fluid twin-stick shooting
    const autoFire = dist >= STICK_RADIUS * 0.72;
    if (autoFire) {
      onFire(true, isDown || !fireHeld);
    } else if (!fireHeld) {
      onFire(false);
    }
  };

  const nextSwapSlot = (): EquippedSlot => {
    if (hud.player.activeSlot === 'primary') return 'pistol';
    if (hud.player.activeSlot === 'pistol') return 'melee';
    return 'primary';
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-16 z-20 flex items-end justify-between px-4 pb-2 sm:px-8">
      {/* Left Movement Thumbstick */}
      <div
        onPointerDown={handleMoveDown}
        onPointerMove={handleMoveMove}
        onPointerUp={handleMoveUp}
        onPointerCancel={handleMoveUp}
        className="pointer-events-auto relative flex h-32 w-32 touch-none items-center justify-center rounded-full border-2 border-white/25 bg-black/35"
      >
        <div
          className="h-12 w-12 rounded-full border border-white/50 bg-white/30"
          style={{
            transform: `translate(${moveOffset.x}px, ${moveOffset.y}px)`,
          }}
        />
        <span className="pointer-events-none absolute bottom-1.5 text-[10px] font-semibold text-white/60">
          MOVE
        </span>
      </div>

      {/* Right Action Cluster + Aim Stick */}
      <div className="pointer-events-auto flex items-end gap-3">
        <div className="flex flex-col items-end gap-2">
          {(hud.player.canPlant || hud.player.canDefuse) && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onUseHold(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onUseHold(false);
              }}
              onPointerCancel={() => onUseHold(false)}
              className="flex min-h-[46px] items-center gap-1.5 rounded-lg border border-amber-400 bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950"
            >
              <ShieldAlert className="h-4 w-4" />
              <span>{hud.player.canPlant ? 'HOLD PLANT' : 'HOLD DEFUSE'}</span>
            </button>
          )}

          <div className="flex items-center gap-2">
            {Boolean(WEAPONS[hud.player.weaponId].scopeZoom) && (
              <button
                type="button"
                onClick={onScope}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white active:bg-white/20"
              >
                <Crosshair className="h-5 w-5" />
              </button>
            )}
            {hud.player.utilities.length > 0 && (
              <button
                type="button"
                onClick={onThrowUtility}
                className="flex h-12 min-w-[48px] items-center justify-center gap-1 rounded-full border border-white/25 bg-black/50 px-2 text-amber-300 active:bg-white/20"
              >
                <Flame className="h-4 w-4 shrink-0" />
                <span className="text-[10px] font-bold uppercase">
                  {hud.player.utilities[0] === 'incendiary'
                    ? 'INC'
                    : hud.player.utilities[0] === 'molotov'
                    ? 'MOL'
                    : hud.player.utilities[0] === 'he'
                    ? 'HE'
                    : hud.player.utilities[0] === 'smoke'
                    ? 'SMK'
                    : 'FLS'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onCycleWeapon(nextSwapSlot())}
              className="flex h-12 min-w-[48px] items-center justify-center rounded-full border border-white/25 bg-black/50 px-2 text-xs font-bold text-white active:bg-white/20"
            >
              SWAP
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onJumpHold?.(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onJumpHold?.(false);
              }}
              onPointerCancel={() => onJumpHold?.(false)}
              aria-label="Jump or Climb"
              className="flex h-12 w-12 touch-none items-center justify-center rounded-full border border-sky-300/40 bg-black/50 text-sky-200 active:bg-sky-400/25"
            >
              <ArrowUp className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onReload}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white active:bg-white/20"
            >
              <RefreshCw className="h-5 w-5" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            {/* Dedicated Tap/Hold Fire Button */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                setFireHeld(true);
                onFire(true, true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setFireHeld(false);
                onFire(false);
              }}
              onPointerCancel={() => {
                setFireHeld(false);
                onFire(false);
              }}
              className="flex h-16 w-16 touch-none items-center justify-center rounded-full border-2 border-rose-400 bg-rose-500/75 font-display text-sm font-bold text-white active:scale-95"
            >
              FIRE
            </button>

            {/* Right Aim Thumbstick */}
            <div
              onPointerDown={handleAimDown}
              onPointerMove={handleAimMove}
              onPointerUp={handleAimUp}
              onPointerCancel={handleAimUp}
              className="relative flex h-32 w-32 touch-none items-center justify-center rounded-full border-2 border-amber-400/35 bg-black/35"
            >
              <div
                className="h-12 w-12 rounded-full border border-amber-300/70 bg-amber-400/35"
                style={{
                  transform: `translate(${aimOffset.x}px, ${aimOffset.y}px)`,
                }}
              />
              <span className="pointer-events-none absolute bottom-1.5 text-[10px] font-semibold text-amber-300/80">
                {isFirstPerson ? 'LOOK / SHOOT' : 'AIM / SHOOT'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
