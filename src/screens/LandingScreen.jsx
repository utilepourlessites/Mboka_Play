import { useMalulo } from '../context/MaluloContext.jsx';
import { KubaStrip, Screen } from '../components/ui/Primitives.jsx';

/**
 * LandingScreen — Page publique MBOKA PLAY.
 * Propose clairement les deux modes :
 *  - Mode En Ligne (Compte joueur Supabase : Communauté, Présence, Invitations, Multijoueur & Sync Cloud)
 *  - Mode Local (Jouer sans compte en ligne : Solo, Local 2-6J, IA, Missions — progression locale)
 */
export function LandingScreen() {
  const { state, actions } = useMalulo();
  const { profile } = state;

  const openAuth = (tab) => {
    actions.setAuthTab(tab);
    actions.navigate('auth');
  };

  const enterLocalMode = () => {
    actions.enterLocalMode();
  };

  const isAlreadyOnline = profile?.accountMode === 'online' && !profile?.isGuest;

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
              padding: '16px 0 22px',
              gap: '18px',
            }}
          >
            <div className="hero-header" style={{ marginTop: '8px' }}>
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
                maxWidth: '430px',
                margin: 'auto 0 8px',
                textAlign: 'center',
              }}
            >
              <div className="wood-panel-banner">Bienvenue sur MBOKA PLAY</div>
              <p style={{ margin: '0 0 12px', fontSize: '0.84rem', color: 'var(--text-main)' }}>
                Marelle • Kédé • Suwe • Tuumatu • Communauté &amp; Coupes
              </p>

              <div className="stack" style={{ gap: '9px' }}>
                {isAlreadyOnline ? (
                  <button
                    type="button"
                    className="btn btn-congo-green btn-hero-play"
                    onClick={() => actions.navigate('home')}
                  >
                    ▶ CONTINUER ({profile.pseudo})
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="btn btn-congo-green btn-hero-play"
                      onClick={() => openAuth('register')}
                    >
                      ✨ CRÉER UN COMPTE EN LIGNE
                    </button>

                    <button type="button" className="btn btn-congo-blue" onClick={() => openAuth('login')}>
                      🔐 SE CONNECTER
                    </button>
                  </>
                )}

                <button type="button" className="btn btn-secondary" onClick={enterLocalMode}>
                  🎮 JOUER EN LOCAL (Sans compte)
                </button>
              </div>

              <div style={{ marginTop: '9px', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                Mode Local : Solo, Local 2–6J &amp; IA sans e-mail • Mode En Ligne : Communauté, Invitations &amp; Sync Cloud
              </div>
            </div>
          </div>
        </div>
      </Screen>
    </>
  );
}
