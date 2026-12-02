import { useEffect, useRef, useState } from 'react';
import { useMalulo } from '../context/MaluloContext.jsx';
import { MboteEngine } from '../engine/MboteEngine.js';
import { SoundFX } from '../services/SoundFX.js';
import { KubaStrip, Screen } from '../components/ui/Primitives.jsx';
import { MiniGameStage } from '../components/MiniGameStage.jsx';
import { ConfettiBurst } from '../components/ConfettiBurst.jsx';

export function MboteScreen() {
  const { state, actions } = useMalulo();
  const { profile, settings } = state;

  const [playersCount, setPlayersCount] = useState(1);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [hud, setHud] = useState({ s0: 0, s1: 0, shots: 6, activePlayer: 0, active: true, winner: null, pct: 0 });

  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  if (!engineRef.current) engineRef.current = new MboteEngine(playersCount);
  const aimRef = useRef({ angle: -Math.PI / 2, power: 0.06, dir: 1, charging: false });

  const resetGame = (count = playersCount) => {
    engineRef.current = new MboteEngine(count);
    aimRef.current = { angle: -Math.PI / 2, power: 0.06, dir: 1, charging: false };
    setHud({ s0: 0, s1: 0, shots: engineRef.current.shotsLeft, activePlayer: 0, active: true, winner: null, pct: 0 });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    let rafId = 0;
    let prev = performance.now();
    let lastHudKey = '';
    let wasActive = engineRef.current.active;

    const frame = (now) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const eng = engineRef.current;
      const aim = aimRef.current;

      if (!document.hidden) {
        if (aim.charging) {
          aim.power += aim.dir * dt * 1.45;
          if (aim.power >= 2) { aim.power = 2; aim.dir = -1; }
          else if (aim.power <= 0.04) { aim.power = 0.04; aim.dir = 1; }
        }

        const prevScore = eng.scores[0] + eng.scores[1];
        eng.step(dt);
        const newScore = eng.scores[0] + eng.scores[1];
        if (newScore > prevScore) SoundFX.marbleHit();
        if (!eng.active && wasActive) {
          SoundFX.win();
        }
        wasActive = eng.active;

        const pct = aim.charging ? Math.round(aim.power * 100) : 0;
        const hudKey = `${eng.scores[0]}_${eng.scores[1]}_${eng.shotsLeft}_${eng.activePlayer}_${eng.active}_${eng.winner}_${pct}`;
        if (hudKey !== lastHudKey) {
          lastHudKey = hudKey;
          setHud({
            s0: eng.scores[0],
            s1: eng.scores[1],
            shots: eng.shotsLeft,
            activePlayer: eng.activePlayer,
            active: eng.active,
            winner: eng.winner,
            pct,
          });
        }

      // Dessin du cercle de terre rouge & des billes
      const W = canvas.width;
      const H = canvas.height;
      const cx = W / 2;
      const cy = H * 0.44;
      const scale = Math.min(W, H) * 0.27;

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#b9582a';
      ctx.fillRect(0, 0, W, H);

      // Cercle tracé au sol
      ctx.beginPath();
      ctx.arc(cx, cy, eng.circleRadius * scale, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 248, 232, 0.08)';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#fff6e6';
      ctx.stroke();

      // Billes cibles
      for (const t of eng.targets) {
        if (!t.active) continue;
        const tx = cx + t.x * scale;
        const ty = cy + t.y * scale;
        ctx.beginPath();
        ctx.arc(tx, ty, 11, 0, Math.PI * 2);
        ctx.fillStyle = t.color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#241711';
        ctx.stroke();
      }

      // Calot du joueur
      const sx = cx + eng.shooter.x * scale;
      const sy = cy + eng.shooter.y * scale;
      ctx.beginPath();
      ctx.arc(sx, sy, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#fffbf4';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#009543';
      ctx.stroke();

      // Flèche de visée
      if (eng.active && !eng.shooter.moving) {
        const len = aim.charging ? 36 + aim.power * 55 : 44;
        ctx.save();
        ctx.strokeStyle = aim.charging ? '#fbde4a' : '#fff6e6';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(aim.angle) * len, sy + Math.sin(aim.angle) * len);
        ctx.stroke();
        ctx.restore();
      }

      }
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const releaseShot = () => {
    const aim = aimRef.current;
    if (!aim.charging) return;
    aim.charging = false;
    SoundFX.throwStone();
    engineRef.current.launch(aim.angle, aim.power);
  };

  return (
    <Screen label="Jeu de Billes Mboté MBOKA PLAY">
      <ConfettiBurst active={!hud.active && (playersCount === 1 ? hud.s0 >= 3 : hud.winner === 0)} />
      <KubaStrip />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '10px' }}>
        <button
          type="button"
          className="btn btn-congo-red"
          style={{ width: 'auto', minHeight: '40px', padding: '6px 14px', fontSize: '0.84rem' }}
          onClick={() => (hud.active ? setConfirmQuit(true) : actions.navigate('home'))}
        >
          ← Retour
        </button>
        <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.2rem', color: '#fffbf4', textShadow: '0 2px 6px rgba(0,0,0,0.6)' }}>
          🔮 Billes / Mboté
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
          gameId="mbote"
          mode={settings.renderMode === '2d' ? '2d' : '3d'}
          profile={profile}
          sceneState={{ celebrate: !hud.active && hud.s0 >= 3 }}
          height={138}
          onFallback2D={() => actions.updateSetting('renderMode', '2d')}
        />
      </div>

      <div className="wood-panel" style={{ paddingTop: '14px' }}>
        <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', marginBottom: '8px' }}>
          <button type="button" className={`pill ${playersCount === 1 ? 'active' : ''}`} onClick={() => { setPlayersCount(1); resetGame(1); }}>
            🧑 Solo (6 tirs)
          </button>
          <button type="button" className={`pill ${playersCount === 2 ? 'active' : ''}`} onClick={() => { setPlayersCount(2); resetGame(2); }}>
            👥 2 Joueurs
          </button>
        </div>

        <div className="notice-box" style={{ fontSize: '0.74rem', marginBottom: '8px' }}>
          ⓘ Éjectez les billes hors du cercle (puissance 0–200%). Variantes (triangle, pot) : <em>à confirmer</em>.
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '0.84rem', marginBottom: '8px' }}>
          <span>{profile.pseudo || 'J1'}: <strong>{hud.s0}</strong></span>
          {playersCount === 2 && <span>J2: <strong>{hud.s1}</strong></span>}
          <span>Tirs restants : <strong>{hud.shots}</strong></span>
        </div>

        <canvas
          ref={canvasRef}
          width={360}
          height={290}
          style={{ width: '100%', height: 'auto', borderRadius: '14px', border: '2.5px solid #c47b42', display: 'block', touchAction: 'none' }}
          onPointerDown={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const sx = ((e.clientX - rect.left) / rect.width) * 360;
            const sy = ((e.clientY - rect.top) / rect.height) * 290;
            const cx = 180;
            const cy = 290 * 0.44 + 1.55 * (Math.min(360, 290) * 0.27);
            aimRef.current.angle = Math.atan2(sy - cy, sx - cx);
          }}
        />

        {!hud.active && (
          <div style={{ textAlign: 'center', fontWeight: 900, fontSize: '1rem', color: 'var(--congo-green)', marginTop: '8px' }}>
            {playersCount === 1
              ? hud.s0 >= 3 ? `🏆 Bravo ! ${hud.s0}/5 billes éjectées !` : `Fin de partie : ${hud.s0}/5 billes.`
              : hud.winner === 'draw' ? '🤝 Égalité !' : `🏆 Victoire de ${hud.winner === 0 ? (profile.pseudo || 'J1') : 'Joueur 2'} !`}
          </div>
        )}

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '10px' }}>
          <button type="button" className="btn btn-icon aim-nudge-btn" aria-label="Viser à gauche" onClick={() => { aimRef.current.angle -= 0.1; }}>↺</button>
          <button type="button" className="btn btn-icon aim-nudge-btn" aria-label="Viser à droite" onClick={() => { aimRef.current.angle += 0.1; }}>↻</button>
          <button
            type="button"
            className="btn btn-congo-green"
            disabled={!hud.active}
            onPointerDown={() => { aimRef.current.charging = true; aimRef.current.power = 0.06; aimRef.current.dir = 1; }}
            onPointerUp={releaseShot}
            onPointerLeave={releaseShot}
            onPointerCancel={releaseShot}
          >
            {hud.pct > 0 ? `🔥 TIRER (${hud.pct}%)` : '🪨 MAINTENIR & TIRER'}
          </button>
        </div>

        {confirmQuit ? (
          <div className="notice-box error" style={{ marginTop: '10px', textAlign: 'center' }}>
            <div style={{ marginBottom: '8px' }}>Quitter la partie de Billes ?</div>
            <div className="grid-2">
              <button type="button" className="btn btn-danger" onClick={() => actions.navigate('home')}>Oui, quitter</button>
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmQuit(false)}>Annuler</button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn btn-secondary" style={{ marginTop: '8px' }} onClick={() => resetGame()}>
            ↻ Recommencer
          </button>
        )}
      </div>
    </Screen>
  );
}
