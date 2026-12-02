import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MaluloEngine } from '../engine/MaluloEngine.js';
import { MaluloAI } from '../engine/MaluloAI.js';
import { SoundFX } from '../services/SoundFX.js';
import { StorageService } from '../services/StorageService.js';
import { CloudService } from '../services/CloudService.js';
import { SupabaseService, mergeProfileProgress } from '../services/SupabaseService.js';
import { CommunityService } from '../services/CommunityService.js';
import { getVariantConfig } from '../engine/VariantsCatalog.js';
import { AchievementsService } from '../services/AchievementsService.js';

const MaluloContext = createContext(null);

export function useMalulo() {
  const ctx = use(MaluloContext);
  if (!ctx) throw new Error('useMalulo doit être utilisé à l’intérieur de MaluloProvider');
  return ctx;
}

export function MaluloProvider({ children }) {
  const [settings, setSettings] = useState(() => StorageService.loadSettings());
  const [profile, setProfile] = useState(() => StorageService.loadProfile());
  const [screen, setScreen] = useState('landing');
  const [authTab, setAuthTab] = useState('register');
  const [selectedMode, setSelectedMode] = useState('solo');
  const [selectedAILevel, setSelectedAILevel] = useState(2);
  const [localPlayerCount, setLocalPlayerCount] = useState(2);
  const [localNames, setLocalNames] = useState({
    p1: 'Joueur 1',
    p2: 'Joueur 2',
    p3: 'Joueur 3',
    p4: 'Joueur 4',
    p5: 'Joueur 5',
    p6: 'Joueur 6',
  });
  const [customBoards, setCustomBoards] = useState(() => StorageService.loadCustomBoards());
  const [settingsReturnScreen, setSettingsReturnScreen] = useState('home');

  const [paused, setPaused] = useState(false);
  const [overlayMode, setOverlayMode] = useState(null); // null | 'turn' | 'disconnect'
  const [toast, setToast] = useState({ text: '', kind: 'normal', visible: false });
  const [powerUI, setPowerUI] = useState({ pct: 0, sweetMin: 0.35, sweetMax: 0.55, showSweet: false });
  const [hudTick, setHudTick] = useState(0);
  const [gameOverData, setGameOverData] = useState(null);
  const [turnSecondsLeft, setTurnSecondsLeft] = useState(12);
  const [tournament, setTournament] = useState({
    active: false,
    stageIdx: 0,
    stages: ['A', 'C', 'B'],
    totals: [0, 0],
    names: ['Vous', 'IA'],
  });
  const [activeMission, setActiveMission] = useState(null);
  const [competition, setCompetition] = useState({
    joined: false,
    stage: 0, // 0=Pré-qualifs, 1=Quarts, 2=Demi-finales, 3=Finale
    stageLabel: 'Pré-qualifications',
    nextOpponent: 'Équipe Poto-Poto',
    champion: null,
    preQuals: [],
    quarters: [],
    semis: [],
    final: { a: 'À déterminer', b: 'À déterminer', highlight: false },
  });
  const activeMissionRef = useRef(null);
  const competitionMatchActiveRef = useRef(false);

  // Online & Community state
  const [onlineReady, setOnlineReady] = useState(false);
  const [onlineUid, setOnlineUid] = useState('session-locale');
  const [community, setCommunity] = useState(() => CommunityService.getSnapshot());
  const [roomState, setRoomState] = useState({
    code: null,
    status: 'idle',
    message: '',
    error: '',
  });

  const engineRef = useRef(null);
  if (!engineRef.current) {
    engineRef.current = new MaluloEngine();
  }
  const engine = engineRef.current;

  const cloudRef = useRef(null);
  if (!cloudRef.current) {
    cloudRef.current = new CloudService();
  }
  const cloud = cloudRef.current;

  const rendererRef = useRef(null);
  const aiRef = useRef(new MaluloAI(selectedAILevel));
  const sessionTokenRef = useRef(0);
  const toastTimerRef = useRef(null);
  const onlineStartedRef = useRef(false);

  const aimRef = useRef({
    active: false,
    source: null,
    angleBoard: 0,
    power: 0,
    dir: 1,
    sweetMin: 0.35,
    sweetMax: 0.55,
  });
  const keysRef = useRef({ left: false, right: false, up: false, down: false });

  // Sync SoundFX, Wallpaper & Storage when settings change
  useEffect(() => {
    SoundFX.setEnabled(settings.sound);
    SoundFX.setSfxVolume(settings.sfxVolume ?? 0.85);
    SoundFX.setMusicVolume(settings.musicVolume ?? 0.55);
    SoundFX.setAmbienceVolume(settings.ambienceVolume ?? 0.4);
    SoundFX.setMusic(settings.music);
    SoundFX.setAmbience(settings.ambience ?? true);
    SoundFX.setHaptics(settings.haptics);
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.wallpaper = settings.wallpaper || 'mboka';
      document.documentElement.dataset.clarity = settings.wallpaperClarity || 'vivid';
    }
    StorageService.saveSettings(settings);
    if (rendererRef.current) {
      rendererRef.current.invalidateStatic();
    }
  }, [settings]);

  // Abonnement temps réel à CommunityService (Présence + Invitations)
  useEffect(() => {
    return CommunityService.subscribe((snap) => setCommunity(snap));
  }, []);

  // Mise à jour automatique du statut de présence (Disponible <-> En partie)
  useEffect(() => {
    if (!CommunityService.getSnapshot().connected) return;
    if (screen === 'game') {
      const v = getVariantConfig(settings.variant || 'classic');
      CommunityService.updatePresence(null, 'busy', v.shortName);
    } else {
      CommunityService.updatePresence(null, 'available', null);
    }
  }, [screen, settings.variant]);

  // Init Supabase cloud service + restauration automatique de session en ligne
  useEffect(() => {
    let mounted = true;
    cloud.init().then(async (ok) => {
      if (!mounted) return;
      setOnlineReady(ok);
      setOnlineUid(cloud.getUserId());
      if (ok && cloud.isAuthenticated()) {
        const remoteProf = await cloud.loadProfile();
        if (mounted) {
          setProfile((prev) => {
            const merged = mergeProfileProgress(prev, remoteProf || { pseudo: prev.pseudo });
            StorageService.saveProfile(merged);
            CommunityService.connect({ uid: cloud.getUserId(), ...merged });
            return merged;
          });
        }
      }
    });
    return () => {
      mounted = false;
      cloud.leaveRoom(false);
    };
  }, [cloud]);

  const showToast = useCallback((text, kind = 'normal') => {
    setToast({ text, kind, visible: true });
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast((t) => ({ ...t, visible: false }));
    }, 2200);
  }, []);

  // Blitz 12s turn timer
  useEffect(() => {
    if (!settings.blitzMode || screen !== 'game' || paused || overlayMode !== null) return;
    const id = window.setInterval(() => {
      if (!engine.active || engine.pebble.moving || engine.avatar.hopping) return;
      const activeP = engine.getActivePlayer();
      if (!activeP || activeP.isAI) return;
      if (engine.mode === 'online' && engine.activePlayerIdx !== cloud.localPlayerIdx) return;

      setTurnSecondsLeft((prev) => {
        if (prev <= 1) {
          SoundFX.error();
          showToast('Temps écoulé (12s) ! Tour suivant.', 'error');
          engine.advanceTurn();
          if (engine.mode === 'online') cloud.pushEngineState(engine);
          return 12;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [settings.blitzMode, screen, paused, overlayMode, engine, cloud, showToast]);

  const refreshPowerAndSweetspot = useCallback(() => {
    const ideal = engine.getIdealShotParams();
    if (!ideal || (engine.phase !== 'THROW' && engine.phase !== 'PUSH')) {
      setPowerUI((p) => ({ ...p, pct: 0, showSweet: false }));
      return;
    }
    aimRef.current.sweetMin = ideal.sweetMin;
    aimRef.current.sweetMax = ideal.sweetMax;
    setPowerUI({
      pct: Math.round(aimRef.current.power * 100),
      sweetMin: ideal.sweetMin,
      sweetMax: ideal.sweetMax,
      showSweet: true,
    });
  }, [engine]);

  const isLocalInputAllowed = useCallback(() => {
    if (!engine.active || paused || overlayMode !== null) return false;
    const p = engine.getActivePlayer();
    if (!p || p.isAI) return false;
    if (engine.mode === 'online' && engine.activePlayerIdx !== cloud.localPlayerIdx) return false;
    return true;
  }, [engine, paused, overlayMode, cloud]);

  const scheduleAITurn = useCallback(
    (token) => {
      if (!engine.active || paused || token !== sessionTokenRef.current) return;
      const p = engine.getActivePlayer();
      if (!p || !p.isAI) return;

      setTimeout(() => {
        if (!engine.active || paused || token !== sessionTokenRef.current) return;
        if (engine.pebble.moving || engine.avatar.hopping) return;
        const decision = aiRef.current.decideAction(engine);
        if (!decision) return;

        if (decision.type === 'PICKUP') {
          engine.attemptPickupStone();
        } else if (decision.type === 'HOP') {
          engine.attemptHopTo(decision.targetPosId, decision.feetCount ?? null);
        } else if (decision.type === 'MARK_X') {
          engine.markCell(decision.cellId);
        } else if (decision.type === 'SHOT') {
          aimRef.current.active = true;
          aimRef.current.source = 'ai';
          aimRef.current.angleBoard = decision.angle;
          aimRef.current.power = 0;

          const chargeMs = aiRef.current.level === 1 ? 460 : aiRef.current.level === 2 ? 340 : 250;
          const start = performance.now();
          const stepCharge = (now) => {
            if (!engine.active || paused || token !== sessionTokenRef.current) return;
            if (engine.phase !== 'THROW' && engine.phase !== 'PUSH') return;
            const t = Math.min(1, (now - start) / chargeMs);
            aimRef.current.power = decision.power * t;
            setPowerUI((prev) => ({ ...prev, pct: Math.round(aimRef.current.power * 100) }));
            if (t < 1) {
              requestAnimationFrame(stepCharge);
            } else {
              aimRef.current.active = false;
              aimRef.current.source = null;
              aimRef.current.power = 0;
              setPowerUI((prev) => ({ ...prev, pct: 0 }));
              engine.launchPebble(decision.angle, decision.power);
            }
          };
          requestAnimationFrame(stepCharge);
        }
      }, aiRef.current.getThinkDelayMs());
    },
    [engine, paused]
  );

  // Subscribe to MaluloEngine events
  useEffect(() => {
    const unsub = engine.onEvent((type, payload) => {
      const token = sessionTokenRef.current;
      const renderer = rendererRef.current;

      if (type === 'throw') {
        SoundFX.throwStone();
      } else if (type === 'kick') {
        SoundFX.kickPush();
      } else if (type === 'pebbleTrail' && renderer) {
        if (Math.random() < 0.35) {
          renderer.spawnBurst(
            engine.board,
            payload.x,
            payload.y,
            settings.environment === 'traditional' ? '#dca272' : '#e2e8f0',
            1
          );
        }
      } else if (type === 'pebbleStop') {
        SoundFX.stoneStop();
        if (renderer) {
          renderer.spawnBurst(
            engine.board,
            payload.x,
            payload.y,
            settings.environment === 'traditional' ? '#dca272' : '#e2e8f0',
            7
          );
        }
      } else if (type === 'hopStart') {
        SoundFX.hop();
      } else if (type === 'hopLand') {
        SoundFX.land();
        if (renderer) {
          renderer.spawnBurst(
            engine.board,
            payload.x,
            payload.y,
            settings.environment === 'traditional' ? '#dca272' : '#e2e8f0',
            9
          );
        }
      } else if (type === 'score') {
        SoundFX.success();
        if (renderer) {
          renderer.addFloat(engine.board, payload.x, payload.y, `+${payload.pts} ${payload.label}`);
          renderer.spawnBurst(engine.board, payload.x, payload.y, '#f4c145', 11);
        }
        setHudTick((t) => t + 1);
      } else if (type === 'stonePickup') {
        SoundFX.success();
        if (renderer) {
          renderer.spawnBurst(engine.board, payload.x, payload.y, '#f4c145', 14);
          renderer.triggerCheer(1.2);
        }
        setHudTick((t) => t + 1);
      } else if (type === 'markX') {
        SoundFX.chalk();
        if (renderer) {
          renderer.spawnBurst(engine.board, payload.x, payload.y, payload.player.color, 18);
          renderer.triggerCheer(2.0);
        }
        setHudTick((t) => t + 1);
      } else if (type === 'error') {
        SoundFX.error();
        if (renderer) {
          renderer.triggerShake(7, 0.25);
          if (payload.cellId >= 1) renderer.flashErrorCell(payload.cellId);
        }
        showToast(payload.message, 'error');
        setHudTick((t) => t + 1);
        if (!payload.fatal && engine.getActivePlayer()?.isAI) {
          scheduleAITurn(token);
        }
      } else if (type === 'turnChange') {
        setTurnSecondsLeft(12);
        setHudTick((t) => t + 1);
        if (payload.isHandover && engine.mode === 'local2p') {
          setOverlayMode('turn');
        } else if (payload.player.isAI) {
          showToast(`Tour de ${payload.player.name}...`);
        }
      } else if (type === 'phaseChange') {
        if (engine.phase === 'THROW' || engine.phase === 'PUSH') {
          aimRef.current.angleBoard = engine.getNaturalAimAngle();
          aimRef.current.power = 0;
        }
        setHudTick((t) => t + 1);
        refreshPowerAndSweetspot();

        if (engine.mode === 'online' && engine.activePlayerIdx === cloud.localPlayerIdx) {
          cloud.pushEngineState(engine);
        }

        if (payload.phase === 'TURN_OVER') {
          const delay = payload.reason === 'error' ? 1050 : 850;
          setTimeout(() => {
            if (token !== sessionTokenRef.current || !engine.active) return;
            if (engine.mode === 'online' && engine.activePlayerIdx !== cloud.localPlayerIdx) return;
            engine.advanceTurn();
            if (engine.mode === 'online') cloud.pushEngineState(engine);
          }, delay);
          return;
        }

        if (engine.getActivePlayer()?.isAI && !paused) {
          scheduleAITurn(token);
        }
      } else if (type === 'remoteSync') {
        setHudTick((t) => t + 1);
        refreshPowerAndSweetspot();
        if (!engine.active && engine.phase === 'GAME_OVER') {
          const ranked = [...engine.players].sort((a, b) => b.score - a.score || b.marks - a.marks);
          setGameOverData({
            ranked,
            winnerIds: engine.winnerIds,
            elapsedSec: Math.max(1, Math.floor((Date.now() - engine.startTimeMs) / 1000)),
          });
          setScreen('results');
        }
      } else if (type === 'gameOver') {
        SoundFX.win();
        if (engine.mode === 'online') cloud.pushEngineState(engine);

        const localIdx = engine.mode === 'online' ? cloud.localPlayerIdx : 0;
        const me = engine.players[localIdx];
        if (me) {
          const won = payload.winnerIds.includes(me.id);
          const opponent = engine.players.find((p) => p.id !== me.id);
          const historyEntry = {
            id: Date.now(),
            date: new Date().toISOString(),
            mode: engine.mode,
            boardType: engine.board.type,
            opponent: opponent ? opponent.name : 'Solo',
            score: me.score,
            marks: me.marks,
            won,
            isCompetitive: engine.players.length > 1,
            elapsedSec: payload.elapsedSec,
          };

          setProfile((prev) => {
            const gainedXp = 25 + (won ? 40 : 10) + Math.min(60, Math.floor((me.score || 0) / 5));
            const nextXp = (prev.xp || 0) + gainedXp;
            const nextLevel = 1 + Math.floor(nextXp / 120);

            // Progression Missions (30 étapes) + 1 Trophée tous les 5 niveaux
            let nextMissionStage = prev.missionStage || 1;
            let nextMissionTrophies = prev.missionTrophies || 0;
            const curMission = activeMissionRef.current;
            if (curMission && won) {
              if (curMission.stage === nextMissionStage && nextMissionStage < 30) {
                nextMissionStage = curMission.stage + 1;
              }
              const earnedTrophies = Math.floor((nextMissionStage - 1) / 5) + (curMission.stage === 30 ? 1 : 0);
              if (earnedTrophies > nextMissionTrophies) {
                nextMissionTrophies = earnedTrophies;
                setTimeout(() => {
                  showToast(`🏆 Trophée gagné ! Palier ${curMission.stage} validé !`, 'success');
                }, 500);
              }
            }
            activeMissionRef.current = null;

            const updated = {
              ...prev,
              xp: nextXp,
              level: nextLevel,
              missionStage: nextMissionStage,
              missionTrophies: nextMissionTrophies,
              gamesPlayed: prev.gamesPlayed + 1,
              wins: prev.wins + (won ? 1 : 0),
              losses: (prev.losses || 0) + (!won && engine.players.length > 1 ? 1 : 0),
              bestScore: Math.max(prev.bestScore, me.score),
              totalMarks: prev.totalMarks + me.marks,
              bestStreak: Math.max(prev.bestStreak, me.bestStreak),
              matchHistory: [historyEntry, ...(prev.matchHistory || [])].slice(0, 10),
            };
            const { unlockedNow, allUnlocked } = AchievementsService.evaluate(updated, {
              won,
              isCompetitive: engine.players.length > 1,
              mode: engine.mode,
              aiLevel: selectedAILevel,
              faults: me.errors || 0,
              blitzMode: settings.blitzMode,
            });
            const next = { ...updated, achievements: allUnlocked };
            if (unlockedNow.length > 0) {
              setTimeout(() => {
                showToast(`🏆 Trophée débloqué : ${unlockedNow[0].title} !`, 'success');
              }, 350);
            }
            StorageService.saveProfile(next);
            cloud.saveProfile(next);
            cloud.saveMatchResult({
              variant: engine.variant?.id || settings.variant || 'classic',
              boardType: engine.board.type,
              opponentName: opponent ? opponent.name : 'Solo',
              score: me.score,
              marks: me.marks,
              won,
              elapsedSec: payload.elapsedSec,
            });
            return next;
          });
        }
        if (renderer) renderer.triggerCheer(2.6);
        setTournament((prev) => {
          if (!prev.active) return prev;
          const p0 = engine.players[0]?.score || 0;
          const p1 = engine.players[1]?.score || 0;
          return {
            ...prev,
            totals: [prev.totals[0] + p0, prev.totals[1] + p1],
            names: [engine.players[0]?.name || 'Joueur 1', engine.players[1]?.name || 'Adversaire'],
          };
        });
        if (competitionMatchActiveRef.current && me) {
          const won = payload.winnerIds.includes(me.id);
          competitionMatchActiveRef.current = false;
          if (won) {
            setCompetition((prev) => {
              if (!prev.joined || prev.champion) return prev;
              const pName = me.name || 'Vous';
              if (prev.stage === 0) {
                const pq = prev.preQuals.map((m, i) => (i === 0 ? { ...m, winner: pName, highlight: false } : m));
                const q = prev.quarters.map((m, i) => (i === 0 ? { ...m, a: pName, highlight: true } : m));
                return { ...prev, stage: 1, stageLabel: 'Quarts de finale', nextOpponent: q[0].b, preQuals: pq, quarters: q };
              }
              if (prev.stage === 1) {
                const q = prev.quarters.map((m, i) => (i === 0 ? { ...m, winner: pName, highlight: false } : m));
                const s = prev.semis.map((m, i) => (i === 0 ? { ...m, a: pName, highlight: true } : m));
                return { ...prev, stage: 2, stageLabel: 'Demi-finale', nextOpponent: s[0].b, quarters: q, semis: s };
              }
              if (prev.stage === 2) {
                const s = prev.semis.map((m, i) => (i === 0 ? { ...m, winner: pName, highlight: false } : m));
                const f = { ...prev.final, a: pName, highlight: true };
                return { ...prev, stage: 3, stageLabel: 'FINALE', nextOpponent: f.b, semis: s, final: f };
              }
              return { ...prev, champion: pName, stageLabel: 'Champion !', final: { ...prev.final, highlight: false } };
            });
          }
        }
        setActiveMission(null);
        setGameOverData(payload);
        setScreen('results');
      }
    });

    return unsub;
  }, [engine, cloud, paused, settings.environment, showToast, refreshPowerAndSweetspot, scheduleAITurn]);

  // Actions
  const navigate = useCallback((nextScreen) => {
    SoundFX.click();
    setScreen(nextScreen);
  }, []);

  const updateSetting = useCallback(
    (key, value) => {
      SoundFX.click();
      setSettings((prev) => {
        const next = { ...prev, [key]: value };
        if (key === 'rotation' && screen === 'game') {
          engine.board.setRotation(value);
          if (rendererRef.current) rendererRef.current.invalidateStatic();
        }
        return next;
      });
    },
    [engine, screen]
  );

  const rotateBoard90 = useCallback(() => {
    const nextRot = (engine.board.rotationDeg + 90) % 360;
    engine.board.setRotation(nextRot);
    if (rendererRef.current) rendererRef.current.invalidateStatic();
    setSettings((prev) => ({ ...prev, rotation: nextRot }));
    setHudTick((t) => t + 1);
    showToast(`Terrain orienté à ${nextRot}°`);
  }, [engine, showToast]);

  const startLocalOrAIGame = useCallback(
    (mode = selectedMode, tournamentOverride = null, configOverrides = null) => {
      sessionTokenRef.current++;
      setPaused(false);
      setOverlayMode(null);
      setGameOverData(null);
      cloud.leaveRoom(false);

      const isTournament = mode === 'tournament' || Boolean(tournamentOverride);
      const stageIdx = tournamentOverride ? tournamentOverride.stageIdx : 0;
      const stages = ['A', 'C', 'B'];
      const effectiveBoardType = configOverrides?.boardType || (isTournament ? stages[stageIdx] : settings.boardType);
      const effectiveVariant = configOverrides?.variant || (isTournament ? 'poussePousse' : settings.variant || 'classic');
      const effectiveXRule = configOverrides?.xRule || settings.xRule;

      if (isTournament && !tournamentOverride) {
        setTournament({
          active: true,
          stageIdx: 0,
          stages,
          totals: [0, 0],
          names: [profile.pseudo || 'Vous', 'Camarade IA'],
        });
      } else if (!isTournament) {
        setTournament((prev) => (prev.active ? { ...prev, active: false, stageIdx: 0, totals: [0, 0] } : prev));
      }

      const effAiLevel = configOverrides?.aiLevel || selectedAILevel;
      aiRef.current = new MaluloAI(effAiLevel);
      let players;
      if (mode === 'solo') {
        players = [
          {
            name: profile.pseudo || 'Vous',
            color: profile.jerseyColor,
            trimColor: '#137a63',
            hairStyle: profile.hairStyle,
            outfit: profile.outfit || 'school',
            barefoot: profile.barefoot !== undefined ? profile.barefoot : true,
            supportFoot: profile.supportFoot,
            isAI: false,
          },
        ];
      } else if (mode === 'local2p') {
        const palette = ['#1d64d8', '#d95b26', '#137a63', '#c97d0e', '#9333ea', '#e04d43'];
        const hairs = [profile.hairStyle, 'puffs', 'braids', 'afro', 'puffs', 'braids'];
        const outfits = [profile.outfit || 'school', 'wax', 'school', 'sport', 'wax', 'school'];
        const count = Math.max(2, Math.min(6, localPlayerCount || 2));
        players = Array.from({ length: count }).map((_, idx) => ({
          name: (localNames[`p${idx + 1}`] || `Joueur ${idx + 1}`).trim() || `Joueur ${idx + 1}`,
          color: idx === 0 ? profile.jerseyColor || palette[0] : palette[idx % palette.length],
          trimColor: idx % 2 === 0 ? '#fde047' : '#fffbf4',
          hairStyle: hairs[idx % hairs.length],
          outfit: outfits[idx % outfits.length],
          barefoot: idx === 0 ? (profile.barefoot !== undefined ? profile.barefoot : true) : idx % 2 === 1,
          supportFoot: idx === 0 ? profile.supportFoot : idx % 2 === 0 ? 'right' : 'left',
          isAI: false,
        }));
      } else {
        const lvlLabels = { 1: 'IA Débutant', 2: 'IA Interméd.', 3: 'IA Pro', 4: 'IA Maître' };
        players = [
          {
            name: profile.pseudo || 'Vous',
            color: profile.jerseyColor,
            trimColor: '#137a63',
            hairStyle: profile.hairStyle,
            outfit: profile.outfit || 'school',
            barefoot: profile.barefoot !== undefined ? profile.barefoot : true,
            supportFoot: profile.supportFoot,
            isAI: false,
          },
          {
            name:
              configOverrides?.opponentName ||
              (isTournament ? `Camarade (${lvlLabels[Math.min(4, Math.round(effAiLevel))] || 'IA'})` : lvlLabels[Math.min(4, Math.round(effAiLevel))] || 'Agent IA'),
            color: '#137a63',
            trimColor: '#fde047',
            hairStyle: 'braids',
            outfit: 'school',
            barefoot: false,
            supportFoot: 'left',
            isAI: true,
          },
        ];
      }

      engine.reset({
        variant: effectiveVariant,
        boardType: effectiveBoardType,
        customCells: configOverrides?.customCells || null,
        mode: isTournament ? 'ai' : mode,
        aiLevel: selectedAILevel,
        xRule: effectiveXRule,
        winGoal: isTournament ? 'marks3' : settings.winGoal,
        penalties: settings.penalties,
        players,
      });
      engine.board.setRotation(settings.rotation);
      if (rendererRef.current) rendererRef.current.invalidateStatic();

      setSelectedMode(isTournament ? 'tournament' : mode);
      setScreen('game');
      setHudTick((t) => t + 1);
      refreshPowerAndSweetspot();
    },
    [selectedMode, selectedAILevel, profile, localPlayerCount, localNames, settings, engine, cloud, refreshPowerAndSweetspot]
  );

  const saveCustomBoard = useCallback((boardDef) => {
    setCustomBoards((prev) => {
      const next = [boardDef, ...prev.filter((b) => b.id !== boardDef.id)].slice(0, 12);
      StorageService.saveCustomBoards(next);
      return next;
    });
  }, []);

  const deleteCustomBoard = useCallback((id) => {
    setCustomBoards((prev) => {
      const next = prev.filter((b) => b.id !== id);
      StorageService.saveCustomBoards(next);
      return next;
    });
  }, []);

  const playCustomBoard = useCallback(
    (boardDef) => {
      startLocalOrAIGame('solo', null, {
        variant: boardDef.mechanic === 'push' ? 'poussePousse' : 'classic',
        boardType: 'CUSTOM',
        customCells: boardDef.cells,
      });
    },
    [startLocalOrAIGame]
  );

  const startMissionStage = useCallback(
    (stageCfg) => {
      activeMissionRef.current = stageCfg;
      setActiveMission(stageCfg);
      setSelectedAILevel(stageCfg.aiLevel);
      startLocalOrAIGame('ai', null, {
        variant: stageCfg.variant,
        boardType: stageCfg.boardType,
        aiLevel: stageCfg.aiLevel,
        opponentName: `Agent Mystère (Étape ${stageCfg.stage})`,
      });
    },
    [startLocalOrAIGame]
  );

  const joinCompetition = useCallback(() => {
    const meName = profile.pseudo || 'Vous';
    setCompetition({
      joined: true,
      stage: 0,
      stageLabel: 'Pré-qualifications',
      nextOpponent: 'Équipe Poto-Poto',
      champion: null,
      preQuals: [
        { a: meName, b: 'Équipe Poto-Poto', winner: null, highlight: true },
        { a: 'Bacongo Stars', b: 'Moungali Club', winner: 'Bacongo Stars', highlight: false },
        { a: 'Pointe-Noire FC', b: 'Dolisie Kids', winner: 'Pointe-Noire FC', highlight: false },
        { a: 'Oyo Lions', b: 'Talangaï Unity', winner: 'Oyo Lions', highlight: false },
      ],
      quarters: [
        { a: 'Vainqueur G1', b: 'Bacongo Stars', winner: null, highlight: false },
        { a: 'Pointe-Noire FC', b: 'Oyo Lions', winner: 'Pointe-Noire FC', highlight: false },
        { a: 'Kinshasa Flyers', b: 'Owando Boys', winner: 'Kinshasa Flyers', highlight: false },
        { a: 'Loango Team', b: 'Nkayi Club', winner: 'Loango Team', highlight: false },
      ],
      semis: [
        { a: 'Vainqueur Q1', b: 'Pointe-Noire FC', winner: null, highlight: false },
        { a: 'Kinshasa Flyers', b: 'Loango Team', winner: 'Kinshasa Flyers', highlight: false },
      ],
      final: { a: 'Vainqueur D1', b: 'Kinshasa Flyers', highlight: false },
    });
  }, [profile.pseudo]);

  const playCompetitionMatch = useCallback(() => {
    if (!competition.joined || competition.champion) return;
    competitionMatchActiveRef.current = true;
    const lvl = Math.min(5, 2 + competition.stage);
    startLocalOrAIGame('ai', null, {
      variant: settings.variant || 'classic',
      boardType: settings.boardType || 'B',
      aiLevel: lvl,
      opponentName: competition.nextOpponent,
    });
  }, [competition, settings, startLocalOrAIGame]);

  const startChallengeMatch = useCallback(
    (opponent) => {
      startLocalOrAIGame('ai', null, {
        variant: settings.variant || 'classic',
        boardType: settings.boardType || 'B',
        aiLevel: opponent.aiLevel || 3,
        opponentName: opponent.name,
      });
    },
    [settings, startLocalOrAIGame]
  );

  const nextTournamentStage = useCallback(() => {
    if (!tournament.active || tournament.stageIdx >= tournament.stages.length - 1) return;
    const nextIdx = tournament.stageIdx + 1;
    setTournament((prev) => ({ ...prev, stageIdx: nextIdx }));
    startLocalOrAIGame('tournament', { stageIdx: nextIdx });
  }, [tournament, startLocalOrAIGame]);

  const startOnlineMatchFromRoom = useCallback(
    (roomData) => {
      sessionTokenRef.current++;
      onlineStartedRef.current = true;
      setPaused(false);
      setOverlayMode(null);
      setGameOverData(null);

      engine.reset({
        boardType: roomData.boardType || 'A',
        mode: 'online',
        xRule: roomData.xRule || 'blockEnemy',
        winGoal: roomData.winGoal || 'marks3',
        penalties: roomData.penalties !== undefined ? roomData.penalties : true,
        players: [
          {
            name: roomData.hostName || 'Hôte',
            color: roomData.hostColor || '#f4c145',
            trimColor: '#2aa86b',
            hairStyle: roomData.hostHair || 'afro',
            supportFoot: roomData.hostFoot || 'right',
            isAI: false,
          },
          {
            name: roomData.guestName || 'Invité',
            color: roomData.guestColor || '#3b96f6',
            trimColor: '#ffffff',
            hairStyle: roomData.guestHair || 'puffs',
            supportFoot: roomData.guestFoot || 'left',
            isAI: false,
          },
        ],
      });
      engine.board.setRotation(settings.rotation);

      if (roomData.stateJson) {
        try {
          engine.applyRemoteState(JSON.parse(roomData.stateJson));
        } catch (_) {}
      } else if (cloud.localPlayerIdx === 0) {
        cloud.pushEngineState(engine);
      }

      setSelectedMode('online');
      setScreen('game');
      setHudTick((t) => t + 1);
      refreshPowerAndSweetspot();
    },
    [engine, cloud, settings.rotation, refreshPowerAndSweetspot]
  );

  const handleRoomUpdate = useCallback(
    (roomData, disconnected) => {
      if (roomData.status === 'waiting') {
        setRoomState({
          code: roomData.code,
          status: 'waiting',
          message: "En attente d'un second joueur...",
          error: '',
        });
        return;
      }

      if (roomData.status === 'playing' && !onlineStartedRef.current) {
        startOnlineMatchFromRoom(roomData);
        return;
      }

      if (disconnected && screen === 'game' && engine.mode === 'online' && engine.active) {
        setOverlayMode('disconnect');
        return;
      }

      if (!disconnected && overlayMode === 'disconnect' && screen === 'game' && engine.mode === 'online') {
        setOverlayMode(null);
        showToast('Connexion rétablie — partie synchronisée !', 'success');
      }

      if (roomData.stateJson && roomData.updatedBy !== cloud.getUserId()) {
        try {
          const snap = JSON.parse(roomData.stateJson);
          if (snap.actionCount > cloud.lastRemoteActionCount) {
            cloud.lastRemoteActionCount = snap.actionCount;
            engine.applyRemoteState(snap);
          }
        } catch (_) {}
      }
    },
    [cloud, engine, screen, overlayMode, showToast, startOnlineMatchFromRoom]
  );

  const createOnlineRoom = useCallback(async () => {
    try {
      onlineStartedRef.current = false;
      setRoomState({ code: null, status: 'creating', message: 'Création de la salle...', error: '' });
      const code = await cloud.createRoom(profile, settings, handleRoomUpdate, () => {
        setRoomState((r) => ({ ...r, error: 'Erreur de synchronisation réseau.' }));
      });
      setRoomState({
        code,
        status: 'waiting',
        message: "En attente d'un second joueur...",
        error: '',
      });
    } catch (err) {
      setRoomState({ code: null, status: 'idle', message: '', error: err.message });
    }
  }, [cloud, profile, settings, handleRoomUpdate]);

  const joinOnlineRoom = useCallback(
    async (rawCode) => {
      try {
        onlineStartedRef.current = false;
        setRoomState({ code: null, status: 'joining', message: 'Connexion à la salle...', error: '' });
        const code = await cloud.joinRoom(rawCode, profile, handleRoomUpdate, () => {
          setRoomState((r) => ({ ...r, error: 'Erreur de synchronisation réseau.' }));
        });
        setRoomState({ code, status: 'joined', message: 'Salle rejointe !', error: '' });
      } catch (err) {
        setRoomState({ code: null, status: 'idle', message: '', error: err.message });
      }
    },
    [cloud, profile, handleRoomUpdate]
  );

  const leaveOnlineRoom = useCallback(() => {
    cloud.leaveRoom(true);
    onlineStartedRef.current = false;
    setRoomState({ code: null, status: 'idle', message: '', error: '' });
  }, [cloud]);

  const convertOnlineToAI = useCallback(() => {
    setOverlayMode(null);
    cloud.leaveRoom(false);
    engine.mode = 'ai';
    const otherIdx = cloud.localPlayerIdx === 0 ? 1 : 0;
    if (engine.players[otherIdx]) {
      engine.players[otherIdx].isAI = true;
      engine.players[otherIdx].name += ' (IA)';
    }
    setHudTick((t) => t + 1);
    if (engine.getActivePlayer()?.isAI) {
      scheduleAITurn(sessionTokenRef.current);
    }
  }, [cloud, engine, scheduleAITurn]);

  const saveProfileData = useCallback(
    async (nextProfileFields) => {
      const merged = { ...profile, ...nextProfileFields };
      setProfile(merged);
      StorageService.saveProfile(merged);
      const ok = await cloud.saveProfile(merged);
      if (CommunityService.getSnapshot().connected) {
        CommunityService.updatePresence({ ...merged });
      }
      showToast(ok ? 'Profil synchronisé en ligne !' : 'Profil enregistré localement !', 'success');
    },
    [profile, cloud, showToast]
  );

  const enterLocalMode = useCallback(() => {
    CommunityService.disconnect();
    setProfile((prev) => {
      const next = { ...prev, accountMode: 'local', isGuest: true, onboarded: true };
      StorageService.saveProfile(next);
      return next;
    });
    setScreen('home');
  }, []);

  const completeOnlineAuth = useCallback(
    async (user, initialMeta = null) => {
      if (!user?.id) return;
      cloud.setAuthUser(user);
      setOnlineUid(user.id);
      const remoteProf = await cloud.loadProfile();
      const baseMeta = initialMeta || {
        pseudo: user.user_metadata?.pseudo || profile.pseudo || 'Joueur',
        displayName: user.user_metadata?.display_name || profile.displayName || '',
        city: user.user_metadata?.city || profile.city || 'Brazzaville',
      };
      const merged = mergeProfileProgress({ ...profile, ...baseMeta }, remoteProf || baseMeta);
      setProfile(merged);
      StorageService.saveProfile(merged);
      await cloud.saveProfile(merged);
      await CommunityService.connect({ uid: user.id, ...merged });
    },
    [cloud, profile]
  );

  const signOutOnline = useCallback(async () => {
    await CommunityService.disconnect();
    await cloud.leaveRoom(true);
    await SupabaseService.signOut();
    cloud.setAuthUser(null);
    setOnlineUid(cloud.getUserId());
    setProfile((prev) => {
      const next = { ...prev, accountMode: 'local', isGuest: true };
      StorageService.saveProfile(next);
      return next;
    });
    setScreen('landing');
    showToast('Déconnexion effectuée.', 'normal');
  }, [cloud, showToast]);

  const sendPlayerInvitation = useCallback(
    async (receiver, variantId) => {
      const v = getVariantConfig(variantId || settings.variant || 'classic');
      updateSetting('variant', v.id);
      updateSetting('boardType', v.defaultBoard);
      updateSetting('xRule', v.xRule);

      const code = await cloud.createRoom(
        profile,
        { ...settings, variant: v.id, boardType: v.defaultBoard, xRule: v.xRule },
        handleRoomUpdate,
        () => setRoomState((r) => ({ ...r, error: 'Erreur de synchronisation réseau.' }))
      );
      setRoomState({
        code,
        status: 'waiting',
        message: `Invitation envoyée à ${receiver.pseudo}…`,
        error: '',
      });
      CommunityService.sendInvitation({
        receiver,
        gameId: v.id,
        gameName: v.shortName,
        roomCode: code,
      });
      showToast(`Invitation envoyée à ${receiver.pseudo} !`, 'success');
    },
    [cloud, profile, settings, handleRoomUpdate, updateSetting, showToast]
  );

  const acceptPlayerInvitation = useCallback(
    async (inv) => {
      try {
        CommunityService.respondInvitation(inv.id, 'accepted');
        await joinOnlineRoom(inv.roomCode);
      } catch (err) {
        showToast(err.message || 'Impossible de rejoindre la salle.', 'error');
      }
    },
    [joinOnlineRoom, showToast]
  );

  const declinePlayerInvitation = useCallback(
    (invId) => {
      CommunityService.respondInvitation(invId, 'declined');
      showToast('Invitation refusée.', 'normal');
    },
    [showToast]
  );

  const ignorePlayerInvitation = useCallback((invId) => {
    CommunityService.respondInvitation(invId, 'ignored');
  }, []);

  const toggleFriend = useCallback(
    (friendUid) => {
      setProfile((prev) => {
        const list = Array.isArray(prev.friends) ? prev.friends : [];
        const exists = list.includes(friendUid);
        const nextFriends = exists ? list.filter((id) => id !== friendUid) : [...list, friendUid];
        const next = { ...prev, friends: nextFriends };
        StorageService.saveProfile(next);
        return next;
      });
    },
    []
  );

  const updatePrivacy = useCallback(
    async (key, val) => {
      const nextPrivacy = { ...(profile.privacy || {}), [key]: val };
      if (key === 'notifications' && val) {
        await CommunityService.requestNotificationPermission();
      }
      await saveProfileData({ privacy: nextPrivacy });
    },
    [profile.privacy, saveProfileData]
  );

  const startCharge = useCallback(
    (source) => {
      if (!isLocalInputAllowed()) return;
      if (engine.phase !== 'THROW' && engine.phase !== 'PUSH') return;
      if (engine.pebble.moving || engine.avatar.hopping) return;

      aimRef.current.active = true;
      aimRef.current.source = source;
      aimRef.current.power = 0.06;
      aimRef.current.dir = 1;
      setPowerUI((p) => ({ ...p, pct: 6 }));
    },
    [engine, isLocalInputAllowed]
  );

  const releaseCharge = useCallback(() => {
    if (!aimRef.current.active || aimRef.current.source === 'ai') return;
    const { angleBoard, power } = aimRef.current;
    aimRef.current.active = false;
    aimRef.current.source = null;
    aimRef.current.power = 0;
    setPowerUI((p) => ({ ...p, pct: 0 }));
    engine.launchPebble(angleBoard, power);
  }, [engine]);

  const triggerHopNext = useCallback(
    (feetCount = null) => {
      if (!isLocalInputAllowed() || engine.phase !== 'HOP') return;
      const info = engine.getExpectedNextHopInfo(engine.getActivePlayer());
      engine.attemptHopTo(info.posId, feetCount);
    },
    [engine, isLocalInputAllowed]
  );

  const triggerPickupStone = useCallback(() => {
    if (!isLocalInputAllowed() || engine.phase !== 'PICKUP') return;
    engine.attemptPickupStone();
  }, [engine, isLocalInputAllowed]);

  const value = useMemo(
    () => ({
      state: {
        screen,
        authTab,
        settings,
        profile,
        selectedMode,
        selectedAILevel,
        localPlayerCount,
        localNames,
        customBoards,
        settingsReturnScreen,
        paused,
        overlayMode,
        toast,
        powerUI,
        hudTick,
        gameOverData,
        turnSecondsLeft,
        tournament,
        activeMission,
        competition,
        onlineReady,
        onlineUid,
        community,
        roomState,
      },
      actions: {
        navigate,
        setScreen,
        setAuthTab,
        updateSetting,
        setProfile,
        saveProfileData,
        enterLocalMode,
        completeOnlineAuth,
        signOutOnline,
        sendPlayerInvitation,
        acceptPlayerInvitation,
        declinePlayerInvitation,
        ignorePlayerInvitation,
        toggleFriend,
        updatePrivacy,
        setSelectedMode,
        setSelectedAILevel,
        setLocalPlayerCount,
        setLocalNames,
        saveCustomBoard,
        deleteCustomBoard,
        playCustomBoard,
        startMissionStage,
        joinCompetition,
        playCompetitionMatch,
        startChallengeMatch,
        setSettingsReturnScreen,
        setPaused,
        setOverlayMode,
        showToast,
        rotateBoard90,
        startLocalOrAIGame,
        nextTournamentStage,
        createOnlineRoom,
        joinOnlineRoom,
        leaveOnlineRoom,
        convertOnlineToAI,
        startCharge,
        releaseCharge,
        triggerHopNext,
        triggerPickupStone,
        isLocalInputAllowed,
        refreshPowerAndSweetspot,
      },
      meta: {
        engine,
        cloud,
        rendererRef,
        aimRef,
        keysRef,
      },
    }),
    [
      screen,
      authTab,
      settings,
      profile,
      selectedMode,
      selectedAILevel,
      localPlayerCount,
      localNames,
      customBoards,
      settingsReturnScreen,
      paused,
      overlayMode,
      toast,
      powerUI,
      hudTick,
      gameOverData,
      turnSecondsLeft,
      tournament,
      activeMission,
      competition,
      onlineReady,
      onlineUid,
      community,
      roomState,
      navigate,
      updateSetting,
      saveProfileData,
      enterLocalMode,
      completeOnlineAuth,
      signOutOnline,
      sendPlayerInvitation,
      acceptPlayerInvitation,
      declinePlayerInvitation,
      ignorePlayerInvitation,
      toggleFriend,
      updatePrivacy,
      rotateBoard90,
      startLocalOrAIGame,
      nextTournamentStage,
      saveCustomBoard,
      deleteCustomBoard,
      playCustomBoard,
      startMissionStage,
      joinCompetition,
      playCompetitionMatch,
      startChallengeMatch,
      createOnlineRoom,
      joinOnlineRoom,
      leaveOnlineRoom,
      convertOnlineToAI,
      startCharge,
      releaseCharge,
      triggerHopNext,
      triggerPickupStone,
      isLocalInputAllowed,
      refreshPowerAndSweetspot,
      engine,
      cloud,
    ]
  );

  return <MaluloContext.Provider value={value}>{children}</MaluloContext.Provider>;
}
