import { useEffect, useMemo, useRef, useState } from 'react';
import { useMalulo } from '../context/MaluloContext.jsx';
import { AwaleEngine } from '../engine/AwaleEngine.js';
import { SoundFX } from '../services/SoundFX.js';
import { KubaStrip, Screen } from '../components/ui/Primitives.jsx';
import { MiniGameStage } from '../components/MiniGameStage.jsx';
import { ConfettiBurst } from '../components/ConfettiBurst.jsx';

const TOP_PITS = [11, 10, 9, 8, 7, 6];
const BOT_PITS = [0, 1, 2, 3, 4, 5];

function SeedDots({ count }) {
  const shown = Math.min(count, 10);
  return (
    <span className="awale-seeds" aria-hidden="true">
      {Array.from({ length: shown }).map((_, i) => (
        <span key={i} className="awale-seed-dot" />
      ))}
    </span>
  );
}

export function AwaleScreen() {
  const { state, actions } = useMalulo();
  const { profile, settings } = state;

  const [vsAI, setVsAI] = useState(true);
  const [aiLevel, setAiLevel] = useState(2);
  const [confirmAction, setConfirmAction] = useState(null); // null | 'restart' | 'quit'
  const [showRules, setShowRules] = useState(false);
  const [, setTick] = useState(0);

  const engineRef = useRef(null);
  if (!engineRef.current) {
    engineRef.current = new AwaleEngine(vsAI, aiLevel);
  }
  const engine = engineRef.current;

  const rerender = () => setTick((n) => n + 1);

  const restartGame = (nextVsAI = vsAI, nextLevel = aiLevel) => {
    engineRef.current = new AwaleEngine(nextVsAI, nextLevel);
    setConfirmAction(null);
    rerender();
  };

  // Tour de l'IA si mode Solo vs IA
  useEffect(() => {
    if (!engine.active || !engine.vsAI || engine.activePlayer !== 1) return undefined;
    const t = window.setTimeout(() => {
      const pit = engine.chooseAIMove();
      if (pit >= 0) {
        const res = engine.playMove(pit);
        if (res.ok) {
          if (res.finished) SoundFX.win();
          else if (res.captured > 0) SoundFX.success();
          else SoundFX.awaleSeed();
        }
        rerender();
      }
    }, 620);
    return () => clearTimeout(t);
  });

  const legalMoves = useMemo(() => (engine.active ? engine.getLegalMoves(engine.activePlayer) : []), [engine, engine.turnCount, engine.active]);
  const lastPath = new Set(engine.lastMove?.path || []);
  const lastCap = new Set(engine.lastMove?.capturedPits || []);

  const handlePitClick = (pit) => {
    if (!engine.active) return;
    if (engine.vsAI && engine.activePlayer === 1) return;
    if (!legalMoves.includes(pit)) return;
    const res = engine.playMove(pit);
    if (!res.ok) return;
    if (res.finished) SoundFX.win();
    else if (res.captured > 0) SoundFX.success();
    else SoundFX.awaleSeed();
    rerender();
  };

  const p1Name = profile.pseudo || 'Joueur 1';
  const p2Name = vsAI ? `Camarade IA (Niv.${aiLevel})` : 'Joueur 2';

  const statusText = !engine.active
    ? engine.winner === 'draw'
      ? '🤝 Égalité parfaite (24 - 24) !'
      : `🏆 Victoire de ${engine.winner === 0 ? p1Name : p2Name} !`
    : engine.vsAI && engine.activePlayer === 1
      ? `${p2Name} réfléchit…`
      : `Tour de ${engine.activePlayer === 0 ? p1Name : p2Name} — Choisissez un trou`;

  return (
    <Screen label="Awalé MBOKA PLAY">
      <ConfettiBurst active={!engine.active && engine.winner === 0} />
      <KubaStrip />

      <div className="screen-head" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '10px' }}>
        <button
          type="button"
          className="btn btn-congo-red"
          style={{ width: 'auto', minHeight: '40px', padding: '6px 14px', fontSize: '0.84rem' }}
          onClick={() => (engine.turnCount > 0 && engine.active ? setConfirmAction('quit') : actions.navigate('home'))}
        >
          ← Retour
        </button>
        <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.2rem', color: '#fffbf4', textShadow: '0 2px 6px rgba(0,0,0,0.6)' }}>
          🌰 Awalé (Mancala 2×6)
        </h2>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            type="button"
            className="btn btn-icon"
            title="Basculer Vue 3D / 2D"
            aria-label="Vue 3D ou 2D"
            style={{ fontSize: '0.78rem', fontWeight: 900 }}
            onClick={() => actions.updateSetting('renderMode', settings.renderMode === '2d' ? '3d' : '2d')}
          >
            {settings.renderMode === '2d' ? '2D' : '3D'}
          </button>
          <button
            type="button"
            className="btn btn-icon"
            title="Musique"
            aria-label="Musique"
            onClick={() => actions.updateSetting('music', !settings.music)}
          >
            {settings.music ? '🎵' : '🔇'}
          </button>
        </div>
      </div>

      <div style={{ marginBottom: '10px' }}>
        <MiniGameStage
          gameId="awale"
          mode={settings.renderMode === '2d' ? '2d' : '3d'}
          profile={profile}
          sceneState={{ activePlayer: engine.activePlayer, celebrate: !engine.active && engine.winner === 0, pits: engine.pits }}
          height={148}
          onFallback2D={() => actions.updateSetting('renderMode', '2d')}
        />
      </div>

      {/* Sélecteur de mode & niveau */}
      <div className="wood-panel" style={{ paddingTop: '14px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', justifyContent: 'center', marginBottom: '10px' }}>
          <button
            type="button"
            className={`pill ${vsAI ? 'active' : ''}`}
            onClick={() => {
              setVsAI(true);
              restartGame(true, aiLevel);
            }}
          >
            🤖 Solo vs IA
          </button>
          <button
            type="button"
            className={`pill ${!vsAI ? 'active' : ''}`}
            onClick={() => {
              setVsAI(false);
              restartGame(false, aiLevel);
            }}
          >
            👥 2 Joueurs (Local)
          </button>
          {vsAI && (
            <button
              type="button"
              className="pill"
              onClick={() => {
                const nxt = (aiLevel % 3) + 1;
                setAiLevel(nxt);
                restartGame(true, nxt);
              }}
            >
              🎯 IA Niv. {aiLevel}
            </button>
          )}
          <button type="button" className="pill" onClick={() => setShowRules((s) => !s)}>
            📖 Règles
          </button>
        </div>

        {showRules && (
          <div className="notice-box" style={{ marginBottom: '10px', fontSize: '0.78rem' }}>
            <strong>Règles de l&apos;Awalé :</strong>
            <ul style={{ margin: '4px 0 0', paddingLeft: '18px' }}>
              <li>12 trous (4 graines chacun = 48 graines). Semez dans le sens anti-horaire.</li>
              <li>Si la dernière graine tombe chez l&apos;adversaire et porte le trou à <strong>2 ou 3 graines</strong>, vous capturez (et en chaîne vers l&apos;arrière).</li>
              <li>Vous devez toujours <strong>nourrir l&apos;adversaire</strong> si son camp est vide.</li>
              <li>Le premier à <strong>25 graines ou plus</strong> remporte la partie.</li>
            </ul>
          </div>
        )}

        {/* Scores */}
        <div className="grid-2" style={{ marginBottom: '10px' }}>
          <div className={`p-badge ${engine.active && engine.activePlayer === 0 ? 'active' : ''}`} style={{ padding: '8px 10px' }}>
            <div className="p-badge-name">
              <span className="p-dot" style={{ background: '#009543' }} />
              <span>{p1Name}</span>
            </div>
            <div className="p-badge-nums">
              <strong>{engine.scores[0]}</strong> / 25 graines
            </div>
          </div>
          <div className={`p-badge ${engine.active && engine.activePlayer === 1 ? 'active' : ''}`} style={{ padding: '8px 10px' }}>
            <div className="p-badge-name">
              <span className="p-dot" style={{ background: '#dc241f' }} />
              <span>{p2Name}</span>
            </div>
            <div className="p-badge-nums">
              <strong>{engine.scores[1]}</strong> / 25 graines
            </div>
          </div>
        </div>

        <div style={{ textAlign: 'center', fontWeight: 800, fontSize: '0.86rem', marginBottom: '10px', color: 'var(--text-main)' }}>
          {statusText}
        </div>

        {/* Plateau en bois 2x6 */}
        <div className="awale-board" role="grid" aria-label="Plateau Awalé 2 rangées de 6 trous">
          <div className="awale-row">
            {TOP_PITS.map((pit) => {
              const playable = engine.active && !engine.vsAI && engine.activePlayer === 1 && legalMoves.includes(pit);
              const isMoved = lastPath.has(pit);
              const isCaptured = lastCap.has(pit);
              return (
                <button
                  key={pit}
                  type="button"
                  disabled={!playable}
                  onClick={() => handlePitClick(pit)}
                  className={`awale-pit ${playable ? 'is-playable' : ''} ${isMoved ? 'is-sowed' : ''} ${isCaptured ? 'is-captured' : ''}`}
                  aria-label={`Trou haut ${12 - pit}, ${engine.pits[pit]} graines`}
                >
                  <SeedDots count={engine.pits[pit]} />
                  <span className="awale-count">{engine.pits[pit]}</span>
                </button>
              );
            })}
          </div>

          <div className="awale-row">
            {BOT_PITS.map((pit) => {
              const playable = engine.active && engine.activePlayer === 0 && legalMoves.includes(pit);
              const isMoved = lastPath.has(pit);
              const isCaptured = lastCap.has(pit);
              return (
                <button
                  key={pit}
                  type="button"
                  disabled={!playable}
                  onClick={() => handlePitClick(pit)}
                  className={`awale-pit ${playable ? 'is-playable' : ''} ${isMoved ? 'is-sowed' : ''} ${isCaptured ? 'is-captured' : ''}`}
                  aria-label={`Trou bas ${pit + 1}, ${engine.pits[pit]} graines`}
                >
                  <SeedDots count={engine.pits[pit]} />
                  <span className="awale-count">{engine.pits[pit]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {engine.lastMove?.capturedCount > 0 && (
          <div style={{ textAlign: 'center', marginTop: '8px', fontSize: '0.78rem', fontWeight: 800, color: 'var(--congo-green)' }}>
            ✨ Capture de +{engine.lastMove.capturedCount} graine{engine.lastMove.capturedCount > 1 ? 's' : ''} !
          </div>
        )}

        {/* Confirmations ou actions */}
        <div className="stack" style={{ marginTop: '12px', gap: '8px' }}>
          {confirmAction === 'restart' ? (
            <div className="notice-box" style={{ textAlign: 'center' }}>
              <div style={{ marginBottom: '8px' }}>Recommencer la partie d&apos;Awalé ?</div>
              <div className="grid-2">
                <button type="button" className="btn btn-congo-orange" onClick={() => restartGame()}>
                  Oui, recommencer
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setConfirmAction(null)}>
                  Annuler
                </button>
              </div>
            </div>
          ) : confirmAction === 'quit' ? (
            <div className="notice-box error" style={{ textAlign: 'center' }}>
              <div style={{ marginBottom: '8px' }}>Quitter la partie en cours ?</div>
              <div className="grid-2">
                <button type="button" className="btn btn-danger" onClick={() => actions.navigate('home')}>
                  Oui, quitter
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setConfirmAction(null)}>
                  Annuler
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-congo-green"
              onClick={() => (engine.turnCount > 0 && engine.active ? setConfirmAction('restart') : restartGame())}
            >
              ↻ Nouvelle partie
            </button>
          )}
        </div>
      </div>
    </Screen>
  );
}
