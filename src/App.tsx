import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { BotCommandMenu } from './components/BotCommandMenu';
import { BuyMenu } from './components/BuyMenu';
import { GameHud } from './components/GameHud';
import { MatchOverlays } from './components/MatchOverlays';
import { Minimap } from './components/Minimap';
import { RankedModal } from './components/RankedModal';
import { TitleMenu } from './components/TitleMenu';
import { TouchControls } from './components/TouchControls';
import { soundEngine } from './game/audio';
import { DailyMatchUpdate, recordMatchForDaily } from './game/daily';
import { GameEngine } from './game/engine';
import { auth } from './game/firebase';
import {
  RankedProfileDoc,
  SeasonDoc,
  ensureInitialProfile,
  recordRankedMatchResult,
  subscribeSeasons,
} from './game/ranked';
import { loadVisualSettings, saveVisualSettings } from './game/settings';
import {
  MatchRewardGrant,
  awardMatchCaseRewards,
  loadTeamCustomizations,
  sanitizeCallsign,
} from './game/skins';
import {
  BotCommand,
  ControlMode,
  EquippedSlot,
  HudSnapshot,
  MapId,
  MatchCompletionSummary,
  MatchConfig,
  Team,
  UtilityId,
  VisualSettings,
  WeaponId,
} from './game/types';

export default function App() {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const lastConfigRef = useRef<MatchConfig>({
    playerTeam: 'CT',
    difficulty: 'tactical',
    mapId: 'dust_yard',
    targetWins: 13,
    teamSize: 4,
    playerSkins: loadTeamCustomizations(),
  });

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [buyMenuOpen, setBuyMenuOpen] = useState(false);
  const [commandMenuOpen, setCommandMenuOpen] = useState(false);
  const [radarOpen, setRadarOpen] = useState(false);
  const [showScoreboard, setShowScoreboard] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [controlMode, setControlMode] = useState<ControlMode>('auto');
  const [visualSettings, setVisualSettings] = useState<VisualSettings>(() =>
    loadVisualSettings()
  );
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);

  // Firebase Auth & Ranked Seasons State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [seasons, setSeasons] = useState<SeasonDoc[]>([]);
  const [myProfile, setMyProfile] = useState<RankedProfileDoc | null>(null);
  const [rankedOpen, setRankedOpen] = useState(false);
  const [lastRankedResult, setLastRankedResult] = useState<{
    mmrDelta: number;
    newMmr: number;
    tier: string;
    seasonName: string;
  } | null>(null);
  const [lastMatchReward, setLastMatchReward] =
    useState<MatchRewardGrant | null>(null);
  const [lastDailyUpdate, setLastDailyUpdate] =
    useState<DailyMatchUpdate | null>(null);

  const activeSeason = useMemo(
    () => seasons.find((s) => s.status === 'active') ?? null,
    [seasons]
  );

  const userRef = useRef<User | null>(null);
  userRef.current = user;
  const activeSeasonRef = useRef<SeasonDoc | null>(null);
  activeSeasonRef.current = activeSeason;

  const buyMenuOpenRef = useRef(false);
  buyMenuOpenRef.current = buyMenuOpen;
  const commandMenuOpenRef = useRef(false);
  commandMenuOpenRef.current = commandMenuOpen;
  const radarOpenRef = useRef(false);
  radarOpenRef.current = radarOpen;
  const hasSiteCRef = useRef(false);
  hasSiteCRef.current = Boolean(hud?.hasSiteC);
  const hudRef = useRef<HudSnapshot | null>(null);
  hudRef.current = hud;
  const isFirstPerson =
    (visualSettings.cameraView ?? 'first_person') === 'first_person';
  const isFirstPersonRef = useRef(isFirstPerson);
  isFirstPersonRef.current = isFirstPerson;
  const fpsDragRef = useRef(false);
  const lastDragPosRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const hasTouch =
      'ontouchstart' in window || navigator.maxTouchPoints > 0;
    setIsTouchDevice(hasTouch);
  }, []);

  useEffect(() => {
    const onPointerLockChange = () => {
      setPointerLocked(document.pointerLockElement === viewportRef.current);
    };
    document.addEventListener('pointerlockchange', onPointerLockChange);
    return () => {
      document.removeEventListener('pointerlockchange', onPointerLockChange);
    };
  }, []);

  // Initialize isolated 60fps GameEngine once
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const engine = new GameEngine(viewport, (snapshot) => {
      setHud(snapshot);
    });
    engine.setVisualSettings(loadVisualSettings());
    engineRef.current = engine;

    const handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      engine.resize(window.innerWidth, window.innerHeight, dpr);
    };
    handleResize();
    engine.start();

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Firebase Auth State
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setSeasons([]);
        setMyProfile(null);
      }
    });
    return () => {
      unsubAuth();
    };
  }, []);

  // Competitive Seasons Subscription (only after auth is verified)
  useEffect(() => {
    if (!authReady || !user) {
      setSeasons([]);
      return;
    }
    const unsubSeasons = subscribeSeasons(
      (list) => setSeasons(list),
      (err) => console.error('Seasons listener error:', err)
    );
    return () => {
      unsubSeasons();
    };
  }, [authReady, user]);

  // Load or initialize player's active seasonal Ranked Profile
  useEffect(() => {
    if (!authReady || !user || !activeSeason) {
      if (!user || !activeSeason) setMyProfile(null);
      return;
    }
    let active = true;
    const skins = loadTeamCustomizations();
    const displayName =
      sanitizeCallsign(skins.CT.callsign) || user.displayName || 'Operator';
    ensureInitialProfile({ user, season: activeSeason, displayName })
      .then((profile) => {
        if (active) setMyProfile(profile);
      })
      .catch((err) => {
        console.error('Failed to load ranked profile:', err);
      });
    return () => {
      active = false;
    };
  }, [authReady, user, activeSeason]);

  // Desktop keyboard & mouse bindings + window blur safety
  useEffect(() => {
    const heldKeys = new Set<string>();

    const syncMovement = () => {
      const eng = engineRef.current;
      if (!eng) return;
      const fps = isFirstPersonRef.current;
      let mx = 0;
      let my = 0;
      if (heldKeys.has('KeyW') || (!fps && heldKeys.has('ArrowUp'))) my -= 1;
      if (heldKeys.has('KeyS') || (!fps && heldKeys.has('ArrowDown'))) my += 1;
      if (heldKeys.has('KeyA') || (!fps && heldKeys.has('ArrowLeft'))) mx -= 1;
      if (heldKeys.has('KeyD') || (!fps && heldKeys.has('ArrowRight'))) mx += 1;
      const walk = heldKeys.has('ShiftLeft') || heldKeys.has('ShiftRight');
      eng.setMovementInput(mx, my, walk);

      if (fps) {
        const yawDir =
          (heldKeys.has('ArrowRight') ? 1 : 0) - (heldKeys.has('ArrowLeft') ? 1 : 0);
        const pitchDir =
          (heldKeys.has('ArrowUp') ? 1 : 0) - (heldKeys.has('ArrowDown') ? 1 : 0);
        eng.setLookRates(yawDir * 2.45, pitchDir * 1.65);
      } else {
        eng.setLookRates(0, 0);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (!eng) return;
      const screen = eng.getScreen();

      if (screen === 'TITLE') return;

      if (e.code === 'Escape') {
        e.preventDefault();
        if (radarOpenRef.current) {
          setRadarOpen(false);
          return;
        }
        if (commandMenuOpenRef.current) {
          setCommandMenuOpen(false);
          return;
        }
        if (buyMenuOpenRef.current) {
          setBuyMenuOpen(false);
          return;
        }
        if (screen === 'PLAYING') {
          eng.setPaused(true);
        } else if (screen === 'PAUSED') {
          eng.setPaused(false);
        }
        return;
      }

      if (screen !== 'PLAYING') return;

      if (e.code === 'KeyB') {
        e.preventDefault();
        setCommandMenuOpen(false);
        setRadarOpen(false);
        setBuyMenuOpen((prev) => !prev);
        return;
      }

      if (e.code === 'KeyM') {
        e.preventDefault();
        setBuyMenuOpen(false);
        setCommandMenuOpen(false);
        setRadarOpen((prev) => !prev);
        return;
      }

      if (e.code === 'KeyZ' || e.code === 'KeyC') {
        e.preventDefault();
        if (hudRef.current?.gameMode === 'ffa') return;
        setBuyMenuOpen(false);
        setRadarOpen(false);
        setCommandMenuOpen((prev) => !prev);
        return;
      }

      if (e.code === 'Tab') {
        e.preventDefault();
        setShowScoreboard(true);
        return;
      }

      if (commandMenuOpenRef.current) {
        const orderByKey: Record<string, BotCommand> = hasSiteCRef.current
          ? {
              Digit1: 'rush',
              Digit2: 'defend_a',
              Digit3: 'defend_b',
              Digit4: 'defend_c',
              Digit5: 'help',
              Digit6: 'default',
            }
          : {
              Digit1: 'rush',
              Digit2: 'defend_a',
              Digit3: 'defend_b',
              Digit4: 'help',
              Digit5: 'default',
            };
        const chosenOrder = orderByKey[e.code];
        if (chosenOrder) {
          e.preventDefault();
          eng.setTeamCommand(chosenOrder);
          setCommandMenuOpen(false);
          return;
        }
      }

      if (buyMenuOpenRef.current) return;

      const currentHud = hudRef.current;
      if (currentHud && !currentHud.player.alive) {
        if (currentHud.gameMode !== 'defusal') {
          return;
        }
        if (
          currentHud.canTakeControl &&
          (e.code === 'KeyE' || e.code === 'Space')
        ) {
          e.preventDefault();
          eng.takeControlOfSpectatedBot();
          return;
        }
        if (
          e.code === 'KeyA' ||
          e.code === 'ArrowLeft' ||
          e.code === 'KeyQ' ||
          e.code === 'BracketLeft'
        ) {
          e.preventDefault();
          eng.cycleSpectateTarget(-1);
          return;
        }
        if (
          e.code === 'KeyD' ||
          e.code === 'ArrowRight' ||
          e.code === 'BracketRight'
        ) {
          e.preventDefault();
          eng.cycleSpectateTarget(1);
          return;
        }
      }

      heldKeys.add(e.code);
      syncMovement();

      if (e.code === 'KeyR') {
        eng.triggerReload();
      } else if (e.code === 'KeyV') {
        setVisualSettings((prev) => {
          const order = ['first_person', 'tactical', 'action'] as const;
          const curIdx = order.indexOf(prev.cameraView ?? 'first_person');
          const nextView = order[(curIdx + 1) % order.length];
          const next: VisualSettings = {
            ...prev,
            cameraView: nextView,
          };
          isFirstPersonRef.current = nextView === 'first_person';
          syncMovement();
          saveVisualSettings(next);
          eng.setVisualSettings(next);
          return next;
        });
      } else if (e.code === 'Space') {
        e.preventDefault();
        eng.setJumpHeld(true);
      } else if (e.code === 'KeyE') {
        eng.setUseHeld(true, !e.repeat);
      } else if (e.code === 'KeyF' || e.code === 'KeyI') {
        if (!e.repeat) eng.triggerInspect();
      } else if (e.code === 'KeyG' || e.code === 'Digit4') {
        eng.triggerThrowUtility();
      } else if (e.code === 'Digit1') {
        eng.selectSlot('primary');
      } else if (e.code === 'Digit2') {
        eng.selectSlot('pistol');
      } else if (e.code === 'Digit3') {
        eng.selectSlot('melee');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeys.delete(e.code);
      syncMovement();

      if (e.code === 'Tab') {
        setShowScoreboard(false);
      }
      if (e.code === 'Space') {
        engineRef.current?.setJumpHeld(false);
      }
      if (e.code === 'KeyE') {
        engineRef.current?.setUseHeld(false);
      }
    };

    const onBlur = () => {
      heldKeys.clear();
      fpsDragRef.current = false;
      setShowScoreboard(false);
      engineRef.current?.clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    const next = !soundEngine.isMuted();
    soundEngine.setMuted(next);
    setMuted(next);
  }, []);

  const handleChangeVisualSettings = useCallback((next: VisualSettings) => {
    setVisualSettings(next);
    saveVisualSettings(next);
    engineRef.current?.setVisualSettings(next);
  }, []);

  const recordCompletedRankedMatch = useCallback(
    (summary: MatchCompletionSummary, team: Team) => {
      if (summary.mode !== 'ranked') return;
      const currentUser = userRef.current;
      const season = activeSeasonRef.current;
      if (!currentUser || !season) return;
      const skins = loadTeamCustomizations();
      const handle =
        sanitizeCallsign(skins[team]?.callsign ?? '') ||
        currentUser.displayName ||
        'Operator';

      recordRankedMatchResult({
        user: currentUser,
        season,
        displayName: handle,
        mapId: summary.mapId,
        team,
        won: summary.won,
        ctScore: summary.ctScore,
        tScore: summary.tScore,
        kills: summary.kills,
        deaths: summary.deaths,
      })
        .then((res) => {
          setLastRankedResult({
            mmrDelta: res.mmrDelta,
            newMmr: res.newMmr,
            tier: res.tier,
            seasonName: season.name,
          });
          setMyProfile((prev) =>
            prev
              ? {
                  ...prev,
                  mmr: res.newMmr,
                  peakMmr: Math.max(prev.peakMmr, res.newMmr),
                  tier: res.tier,
                  wins: prev.wins + (summary.won ? 1 : 0),
                  losses: prev.losses + (summary.won ? 0 : 1),
                  kills: prev.kills + summary.kills,
                  deaths: prev.deaths + summary.deaths,
                  matchesPlayed: prev.matchesPlayed + 1,
                }
              : prev
          );
        })
        .catch((err) => {
          console.error('Failed to record ranked result:', err);
        });
    },
    []
  );

  const grantPostMatchRewards = useCallback((summary: MatchCompletionSummary) => {
    const reward = awardMatchCaseRewards({
      won: summary.won,
      kills: summary.kills,
      isRanked: summary.mode === 'ranked',
    });
    const dailyUpdate = recordMatchForDaily(summary);
    setLastMatchReward(reward);
    setLastDailyUpdate(dailyUpdate);
  }, []);

  const handleStartBotMatch = useCallback(
    (config: MatchConfig) => {
      const freshSkins = loadTeamCustomizations();
      const baseSkins = config.playerSkins ?? freshSkins;
      const mergedSkins = {
        CT: { ...baseSkins.CT, weaponFinishes: freshSkins.CT.weaponFinishes },
        T: { ...baseSkins.T, weaponFinishes: freshSkins.T.weaponFinishes },
      };
      const resolvedConfig: MatchConfig = {
        ...config,
        mode: 'bot',
        playerSkins: mergedSkins,
        onMatchComplete: (summary) => grantPostMatchRewards(summary),
      };
      lastConfigRef.current = resolvedConfig;
      setBuyMenuOpen(false);
      setCommandMenuOpen(false);
      setRadarOpen(false);
      setShowScoreboard(false);
      setLastRankedResult(null);
      setLastMatchReward(null);
      setLastDailyUpdate(null);
      engineRef.current?.startBotMatch(resolvedConfig);
    },
    [grantPostMatchRewards]
  );

  const handleStartRankedMatch = useCallback(
    (params: { playerTeam: Team; mapId: MapId; targetWins: number }) => {
      const season = activeSeasonRef.current;
      if (!userRef.current || !season) return;
      const resolvedConfig: MatchConfig = {
        playerTeam: params.playerTeam,
        difficulty: 'elite',
        mapId: params.mapId,
        targetWins: params.targetWins,
        teamSize: 4,
        mode: 'ranked',
        seasonName: season.name,
        playerSkins: loadTeamCustomizations(),
        onMatchComplete: (summary) => {
          grantPostMatchRewards(summary);
          recordCompletedRankedMatch(summary, summary.playerTeam);
        },
      };
      lastConfigRef.current = resolvedConfig;
      setRankedOpen(false);
      setBuyMenuOpen(false);
      setCommandMenuOpen(false);
      setRadarOpen(false);
      setShowScoreboard(false);
      setLastRankedResult(null);
      setLastMatchReward(null);
      setLastDailyUpdate(null);
      engineRef.current?.startBotMatch(resolvedConfig);
    },
    [grantPostMatchRewards, recordCompletedRankedMatch]
  );

  const handleRestartMatch = useCallback(() => {
    setBuyMenuOpen(false);
    setCommandMenuOpen(false);
    setRadarOpen(false);
    setShowScoreboard(false);
    setLastRankedResult(null);
    setLastMatchReward(null);
    setLastDailyUpdate(null);
    const prev = lastConfigRef.current;
    const isRanked = prev.mode === 'ranked';
    engineRef.current?.startBotMatch({
      ...prev,
      seasonName: isRanked ? activeSeasonRef.current?.name ?? prev.seasonName : undefined,
      onMatchComplete: isRanked
        ? (summary) => {
            grantPostMatchRewards(summary);
            recordCompletedRankedMatch(summary, summary.playerTeam);
          }
        : (summary) => grantPostMatchRewards(summary),
      playerSkins: loadTeamCustomizations(),
    });
  }, [grantPostMatchRewards, recordCompletedRankedMatch]);

  const handleMainMenu = useCallback(() => {
    setBuyMenuOpen(false);
    setCommandMenuOpen(false);
    setRadarOpen(false);
    setShowScoreboard(false);
    setLastRankedResult(null);
    setLastMatchReward(null);
    setLastDailyUpdate(null);
    engineRef.current?.returnToTitle();
  }, []);

  const handleBuyWeapon = useCallback((id: WeaponId) => {
    engineRef.current?.buyWeapon(id);
  }, []);

  const handleBuyGear = useCallback(
    (kind: 'kevlar' | 'kevlar_helmet' | 'defuse_kit' | UtilityId) => {
      engineRef.current?.buyGear(kind);
    },
    []
  );

  const handleSelectBotCommand = useCallback((cmd: BotCommand) => {
    engineRef.current?.setTeamCommand(cmd);
  }, []);

  const handleCycleSpectate = useCallback((dir: 1 | -1) => {
    engineRef.current?.cycleSpectateTarget(dir);
  }, []);

  const handleTakeControl = useCallback(() => {
    engineRef.current?.takeControlOfSpectatedBot();
  }, []);

  const showTouchControls =
    hud?.screen === 'PLAYING' &&
    hud.player.alive &&
    !buyMenuOpen &&
    !commandMenuOpen &&
    !radarOpen &&
    (controlMode === 'touch' || (controlMode === 'auto' && isTouchDevice));

  const isDesktopPlaying =
    hud?.screen === 'PLAYING' &&
    hud.player.alive &&
    !buyMenuOpen &&
    !commandMenuOpen &&
    !radarOpen &&
    !showTouchControls;

  // Release pointer lock cleanly whenever a menu/pause opens or camera exits FPS
  useEffect(() => {
    const shouldAllowLock = isDesktopPlaying && isFirstPerson;
    if (!shouldAllowLock && document.pointerLockElement === viewportRef.current) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore exitPointerLock errors
      }
    }
    if (!shouldAllowLock) {
      fpsDragRef.current = false;
    }
  }, [isDesktopPlaying, isFirstPerson]);

  return (
    <div
      className={`game-surface relative h-screen w-screen overflow-hidden bg-[#111318] ${
        isDesktopPlaying ? 'cursor-crosshair' : 'cursor-default'
      }`}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Isolated Full-Viewport 3D WebGL + Screen Overlay Mount */}
      <div
        ref={viewportRef}
        className="relative h-full w-full"
        onMouseMove={(e) => {
          if (showTouchControls) return;
          if (isFirstPerson) {
            if (!isDesktopPlaying) return;
            if (document.pointerLockElement === viewportRef.current) {
              engineRef.current?.applyLookDelta(e.movementX, e.movementY);
            } else if (fpsDragRef.current) {
              const dx = e.clientX - lastDragPosRef.current.x;
              const dy = e.clientY - lastDragPosRef.current.y;
              lastDragPosRef.current = { x: e.clientX, y: e.clientY };
              engineRef.current?.applyLookDelta(dx * 1.45, dy * 1.45);
            }
            return;
          }
          engineRef.current?.setMouseScreen(e.clientX, e.clientY);
        }}
        onMouseDown={(e) => {
          soundEngine.unlock();
          if (showTouchControls) return;
          if (hud?.screen !== 'PLAYING' || buyMenuOpen || commandMenuOpen || radarOpen) return;
          if (!hud.player.alive) {
            if (hud.gameMode === 'defusal') {
              if (e.button === 0) {
                engineRef.current?.cycleSpectateTarget(1);
              } else if (e.button === 2) {
                engineRef.current?.cycleSpectateTarget(-1);
              }
            }
            return;
          }

          if (isFirstPerson) {
            const locked = document.pointerLockElement === viewportRef.current;
            if (!locked) {
              fpsDragRef.current = true;
              lastDragPosRef.current = { x: e.clientX, y: e.clientY };
              try {
                const req = viewportRef.current?.requestPointerLock?.() as unknown;
                if (req && typeof (req as Promise<void>).catch === 'function') {
                  (req as Promise<void>).catch(() => {});
                }
              } catch {
                // fallback to drag look
              }
            }
            if (e.button === 0) {
              engineRef.current?.setFiring(true, true);
            } else if (e.button === 2) {
              engineRef.current?.triggerScope();
            }
            return;
          }

          if (e.button === 0) {
            engineRef.current?.setMouseScreen(e.clientX, e.clientY);
            engineRef.current?.setFiring(true, true);
          } else if (e.button === 2) {
            engineRef.current?.triggerScope();
          }
        }}
        onMouseUp={(e) => {
          fpsDragRef.current = false;
          if (e.button === 0) {
            engineRef.current?.setFiring(false);
          }
        }}
      />

      {/* First-Person Mouse Lock Prompt */}
      {isDesktopPlaying && isFirstPerson && !pointerLocked && (
        <div className="pointer-events-none fixed inset-x-0 top-14 z-15 flex justify-center px-3">
          <div className="rounded border border-white/15 bg-[#0e121a]/85 px-3 py-1 text-[11px] font-medium text-slate-200">
            Click arena to lock mouse aim · ESC to unlock · Arrows turn · V switches camera
          </div>
        </div>
      )}

      {/* Title Screen & Mode Selector */}
      {(!hud || hud.screen === 'TITLE') && (
        <TitleMenu
          onStartBotMatch={handleStartBotMatch}
          onOpenRanked={() => setRankedOpen(true)}
          rankedOpen={rankedOpen}
          rankedLabel={
            !user
              ? 'Sign in with Google to earn seasonal MMR & climb standings'
              : activeSeason
              ? `${activeSeason.name} · 4v4 Elite Bots · Seasonal Leaderboard`
              : 'No active competitive season yet · Owner can launch seasons'
          }
          muted={muted}
          onToggleMute={handleToggleMute}
          controlMode={controlMode}
          onChangeControlMode={setControlMode}
          visualSettings={visualSettings}
          onChangeVisualSettings={handleChangeVisualSettings}
        />
      )}

      {/* Ranked Seasons, Leaderboard & Owner Season Control */}
      {(!hud || hud.screen === 'TITLE') && rankedOpen && (
        <RankedModal
          user={user}
          authReady={authReady}
          seasons={seasons}
          activeSeason={activeSeason}
          myProfile={myProfile}
          onStartRankedMatch={handleStartRankedMatch}
          onClose={() => setRankedOpen(false)}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud && hud.screen === 'PLAYING' && (
        <GameHud
          hud={hud}
          muted={muted}
          radarOpen={radarOpen}
          onToggleMute={handleToggleMute}
          onOpenPause={() => engineRef.current?.setPaused(true)}
          onOpenBuyMenu={() => {
            setCommandMenuOpen(false);
            setRadarOpen(false);
            setBuyMenuOpen(true);
          }}
          onOpenCommandMenu={() => {
            setBuyMenuOpen(false);
            setRadarOpen(false);
            setCommandMenuOpen((prev) => !prev);
          }}
          onToggleRadar={() => {
            setBuyMenuOpen(false);
            setCommandMenuOpen(false);
            setRadarOpen((prev) => !prev);
          }}
          onCycleSpectate={handleCycleSpectate}
          onTakeControl={handleTakeControl}
        />
      )}

      {/* Mobile Touch Controls */}
      {hud && showTouchControls && (
        <TouchControls
          hud={hud}
          isFirstPerson={isFirstPerson}
          onMove={(mx, my, walk) =>
            engineRef.current?.setMovementInput(mx, my, walk)
          }
          onAim={(ang) => engineRef.current?.setAimAngleOverride(ang)}
          onLookRate={(yawRate, pitchRate) =>
            engineRef.current?.setLookRates(yawRate, pitchRate)
          }
          onFire={(firing, edge) => {
            soundEngine.unlock();
            engineRef.current?.setFiring(firing, edge);
          }}
          onReload={() => engineRef.current?.triggerReload()}
          onUseHold={(held) => engineRef.current?.setUseHeld(held, held)}
          onJumpHold={(held) => engineRef.current?.setJumpHeld(held)}
          onScope={() => engineRef.current?.triggerScope()}
          onCycleWeapon={(slot: EquippedSlot) =>
            engineRef.current?.selectSlot(slot)
          }
          onThrowUtility={() => engineRef.current?.triggerThrowUtility()}
        />
      )}

      {/* Tactical Radar Overlay (Press M) */}
      {hud && hud.screen === 'PLAYING' && radarOpen && (
        <Minimap
          minimap={hud.minimap}
          gameMode={hud.gameMode}
          onClose={() => setRadarOpen(false)}
        />
      )}

      {/* Tactical Buy Menu */}
      {hud && hud.screen === 'PLAYING' && buyMenuOpen && (
        <BuyMenu
          hud={hud}
          onBuyWeapon={handleBuyWeapon}
          onBuyGear={handleBuyGear}
          onClose={() => setBuyMenuOpen(false)}
        />
      )}

      {/* Tactical Bot Orders Menu */}
      {hud &&
        hud.screen === 'PLAYING' &&
        hud.gameMode !== 'ffa' &&
        commandMenuOpen && (
          <BotCommandMenu
            activeCommand={hud.teamCommand}
            playerTeam={hud.player.team}
            hasSiteC={hud.hasSiteC}
            onSelectCommand={handleSelectBotCommand}
            onClose={() => setCommandMenuOpen(false)}
          />
        )}

      {/* Pause, Scoreboard, Round Banner, Match Over */}
      {hud && (
        <MatchOverlays
          hud={hud}
          showScoreboard={showScoreboard}
          controlMode={controlMode}
          onChangeControlMode={setControlMode}
          visualSettings={visualSettings}
          onChangeVisualSettings={handleChangeVisualSettings}
          lastRankedResult={lastRankedResult}
          lastMatchReward={lastMatchReward}
          lastDailyUpdate={lastDailyUpdate}
          onResume={() => engineRef.current?.setPaused(false)}
          onRestartMatch={handleRestartMatch}
          onMainMenu={handleMainMenu}
        />
      )}
    </div>
  );
}
