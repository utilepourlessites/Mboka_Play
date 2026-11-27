import { useEffect, useRef } from 'react';
import { BoardManager } from '../engine/BoardManager.js';
import { BoardRenderer } from '../renderers/BoardRenderer.js';
import { listVariants } from '../engine/VariantsCatalog.js';

/**
 * GamePreviewModal — Fenêtre de prévisualisation dynamique MBOKA PLAY (Section 6).
 * Affiche une simulation visuelle animée sur le VÉRITABLE plateau de la variante choisie,
 * avec avatar de démonstration sautillant sur les vraies cases, résumé des règles,
 * joueurs compatibles et boutons « Voir les règles », « Choisir ce jeu » et « Retour ».
 */
export function GamePreviewModal({
  variant,
  settings,
  profile,
  onSelectOther,
  onPlay,
  onRules,
  onClose,
}) {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!variant) return;
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;

    const board = new BoardManager(variant.defaultBoard);
    const renderer = new BoardRenderer(canvas, stage);
    renderer.resize(board);

    const onResize = () => renderer.resize(board);
    window.addEventListener('resize', onResize);

    // Mini simulation déterministe sur le vrai plateau de cette variante
    const demoPath = board.sequence;
    let pathIdx = 0;
    let hopT = 0;
    let rafId = 0;
    let prevTs = performance.now();

    const demoPlayer = {
      id: 0,
      name: profile.pseudo || 'Joueur',
      color: profile.jerseyColor || '#009543',
      trimColor: '#fbde4a',
      hairStyle: profile.hairStyle || 'afro',
      outfit: profile.outfit || 'school',
      barefoot: profile.barefoot !== undefined ? profile.barefoot : true,
      supportFoot: profile.supportFoot || 'right',
    };

    const cellStateMap = new Map(
      board.cells.map((c) => [
        c.id,
        {
          id: c.id,
          status: variant.allowHouseMarking && c.id === Math.min(3, board.getCellCount()) ? 'marked' : 'free',
          ownerId: 0,
          ownerColor: '#fbde4a',
          animProgress: 1,
        },
      ])
    );

    const stonePos = board.getZoneCenter(1);

    const frame = (now) => {
      const dt = Math.min(0.05, (now - prevTs) / 1000);
      prevTs = now;

      hopT += dt * 1.35;
      if (hopT >= 1) {
        hopT = 0;
        pathIdx = (pathIdx + 1) % (demoPath.length - 1);
      }

      const fromId = demoPath[pathIdx];
      const toId = demoPath[pathIdx + 1];
      const fromC = board.getZoneCenter(fromId);
      const toC = board.getZoneCenter(toId);
      const ease = 1 - Math.pow(1 - hopT, 2);
      const curX = fromC.x + (toC.x - fromC.x) * ease;
      const curY = fromC.y + (toC.y - fromC.y) * ease;
      const stepObj = board.getStepForCell(toId);
      const isDouble = Boolean(variant.usesDoubleCells && stepObj && stepObj.kind === 'double');

      const mockEngine = {
        board,
        phase: 'HOP',
        targetThrowCellId: 1,
        rules: { xRule: variant.xRule },
        variant,
        cellStateMap,
        getActivePlayer: () => demoPlayer,
        isCellForbidden: () => false,
        getExpectedNextHopInfo: () => ({
          posId: toId,
          cells: stepObj ? stepObj.cells : [toId],
          allowedFeet: isDouble ? [2] : [1],
        }),
        getIdealShotParams: () => null,
        pebble: { x: stonePos.x, y: stonePos.y, cellId: 1, rot: 0, moving: false, status: 'placed' },
        avatar: {
          x: curX,
          y: curY,
          posId: toId,
          dirBx: toC.x - fromC.x || 1,
          dirBy: toC.y - fromC.y || 0,
          onOneFoot: !isDouble && toId !== 0 && toId !== 99,
          stance: isDouble ? 'twoFeet' : 'oneFoot',
          supportFoot: demoPlayer.supportFoot,
          hopping: true,
          hopT,
          landSquashT: 0,
          kickT: 0,
          throwT: 0,
          celebrateT: toId === 99 ? 0.5 : 0,
          idlePhase: now / 220,
        },
      };

      const previewVisual = {
        ...settings,
        environment: variant.defaultBoard === 'C' ? 'sand' : settings.environment || 'traditional',
      };

      renderer.updateEffects(dt);
      renderer.render(mockEngine, previewVisual, { active: false, power: 0, angleBoard: 0 }, dt);
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [variant, settings, profile]);

  if (!variant) return null;

  const allVariants = listVariants();

  return (
    <div className="modal-bg" role="dialog" aria-modal="true" aria-label={`Prévisualisation de ${variant.name}`}>
      <div className="wood-panel" style={{ width: '100%', maxWidth: '520px', margin: 0, maxHeight: '92dvh', overflowY: 'auto' }}>
        <div className="wood-panel-banner">🎮 Aperçu : {variant.name}</div>

        {/* Sélecteur rapide pour changer de jeu et actualiser toute la prévisualisation */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginBottom: '10px', justifyContent: 'center' }}>
          {allVariants.map((v) => (
            <button
              key={v.id}
              type="button"
              className={`pill ${v.id === variant.id ? 'active' : ''}`}
              style={{ flex: '0 1 auto', minWidth: 'auto', padding: '5px 10px', fontSize: '0.74rem' }}
              onClick={() => onSelectOther(v)}
            >
              {v.shortName}
            </button>
          ))}
        </div>

        {/* Simulation animée sur le véritable plateau du jeu sélectionné */}
        <div
          ref={stageRef}
          style={{
            width: '100%',
            height: '205px',
            borderRadius: '14px',
            overflow: 'hidden',
            border: '2.5px solid #c47b42',
            marginBottom: '10px',
            position: 'relative',
            background: '#b35f34',
          }}
        >
          <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
          <div
            style={{
              position: 'absolute',
              top: 8,
              left: 8,
              background: 'rgba(20, 14, 10, 0.78)',
              color: '#fbde4a',
              fontSize: '0.7rem',
              fontWeight: 800,
              padding: '3px 9px',
              borderRadius: '999px',
            }}
          >
            Simulation • Terrain {variant.defaultBoard} ({variant.cellsCount} cases)
          </div>
        </div>

        <p style={{ margin: '0 0 8px', fontSize: '0.82rem', color: 'var(--text-main)', lineHeight: 1.45 }}>
          {variant.description}
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '6px',
            fontSize: '0.74rem',
            marginBottom: '11px',
          }}
        >
          <div style={{ background: 'var(--bg-input)', padding: '7px 9px', borderRadius: '10px' }}>
            <strong style={{ color: 'var(--congo-green)', display: 'block' }}>Joueurs &amp; Modes</strong>
            <span style={{ color: 'var(--text-muted)' }}>
              {variant.minPlayers} à {variant.maxPlayers} joueurs • Solo, Local, IA
            </span>
          </div>
          <div style={{ background: 'var(--bg-input)', padding: '7px 9px', borderRadius: '10px' }}>
            <strong style={{ color: 'var(--congo-green)', display: 'block' }}>Mécanique &amp; Niveau</strong>
            <span style={{ color: 'var(--text-muted)' }}>
              {variant.mechanic === 'push' ? 'Pousse-Pousse' : 'Aller-Retour'} • {variant.difficulty}
            </span>
          </div>
        </div>

        <div className="stack" style={{ gap: '8px' }}>
          <button type="button" className="btn btn-congo-green" onClick={() => onPlay(variant)}>
            ▶ Choisir ce jeu et JOUER
          </button>
          <div className="grid-2">
            <button type="button" className="btn btn-congo-purple" onClick={() => onRules(variant)}>
              📖 Voir les règles
            </button>
            <button type="button" className="btn btn-congo-red" onClick={onClose}>
              ← Retour
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
