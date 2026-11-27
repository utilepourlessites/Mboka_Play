import { useState } from 'react';
import { useMalulo } from '../context/MaluloContext.jsx';
import { listVariants } from '../engine/VariantsCatalog.js';
import { Card, Screen, TopBar } from '../components/ui/Primitives.jsx';
import { GamePreviewModal } from '../components/GamePreviewModal.jsx';

/**
 * CollectionScreen — Section centrale « Collection des jeux & Encyclopédie ».
 * Présente chaque variante avec sa fiche structurée (Section 4.3 du cahier des charges LA MARELLE)
 * ainsi que les parcours personnalisés enregistrés séparément.
 */
export function CollectionScreen() {
  const { state, actions } = useMalulo();
  const allVariants = listVariants();
  const [search, setSearch] = useState('');
  const [diffFilter, setDiffFilter] = useState('all');
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [selectedId, setSelectedId] = useState(state.settings.variant || 'classic');
  const [previewVariant, setPreviewVariant] = useState(null);

  const favs = state.settings.favorites || [];
  const toggleFav = (id) => {
    const next = favs.includes(id) ? favs.filter((f) => f !== id) : [...favs, id];
    actions.updateSetting('favorites', next);
  };

  const variants = allVariants.filter((v) => {
    if (onlyFavs && !favs.includes(v.id)) return false;
    if (diffFilter !== 'all' && v.difficulty !== diffFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        v.name.toLowerCase().includes(q) ||
        v.region.toLowerCase().includes(q) ||
        v.otherNames.some((n) => n.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const selected = variants.find((v) => v.id === selectedId) || variants[0] || allVariants[0];

  const handlePlayVariant = (v) => {
    actions.updateSetting('variant', v.id);
    actions.updateSetting('boardType', v.defaultBoard);
    actions.updateSetting('xRule', v.xRule);
    actions.startLocalOrAIGame('solo', null, {
      variant: v.id,
      boardType: v.defaultBoard,
      xRule: v.xRule,
    });
  };

  return (
    <Screen label="Collection des jeux">
      <TopBar title="Collection & Encyclopédie" onBack={() => actions.navigate('home')} onHome={() => actions.navigate('home')} />

      <div className="card" style={{ padding: '10px 12px' }}>
        <input
          type="text"
          className="text-input"
          placeholder="🔍 Rechercher une variante, pays ou nom..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ marginBottom: '8px' }}
        />
        <div className="pills">
          {['all', 'Facile', 'Intermédiaire', 'Avancé'].map((d) => (
            <button
              key={d}
              type="button"
              className={`pill ${diffFilter === d ? 'active' : ''}`}
              onClick={() => setDiffFilter(d)}
            >
              {d === 'all' ? 'Toutes' : d}
            </button>
          ))}
          <button
            type="button"
            className={`pill ${onlyFavs ? 'active' : ''}`}
            onClick={() => setOnlyFavs((f) => !f)}
          >
            ⭐ Favoris
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px', marginBottom: '12px' }}>
        {variants.length === 0 ? (
          <div className="notice-box" style={{ width: '100%' }}>Aucune variante ne correspond à ce filtre.</div>
        ) : (
          variants.map((v) => (
            <button
              key={v.id}
              type="button"
              className={`pill ${selected.id === v.id ? 'active' : ''}`}
              onClick={() => setSelectedId(v.id)}
            >
              {favs.includes(v.id) ? '⭐ ' : ''}{v.shortName}
            </button>
          ))
        )}
      </div>

      <Card
        title={selected.name}
        rightMeta={
          <button
            type="button"
            onClick={() => toggleFav(selected.id)}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              fontSize: '0.82rem',
              fontWeight: 800,
              color: favs.includes(selected.id) ? 'var(--gold)' : 'var(--text-muted)',
            }}
          >
            {favs.includes(selected.id) ? '⭐ Favori' : '☆ Ajouter favori'}
          </button>
        }
      >
        <p style={{ margin: '0 0 10px', fontSize: '0.84rem', color: 'var(--text-main)', lineHeight: 1.5 }}>
          {selected.description}
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '8px',
            fontSize: '0.77rem',
            marginBottom: '10px',
          }}
        >
          <div style={{ background: 'var(--bg-input)', padding: '8px', borderRadius: '10px' }}>
            <strong style={{ color: 'var(--forest)', display: 'block' }}>Autres appellations</strong>
            <span style={{ color: 'var(--text-muted)' }}>{selected.otherNames.join(' · ')}</span>
          </div>
          <div style={{ background: 'var(--bg-input)', padding: '8px', borderRadius: '10px' }}>
            <strong style={{ color: 'var(--forest)', display: 'block' }}>Pays / Régions</strong>
            <span style={{ color: 'var(--text-muted)' }}>{selected.region}</span>
          </div>
          <div style={{ background: 'var(--bg-input)', padding: '8px', borderRadius: '10px' }}>
            <strong style={{ color: 'var(--forest)', display: 'block' }}>Plateau &amp; Cases</strong>
            <span style={{ color: 'var(--text-muted)' }}>
              {selected.cellsCount} cases • {selected.layoutLabel}
            </span>
          </div>
          <div style={{ background: 'var(--bg-input)', padding: '8px', borderRadius: '10px' }}>
            <strong style={{ color: 'var(--forest)', display: 'block' }}>Joueurs &amp; Matériel</strong>
            <span style={{ color: 'var(--text-muted)' }}>
              {selected.minPlayers} à {selected.maxPlayers} joueurs • {selected.material}
            </span>
          </div>
        </div>

        <div
          style={{
            background: 'var(--bg-input)',
            padding: '9px 10px',
            borderRadius: '10px',
            fontSize: '0.76rem',
            color: 'var(--text-muted)',
            marginBottom: '12px',
          }}
        >
          <div>
            <strong style={{ color: 'var(--text-main)' }}>Origine / Contexte :</strong> {selected.origin}
          </div>
          <div style={{ marginTop: '3px' }}>
            <strong style={{ color: 'var(--text-main)' }}>Source &amp; Confiance :</strong> {selected.source} —{' '}
            <em>{selected.confidence}</em>
          </div>
        </div>

        <div className="grid-2" style={{ marginBottom: '8px' }}>
          <button type="button" className="btn btn-congo-gold" onClick={() => setPreviewVariant(selected)}>
            👁 APERÇU ANIMÉ
          </button>
          <button type="button" className="btn btn-congo-green" onClick={() => handlePlayVariant(selected)}>
            ▶ JOUER ({selected.shortName})
          </button>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            actions.updateSetting('variant', selected.id);
            actions.updateSetting('boardType', selected.defaultBoard);
            actions.updateSetting('xRule', selected.xRule);
            actions.navigate('modes');
          }}
        >
          👥 CONFIGURER MULTIJOUEUR (2–6 JOUEURS)
        </button>
      </Card>

      <Card
        title="Parcours personnalisés"
        rightMeta={`${(state.customBoards || []).length} enregistré(s)`}
      >
        {(state.customBoards || []).length === 0 ? (
          <p style={{ margin: '0 0 10px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Aucun parcours personnalisé pour le moment. Créez votre propre grille sans modifier les variantes officielles !
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', marginBottom: '10px' }}>
            {(state.customBoards || []).map((cb) => (
              <div
                key={cb.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                  background: 'var(--bg-input)',
                  padding: '8px 10px',
                  borderRadius: '10px',
                }}
              >
                <div>
                  <strong style={{ fontSize: '0.84rem' }}>{cb.name}</strong>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                    {cb.cells.length} cases • {cb.mechanic === 'push' ? 'Pousse-Pousse' : 'Aller-Retour'}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    className="btn btn-success"
                    style={{ width: 'auto', minHeight: '36px', padding: '5px 12px', fontSize: '0.78rem' }}
                    onClick={() => actions.playCustomBoard(cb)}
                  >
                    ▶ Jouer
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    style={{ width: 'auto', minHeight: '36px', padding: '5px 10px', fontSize: '0.78rem' }}
                    onClick={() => actions.deleteCustomBoard(cb.id)}
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <button type="button" className="btn btn-blue" onClick={() => actions.navigate('editor')}>
          ✏️ CRÉER UN PARCOURS PERSONNALISÉ
        </button>
      </Card>

      <GamePreviewModal
        variant={previewVariant}
        settings={state.settings}
        profile={state.profile}
        onSelectOther={(v) => {
          setPreviewVariant(v);
          setSelectedId(v.id);
        }}
        onPlay={(v) => {
          setPreviewVariant(null);
          handlePlayVariant(v);
        }}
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
