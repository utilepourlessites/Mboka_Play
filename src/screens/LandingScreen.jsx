import { useMalulo } from '../context/MaluloContext.jsx';
import { KubaStrip, Screen } from '../components/ui/Primitives.jsx';

/**
 * LandingScreen — Page publique épurée de MBOKA PLAY.
 * Laisse respirer le fond d'écran Brazzaville / Congo avec un accès direct :
 * Créer mon profil ou Se connecter (sans mode invité).
 */
export function LandingScreen() {
  const { actions } = useMalulo();

  const openAuth = (tab) => {
    actions.setAuthTab(tab);
    actions.navigate('auth');
  };

  return (
    <>
      <div className="auth-backdrop" aria-hidden="true" />
      <Screen label="Page publique MBOKA PLAY">
        <div style={{ position: 'relative', zIndex: 2, flex: 1, display: 'flex', flexDirection: 'column' }}>
          <KubaStrip />

          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '18px 0 24px',
              gap: '20px',
            }}
          >
            <div className="hero-header" style={{ marginTop: '10px' }}>
              <img
                src="/logo-mboka.png"
                alt="Logo MBOKA PLAY"
                width="84"
                height="84"
                style={{
                  borderRadius: '22px',
                  border: '3px solid #FBDE4A',
                  boxShadow: '0 10px 26px rgba(0, 0, 0, 0.42)',
                  marginBottom: '8px',
                  display: 'inline-block',
                }}
              />
              <div className="heritage-pill">🇨🇬 République du Congo</div>
              <h1 className="hero-title">MBOKA PLAY</h1>
              <p className="hero-subtitle">Les jeux de notre enfance reviennent !</p>
            </div>

            <div
              className="wood-panel"
              style={{
                width: '100%',
                maxWidth: '420px',
                margin: 'auto 0 8px',
                textAlign: 'center',
              }}
            >
              <div className="wood-panel-banner">Bienvenue sur MBOKA PLAY</div>
              <p style={{ margin: '0 0 14px', fontSize: '0.86rem', color: 'var(--text-main)' }}>
                Marelle • Kédé • Suwe • Tuumatu • Missions &amp; Coupes
              </p>

              <div className="stack" style={{ gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-congo-green btn-hero-play"
                  onClick={() => openAuth('register')}
                >
                  ✨ CRÉER MON PROFIL
                </button>

                <button type="button" className="btn btn-congo-blue" onClick={() => openAuth('login')}>
                  🔐 SE CONNECTER
                </button>
              </div>
            </div>
          </div>
        </div>
      </Screen>
    </>
  );
}
