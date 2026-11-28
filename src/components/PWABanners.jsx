import { useEffect, useState } from 'react';
import { PWAService } from '../services/PWAService.js';

/**
 * PWABanners — Bandeaux discrets pour :
 * 1) Statut hors ligne / reconnexion réseau
 * 2) Mise à jour disponible (jamais imposée pendant une partie en cours)
 * 3) Installation PWA (Android/Desktop via beforeinstallprompt + guide iOS Safari)
 */
export function PWABanners({ currentScreen }) {
  const [pwa, setPwa] = useState(() => PWAService.getState());
  const [dismissedInstall, setDismissedInstall] = useState(() => {
    try {
      return sessionStorage.getItem('mboka_install_dismissed') === '1';
    } catch (_) {
      return false;
    }
  });
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [justReconnected, setJustReconnected] = useState(false);

  useEffect(() => {
    let wasOffline = !PWAService.getState().online;
    return PWAService.subscribe((next) => {
      if (wasOffline && next.online) {
        setJustReconnected(true);
        setTimeout(() => setJustReconnected(false), 3200);
      }
      wasOffline = !next.online;
      setPwa(next);
    });
  }, []);

  const isInGame = currentScreen === 'game';
  const showInstallBanner =
    !isInGame &&
    !pwa.isStandalone &&
    !dismissedInstall &&
    (currentScreen === 'landing' || currentScreen === 'home') &&
    (pwa.canInstall || pwa.isIOS);

  const dismissInstall = () => {
    setDismissedInstall(true);
    try {
      sessionStorage.setItem('mboka_install_dismissed', '1');
    } catch (_) {}
  };

  return (
    <>
      {!pwa.online && (
        <div className="pwa-status-bar offline" role="status">
          📡 Mode hors ligne — Solo &amp; Multijoueur local disponibles (sync auto au retour)
        </div>
      )}

      {pwa.online && justReconnected && (
        <div className="pwa-status-bar online" role="status">
          ✅ Connexion rétablie — Synchronisation MBOKA PLAY active
        </div>
      )}

      {pwa.updateAvailable && !isInGame && (
        <div className="pwa-floating-banner update" role="alert">
          <span>🚀 Nouvelle version de <strong>MBOKA PLAY</strong> disponible</span>
          <button
            type="button"
            className="btn btn-congo-gold pwa-mini-btn"
            onClick={() => PWAService.applyUpdate()}
          >
            Actualiser
          </button>
        </div>
      )}

      {showInstallBanner && (
        <div className="pwa-floating-banner install">
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
            <img
              src="/icon-192.png"
              alt=""
              width="34"
              height="34"
              style={{ borderRadius: '9px', border: '1.5px solid #fbde4a', flexShrink: 0 }}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 900, fontSize: '0.84rem', lineHeight: 1.15 }}>
                Installer MBOKA PLAY
              </div>
              <div style={{ fontSize: '0.72rem', opacity: 0.88 }}>
                Accès plein écran depuis votre écran d&apos;accueil
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
            {pwa.canInstall ? (
              <button
                type="button"
                className="btn btn-congo-green pwa-mini-btn"
                onClick={() => PWAService.promptInstall()}
              >
                📲 Installer
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-congo-green pwa-mini-btn"
                onClick={() => setShowIOSGuide(true)}
              >
                📲 Comment installer
              </button>
            )}
            <button
              type="button"
              className="pwa-close-btn"
              aria-label="Fermer"
              onClick={dismissInstall}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {showIOSGuide && (
        <div className="modal-bg" onClick={() => setShowIOSGuide(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ textAlign: 'left' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
              <img
                src="/icon-192.png"
                alt="MBOKA PLAY"
                width="44"
                height="44"
                style={{ borderRadius: '11px', border: '2px solid #fbde4a' }}
              />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.08rem' }}>Installer sur iPhone / iPad</h3>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  Via Safari (iOS / iPadOS)
                </div>
              </div>
            </div>
            <ol style={{ margin: '0 0 14px', paddingLeft: '20px', fontSize: '0.86rem', lineHeight: 1.55 }}>
              <li>Touchez le bouton <strong>Partager</strong> (carré avec flèche vers le haut ⬆️) en bas de Safari.</li>
              <li>Faites défiler et touchez <strong>« Sur l&apos;écran d&apos;accueil »</strong> ➕.</li>
              <li>Touchez <strong>Ajouter</strong> en haut à droite : l&apos;icône <strong>MBOKA PLAY</strong> apparaît sur votre écran !</li>
            </ol>
            <button
              type="button"
              className="btn btn-congo-green"
              onClick={() => setShowIOSGuide(false)}
            >
              J&apos;ai compris
            </button>
          </div>
        </div>
      )}
    </>
  );
}
