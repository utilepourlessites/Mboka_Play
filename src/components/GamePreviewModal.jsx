import { useEffect, useRef, useState } from 'react';
import { BoardManager } from '../engine/BoardManager.js';
import { BoardRenderer } from '../renderers/BoardRenderer.js';
import { listVariants } from '../engine/VariantsCatalog.js';

/**
 * Résumé de règles construit UNIQUEMENT à partir des champs du catalogue
 * (aucune règle inventée). Les zones non vérifiées restent signalées « À confirmer ».
 */
function buildRuleSummary(v) {
  if (v.mechanic === 'sowing') {
    return [
      '12 trous (2 rangées de 6) et 48 graines (4 par trou au départ).',
      'Semez toutes les graines d’un de vos trous dans le sens anti-horaire.',
      'Si la dernière graine tombe chez l’adversaire et porte un trou à 2 ou 3 graines, vous capturez (et en chaîne).',
      'Obligation de nourrir l’adversaire si son camp est vide. Victoire à 25+ graines.',
    ];
  }
  if (v.mechanic === 'rhythm') {
    return [
      'Duel face à face rythmé : choisissez Pied Gauche ou Pied Droit au signal.',
      'Pieds identiques : l’attaquant marque 1 point ; pieds différents : le défenseur contre et prend la main.',
      'Variantes exactes d’équipe et de comptage : à confirmer.',
    ];
  }
  if (v.mechanic === 'marbles') {
    return [
      '5 billes cibles sont placées au centre d’un cercle tracé dans la terre rouge.',
      'Visez et dosez votre lancer (0–200% de puissance) pour éjecter les billes hors du cercle.',
      'Variantes locales (cercle, triangle, pot) : à confirmer.',
    ];
  }
  if (v.mechanic === 'jumpRhythm') {
    return [
      'Sautez quand le curseur passe dans la zone verte centrale.',
      'Enchaînez les sauts demandés (1 pied, 2 pieds, Croisé) sur 3 hauteurs : Chevilles, Genoux, Taille.',
      'Variantes locales : à confirmer.',
    ];
  }
  const rules = [];
  if (v.mechanic === 'push') {
    rules.push('Lancer le caillou en case 1, puis le pousser au pied d’appui de case en case jusqu’à la sortie.');
  } else {
    rules.push(`Lancer le caillou progressivement sur les cases 1 à ${v.cellsCount}.`);
  }
  if (v.usesDoubleCells) rules.push('1 pied sur les cases simples, 2 pieds sur les cases doubles.');
  else rules.push('Saut à cloche-pied sur chaque case.');
  if (v.avoidStoneCell) rules.push('Ne jamais poser le pied sur la case du caillou : on saute par-dessus.');
  if (v.requiresPickupOnReturn) rules.push('Au retour, ramasser le caillou sans perdre l’équilibre.');
  if (v.xRule === 'blockEnemy') rules.push('Un parcours réussi permet de conquérir une case X, interdite aux adversaires.');
  if (v.xRule === 'suweHome') rules.push('Chaque parcours réussi conquiert une Maison : seul son propriétaire peut s’y reposer sur 2 pieds.');
  rules.push('Faute si le caillou touche une ligne, sort du terrain ou tombe dans la mauvaise case.');
  return rules;
}

/**
 * GamePreviewModal — Fenêtre de prévisualisation dynamique MBOKA PLAY (Section 6).
 * Simulation animée sur le VÉRITABLE plateau de la variante choisie, dans la cour 3D
 * (ou en 2D Performance), avec avatar de démonstration, résumé des règles, joueurs
 * compatibles et boutons « Voir les règles », « Choisir ce jeu » et « Retour ».
 * Changer de jeu recrée entièrement la simulation : aucune donnée de l'ancien jeu ne reste.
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
  const [view, setView] = useState(settings.renderMode === '2d' ? '2d' : '3d');
  const [failed3D, setFailed3D] = useState(false);
  const effectiveView = view === '3d' && !failed3D ? '3d' : '2d';

  // Fermer avec Échap
  useEffect(() => {
    if (!variant) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [variant, onClose]);

  useEffect(() => {
    if (!variant) return undefined;
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return undefined;

    if (variant.id === 'nzango' || variant.id === 'mbote' || variant.id === 'corde') {
      const ctx = canvas.getContext('2d');
      let rafId = 0;
      let timer = 0;
      let prev = performance.now();
      const resizeCustom = () => {
        const rect = stage.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(100, Math.round(rect.width * dpr));
        canvas.height = Math.max(100, Math.round(rect.height * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      resizeCustom();
      const roCustom = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resizeCustom) : null;
      if (roCustom) roCustom.observe(stage);

      const drawCustom = (now) => {
        const dt = Math.min(0.05, (now - prev) / 1000);
        prev = now;
        timer += dt;
        const rect = stage.getBoundingClientRect();
        const W = rect.width || 400;
        const H = rect.height || 200;
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = '#b9582a';
        ctx.fillRect(0, 0, W, H);

        if (variant.id === 'nzango') {
          const hop = Math.abs(Math.sin(timer * 4.5)) * 12;
          const matched = Math.floor(timer / 1.5) % 2 === 0;
          ctx.strokeStyle = '#fbde4a';
          ctx.setLineDash([6, 5]);
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(W / 2, 24);
          ctx.lineTo(W / 2, H - 20);
          ctx.stroke();
          ctx.setLineDash([]);
          [
            { x: W * 0.34, col: '#009543', foot: 'Gauche' },
            { x: W * 0.66, col: '#dc241f', foot: matched ? 'Gauche' : 'Droit' },
          ].forEach((p) => {
            ctx.fillStyle = p.col;
            ctx.beginPath();
            ctx.arc(p.x, H * 0.52 - hop, 24, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fff6e6';
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.fillStyle = '#fffbf4';
            ctx.font = '800 12px Fredoka, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`🦶 ${p.foot}`, p.x, H * 0.52 + 42);
          });
        } else if (variant.id === 'mbote') {
          const cx = W / 2;
          const cy = H * 0.48;
          const r = Math.min(W, H) * 0.3;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,248,232,0.12)';
          ctx.fill();
          ctx.strokeStyle = '#fff6e6';
          ctx.lineWidth = 3;
          ctx.stroke();
          const t = (timer * 0.7) % 1;
          const hit = t > 0.55;
          [
            [0, 0, '#fbde4a'],
            [-0.3, -0.25, '#009543'],
            [0.3, -0.25, '#dc241f'],
          ].forEach(([dx, dy, col], idx) => {
            const ox = hit && idx === 0 ? (t - 0.55) * r * 2.6 : 0;
            ctx.beginPath();
            ctx.arc(cx + dx * r + ox, cy + dy * r - ox * 0.4, 8, 0, Math.PI * 2);
            ctx.fillStyle = col;
            ctx.fill();
          });
          const sy = cy + r * 1.15 - Math.min(0.55, t) * r * 1.9;
          ctx.beginPath();
          ctx.arc(cx, sy, 9.5, 0, Math.PI * 2);
          ctx.fillStyle = '#fffbf4';
          ctx.fill();
          ctx.strokeStyle = '#009543';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else {
          const swing = Math.sin(timer * 4.2) * 38;
          ctx.strokeStyle = '#fbde4a';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(W * 0.14, H * 0.52);
          ctx.quadraticCurveTo(W * 0.5, H * 0.52 + swing, W * 0.86, H * 0.52);
          ctx.stroke();
          const jumpY = swing > 0 ? Math.max(0, swing * 0.45) : 0;
          ctx.fillStyle = '#009543';
          ctx.beginPath();
          ctx.arc(W * 0.5, H * 0.46 - jumpY, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fff6e6';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
        rafId = requestAnimationFrame(drawCustom);
      };
      rafId = requestAnimationFrame(drawCustom);
      return () => {
        cancelAnimationFrame(rafId);
        if (roCustom) roCustom.disconnect();
      };
    }

    if (variant.id === 'awale') {
      const ctx = canvas.getContext('2d');
      let rafId = 0;
      let timer = 0;
      let prev = performance.now();
      const resizeAwale = () => {
        const rect = stage.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(100, Math.round(rect.width * dpr));
        canvas.height = Math.max(100, Math.round(rect.height * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      resizeAwale();
      const roAwale = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resizeAwale) : null;
      if (roAwale) roAwale.observe(stage);

      const drawAwale = (now) => {
        const dt = Math.min(0.05, (now - prev) / 1000);
        prev = now;
        timer += dt;
        const step = Math.floor(timer * 1.4) % 5;
        const pits = [4, 4, 4, 4, 4, 4, 4, 2, 2, 4, 4, 4];
        if (step >= 1) {
          pits[4] = 0;
          pits[5] = 5;
          pits[6] = 5;
          pits[7] = step >= 2 ? 3 : 2;
          pits[8] = step >= 3 ? 3 : 2;
        }
        const captured = step >= 4;
        if (captured) {
          pits[7] = 0;
          pits[8] = 0;
        }

        const rect = stage.getBoundingClientRect();
        const W = rect.width || 400;
        const H = rect.height || 200;
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = '#c0622f';
        ctx.fillRect(0, 0, W, H);

        const bw = Math.min(W - 24, 380);
        const bh = Math.min(H - 28, 136);
        const bx = (W - bw) / 2;
        const by = (H - bh) / 2 + 6;
        ctx.fillStyle = '#8b4d1e';
        ctx.strokeStyle = '#fbde4a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 16);
        ctx.fill();
        ctx.stroke();

        const order = [
          [11, 10, 9, 8, 7, 6],
          [0, 1, 2, 3, 4, 5],
        ];
        order.forEach((row, r) => {
          row.forEach((pit, c) => {
            const cx = bx + (bw / 6) * (c + 0.5);
            const cy = by + (bh / 2) * (r + 0.5);
            const rad = Math.min(bw / 16, bh / 5.4);
            ctx.beginPath();
            ctx.arc(cx, cy, rad, 0, Math.PI * 2);
            ctx.fillStyle = captured && (pit === 7 || pit === 8) ? '#1b7a43' : '#4a2810';
            ctx.fill();
            ctx.strokeStyle = (step === 0 && pit === 4) || (step >= 1 && step < 4 && (pit === 7 || pit === 8)) ? '#fbde4a' : '#c47b42';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#fff9f0';
            ctx.font = '800 13px Fredoka, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(pits[pit]), cx, cy);
          });
        });

        rafId = requestAnimationFrame(drawAwale);
      };
      rafId = requestAnimationFrame(drawAwale);
      return () => {
        cancelAnimationFrame(rafId);
        if (roAwale) roAwale.disconnect();
      };
    }

    const board = new BoardManager(variant.defaultBoard);
    let cancelled = false;
    let renderer = null;
    let ro = null;
    let rafId = 0;

    const onResize = () => {
      if (renderer) renderer.resize(board);
    };

    const startSim = (activeRenderer) => {
      if (cancelled) {
        if (typeof activeRenderer.dispose === 'function') activeRenderer.dispose();
        return;
      }
      renderer = activeRenderer;
      renderer.resize(board);

      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(onResize);
        ro.observe(stage);
      } else {
        window.addEventListener('resize', onResize);
      }

      const demoPath = board.sequence;
      let pathIdx = 0;
      let hopT = 0;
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
      let celebrateHold = 0;

      const frame = (now) => {
        if (cancelled) return;
        const dt = Math.min(0.05, (now - prevTs) / 1000);
        prevTs = now;

        if (!document.hidden) {
          if (celebrateHold > 0) {
            celebrateHold -= dt;
          } else {
            hopT += dt * 1.35;
            if (hopT >= 1) {
              hopT = 0;
              pathIdx = (pathIdx + 1) % (demoPath.length - 1);
              if (pathIdx === demoPath.length - 2 && typeof renderer.triggerCheer === 'function') {
                renderer.triggerCheer(1.4);
              }
              if (pathIdx === 0) celebrateHold = 0.6;
            }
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
              hopping: celebrateHold <= 0,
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
        }
        rafId = requestAnimationFrame(frame);
      };

      rafId = requestAnimationFrame(frame);
    };

    if (effectiveView === '3d') {
      import('../renderers/ThreeBoardRenderer.js')
        .then(({ ThreeBoardRenderer }) => {
          if (cancelled) return;
          try {
            startSim(new ThreeBoardRenderer(canvas, stage, settings.graphicsQuality === 'high' ? 'medium' : settings.graphicsQuality || 'medium'));
          } catch (_) {
            setFailed3D(true);
          }
        })
        .catch(() => {
          if (!cancelled) setFailed3D(true);
        });
    } else {
      startSim(new BoardRenderer(canvas, stage));
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      else window.removeEventListener('resize', onResize);
      if (renderer && typeof renderer.dispose === 'function') renderer.dispose();
      if (renderer?.renderer && typeof renderer.renderer.forceContextLoss === 'function') {
        renderer.renderer.forceContextLoss();
      }
    };
  }, [variant, settings, profile, effectiveView]);

  if (!variant) return null;

  const allVariants = listVariants();
  const rules = buildRuleSummary(variant);
  const toConfirm = /confirmer/i.test(variant.confidence || '') || /confirmer/i.test(variant.region || '');

  return (
    <div
      className="modal-bg"
      role="dialog"
      aria-modal="true"
      aria-label={`Prévisualisation de ${variant.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="wood-panel" style={{ width: '100%', maxWidth: '560px', margin: 0, maxHeight: '92dvh', overflowY: 'auto' }}>
        <div className="wood-panel-banner">🎮 Aperçu : {variant.name}</div>

        {/* Sélecteur rapide pour changer de jeu et actualiser toute la prévisualisation */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginBottom: '10px', justifyContent: 'center' }}>
          {allVariants.map((v) => (
            <button
              key={v.id}
              type="button"
              className={`pill ${v.id === variant.id ? 'active' : ''}`}
              style={{ flex: '0 1 auto', minWidth: 'auto', padding: '6px 11px', fontSize: '0.76rem', minHeight: '34px' }}
              aria-pressed={v.id === variant.id}
              onClick={() => onSelectOther(v)}
            >
              {v.shortName}
            </button>
          ))}
        </div>

        {/* Simulation animée sur le véritable plateau du jeu sélectionné */}
        <div ref={stageRef} className="preview-stage">
          <canvas key={`${variant.id}_${effectiveView}`} ref={canvasRef} />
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
          {!failed3D && !['awale', 'nzango', 'mbote', 'corde'].includes(variant.id) && (
            <button
              type="button"
              className="preview-mode-toggle"
              onClick={() => setView((v) => (v === '3d' ? '2d' : '3d'))}
              aria-label={effectiveView === '3d' ? 'Passer l’aperçu en 2D' : 'Passer l’aperçu en 3D'}
            >
              {effectiveView === '3d' ? '🗺️ Vue 2D' : '🧊 Vue 3D'}
            </button>
          )}
        </div>

        {toConfirm && <span className="preview-confidence">ⓘ {variant.confidence}</span>}
        <p style={{ margin: '0 0 6px', fontSize: '0.82rem', color: 'var(--text-main)', lineHeight: 1.45 }}>
          {variant.description}
        </p>
        <ul className="preview-rule-list">
          {rules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>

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
              {variant.minPlayers} à {variant.maxPlayers} joueurs • {variant.minPlayers <= 1 ? 'Solo, ' : ''}Local, IA
            </span>
          </div>
          <div style={{ background: 'var(--bg-input)', padding: '7px 9px', borderRadius: '10px' }}>
            <strong style={{ color: 'var(--congo-green)', display: 'block' }}>Mécanique &amp; Niveau</strong>
            <span style={{ color: 'var(--text-muted)' }}>
              {variant.mechanic === 'push'
                ? 'Pousse-Pousse'
                : variant.mechanic === 'sowing'
                  ? 'Semailles & Capture'
                  : variant.mechanic === 'rhythm'
                    ? 'Duel Rythmé'
                    : variant.mechanic === 'marbles'
                      ? 'Adresse & Cercle'
                      : variant.mechanic === 'jumpRhythm'
                        ? 'Saut & Tempo'
                        : 'Aller-Retour'}{' '}
              • {variant.difficulty}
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
