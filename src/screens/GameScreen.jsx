import { useEffect, useRef } from 'react';
import { useMalulo } from '../context/MaluloContext.jsx';
import { BoardRenderer } from '../renderers/BoardRenderer.js';
import { Screen } from '../components/ui/Primitives.jsx';

const LINGALA_NUMS = {
  1: 'Moko',
  2: 'Mibale',
  3: 'Misato',
  4: 'Minei',
  5: 'Mitano',
  6: 'Motoba',
  7: 'Sambo',
  8: 'Mwambe',
};

function getEducationalHint(cellId) {
  if (!cellId || cellId < 1 || cellId > 8) return '';
  const word = LINGALA_NUMS[cellId] || '';
  const a = Math.max(1, Math.floor(cellId / 2));
  const b = cellId - a;
  const math = b > 0 ? `${a}+${b}=${cellId}` : `0+${cellId}=${cellId}`;
  return ` • 🎓 ${math} (${word})`;
}

export function GameScreen() {
  const { state, actions, meta } = useMalulo();
  const { settings, paused, overlayMode, toast, powerUI } = state;
  const { engine, cloud, rendererRef, aimRef, keysRef } = meta;

  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const pointerDownRef = useRef(false);
  const slowMoRef = useRef({ timer: 0, triggered: false });
  const settingsRef = useRef(settings);
  const pausedRef = useRef(paused);
  const overlayModeRef = useRef(overlayMode);
  const actionsRef = useRef(actions);

  settingsRef.current = settings;
  pausedRef.current = paused;
  overlayModeRef.current = overlayMode;
  actionsRef.current = actions;

  // Mount BoardRenderer / ThreeBoardRenderer (lazy) + ResizeObserver + 60fps loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return undefined;

    let cancelled = false;
    let renderer = null;
    let ro = null;
    let rafId = 0;

    const onResize = () => {
      if (renderer) renderer.resize(engine.board);
    };

    const startLoop = (activeRenderer) => {
      if (cancelled) {
        if (typeof activeRenderer.dispose === 'function') activeRenderer.dispose();
        return;
      }
      renderer = activeRenderer;
      rendererRef.current = renderer;
      renderer.resize(engine.board);
      window.addEventListener('resize', onResize);
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(onResize);
        ro.observe(stage);
      }

      let prevTs = performance.now();
      let fpsFrames = 0;
      let fpsLast = prevTs;
      const frame = (now) => {
        if (cancelled) return;
        const dt = Math.min(0.05, Math.max(0.001, (now - prevTs) / 1000));
        prevTs = now;

        // Indicateur FPS discret
        if (settingsRef.current.showFps) {
          fpsFrames += 1;
          if (now - fpsLast >= 500) {
            const fps = Math.round((fpsFrames * 1000) / (now - fpsLast));
            fpsFrames = 0;
            fpsLast = now;
            const el = document.getElementById('fps-badge');
            if (el) {
              el.textContent = fps < 30 ? `${fps} FPS (essayez Moyen/2D)` : `${fps} FPS`;
              el.style.color = fps < 30 ? '#fbde4a' : '#86efac';
            }
          }
        }

        if (!pausedRef.current && overlayModeRef.current === null && !document.hidden) {
          // Ralenti automatique de victoire / fin de manche (1.8s)
          if (!engine.active && !slowMoRef.current.triggered) {
            slowMoRef.current.triggered = true;
            slowMoRef.current.timer = 1.8;
          } else if (engine.active && slowMoRef.current.triggered) {
            slowMoRef.current.triggered = false;
            slowMoRef.current.timer = 0;
          }
          const isSlow = slowMoRef.current.timer > 0;
          if (isSlow) slowMoRef.current.timer = Math.max(0, slowMoRef.current.timer - dt);
          const sloBadge = document.getElementById('slowmo-badge');
          if (sloBadge) sloBadge.style.display = isSlow ? 'inline-block' : 'none';

          engine.step(isSlow ? dt * 0.35 : dt);

          if (actionsRef.current.isLocalInputAllowed() && (engine.phase === 'THROW' || engine.phase === 'PUSH')) {
            const rotSpd = 1.9;
            if (keysRef.current.left || keysRef.current.up) aimRef.current.angleBoard -= rotSpd * dt;
            if (keysRef.current.right || keysRef.current.down) aimRef.current.angleBoard += rotSpd * dt;
          }

          if (aimRef.current.active && aimRef.current.source !== 'ai') {
            aimRef.current.power += aimRef.current.dir * dt * 1.45;
            if (aimRef.current.power >= 2) {
              aimRef.current.power = 2;
              aimRef.current.dir = -1;
            } else if (aimRef.current.power <= 0.04) {
              aimRef.current.power = 0.04;
              aimRef.current.dir = 1;
            }
            const pct = Math.round(aimRef.current.power * 100);
            const fillEl = document.getElementById('power-fill-bar');
            const pctEl = document.getElementById('power-pct-txt');
            if (fillEl) fillEl.style.width = `${Math.min(100, pct / 2)}%`;
            if (pctEl) pctEl.textContent = `${pct}%${pct > 100 ? ' 🔥' : ''}`;
          }
        }

        if (!document.hidden) {
          renderer.updateEffects(dt);
          renderer.render(engine, settingsRef.current, aimRef.current, dt);
        }
        rafId = requestAnimationFrame(frame);
      };
      rafId = requestAnimationFrame(frame);
    };

    if (settings.renderMode !== '2d') {
      import('../renderers/ThreeBoardRenderer.js')
        .then(({ ThreeBoardRenderer }) => {
          if (cancelled) return;
          try {
            startLoop(new ThreeBoardRenderer(canvas, stage, settings.graphicsQuality || 'high'));
          } catch (_) {
            startLoop(new BoardRenderer(canvas, stage));
          }
        })
        .catch(() => {
          if (!cancelled) startLoop(new BoardRenderer(canvas, stage));
        });
    } else {
      startLoop(new BoardRenderer(canvas, stage));
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      if (ro) ro.disconnect();
      if (renderer && typeof renderer.dispose === 'function') renderer.dispose();
      rendererRef.current = null;
    };
  }, [engine, settings.renderMode, settings.graphicsQuality, rendererRef, aimRef, keysRef]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        actions.setPaused((p) => !p);
        return;
      }
      if (e.code === 'KeyR' && !paused) {
        // Recommencer passe par le menu Pause (confirmation obligatoire, aucune perte accidentelle)
        actions.setPaused(true);
        return;
      }
      if (overlayMode === 'turn' && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        actions.setOverlayMode(null);
        return;
      }
      if (!actions.isLocalInputAllowed()) return;

      if (e.code === 'ArrowLeft') keysRef.current.left = true;
      if (e.code === 'ArrowRight') keysRef.current.right = true;
      if (e.code === 'ArrowUp') keysRef.current.up = true;
      if (e.code === 'ArrowDown') keysRef.current.down = true;

      if (e.code === 'Space') {
        e.preventDefault();
        if (engine.phase === 'PICKUP') {
          actions.triggerPickupStone();
        } else if (engine.phase === 'HOP') {
          actions.triggerHopNext(1);
        } else if ((engine.phase === 'THROW' || engine.phase === 'PUSH') && !aimRef.current.active && !e.repeat) {
          actions.startCharge('keyboard');
        }
      }

      if ((e.code === 'KeyD' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') && engine.phase === 'HOP') {
        e.preventDefault();
        actions.triggerHopNext(2);
      }

      if (e.code === 'KeyE' && engine.phase === 'PICKUP') {
        e.preventDefault();
        actions.triggerPickupStone();
      }

      if (engine.phase === 'MARK_X' && /^Digit[1-8]$/.test(e.code)) {
        const num = Number(e.code.replace('Digit', ''));
        if (num <= engine.board.getCellCount()) engine.markCell(num);
      }
    };

    const onKeyUp = (e) => {
      if (e.code === 'ArrowLeft') keysRef.current.left = false;
      if (e.code === 'ArrowRight') keysRef.current.right = false;
      if (e.code === 'ArrowUp') keysRef.current.up = false;
      if (e.code === 'ArrowDown') keysRef.current.down = false;

      if (e.code === 'Space' && aimRef.current.source === 'keyboard') {
        actions.releaseCharge();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [actions, engine, paused, overlayMode, state.selectedMode, aimRef, keysRef]);

  // Pointer helpers
  const getCanvasLocalCoords = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const screenToBoardCoords = (sx, sy) => {
    const r = rendererRef.current;
    if (r && r.is3D && typeof r.screenToBoard === 'function') {
      return r.screenToBoard(sx, sy, engine.board);
    }
    return engine.board.screenToBoard(sx, sy);
  };

  const updateAimFromPointer = (sx, sy) => {
    const bp = screenToBoardCoords(sx, sy);
    const dx = bp.x - engine.pebble.x;
    const dy = bp.y - engine.pebble.y;
    if (Math.hypot(dx, dy) > 0.08) {
      aimRef.current.angleBoard = Math.atan2(dy, dx);
    }
  };

  const handlePointerDown = (e) => {
    if (!actions.isLocalInputAllowed()) return;
    const { x, y } = getCanvasLocalCoords(e);

    if (engine.phase === 'PICKUP') {
      actions.triggerPickupStone();
      return;
    }

    if (engine.phase === 'HOP') {
      const bp = screenToBoardCoords(x, y);
      const hit = engine.board.findZoneAtBoard(bp.x, bp.y, 0.0);
      if (hit !== -1) {
        const info = engine.getExpectedNextHopInfo(engine.getActivePlayer());
        const feet = info.cells.includes(hit) ? info.allowedFeet[0] : 1;
        engine.attemptHopTo(hit, feet);
      }
      return;
    }

    if (engine.phase === 'MARK_X') {
      const bp = screenToBoardCoords(x, y);
      const hit = engine.board.findZoneAtBoard(bp.x, bp.y, 0.0);
      if (hit >= 1 && hit <= engine.board.getCellCount()) {
        engine.markCell(hit);
      }
      return;
    }

    if (engine.phase === 'THROW' || engine.phase === 'PUSH') {
      pointerDownRef.current = true;
      canvasRef.current.setPointerCapture?.(e.pointerId);
      updateAimFromPointer(x, y);
      actions.startCharge('canvas');
    }
  };

  const handlePointerMove = (e) => {
    if (!pointerDownRef.current || !actions.isLocalInputAllowed()) return;
    if (engine.phase !== 'THROW' && engine.phase !== 'PUSH') return;
    const { x, y } = getCanvasLocalCoords(e);
    updateAimFromPointer(x, y);
  };

  const handlePointerUp = () => {
    if (!pointerDownRef.current) return;
    pointerDownRef.current = false;
    if (aimRef.current.source === 'canvas') {
      actions.releaseCharge();
    }
  };

  // Derived HUD state
  const activePlayer = engine.getActivePlayer();
  const canAct = actions.isLocalInputAllowed();

  const eduHint = engine.variant.id === 'educational' ? getEducationalHint(engine.targetThrowCellId) : '';

  let pillClass = 'phase-pill';
  let pillText = 'LANCER';
  let phaseMsg = `Visez la case ${engine.targetThrowCellId}${eduHint} : maintenez et relâchez`;

  if (!canAct && engine.active) {
    pillClass = 'phase-pill wait';
    pillText = activePlayer?.isAI ? 'IA' : 'ATTENTE';
    phaseMsg = activePlayer?.isAI
      ? `${activePlayer.name} calcule son coup...`
      : `Tour de ${activePlayer?.name} (synchronisation)...`;
  } else if (engine.phase === 'PICKUP') {
    pillClass = 'phase-pill mark';
    pillText = 'RAMASSER';
    phaseMsg = `Arrêtez-vous en équilibre et ramassez votre caillou en case ${engine.pebble.cellId} (E ou bouton)`;
  } else if (engine.phase === 'HOP') {
    const info = engine.getExpectedNextHopInfo(activePlayer);
    const dest =
      info.posId === 99
        ? engine.board.exitZone.label
        : info.posId === 0
          ? engine.board.startZone.label
          : info.cells.length === 2
            ? `les cases doubles ${info.cells.join(' & ')}`
            : `la case ${info.posId}`;
    const needsTwo = info.allowedFeet.length === 1 && info.allowedFeet[0] === 2;
    const dirTag = engine.variant.mechanic === 'roundtrip' ? (engine.direction === 'back' ? '↓ Retour • ' : '↑ Aller • ') : '';
    pillClass = 'phase-pill hop';
    pillText = needsTwo ? 'SAUTER (2 PIEDS)' : 'SAUTER (1 PIED)';
    phaseMsg = `${dirTag}Sautez ${needsTwo ? 'à 2 pieds' : 'sur 1 pied'} vers ${dest}`;
  } else if (engine.phase === 'PUSH') {
    const nxt = engine.getNextValidPos(engine.pebble.cellId, activePlayer);
    const dest = nxt === 99 ? engine.board.exitZone.label : `la case ${nxt}`;
    pillClass = 'phase-pill push';
    pillText = 'POUSSER';
    phaseMsg = `Poussez du pied d'appui vers ${dest} (maintenir et relâcher)`;
  } else if (engine.phase === 'MARK_X') {
    pillClass = 'phase-pill mark';
    pillText = 'MARQUER X';
    phaseMsg = `Parcours réussi ! Touchez une case libre (1 à ${engine.board.getCellCount()}) pour tracer X`;
  } else if (engine.phase === 'TURN_OVER') {
    pillClass = 'phase-pill wait';
    pillText = '...';
    phaseMsg = 'Transition de tour...';
  }

  const goalTxt =
    settings.winGoal === 'rounds5'
      ? `M.${Math.min(engine.round, engine.maxRounds)}/${engine.maxRounds}`
      : `Obj ${engine.targetMarks} X`;

  const rankedStandings = [...engine.players].sort((a, b) => b.score - a.score || b.marks - a.marks);

  return (
    <Screen variant="game" label="Écran de jeu">
      <div className="game-hud">
        <div className="players-strip">
          {engine.players.map((p, idx) => (
            <div key={p.id} className={`p-badge ${idx === engine.activePlayerIdx ? 'active' : ''}`}>
              <div className="p-badge-name">
                <span className="p-dot" style={{ background: p.color }} />
                <span>
                  {p.name}
                  {engine.mode === 'online' && idx === cloud.localPlayerIdx ? ' (Vous)' : ''}
                </span>
              </div>
              <div className="p-badge-nums">
                <span><strong>{p.score}</strong> pts</span>
                <span>X: <strong>{p.marks}</strong></span>
              </div>
            </div>
          ))}
        </div>

        <div className="hud-btns">
          <button
            type="button"
            className="btn btn-icon"
            title="Retour / Quitter avec confirmation"
            aria-label="Retour"
            onClick={() => actions.setPaused(true)}
            style={{ background: 'var(--congo-red)', color: '#fff', borderColor: 'var(--congo-red-dark)' }}
          >
            ←
          </button>
          <button
            type="button"
            className="btn btn-icon"
            title="Basculer Vue 3D / 2D Performance"
            aria-label="Vue 3D ou 2D"
            onClick={() => actions.updateSetting('renderMode', settings.renderMode === '2d' ? '3d' : '2d')}
            style={{ fontSize: '0.78rem', fontWeight: 900 }}
          >
            {settings.renderMode === '2d' ? '2D' : '3D'}
          </button>
          <button
            type="button"
            className="btn btn-icon"
            title="Guide Coach (Trajectoire idéale)"
            aria-label="Guide Coach"
            onClick={() => actions.updateSetting('coachGuide', !settings.coachGuide)}
            style={settings.coachGuide ? { borderColor: 'var(--congo-green)', background: 'rgba(0, 149, 67, 0.14)' } : undefined}
          >
            🎯
          </button>
          <button type="button" className="btn btn-icon" title="Tourner le terrain (+90°)" aria-label="Tourner le terrain" onClick={actions.rotateBoard90}>
            🔄
          </button>
          <button
            type="button"
            className="btn btn-icon"
            title="Activer/Couper la musique"
            aria-label="Musique"
            onClick={() => actions.updateSetting('music', !settings.music)}
          >
            {settings.music ? '🎵' : '🔕'}
          </button>
          <button type="button" className="btn btn-icon" title="Pause (Échap)" aria-label="Pause" onClick={() => actions.setPaused(true)}>
            ⏸
          </button>
        </div>
      </div>

      <div className="phase-bar">
        <span className={pillClass}>{pillText}</span>
        <span className="phase-msg">{phaseMsg}</span>
        <span className="balance-chip" title="Équilibre sur un pied">
          ⚖️ {Math.round((engine.avatar.balance ?? 1) * 100)}%
        </span>
        <span className="meta-tag">
          {settings.blitzMode ? `⏱ ${state.turnSecondsLeft}s • ` : ''}
          {engine.variant.shortName} • {goalTxt}
        </span>
      </div>

      <div className="stage-wrap" ref={stageRef}>
        <canvas
          key={settings.renderMode === '2d' ? 'canvas-2d' : 'canvas-3d'}
          ref={canvasRef}
          className="game-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />

        <div className={`toast ${toast.visible ? 'show' : ''} ${toast.kind !== 'normal' ? toast.kind : ''}`}>
          {toast.text}
        </div>

        <div className="rot-badge">
          Terrain {engine.board.type} • {engine.board.rotationDeg}°
          {settings.showFps && <span id="fps-badge" style={{ marginLeft: 8, fontWeight: 900 }}>-- FPS</span>}
          <span id="slowmo-badge" style={{ display: 'none', marginLeft: 8, color: '#fbde4a', fontWeight: 900 }}>🎬 Ralenti</span>
        </div>

        {overlayMode !== null && (
          <div className="turn-overlay">
            <div className="turn-card">
              {overlayMode === 'turn' ? (
                <>
                  <h3>Passez l'appareil à {activePlayer?.name}</h3>
                  <p>Manche {engine.round} • Lancez vers la case {engine.targetThrowCellId}.</p>
                  <div className="mini-standings">
                    {rankedStandings.map((p, i) => (
                      <div key={p.id} className="mini-row">
                        <span>
                          <strong>#{i + 1}</strong>{' '}
                          <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: p.color, margin: '0 4px' }} />
                          {p.name}
                        </span>
                        <span><strong>{p.score} pts</strong> • {p.marks} X • ✓{p.successes} ✗{p.errors}</span>
                      </div>
                    ))}
                  </div>
                  <button type="button" className="btn btn-primary" onClick={() => actions.setOverlayMode(null)}>
                    C'est parti ! (Espace)
                  </button>
                </>
              ) : (
                <>
                  <h3>{typeof navigator !== 'undefined' && !navigator.onLine ? 'Connexion internet perdue' : 'Adversaire déconnecté'}</h3>
                  <p>
                    {typeof navigator !== 'undefined' && !navigator.onLine
                      ? 'La partie en ligne est mise en pause automatiquement jusqu’au retour de votre connexion.'
                      : 'La connexion de votre adversaire a été interrompue.'}
                  </p>
                  <div className="mini-standings">
                    <div style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                      Vous pouvez attendre la reconnexion automatique ou continuer contre l&apos;IA.
                    </div>
                  </div>
                  <div className="stack">
                    <button type="button" className="btn btn-primary" onClick={actions.convertOnlineToAI}>
                      Continuer contre l'IA
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        actions.setOverlayMode(null);
                        cloud.leaveRoom(true);
                        actions.navigate('home');
                      }}
                    >
                      Quitter vers l'accueil
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="controls-dock">
        <div className="power-box">
          <div className="power-head">
            <span>PUISSANCE (0–200%)</span>
            <span id="power-pct-txt">{powerUI.pct}%{powerUI.pct > 100 ? ' 🔥' : ''}</span>
          </div>
          <div className="power-track">
            <span className="power-mid-tick" title="100%" aria-hidden="true" />
            <div
              className="power-sweetspot"
              style={{
                opacity: powerUI.showSweet ? 1 : 0,
                left: `${(powerUI.sweetMin / 2) * 100}%`,
                width: `${((powerUI.sweetMax - powerUI.sweetMin) / 2) * 100}%`,
              }}
            />
            <div id="power-fill-bar" className="power-fill" style={{ width: `${Math.min(100, powerUI.pct / 2)}%` }} />
          </div>
        </div>

        <div className="dock-actions">
          {engine.phase === 'PICKUP' ? (
            <button
              type="button"
              className={`btn btn-gold btn-dock ${canAct ? 'ready-pulse' : ''}`}
              disabled={!canAct}
              onClick={actions.triggerPickupStone}
            >
              ✋ RAMASSER <span className="kbd-hint">E</span>
            </button>
          ) : (
            <>
              {(engine.phase === 'THROW' || engine.phase === 'PUSH') && canAct && (
                <div className="aim-nudge-group" aria-label="Ajuster l'angle de visée">
                  <button
                    type="button"
                    className="btn btn-icon aim-nudge-btn"
                    title="Tourner la visée à gauche"
                    aria-label="Viser plus à gauche"
                    onClick={() => { aimRef.current.angleBoard -= 0.09; }}
                  >
                    ↺
                  </button>
                  <button
                    type="button"
                    className="btn btn-icon aim-nudge-btn"
                    title="Tourner la visée à droite"
                    aria-label="Viser plus à droite"
                    onClick={() => { aimRef.current.angleBoard += 0.09; }}
                  >
                    ↻
                  </button>
                </div>
              )}
              <button
                type="button"
                className={`btn ${engine.phase === 'PUSH' ? 'btn-blue' : 'btn-primary'} btn-dock ${canAct && (engine.phase === 'THROW' || engine.phase === 'PUSH') ? 'ready-pulse' : ''}`}
                disabled={!canAct || (engine.phase !== 'THROW' && engine.phase !== 'PUSH')}
                onPointerDown={() => actions.startCharge('button')}
                onPointerUp={() => aimRef.current.source === 'button' && actions.releaseCharge()}
                onPointerLeave={() => aimRef.current.source === 'button' && actions.releaseCharge()}
                onPointerCancel={() => aimRef.current.source === 'button' && actions.releaseCharge()}
              >
                {engine.phase === 'PUSH' ? '🦶 POUSSER' : '🪨 LANCER'} <span className="kbd-hint">Esp</span>
              </button>
            </>
          )}

          <button
            type="button"
            className={`btn btn-success btn-dock ${canAct && engine.phase === 'HOP' && pillText.includes('1 PIED') ? 'ready-pulse' : ''}`}
            disabled={!canAct || engine.phase !== 'HOP'}
            onClick={() => actions.triggerHopNext(1)}
          >
            🦶 1 PIED <span className="kbd-hint">Esp</span>
          </button>

          {engine.variant.usesDoubleCells && (
            <button
              type="button"
              className={`btn btn-blue btn-dock ${canAct && engine.phase === 'HOP' && pillText.includes('2 PIEDS') ? 'ready-pulse' : ''}`}
              disabled={!canAct || engine.phase !== 'HOP'}
              onClick={() => actions.triggerHopNext(2)}
            >
              👣 2 PIEDS <span className="kbd-hint">D</span>
            </button>
          )}
        </div>
      </div>
    </Screen>
  );
}
