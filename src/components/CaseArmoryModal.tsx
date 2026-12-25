import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Check,
  Coins,
  Gift,
  PackageOpen,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import {
  DailyState,
  claimFreeDailyCase,
  getNextDailyResetLabel,
  loadDailyState,
} from '../game/daily';
import { buildWeaponMesh3D, disposeObject3D } from '../game/models3d';
import {
  CaseLootEntry,
  CaseOpenResult,
  RARITY_ORDER,
  SKIN_RARITY_META,
  WEAPON_CASES,
  WeaponCaseDef,
  equipOwnedSkin,
  getFinishOption,
  getWearLabel,
  loadCaseWallet,
  openWeaponCase,
  saveCaseWallet,
  sellOwnedSkin,
} from '../game/skins';
import {
  CaseId,
  CaseWalletState,
  OwnedWeaponSkin,
  SkinRarity,
  WeaponCategory,
  WeaponFinishId,
  WeaponId,
} from '../game/types';
import { WEAPONS, getWeaponDisplayName } from '../game/weapons';

interface CaseArmoryModalProps {
  onClose: () => void;
  onWalletUpdated: (wallet: CaseWalletState) => void;
}

interface WeaponPreview3DProps {
  weaponId: WeaponId;
  finishId: WeaponFinishId;
  accentColor?: string;
}

const WeaponPreview3D: React.FC<WeaponPreview3DProps> = ({
  weaponId,
  finishId,
  accentColor = '#f59e0b',
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    setWebglError(false);
    const width = Math.max(240, host.clientWidth || 380);
    const height = Math.max(180, host.clientHeight || 220);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.className = 'h-full w-full block select-none touch-none';
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 30);

    const ambient = new THREE.AmbientLight(0xdbeafe, 0.95);
    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.2);
    keyLight.position.set(2.8, 3.6, 3.2);
    const fillLight = new THREE.DirectionalLight(0x93c5fd, 1.0);
    fillLight.position.set(-3.2, 1.4, 2.2);
    const rimLight = new THREE.DirectionalLight(0xfef08a, 1.1);
    rimLight.position.set(0.4, 2.2, -3.5);
    scene.add(ambient, keyLight, fillLight, rimLight);

    const pivot = new THREE.Group();
    scene.add(pivot);

    const mesh = buildWeaponMesh3D(weaponId, finishId);
    const box = new THREE.Box3().setFromObject(mesh);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    mesh.position.sub(center);
    const maxDim = Math.max(size.x, size.y, size.z, 0.25);
    const scale = 1.38 / maxDim;
    mesh.scale.setScalar(scale);
    pivot.add(mesh);

    camera.position.set(0, 0.14, 1.95);
    camera.lookAt(0, 0, 0);

    let yaw = 0.28;
    let pitch = -0.08;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let rafId = 0;
    let prevTime = performance.now();

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer?.domElement.setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      yaw += dx * 0.012;
      pitch = Math.max(-0.55, Math.min(0.55, pitch + dy * 0.01));
    };
    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      renderer?.domElement.releasePointerCapture?.(e.pointerId);
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);

    const handleResize = () => {
      if (!renderer || !host) return;
      const w = Math.max(240, host.clientWidth);
      const h = Math.max(180, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(host);

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;
      if (!dragging) {
        yaw += dt * 0.65;
      }
      pivot.rotation.y = yaw;
      pivot.rotation.x = pitch;
      renderer?.render(scene, camera);
      rafId = requestAnimationFrame(renderFrame);
    };
    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      disposeObject3D(mesh);
      renderer?.dispose();
    };
  }, [weaponId, finishId]);

  if (webglError) {
    const finish = getFinishOption(finishId);
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-center">
        <div
          className="h-10 w-24 rounded border border-white/20"
          style={{
            background: `linear-gradient(135deg, ${finish.swatch} 0%, ${finish.accentSwatch} 100%)`,
          }}
        />
        <div className="text-xs text-slate-300">
          {getWeaponDisplayName(weaponId)} · {finish.label}
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full cursor-grab active:cursor-grabbing">
      <div
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          background: `radial-gradient(circle at 50% 55%, ${accentColor}, transparent 68%)`,
        }}
      />
      <div ref={hostRef} className="h-full w-full" />
      <div className="pointer-events-none absolute bottom-1.5 right-2 text-[10px] text-slate-400">
        Drag to rotate 3D model
      </div>
    </div>
  );
};

const SLOT_WIDTH = 132;
const SLOT_GAP = 8;
const SLOT_STRIDE = SLOT_WIDTH + SLOT_GAP;

export const CaseArmoryModal: React.FC<CaseArmoryModalProps> = ({
  onClose,
  onWalletUpdated,
}) => {
  const [wallet, setWallet] = useState<CaseWalletState>(() => loadCaseWallet());
  const [daily, setDaily] = useState<DailyState>(() => loadDailyState());
  const [dailyToast, setDailyToast] = useState<string | null>(null);
  const [tab, setTab] = useState<'cases' | 'armory'>('cases');
  const [selectedCaseId, setSelectedCaseId] = useState<CaseId>('vanguard');

  // Roulette state
  const [rollingResult, setRollingResult] = useState<CaseOpenResult | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [revealedDrop, setRevealedDrop] = useState<OwnedWeaponSkin | null>(null);
  const [reelOffsetPx, setReelOffsetPx] = useState(0);
  const [previewPoolItem, setPreviewPoolItem] = useState<CaseLootEntry | null>(
    null
  );

  // Armory filters & active inspection
  const [catFilter, setCatFilter] = useState<'all' | WeaponCategory>('all');
  const [rarityFilter, setRarityFilter] = useState<'all' | SkinRarity>('all');
  const [selectedSkinId, setSelectedSkinId] = useState<string | null>(null);

  const reelViewportRef = useRef<HTMLDivElement | null>(null);
  const animRafRef = useRef<number>(0);

  const activeCase: WeaponCaseDef = useMemo(
    () => WEAPON_CASES.find((c) => c.id === selectedCaseId) ?? WEAPON_CASES[0],
    [selectedCaseId]
  );

  const sortedCaseEntries = useMemo(() => {
    const rank = (r: SkinRarity) => RARITY_ORDER.indexOf(r);
    return activeCase.entries
      .slice()
      .sort((a, b) => rank(a.rarity) - rank(b.rarity));
  }, [activeCase]);

  const totalCasesOwned = useMemo(
    () =>
      Object.values(wallet.casesOwned).reduce((sum, count) => sum + count, 0),
    [wallet.casesOwned]
  );

  useEffect(() => {
    return () => {
      if (animRafRef.current) cancelAnimationFrame(animRafRef.current);
    };
  }, []);

  useEffect(() => {
    if (!revealedDrop && sortedCaseEntries.length > 0) {
      setPreviewPoolItem(sortedCaseEntries[0]);
    }
  }, [selectedCaseId, revealedDrop, sortedCaseEntries]);

  const filteredInventory = useMemo(() => {
    return wallet.inventory.filter((item) => {
      if (catFilter !== 'all' && WEAPONS[item.weaponId].category !== catFilter) {
        return false;
      }
      if (rarityFilter !== 'all' && item.rarity !== rarityFilter) {
        return false;
      }
      return true;
    });
  }, [wallet.inventory, catFilter, rarityFilter]);

  const selectedArmoryItem = useMemo(() => {
    if (filteredInventory.length === 0) return null;
    return (
      filteredInventory.find((i) => i.instanceId === selectedSkinId) ??
      filteredInventory[0]
    );
  }, [filteredInventory, selectedSkinId]);

  const syncWallet = (next: CaseWalletState) => {
    setWallet(next);
    onWalletUpdated(next);
  };

  const handleClaimDailyDrop = () => {
    const res = claimFreeDailyCase();
    setDaily(res.daily);
    if (res.claimed && res.wallet) {
      soundEngine.playCaseReveal('classified');
      syncWallet(res.wallet);
      setSelectedCaseId(res.caseId);
      const caseName =
        WEAPON_CASES.find((c) => c.id === res.caseId)?.name ?? 'Weapon Case';
      setDailyToast(`Claimed free ${caseName} + ${res.credits} CR!`);
      window.setTimeout(() => setDailyToast(null), 4000);
    }
  };

  const handleOpenCase = (caseId: CaseId) => {
    if (isSpinning) return;
    soundEngine.unlock();
    const result = openWeaponCase(caseId);
    if (!result) return;

    setSelectedCaseId(caseId);
    setRevealedDrop(null);
    setRollingResult(result);
    syncWallet(result.wallet);
    setIsSpinning(true);

    const viewportW = Math.max(320, reelViewportRef.current?.clientWidth || 680);
    const centerX = viewportW * 0.5;
    const microJitter = (Math.random() - 0.5) * (SLOT_WIDTH * 0.54);
    const targetTranslate =
      -(result.winIndex * SLOT_STRIDE + SLOT_WIDTH * 0.5 + microJitter - centerX);
    const startTranslate = -(2 * SLOT_STRIDE - centerX);
    const durationMs = 4200;
    const startTime = performance.now();
    let lastTickSlot = -1;

    if (animRafRef.current) cancelAnimationFrame(animRafRef.current);

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      // Smooth quartic ease-out deceleration
      const eased = 1 - Math.pow(1 - t, 4);
      const currentX = startTranslate + (targetTranslate - startTranslate) * eased;
      setReelOffsetPx(currentX);

      const centerSlotIdx = Math.floor((centerX - currentX) / SLOT_STRIDE);
      if (centerSlotIdx !== lastTickSlot) {
        lastTickSlot = centerSlotIdx;
        soundEngine.playCaseTick();
      }

      if (t < 1) {
        animRafRef.current = requestAnimationFrame(step);
      } else {
        setIsSpinning(false);
        setRevealedDrop(result.drop);
        soundEngine.playCaseReveal(result.drop.rarity);
      }
    };

    animRafRef.current = requestAnimationFrame(step);
  };

  const handleEquip = (weaponId: WeaponId, finishId: WeaponFinishId) => {
    const next = equipOwnedSkin(weaponId, finishId);
    syncWallet(next);
    soundEngine.playBuy();
  };

  const handleSell = (instanceId: string) => {
    const res = sellOwnedSkin(instanceId);
    if (!res) return;
    syncWallet(res.wallet);
    if (revealedDrop?.instanceId === instanceId) {
      setRevealedDrop(null);
      setRollingResult(null);
    }
    soundEngine.playBuy();
  };

  const handleResetAllEquipped = () => {
    const next: CaseWalletState = {
      ...wallet,
      equippedByWeapon: {},
    };
    saveCaseWallet(next);
    syncWallet(next);
  };

  const ownedSelectedCase = wallet.casesOwned[activeCase.id] ?? 0;
  const canAffordSelectedCase =
    ownedSelectedCase > 0 || wallet.credits >= activeCase.price;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-white/15 bg-[#0f131b] text-slate-100 shadow-2xl">
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#131822] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <PackageOpen className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-2xl font-bold tracking-wide text-white leading-none">
                Weapon Cases & Armory
              </h2>
              <div className="mt-0.5 text-[11px] text-slate-400">
                Unbox textured finishes, inspect 3D models & equip per weapon
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-md border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-xs">
              <Coins className="h-3.5 w-3.5 text-amber-400" />
              <span className="font-mono-num font-bold text-amber-200">
                {wallet.credits.toLocaleString()} CR
              </span>
              <span className="text-slate-500">·</span>
              <span className="font-mono-num text-slate-300">
                {totalCasesOwned} {totalCasesOwned === 1 ? 'Case' : 'Cases'}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Armory"
              className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-md border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navigation Sub-tabs */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0c1017] px-5 py-2.5">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('cases')}
              className={`min-h-[38px] rounded-md border px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                tab === 'cases'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              Open Cases
            </button>
            <button
              type="button"
              onClick={() => setTab('armory')}
              className={`min-h-[38px] rounded-md border px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                tab === 'armory'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              My Armory ({wallet.inventory.length})
            </button>
          </div>

          <div className="hidden text-[11px] text-slate-400 sm:block">
            Finish matches grant +120 to +600 CR & bonus Case drops
          </div>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {tab === 'cases' ? (
            <div className="space-y-4">
              {/* Daily Free Case Drop & Challenges */}
              <div className="rounded-lg border border-amber-400/25 bg-gradient-to-r from-[#171c29] via-[#131823] to-[#1a1622] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-amber-500/20 text-amber-300">
                      <Gift className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-amber-200">
                        Daily Drop & Challenges
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Resets in {getNextDailyResetLabel()}
                        {dailyToast && (
                          <span className="ml-2 font-semibold text-emerald-300">
                            · {dailyToast}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={daily.freeDropClaimed}
                    onClick={handleClaimDailyDrop}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      daily.freeDropClaimed
                        ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 cursor-default'
                        : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    }`}
                  >
                    {daily.freeDropClaimed ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Free Drop Claimed</span>
                      </>
                    ) : (
                      <>
                        <Gift className="h-3.5 w-3.5" />
                        <span>
                          Claim Free{' '}
                          {WEAPON_CASES.find((c) => c.id === daily.freeDropCaseId)
                            ?.name ?? 'Case'}{' '}
                          (+{daily.freeDropCredits} CR)
                        </span>
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {daily.challenges.map((ch) => {
                    const pct = Math.min(
                      100,
                      Math.round((ch.progress / Math.max(1, ch.target)) * 100)
                    );
                    const caseLabel =
                      WEAPON_CASES.find((c) => c.id === ch.rewardCase)?.name ??
                      'Case';
                    return (
                      <div
                        key={ch.id}
                        className={`rounded border px-2.5 py-2 ${
                          ch.completed
                            ? 'border-emerald-400/35 bg-emerald-500/10'
                            : 'border-white/10 bg-black/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-white">
                            {ch.title}
                          </span>
                          <span
                            className={`font-mono-num text-[10px] font-bold ${
                              ch.completed ? 'text-emerald-300' : 'text-amber-300'
                            }`}
                          >
                            {ch.completed ? 'Done' : `${ch.progress}/${ch.target}`}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-400">
                          {ch.description}
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded bg-slate-800">
                          <div
                            className={`h-full transition-all ${
                              ch.completed ? 'bg-emerald-400' : 'bg-amber-400'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="mt-1 text-[10px] text-slate-300">
                          Reward: +{ch.rewardCredits} CR & {caseLabel}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3 Case Cards */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {WEAPON_CASES.map((c) => {
                  const owned = wallet.casesOwned[c.id] ?? 0;
                  const active = c.id === activeCase.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={isSpinning}
                      onClick={() => {
                        setSelectedCaseId(c.id);
                        setRevealedDrop(null);
                        setRollingResult(null);
                      }}
                      className={`flex flex-col justify-between rounded-md border p-3 text-left transition-colors ${
                        active
                          ? 'border-amber-400 bg-[#171d2b]'
                          : 'border-white/10 bg-[#121721] hover:bg-[#161c28]'
                      } ${isSpinning ? 'opacity-65 cursor-not-allowed' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-display text-lg font-bold tracking-wide text-white">
                            {c.name}
                          </div>
                          <div className="mt-0.5 text-[11px] leading-snug text-slate-400">
                            {c.subtitle}
                          </div>
                        </div>
                        <span
                          className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: c.accentColor }}
                        />
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2 text-[11px] font-semibold">
                        <span className="font-mono-num text-amber-300">
                          {owned > 0
                            ? `${owned} Owned · Free Open`
                            : `${c.price} CR per roll`}
                        </span>
                        <span className="text-slate-400">
                          {c.entries.length} Skins
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Roulette / Unbox / 3D Preview Stage */}
              <div className="rounded-lg border border-white/15 bg-[#0a0d13] p-4">
                {isSpinning && rollingResult ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-slate-300">
                      <span className="font-semibold text-amber-300">
                        Unlocking {activeCase.name}...
                      </span>
                      <span className="font-mono-num text-slate-400">
                        {SKIN_RARITY_META.gold_rare.oddsLabel} Rare Knife / Gold Odds
                      </span>
                    </div>

                    <div
                      ref={reelViewportRef}
                      className="relative h-32 w-full overflow-hidden rounded-md border border-white/15 bg-[#07090e]"
                    >
                      {/* Center needle */}
                      <div className="pointer-events-none absolute inset-y-0 left-1/2 z-20 w-0.5 -translate-x-1/2 bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
                      {/* Edge fade */}
                      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#07090e] to-transparent" />
                      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#07090e] to-transparent" />

                      <div
                        className="absolute top-3 flex items-center"
                        style={{
                          gap: `${SLOT_GAP}px`,
                          transform: `translate3d(${reelOffsetPx}px, 0, 0)`,
                        }}
                      >
                        {rollingResult.reelStrip.map((entry, idx) => {
                          const fin = getFinishOption(entry.finishId);
                          const rMeta = SKIN_RARITY_META[entry.rarity];
                          return (
                            <div
                              key={idx}
                              style={{
                                width: `${SLOT_WIDTH}px`,
                                borderColor: rMeta.color,
                                backgroundColor: rMeta.bgTint,
                              }}
                              className="flex h-24 shrink-0 flex-col justify-between rounded border p-2"
                            >
                              <div className="flex items-center justify-between text-[10px]">
                                <span
                                  className="font-semibold"
                                  style={{ color: rMeta.color }}
                                >
                                  {rMeta.label}
                                </span>
                                <span
                                  className="h-2.5 w-2.5 rounded-sm border border-white/25"
                                  style={{ backgroundColor: fin.swatch }}
                                />
                              </div>
                              <div>
                                <div className="truncate text-xs font-bold text-white">
                                  {getWeaponDisplayName(entry.weaponId)}
                                </div>
                                <div className="truncate text-[11px] text-slate-300">
                                  {fin.label}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : revealedDrop ? (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-[1.25fr_1fr]">
                    <div className="h-56 overflow-hidden rounded-md border border-white/10 bg-[#0d1119]">
                      <WeaponPreview3D
                        weaponId={revealedDrop.weaponId}
                        finishId={revealedDrop.finishId}
                        accentColor={SKIN_RARITY_META[revealedDrop.rarity].color}
                      />
                    </div>

                    <div className="flex flex-col justify-between space-y-3">
                      <div>
                        <div
                          className="text-xs font-bold uppercase tracking-wider"
                          style={{
                            color: SKIN_RARITY_META[revealedDrop.rarity].color,
                          }}
                        >
                          {SKIN_RARITY_META[revealedDrop.rarity].label} Unboxed
                        </div>
                        <h3 className="mt-1 font-display text-3xl font-bold text-white leading-tight">
                          {getWeaponDisplayName(revealedDrop.weaponId)}
                        </h3>
                        <div className="text-sm font-semibold text-amber-300">
                          {getFinishOption(revealedDrop.finishId).label}
                        </div>
                        <div className="mt-2 font-mono-num text-xs text-slate-400">
                          {getWearLabel(revealedDrop.wearFloat)} · Float{' '}
                          {revealedDrop.wearFloat.toFixed(4)}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleEquip(
                                revealedDrop.weaponId,
                                revealedDrop.finishId
                              )
                            }
                            className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-md bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 whitespace-nowrap shrink-0"
                          >
                            <Check className="h-4 w-4" />
                            <span>
                              {wallet.equippedByWeapon[revealedDrop.weaponId] ===
                              revealedDrop.finishId
                                ? 'Equipped'
                                : 'Equip Skin'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSell(revealedDrop.instanceId)}
                            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-amber-400" />
                            <span>
                              Sell (+
                              {SKIN_RARITY_META[revealedDrop.rarity].sellCredits}{' '}
                              CR)
                            </span>
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={!canAffordSelectedCase}
                          onClick={() => handleOpenCase(activeCase.id)}
                          className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                            canAffordSelectedCase
                              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                              : 'bg-white/10 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <Sparkles className="h-4 w-4" />
                          <span>
                            {ownedSelectedCase > 0
                              ? `Open Another (${ownedSelectedCase} Owned)`
                              : `Open Another (${activeCase.price} CR)`}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-[1.25fr_1fr]">
                    <div className="h-56 overflow-hidden rounded-md border border-white/10 bg-[#0d1119]">
                      {previewPoolItem && (
                        <WeaponPreview3D
                          weaponId={previewPoolItem.weaponId}
                          finishId={previewPoolItem.finishId}
                          accentColor={
                            SKIN_RARITY_META[previewPoolItem.rarity].color
                          }
                        />
                      )}
                    </div>

                    <div className="flex flex-col justify-between space-y-3">
                      <div>
                        <div className="text-xs font-semibold text-slate-400">
                          {activeCase.name}
                        </div>
                        {previewPoolItem && (
                          <>
                            <h3 className="mt-1 font-display text-2xl font-bold text-white">
                              {getWeaponDisplayName(previewPoolItem.weaponId)} ·{' '}
                              {getFinishOption(previewPoolItem.finishId).label}
                            </h3>
                            <div
                              className="mt-0.5 text-xs font-semibold"
                              style={{
                                color:
                                  SKIN_RARITY_META[previewPoolItem.rarity].color,
                              }}
                            >
                              {SKIN_RARITY_META[previewPoolItem.rarity].label} ·{' '}
                              {SKIN_RARITY_META[previewPoolItem.rarity].oddsLabel}{' '}
                              Drop Tier
                            </div>
                          </>
                        )}
                        <p className="mt-2 text-xs leading-relaxed text-slate-400">
                          Click any item below to preview its 3D finish, or roll
                          the roulette to unlock a skin for your Armory.
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={!canAffordSelectedCase}
                        onClick={() => handleOpenCase(activeCase.id)}
                        className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-md px-5 py-2.5 text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
                          canAffordSelectedCase
                            ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                            : 'bg-white/10 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <PackageOpen className="h-4 w-4" />
                        <span>
                          {ownedSelectedCase > 0
                            ? `Open Owned Case (${ownedSelectedCase} Left)`
                            : `Buy & Open Case (${activeCase.price} CR)`}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Case Loot Pool Grid */}
              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300">
                    Case Contents (Click to inspect in 3D)
                  </span>
                  <span className="font-mono-num text-slate-400">
                    Mil-Spec 60% · Restricted 22% · Classified 11% · Covert 5% · Gold 2%
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5">
                  {sortedCaseEntries.map((entry, idx) => {
                    const fin = getFinishOption(entry.finishId);
                    const rMeta = SKIN_RARITY_META[entry.rarity];
                    const isPreviewed =
                      previewPoolItem?.weaponId === entry.weaponId &&
                      previewPoolItem?.finishId === entry.finishId;
                    return (
                      <button
                        key={`${entry.weaponId}_${entry.finishId}_${idx}`}
                        type="button"
                        onClick={() => {
                          setRevealedDrop(null);
                          setPreviewPoolItem(entry);
                        }}
                        style={{
                          borderColor: isPreviewed
                            ? '#fbbf24'
                            : `${rMeta.color}66`,
                        }}
                        className="rounded border bg-[#131823] p-2 text-left transition-colors hover:bg-[#1a2130]"
                      >
                        <div className="flex items-center justify-between gap-1 text-[10px]">
                          <span
                            className="truncate font-bold"
                            style={{ color: rMeta.color }}
                          >
                            {rMeta.label}
                          </span>
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-sm border border-white/25"
                            style={{ backgroundColor: fin.swatch }}
                          />
                        </div>
                        <div className="mt-1 truncate text-xs font-semibold text-white">
                          {getWeaponDisplayName(entry.weaponId)}
                        </div>
                        <div className="truncate text-[11px] text-slate-400">
                          {fin.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Filter & Reset Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All Weapons' },
                      { id: 'rifle', label: 'Rifles' },
                      { id: 'sniper', label: 'Snipers' },
                      { id: 'smg', label: 'SMGs' },
                      { id: 'pistol', label: 'Pistols' },
                      { id: 'shotgun', label: 'Shotguns' },
                      { id: 'lmg', label: 'LMGs' },
                      { id: 'melee', label: 'Knives' },
                    ] as const
                  ).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCatFilter(c.id)}
                      className={`min-h-[34px] rounded border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                        catFilter === c.id
                          ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <select
                    aria-label="Filter by rarity"
                    value={rarityFilter}
                    onChange={(e) =>
                      setRarityFilter(e.target.value as 'all' | SkinRarity)
                    }
                    className="min-h-[34px] rounded border border-white/15 bg-[#131823] px-2.5 py-1 text-[11px] font-semibold text-slate-200 focus:border-amber-400 focus:outline-none"
                  >
                    <option value="all">All Rarities</option>
                    {RARITY_ORDER.map((r) => (
                      <option key={r} value={r}>
                        {SKIN_RARITY_META[r].label}
                      </option>
                    ))}
                  </select>

                  {Object.keys(wallet.equippedByWeapon).length > 0 && (
                    <button
                      type="button"
                      onClick={handleResetAllEquipped}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded border border-white/15 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:bg-white/10 whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Clear Equipped</span>
                    </button>
                  )}
                </div>
              </div>

              {filteredInventory.length === 0 ? (
                <div className="rounded-lg border border-white/10 bg-[#0b0e14] p-8 text-center">
                  <div className="font-display text-2xl font-bold text-slate-200">
                    {wallet.inventory.length === 0
                      ? 'Your Armory Is Empty'
                      : 'No Skins Match Filter'}
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {wallet.inventory.length === 0
                      ? 'Open your starter cases in the Open Cases tab to unlock custom 3D finishes.'
                      : 'Try clearing the category or rarity filter above.'}
                  </p>
                  {wallet.inventory.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setTab('cases')}
                      className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-md bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                    >
                      <PackageOpen className="h-4 w-4" />
                      <span>Go to Open Cases</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.25fr_1fr]">
                  {/* Owned Skins List */}
                  <div className="grid max-h-[380px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                    {filteredInventory.map((item) => {
                      const rMeta = SKIN_RARITY_META[item.rarity];
                      const fin = getFinishOption(item.finishId);
                      const isEquipped =
                        wallet.equippedByWeapon[item.weaponId] === item.finishId;
                      const isSelected =
                        selectedArmoryItem?.instanceId === item.instanceId;
                      return (
                        <button
                          key={item.instanceId}
                          type="button"
                          onClick={() => setSelectedSkinId(item.instanceId)}
                          style={{
                            borderColor: isSelected
                              ? '#fbbf24'
                              : `${rMeta.color}66`,
                          }}
                          className={`flex flex-col justify-between rounded border p-2.5 text-left transition-colors ${
                            isSelected ? 'bg-[#1a2232]' : 'bg-[#121722] hover:bg-[#171e2c]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[10px]">
                            <span
                              className="truncate font-bold"
                              style={{ color: rMeta.color }}
                            >
                              {rMeta.label}
                            </span>
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-sm border border-white/25"
                              style={{ backgroundColor: fin.swatch }}
                            />
                          </div>
                          <div className="mt-1.5">
                            <div className="truncate text-xs font-bold text-white">
                              {getWeaponDisplayName(item.weaponId)}
                            </div>
                            <div className="truncate text-[11px] text-slate-300">
                              {fin.label}
                            </div>
                          </div>
                          <div className="mt-2 flex items-center justify-between text-[10px]">
                            <span className="font-mono-num text-slate-400">
                              {item.wearFloat.toFixed(2)}
                            </span>
                            {isEquipped && (
                              <span className="font-bold text-emerald-400">
                                Equipped
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Armory 3D Inspector */}
                  {selectedArmoryItem && (
                    <div className="flex flex-col justify-between rounded-lg border border-white/15 bg-[#0a0d13] p-4">
                      <div className="h-52 overflow-hidden rounded-md border border-white/10 bg-[#0e131d]">
                        <WeaponPreview3D
                          weaponId={selectedArmoryItem.weaponId}
                          finishId={selectedArmoryItem.finishId}
                          accentColor={
                            SKIN_RARITY_META[selectedArmoryItem.rarity].color
                          }
                        />
                      </div>

                      <div className="mt-3 space-y-3">
                        <div>
                          <div
                            className="text-xs font-bold"
                            style={{
                              color:
                                SKIN_RARITY_META[selectedArmoryItem.rarity]
                                  .color,
                            }}
                          >
                            {SKIN_RARITY_META[selectedArmoryItem.rarity].label} ·{' '}
                            {getWearLabel(selectedArmoryItem.wearFloat)}
                          </div>
                          <div className="font-display text-2xl font-bold text-white">
                            {getWeaponDisplayName(selectedArmoryItem.weaponId)} —{' '}
                            {getFinishOption(selectedArmoryItem.finishId).label}
                          </div>
                          <div className="font-mono-num text-xs text-slate-400">
                            Wear Float {selectedArmoryItem.wearFloat.toFixed(4)}
                          </div>
                        </div>

                        <div className="flex gap-2">
                          {wallet.equippedByWeapon[
                            selectedArmoryItem.weaponId
                          ] === selectedArmoryItem.finishId ? (
                            <button
                              type="button"
                              onClick={() =>
                                handleEquip(
                                  selectedArmoryItem.weaponId,
                                  'standard'
                                )
                              }
                              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-md border border-emerald-400/50 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap shrink-0"
                            >
                              <Check className="h-4 w-4" />
                              <span>Equipped · Unequip</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                handleEquip(
                                  selectedArmoryItem.weaponId,
                                  selectedArmoryItem.finishId
                                )
                              }
                              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-md bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0"
                            >
                              <Check className="h-4 w-4" />
                              <span>Equip Skin</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              handleSell(selectedArmoryItem.instanceId)
                            }
                            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-amber-400" />
                            <span>
                              Sell (+
                              {
                                SKIN_RARITY_META[selectedArmoryItem.rarity]
                                  .sellCredits
                              }{' '}
                              CR)
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
