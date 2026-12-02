import { useState } from 'react';
import { useMalulo } from '../context/MaluloContext.jsx';
import { getVariantConfig, listVariants } from '../engine/VariantsCatalog.js';
import { Card, Screen, TopBar } from '../components/ui/Primitives.jsx';

export function TutorialScreen() {
  const { state, actions } = useMalulo();
  const variants = listVariants();
  const [selectedId, setSelectedId] = useState(state.settings?.variant || 'classic');
  const active = getVariantConfig(selectedId);

  return (
    <Screen label="Règles du jeu">
      <TopBar title="Règles — MBOKA PLAY" onBack={() => actions.navigate('home')} onHome={() => actions.navigate('home')} />

      <Card title={`Fiches des ${variants.length} jeux de la plateforme`}>
        <div className="pills" style={{ marginBottom: '10px' }}>
          {variants.map((v) => (
            <button
              key={v.id}
              type="button"
              className={`pill ${v.id === active.id ? 'active' : ''}`}
              onClick={() => setSelectedId(v.id)}
            >
              {v.shortName}
            </button>
          ))}
        </div>
        <div style={{ background: 'var(--bg-input)', padding: '11px', borderRadius: '12px', border: '1px solid var(--border-soft)', fontSize: '0.82rem' }}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '1rem', fontWeight: 700, color: 'var(--congo-green)', marginBottom: '4px' }}>
            {active.name}
          </div>
          <p style={{ margin: '0 0 6px', color: 'var(--text-main)' }}>{active.description}</p>
          {active.culturalNote && (
            <p style={{ margin: '0 0 6px', color: 'var(--text-muted)' }}>
              <strong>🌍 Culture :</strong> {active.culturalNote}
            </p>
          )}
          {active.tips && (
            <p style={{ margin: '0 0 6px', color: 'var(--text-muted)' }}>
              <strong>💡 Astuce :</strong> {active.tips}
            </p>
          )}
          {active.controlsHint && (
            <p style={{ margin: '0 0 6px', color: 'var(--text-muted)' }}>
              <strong>🎮 Commandes :</strong> {active.controlsHint}
            </p>
          )}
          <div style={{ fontSize: '0.74rem', color: 'var(--gold-dark)', fontWeight: 700 }}>
            {active.region} • {active.minPlayers}–{active.maxPlayers} joueur(s) • {active.confidence}
          </div>
        </div>
      </Card>

      <Card title="Les trois terrains traditionnels">
        <div className="grid-2" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          <div style={{ background: 'var(--bg-input)', padding: '9px', borderRadius: '10px', border: '1px solid var(--border-soft)' }}>
            <strong style={{ color: 'var(--terracotta)', display: 'block', marginBottom: '4px' }}>Terrain A — 6 cases (3×2)</strong>
            <pre style={{ margin: 0, fontFamily: 'monospace', color: 'var(--text-main)', fontSize: '0.84rem', lineHeight: 1.35 }}>
              {`DÉPART [1][2][3]\nSORTIE [6][5][4]`}
            </pre>
            <div style={{ marginTop: '5px' }}>Parcours en U : 1→2→3→4→5→6→SORTIE.</div>
          </div>
          <div style={{ background: 'var(--bg-input)', padding: '9px', borderRadius: '10px', border: '1px solid var(--border-soft)' }}>
            <strong style={{ color: 'var(--forest)', display: 'block', marginBottom: '4px' }}>Terrain C — 8 cases (4×2 Sable)</strong>
            <pre style={{ margin: 0, fontFamily: 'monospace', color: 'var(--text-main)', fontSize: '0.78rem', lineHeight: 1.35 }}>
              {`DÉP [1][2][3][4]\nSOR [8][7][6][5]`}
            </pre>
            <div style={{ marginTop: '5px' }}>Grande grille de cour d'école tracée au bâton.</div>
          </div>
        </div>
        <div style={{ background: 'var(--bg-input)', padding: '9px', borderRadius: '10px', border: '1px solid var(--border-soft)', marginTop: '8px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          <strong style={{ color: 'var(--gold)', display: 'block', marginBottom: '4px' }}>Terrain B — 8 cases (Terre → Ciel)</strong>
          <pre style={{ margin: 0, fontFamily: 'monospace', color: 'var(--text-main)', fontSize: '0.78rem', lineHeight: 1.22 }}>
            {`( CIEL )  [7][8]  [6]  [4][5]  [3]/[2]/[1]  [ TERRE ]`}
          </pre>
          <div style={{ marginTop: '4px' }}>Ascension classique Terre → 1..8 → Ciel.</div>
        </div>
      </Card>

      <Card title="Déroulement & Saut sur un seul pied">
        <ol
          style={{
            margin: 0,
            paddingLeft: '18px',
            fontSize: '0.84rem',
            color: 'var(--text-muted)',
            display: 'flex',
            flexDirection: 'column',
            gap: '7px',
          }}
        >
          <li>
            <strong style={{ color: 'var(--text-main)' }}>Lancer (DÉPART / TERRE) :</strong> Les deux pieds au sol, maintenez sur le terrain ou le bouton du bas (zone verte idéale) puis relâchez pour poser le caillou en case 1.
          </li>
          <li>
            <strong style={{ color: 'var(--text-main)' }}>Sauter sur un seul pied :</strong> Dès l'entrée sur le parcours, un pied reste levé en l'air en permanence ! Touchez la case verte, appuyez sur <strong>SAUTER</strong> ou <em>Espace</em>.
          </li>
          <li>
            <strong style={{ color: 'var(--text-main)' }}>Pousser avec le pied d'appui :</strong> Une fois sur la case du caillou, glissez pour orienter, maintenez pour doser et relâchez : le pied d'appui pousse le caillou vers la case suivante.
          </li>
          <li>
            <strong style={{ color: 'var(--text-main)' }}>Conquérir sa « Maison » (X) :</strong> Arrivé à SORTIE ou CIEL, touchez une case libre pour y graver votre <strong>X</strong> (+20 pts) et bloquer l'adversaire !
          </li>
        </ol>
      </Card>

      <Card>
        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          <strong style={{ color: 'var(--text-main)' }}>Rotation &amp; Clavier :</strong> Utilisez le bouton <strong>🔄</strong> en partie pour tourner le terrain (0°, 90°, 180°, 270°). Clavier : <em>Espace</em> (Sauter / Maintenir-Relâcher), <em>Flèches</em> (Orienter), <em>1–8</em> (Marquer X), <em>R</em> (Rejouer), <em>Échap</em> (Pause).
        </div>
      </Card>

      <Card title="Panorama des marelles africaines">
        <p style={{ margin: '0 0 8px', fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
          Dans les cours d'école et quartiers d'Afrique centrale, de l'Ouest et de l'Est, les enfants tracent la grille au bâton dans le sable ou à la craie sur la terre battue, puis poussent un caillou plat à cloche-pied pour conquérir des « maisons ».
        </p>
        <div style={{ fontSize: '0.79rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <div>• <strong style={{ color: 'var(--text-main)' }}>Malulo / Marelle Pousse-Pousse (Afrique centrale &amp; Grands Lacs) :</strong> Grille rectangulaire (3×2 ou 4×2) tracée dans le sable, poussée du caillou au pied d'appui sans mordre les sillons.</div>
          <div>• <strong style={{ color: 'var(--text-main)' }}>Suwe (Nigeria) :</strong> Marelle sur grille rectangulaire où chaque parcours réussi permet d'acheter sa « maison » interdite aux adversaires.</div>
          <div>• <strong style={{ color: 'var(--text-main)' }}>Pada (Zimbabwe) :</strong> Parcours d'équilibre et de précision sur un pied transmis de génération en génération dans les cours d'école.</div>
        </div>
      </Card>

      <button type="button" className="btn btn-primary" onClick={() => actions.startLocalOrAIGame('solo')}>
        JOUER MAINTENANT
      </button>
    </Screen>
  );
}
