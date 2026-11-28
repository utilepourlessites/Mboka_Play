import { useEffect, useState } from 'react';

/**
 * SplashScreen — Écran de lancement immersif MBOKA PLAY.
 * Léger, culturel (scène d'enfants congolais + logo animé), rapide (~1.1s)
 * et jamais bloquant (un tap/clic permet de passer immédiatement).
 */
export function SplashScreen({ onlineReady, isOnline, onDone }) {
  const [progress, setProgress] = useState(18);
  const [statusText, setStatusText] = useState('Préparation des terrains…');
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => {
      setProgress(58);
      setStatusText(isOnline ? 'Connexion à MBOKA PLAY…' : 'Mode hors ligne prêt…');
    }, 320);

    const t2 = setTimeout(() => {
      setProgress(92);
      setStatusText(onlineReady ? 'Multijoueur & Profil synchronisés' : 'Prêt à jouer !');
    }, 760);

    const t3 = setTimeout(() => {
      setProgress(100);
      setExiting(true);
    }, 1080);

    const t4 = setTimeout(() => {
      onDone?.();
    }, 1360);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [onlineReady, isOnline, onDone]);

  const skipNow = () => {
    setExiting(true);
    setTimeout(() => onDone?.(), 160);
  };

  return (
    <div
      className={`splash-overlay ${exiting ? 'splash-exit' : ''}`}
      role="status"
      aria-label="Chargement de MBOKA PLAY"
      onClick={skipNow}
    >
      <div className="splash-bg" aria-hidden="true" />
      <div className="splash-content">
        <div className="splash-kuba" aria-hidden="true" />
        <img
          src="/logo-mboka.png"
          alt="Logo MBOKA PLAY"
          className="splash-logo"
          width="112"
          height="112"
        />
        <h1 className="splash-title">MBOKA PLAY</h1>
        <p className="splash-tagline">Les jeux de notre enfance reviennent !</p>
        <div className="splash-pill">🇨🇬 République du Congo • Marelle • Kédé • Suwe • Tuumatu</div>

        <div className="splash-progress-wrap">
          <div className="splash-progress-track">
            <div className="splash-progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <div className="splash-status">{statusText}</div>
        </div>
      </div>
    </div>
  );
}
