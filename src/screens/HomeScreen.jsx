import { lazy, Suspense, useCallback, useState } from 'react';
import { useMalulo } from '../context/MaluloContext.jsx';
import { getVariantConfig, listVariants } from '../engine/VariantsCatalog.js';
import { KubaStrip, Screen } from '../components/ui/Primitives.jsx';
import { GamePreviewModal } from '../components/GamePreviewModal.jsx';
import { BoardThumbnail } from '../components/BoardThumbnail.jsx';

const HomeCourtyard3D = lazy(() =>
  import('../components/HomeCourtyard3D.jsx').then((m) => ({ default: m.HomeCourtyard3D }))
);

export function HomeScreen() {
  const { state, actions } = useMalulo();
  const { profile, settings, onlineReady } = state;
  const [previewVariant, setPreviewVariant] = useState(null);
  const [catFilter, setCatFilter] = useState('all'); // all | marelle | cour
  const [hero3DFailed, setHero3DFailed] = useState(false);
  const handleHero3DUnavailable = useCallback(() => setHero3DFailed(true), []);
  // La scène 3D d'accueil suit le mode de rendu choisi (2D Performance = image légère)
  const use3DHero = settings.renderMode !== '2d' && !hero3DFailed;

  const variants = listVariants();
  const visibleVariants = variants.filter((v) => {
    if (catFilter === 'marelle') return !DEDICATED_SCREENS.has(v.category);
    if (catFilter === 'cour') return DEDICATED_SCREENS.has(v.category);
    return true;
  });
  const activeVariant = getVariantConfig(settings.variant || 'classic');
  const xpInLevel = (profile.xp || 0) % 120;
  const xpPct = Math.round((xpInLevel / 120) * 100);

  const DEDICATED_SCREENS = new Set(['awale', 'nzango', 'mbote', 'corde']);

  const launchVariant = (v) => {
    setPreviewVariant(null);
    actions.updateSetting('variant', v.id);
    if (DEDICATED_SCREENS.has(v.category)) {
      actions.navigate(v.category);
      return;
    }
    actions.updateSetting('boardType', v.defaultBoard);
    actions.updateSetting('xRule', v.xRule);
    actions.startLocalOrAIGame('solo', null, {
      variant: v.id,
      boardType: v.defaultBoard,
      xRule: v.xRule,
    });
  };

  return (
    <Screen label="Accueil MBOKA PLAY">
      <KubaStrip />

      <div className="hero-header">
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '12px', justifyContent: 'center', marginBottom: '4px' }}>
          <img
            src="/logo-mboka.png"
            alt="Logo MBOKA PLAY"
            width="58"
            height="58"
            style={{
              borderRadius: '16px',
              border: '2.5px solid #FBDE4A',
              boxShadow: '0 6px 18px rgba(0, 0, 0, 0.35)',
              flexShrink: 0,
            }}
          />
          <div style={{ textAlign: 'left' }}>
            <div className="heritage-pill" style={{ marginBottom: '2px' }}>🇨🇬 République du Congo</div>
            <h1 className="hero-title" style={{ margin: 0, lineHeight: 1.05 }}>MBOKA PLAY</h1>
          </div>
        </div>
        <p className="hero-tagline">Les jeux de notre enfance reviennent !</p>
        <p className="hero-subtitle">Une plateforme. Plusieurs jeux. Des souvenirs à partager.</p>
      </div>

      <div className="home-main-grid">
        <div>
          {use3DHero ? (
            <div className="hero-window hero-window--3d" role="img" aria-label="Cour congolaise en 3D : maisons, palmiers et enfants qui jouent à la marelle">
              <Suspense fallback={null}>
                <HomeCourtyard3D
                  quality={settings.graphicsQuality || 'high'}
                  paused={Boolean(previewVariant)}
                  onUnavailable={handleHero3DUnavailable}
                />
              </Suspense>
              <span className="hero-window-badge">🇨🇬 Brazzaville • La cour des jeux</span>
            </div>
          ) : (
            <div className="hero-window" role="img" aria-label="Cour africaine MBOKA PLAY à Brazzaville">
              <span className="hero-window-badge">🇨🇬 Brazzaville • Marelle &amp; Jeux Traditionnels</span>
            </div>
          )}

          <div className="profile-mini-bar">
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <strong>{profile.pseudo}</strong>
                <span className="balance-chip">Niv. {profile.level || 1} ⭐</span>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                  🏆 {profile.wins || 0} • {profile.bestScore} pts
                </span>
              </div>
              <div className="xp-bar-track" aria-label={`Expérience ${xpPct}%`}>
                <div className="xp-bar-fill" style={{ width: `${Math.max(8, xpPct)}%` }} />
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                className="btn btn-icon"
                style={{ width: 36, minWidth: 36, height: 36, minHeight: 36, fontSize: '0.95rem' }}
                title="Changer de fond d'écran"
                aria-label="Changer de fond d'écran"
                onClick={() => {
                  const order = ['mboka', 'brazza', 'terre', 'sable'];
                  const next = order[(order.indexOf(settings.wallpaper || 'mboka') + 1) % order.length];
                  actions.updateSetting('wallpaper', next);
                }}
              >
                🖼️
              </button>
              <button
                type="button"
                className="btn btn-icon"
                style={{ width: 36, minWidth: 36, height: 36, minHeight: 36, fontSize: '0.95rem' }}
                title="Activer / Couper la musique"
                aria-label="Musique"
                onClick={() => actions.updateSetting('music', !settings.music)}
              >
                {settings.music ? '🎵' : '🔇'}
              </button>
              <span
                className={`status-dot ${onlineReady ? 'online' : 'offline'}`}
                title={onlineReady ? 'En ligne' : 'Mode Invité Local'}
              />
            </div>
          </div>
        </div>

        <div className="wood-panel" style={{ paddingTop: '16px', marginTop: '8px' }}>
          <div className="wood-panel-banner">🎯 Choisissez votre jeu</div>
          <p style={{ margin: '0 0 8px', fontSize: '0.76rem', color: 'var(--text-muted)', textAlign: 'center' }}>
            Touchez une carte pour ouvrir la <strong>prévisualisation animée</strong> de son terrain :
          </p>

          <div className="pills" style={{ marginBottom: '8px' }}>
            <button type="button" className={`pill ${catFilter === 'all' ? 'active' : ''}`} onClick={() => setCatFilter('all')}>
              Tous ({variants.length})
            </button>
            <button type="button" className={`pill ${catFilter === 'marelle' ? 'active' : ''}`} onClick={() => setCatFilter('marelle')}>
              Marelles (6)
            </button>
            <button type="button" className={`pill ${catFilter === 'cour' ? 'active' : ''}`} onClick={() => setCatFilter('cour')}>
              Jeux de cour (4)
            </button>
          </div>

          <div className="game-card-grid">
            {visibleVariants.map((v) => {
              const isSelected = (settings.variant || 'classic') === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  className={`game-card ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => setPreviewVariant(v)}
                  aria-label={`Aperçu de ${v.name}`}
                >
                  <span className="game-card-thumb">
                    <BoardThumbnail
                      boardType={v.defaultBoard}
                      sand={v.defaultBoard === 'C'}
                      highlightDoubles={v.usesDoubleCells}
                      size={58}
                    />
                  </span>
                  <span className="game-card-name">{v.shortName}</span>
                  <span className="game-card-meta">
                    {v.cellsCount} cases • {v.minPlayers}–{v.maxPlayers} j.
                  </span>
                  <span className="game-card-cta">👁 Aperçu</span>
                </button>
              );
            })}
          </div>

          <div className="stack" style={{ gap: '9px' }}>
            <button
              type="button"
              className="btn btn-congo-green btn-hero-play"
              onClick={() => (DEDICATED_SCREENS.has(activeVariant.category) ? actions.navigate(activeVariant.category) : actions.startLocalOrAIGame('solo'))}
            >
              ▶ JOUER ({activeVariant.shortName}{DEDICATED_SCREENS.has(activeVariant.category) ? '' : ` • ${settings.renderMode === '2d' ? '2D' : '3D'}`})
            </button>

            <div className="grid-2">
              <button type="button" className="btn btn-congo-blue" onClick={() => actions.navigate('auth')}>
                🔐 {profile.isGuest ? 'Connexion' : 'Mon Compte'}
              </button>
              <button type="button" className="btn btn-congo-orange" onClick={() => actions.navigate('environments')}>
                🌍 Décors 3D
              </button>
            </div>

            <div className="grid-2">
              <button type="button" className="btn btn-congo-purple" onClick={() => actions.navigate('tutorial')}>
                📖 Règles du Jeu
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  actions.setSettingsReturnScreen('home');
                  actions.navigate('settings');
                }}
              >
                ⚙️ Paramètres
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="tile-grid">
        <button type="button" className="game-tile" onClick={() => actions.navigate('community')}>
          <span className="tile-badge teal">🌐</span>
          <span className="tile-title">Communauté &amp; En ligne</span>
          <span className="tile-sub">
            {(state.community?.players || []).filter((p) => p.status !== 'offline' && p.uid !== state.community?.myUid).length} en ligne • Invitations
          </span>
        </button>

        <button type="button" className="game-tile" onClick={() => actions.navigate('missions')}>
          <span className="tile-badge clay">🗺️</span>
          <span className="tile-title">Missions (30 Étapes)</span>
          <span className="tile-sub">Étape {profile.missionStage || 1}/30 • 1 🏆 / 5 niv.</span>
        </button>

        <button type="button" className="game-tile" onClick={() => actions.navigate('competition')}>
          <span className="tile-badge gold">🏆</span>
          <span className="tile-title">Compétitions</span>
          <span className="tile-sub">Coupe 4×4 → Finale</span>
        </button>

        <button type="button" className="game-tile" onClick={() => actions.navigate('modes')}>
          <span className="tile-badge blue">👥</span>
          <span className="tile-title">Multijoueur &amp; Modes</span>
          <span className="tile-sub">Solo, Local 2–6J, IA &amp; Salles</span>
        </button>
      </div>

      <GamePreviewModal
        variant={previewVariant}
        settings={settings}
        profile={profile}
        onSelectOther={(v) => setPreviewVariant(v)}
        onPlay={launchVariant}
        onRules={(v) => {
          setPreviewVariant(null);
          actions.updateSetting('variant', v.id);
          actions.navigate('tutorial');
        }}
        onClose={() => setPreviewVariant(null)}
      />
    </Screen>
  );
}
