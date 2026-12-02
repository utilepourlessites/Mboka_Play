import { useEffect, useRef, useState } from 'react';
import { useMalulo } from '../context/MaluloContext.jsx';
import { NzangoEngine } from '../engine/NzangoEngine.js';
import { SoundFX } from '../services/SoundFX.js';
import { KubaStrip, Screen } from '../components/ui/Primitives.jsx';
import { MiniGameStage } from '../components/MiniGameStage.jsx';
import { ConfettiBurst } from '../components/ConfettiBurst.jsx';

export function NzangoScreen() {
  const { state, actions } = useMalulo();
  const { profile, settings } = state;

  const [vsAI, setVsAI] = useState(true);
  const [aiLevel, setAiLevel] = useState(2);
  const [p1Pick, setP1Pick] = useState(null); // pour mode 2 joueurs local
  const [beat, setBeat] = useState(0);
  const [confirmAction, setConfirmAction] = useState(null);
  const [, setTick] = useState(0);

  const engineRef = useRef(null);
  if (!engineRef.current) engineRef.current = new NzangoEngine(vsAI, aiLevel);
  const engine = engineRef.current;

  useEffect(() => {
    const id = window.setInterval(() => setBeat((b) => (b + 1) % 4), 520);
    return () => clearInterval(id);
  }, []);

  const restart = (nextAI = vsAI, nextLvl = aiLevel) => {
    engineRef.current = new NzangoEngine(nextAI, nextLvl);
    setP1Pick(null);
    setConfirmAction(null);
    setTick((n) => n + 1);
  };

  const resolve = (f1, f2) => {
    const res = engine.playRound(f1, f2);
    if (!res.ok) return;
    if (res.finished) SoundFX.win();
    else if (res.matched) SoundFX.success();
    else SoundFX.nzangoClap();
    setP1Pick(null);
    setTick((n) => n + 1);
  };

  const handlePick = (foot) => {
    if (!engine.active) return;
    if (vsAI) {
      resolve(foot, engine.chooseAIFoot());
    } else if (!p1Pick) {
      setP1Pick(foot);
      SoundFX.land();
    } else {
      resolve(p1Pick, foot);
    }
  };

  const p1Name = profile.pseudo || 'Joueur 1';
  const p2Name = vsAI ? `Adversaire IA (Niv.${aiLevel})` : 'Joueur 2';

  return (
    <Screen label="Nzango MBOKA PLAY">
      <ConfettiBurst active={!engine.active && engine.winner === 0} />
      <KubaStrip />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '10px' }}>
        <button
          type="button"
          className="btn btn-congo-red"
          style={{ width: 'auto', minHeight: '40px', padding: '6px 14px', fontSize: '0.84rem' }}
          onClick={() => (engine.round > 1 && engine.active ? setConfirmAction('quit') : actions.navigate('home'))}
        >
          ← Retour
        </button>
        <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.2rem', color: '#fffbf4', textShadow: '0 2px 6px rgba(0,0,0,0.6)' }}>
          💃 Nzango (Jeu de pied)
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
          gameId="nzango"
          mode={settings.renderMode === '2d' ? '2d' : '3d'}
          profile={profile}
          sceneState={{ celebrate: !engine.active && engine.winner === 0 }}
          height={148}
          onFallback2D={() => actions.updateSetting('renderMode', '2d')}
        />
      </div>

      <div className="wood-panel" style={{ paddingTop: '14px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', justifyContent: 'center', marginBottom: '10px' }}>
          <button type="button" className={`pill ${vsAI ? 'active' : ''}`} onClick={() => { setVsAI(true); restart(true, aiLevel); }}>
            🤖 Solo vs IA
          </button>
          <button type="button" className={`pill ${!vsAI ? 'active' : ''}`} onClick={() => { setVsAI(false); restart(false, aiLevel); }}>
            👥 2 Joueurs (Local)
          </button>
          {vsAI && (
            <button type="button" className="pill" onClick={() => { const n = (aiLevel % 3) + 1; setAiLevel(n); restart(true, n); }}>
              🎯 IA Niv. {aiLevel}
            </button>
          )}
        </div>

        <div className="notice-box" style={{ fontSize: '0.75rem', marginBottom: '10px' }}>
          ⓘ Principe : frappez des mains en rythme et avancez le <strong>Pied Gauche</strong> ou <strong>Pied Droit</strong>. Variantes de comptage/équipe : <em>à confirmer</em>.
        </div>

        <div className="grid-2" style={{ marginBottom: '10px' }}>
          <div className={`p-badge ${engine.active && engine.attacker === 0 ? 'active' : ''}`} style={{ padding: '8px 10px' }}>
            <div className="p-badge-name">
              <span className="p-dot" style={{ background: '#009543' }} />
              <span>{p1Name} {engine.attacker === 0 ? '⚡' : ''}</span>
            </div>
            <div className="p-badge-nums"><strong>{engine.scores[0]}</strong> pts</div>
          </div>
          <div className={`p-badge ${engine.active && engine.attacker === 1 ? 'active' : ''}`} style={{ padding: '8px 10px' }}>
            <div className="p-badge-name">
              <span className="p-dot" style={{ background: '#dc241f' }} />
              <span>{p2Name} {engine.attacker === 1 ? '⚡' : ''}</span>
            </div>
            <div className="p-badge-nums"><strong>{engine.scores[1]}</strong> pts</div>
          </div>
        </div>

        {/* Scène de duel Nzango */}
        <div style={{
          background: 'linear-gradient(180deg, #d8844a 0%, #b35a2d 100%)',
          border: '2.5px solid #fbde4a',
          borderRadius: '18px',
          padding: '16px 12px',
          textAlign: 'center',
          color: '#fffbf4',
          marginBottom: '12px',
        }}>
          <div style={{ fontSize: '0.76rem', fontWeight: 800, marginBottom: '6px' }}>
            {engine.active ? `Échange ${engine.round} / ${engine.maxRounds}` : 'Fin du duel !'}
            {' • '}
            {['👏', '🎶', '👏', '🥁'][beat]}
          </div>

          {engine.lastRound ? (
            <div style={{ fontSize: '1.15rem', fontWeight: 900, margin: '6px 0' }}>
              {p1Name}: {engine.lastRound.p1 === 'L' ? '🦶 Gauche' : '🦶 Droit'}
              {' vs '}
              {p2Name}: {engine.lastRound.p2 === 'L' ? '🦶 Gauche' : '🦶 Droit'}
              <div style={{ fontSize: '0.82rem', color: '#fbde4a', marginTop: '4px' }}>
                {engine.lastRound.matched ? 'Pieds identiques ! Point Attaquant' : 'Contré ! Le défenseur marque et prend la main'}
              </div>
            </div>
          ) : (
            <div style={{ fontSize: '0.9rem', fontWeight: 700, margin: '8px 0' }}>
              Choisissez votre pied au rythme du clap !
            </div>
          )}

          {!engine.active && (
            <div style={{ fontSize: '1.1rem', fontWeight: 900, color: '#fbde4a', marginTop: '6px' }}>
              {engine.winner === 'draw' ? '🤝 Égalité !' : `🏆 Victoire de ${engine.winner === 0 ? p1Name : p2Name} !`}
            </div>
          )}
        </div>

        {engine.active && (
          <>
            {!vsAI && (
              <div style={{ textAlign: 'center', fontWeight: 800, fontSize: '0.82rem', marginBottom: '8px' }}>
                {p1Pick ? `Passez à ${p2Name} (caché) — choisissez votre pied :` : `${p1Name} — choisissez votre pied en secret :`}
              </div>
            )}
            <div className="grid-2">
              <button type="button" className="btn btn-congo-green" onClick={() => handlePick('L')}>
                🦶 Pied Gauche
              </button>
              <button type="button" className="btn btn-congo-orange" onClick={() => handlePick('R')}>
                🦶 Pied Droit
              </button>
            </div>
          </>
        )}

        <div className="stack" style={{ marginTop: '12px', gap: '8px' }}>
          {confirmAction === 'quit' ? (
            <div className="notice-box error" style={{ textAlign: 'center' }}>
              <div style={{ marginBottom: '8px' }}>Quitter le duel Nzango ?</div>
              <div className="grid-2">
                <button type="button" className="btn btn-danger" onClick={() => actions.navigate('home')}>Oui, quitter</button>
                <button type="button" className="btn btn-secondary" onClick={() => setConfirmAction(null)}>Annuler</button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn btn-secondary" onClick={() => restart()}>
              ↻ Nouvelle manche
            </button>
          )}
        </div>
      </div>
    </Screen>
  );
}
