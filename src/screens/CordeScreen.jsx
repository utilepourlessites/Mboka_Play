import { useEffect, useRef, useState } from 'react';
import { useMalulo } from '../context/MaluloContext.jsx';
import { CordeEngine } from '../engine/CordeEngine.js';
import { SoundFX } from '../services/SoundFX.js';
import { KubaStrip, Screen } from '../components/ui/Primitives.jsx';
import { MiniGameStage } from '../components/MiniGameStage.jsx';
import { ConfettiBurst } from '../components/ConfettiBurst.jsx';

export function CordeScreen() {
  const { state, actions } = useMalulo();
  const { profile, settings } = state;

  const engineRef = useRef(null);
  if (!engineRef.current) engineRef.current = new CordeEngine();
  const cursorRef = useRef(null);
  const [snap, setSnap] = useState({
    level: 'Chevilles',
    expected: '1 pied',
    score: 0,
    lives: 3,
    streak: 0,
    active: true,
    won: false,
    feedback: '',
  });
  const [confirmQuit, setConfirmQuit] = useState(false);

  useEffect(() => {
    let rafId = 0;
    let prev = performance.now();
    let lastKey = '';
    const loop = (now) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      if (!document.hidden) {
        const eng = engineRef.current;
        eng.step(dt);
        if (cursorRef.current) {
          cursorRef.current.style.left = `calc(${Math.round(eng.phase * 100)}% - 8px)`;
        }
        const level = eng.getCurrentLevel().label;
        const expected = eng.getExpectedAction();
        const key = `${level}_${expected}_${eng.score}_${eng.lives}_${eng.streak}_${eng.active}_${eng.won}_${eng.lastFeedback}`;
        if (key !== lastKey) {
          lastKey = key;
          setSnap({
            level,
            expected,
            score: eng.score,
            lives: eng.lives,
            streak: eng.streak,
            active: eng.active,
            won: eng.won,
            feedback: eng.lastFeedback,
          });
        }
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const jump = (action) => {
    const res = engineRef.current.attemptJump(action);
    if (res.won) SoundFX.win();
    else if (res.ok) SoundFX.hop();
    else SoundFX.error();
  };

  const reset = () => {
    engineRef.current = new CordeEngine();
  };

  return (
    <Screen label="Élastique et Corde à sauter MBOKA PLAY">
      <ConfettiBurst active={snap.won} />
      <KubaStrip />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '10px' }}>
        <button
          type="button"
          className="btn btn-congo-red"
          style={{ width: 'auto', minHeight: '40px', padding: '6px 14px', fontSize: '0.84rem' }}
          onClick={() => (snap.active && snap.score > 0 ? setConfirmQuit(true) : actions.navigate('home'))}
        >
          ← Retour
        </button>
        <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.15rem', color: '#fffbf4', textShadow: '0 2px 6px rgba(0,0,0,0.6)' }}>
          🪢 Élastique &amp; Corde
        </h2>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            type="button"
            className="btn btn-icon"
            aria-label="Vue 3D ou 2D"
            style={{ fontSize: '0.78rem', fontWeight: 900 }}
            onClick={() => actions.updateSetting('renderMode', settings.renderMode === '2d' ? '3d' : '2d')}
          >
            {settings.renderMode === '2d' ? '2D' : '3D'}
          </button>
          <button type="button" className="btn btn-icon" aria-label="Musique" onClick={() => actions.updateSetting('music', !settings.music)}>
            {settings.music ? '🎵' : '🔇'}
          </button>
        </div>
      </div>

      <div style={{ marginBottom: '10px' }}>
        <MiniGameStage
          gameId="corde"
          mode={settings.renderMode === '2d' ? '2d' : '3d'}
          profile={profile}
          sceneState={{ expected: snap.expected, celebrate: snap.won }}
          height={148}
          onFallback2D={() => actions.updateSetting('renderMode', '2d')}
        />
      </div>

      <div className="wood-panel" style={{ paddingTop: '14px' }}>
        <div className="notice-box" style={{ fontSize: '0.74rem', marginBottom: '8px' }}>
          ⓘ Sautez quand le curseur passe dans la zone verte centrale. Variantes locales : <em>à confirmer</em>.
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '0.85rem', marginBottom: '10px' }}>
          <span>Hauteur : <strong>{snap.level}</strong></span>
          <span>Score : <strong>{snap.score}</strong></span>
          <span>{'❤️'.repeat(Math.max(0, snap.lives))}</span>
        </div>

        {/* Barre de tempo */}
        <div style={{
          position: 'relative',
          height: '28px',
          borderRadius: '999px',
          background: '#e6d5bc',
          border: '2px solid #c47b42',
          overflow: 'hidden',
          marginBottom: '12px',
        }}>
          <div style={{
            position: 'absolute',
            left: '32%',
            width: '36%',
            top: 0,
            bottom: 0,
            background: 'rgba(0, 149, 67, 0.35)',
            borderLeft: '2px dashed #009543',
            borderRight: '2px dashed #009543',
          }} />
          <div
            ref={cursorRef}
            style={{
              position: 'absolute',
              left: 'calc(0% - 8px)',
              top: '3px',
              width: '16px',
              height: '18px',
              borderRadius: '999px',
              background: '#dc241f',
              border: '2px solid #fbde4a',
            }}
          />
        </div>

        <div style={{ textAlign: 'center', marginBottom: '10px' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Prochain saut attendu :</div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.35rem', fontWeight: 800, color: 'var(--congo-green)' }}>
            {snap.active ? snap.expected : snap.won ? '🏆 Victoire !' : 'Partie terminée'}
          </div>
          {snap.feedback && (
            <div style={{ fontSize: '0.8rem', fontWeight: 700, marginTop: '4px' }}>{snap.feedback}</div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
          <button type="button" className="btn btn-congo-green" disabled={!snap.active} onClick={() => jump('1 pied')}>
            🦶 1 pied
          </button>
          <button type="button" className="btn btn-congo-blue" disabled={!snap.active} onClick={() => jump('2 pieds')}>
            👣 2 pieds
          </button>
          <button type="button" className="btn btn-congo-orange" disabled={!snap.active} onClick={() => jump('Croisé')}>
            ✨ Croisé
          </button>
        </div>

        {confirmQuit ? (
          <div className="notice-box error" style={{ marginTop: '10px', textAlign: 'center' }}>
            <div style={{ marginBottom: '8px' }}>Quitter la partie ?</div>
            <div className="grid-2">
              <button type="button" className="btn btn-danger" onClick={() => actions.navigate('home')}>Oui, quitter</button>
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmQuit(false)}>Annuler</button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn btn-secondary" style={{ marginTop: '10px' }} onClick={reset}>
            ↻ Recommencer
          </button>
        )}
      </div>
    </Screen>
  );
}
