import { useMalulo } from '../context/MaluloContext.jsx';
import { Screen, TopBar } from '../components/ui/Primitives.jsx';

export const ENVIRONMENTS = [
  {
    id: 'traditional',
    name: 'Cour de village africain',
    tag: 'Terre rouge • Maisons & Palmiers',
    desc: 'Une grande cour centrale en terre battue ocre entourée de maisons, d’arbres et d’habitants chaleureux.',
    gradient: 'linear-gradient(180deg, #62b6cb 0%, #c87b46 42%, #b55928 100%)',
    accent: '#009543',
    icon: '🏘️',
  },
  {
    id: 'sand',
    name: "Cour d'école (Sable)",
    tag: 'Sable doré • Sillons au bâton',
    desc: 'Cour de récréation ensoleillée avec grille tracée dans le sable et camarades en uniforme qui applaudissent.',
    gradient: 'linear-gradient(180deg, #74c0fc 0%, #dfca9f 44%, #c6a772 100%)',
    accent: '#1d64d8',
    icon: '🏫',
  },
  {
    id: 'sunset',
    name: 'Cour familiale (Fin de journée)',
    tag: 'Lumière dorée • Ambiance conviviale',
    desc: 'Espace central chaleureux en fin d’après-midi entouré des maisons familiales et de bancs.',
    gradient: 'linear-gradient(180deg, #5e2750 0%, #b84a39 46%, #df8238 100%)',
    accent: '#fbde4a',
    icon: '🏡',
  },
  {
    id: 'modern',
    name: 'Rue de quartier',
    tag: 'Béton clair • Craie vive',
    desc: 'Cour urbaine animée au revêtement clair avec tracés très contrastés et lisibilité maximale.',
    gradient: 'linear-gradient(180deg, #93c5fd 0%, #cbd5e1 44%, #94a3b8 100%)',
    accent: '#dc241f',
    icon: '🛣️',
  },
];

/**
 * EnvironmentsScreen — Sélection visuelle des environnements 3D/2D (Section 25).
 * Le choix du décor ne modifie jamais les règles de la variante.
 */
export function EnvironmentsScreen() {
  const { state, actions } = useMalulo();
  const { settings } = state;

  return (
    <Screen label="Sélection de l'environnement">
      <TopBar
        title="Choisir un décor"
        onBack={() => actions.navigate('modes')}
        onHome={() => actions.navigate('home')}
      />

      <div className="wood-panel" style={{ marginBottom: '12px' }}>
        <div className="wood-panel-banner">🌍 Décors de cour africaine (3D &amp; 2D)</div>
        <p style={{ margin: '0 0 10px', fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'center' }}>
          Changez librement d’environnement : les règles et la géométrie de votre variante restent intactes.
        </p>

        <div className="tile-grid">
          {ENVIRONMENTS.map((env) => {
            const active = settings.environment === env.id;
            return (
              <button
                key={env.id}
                type="button"
                className="game-tile"
                onClick={() => actions.updateSetting('environment', env.id)}
                style={{
                  padding: '0',
                  overflow: 'hidden',
                  borderColor: active ? 'var(--congo-green)' : 'var(--border-soft)',
                  boxShadow: active
                    ? '0 0 0 3px rgba(0, 149, 67, 0.35), 0 5px 14px rgba(0,0,0,0.14)'
                    : undefined,
                }}
              >
                <div
                  style={{
                    width: '100%',
                    height: '76px',
                    background: env.gradient,
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '2rem',
                  }}
                >
                  <span style={{ filter: 'drop-shadow(0 3px 4px rgba(0,0,0,0.35))' }}>{env.icon}</span>
                  {active && (
                    <span
                      style={{
                        position: 'absolute',
                        top: 6,
                        right: 6,
                        background: 'var(--congo-green)',
                        color: '#fff',
                        fontSize: '0.68rem',
                        fontWeight: 900,
                        padding: '2px 7px',
                        borderRadius: '999px',
                      }}
                    >
                      ✓ Actif
                    </span>
                  )}
                </div>
                <div style={{ padding: '9px 10px' }}>
                  <div className="tile-title" style={{ fontSize: '0.88rem' }}>{env.name}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--congo-green)', fontWeight: 800, marginTop: '2px' }}>
                    {env.tag}
                  </div>
                  <div className="tile-sub" style={{ marginTop: '3px' }}>{env.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid-2">
        <button type="button" className="btn btn-congo-green" onClick={() => actions.startLocalOrAIGame(state.selectedMode)}>
          ▶ JOUER DANS CE DÉCOR
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => actions.navigate('modes')}>
          ← Retour aux modes
        </button>
      </div>
    </Screen>
  );
}
