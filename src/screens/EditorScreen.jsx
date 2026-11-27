import { useState } from 'react';
import { useMalulo } from '../context/MaluloContext.jsx';
import { Card, PillGroup, Screen, TopBar } from '../components/ui/Primitives.jsx';

const COLS = 5;
const ROWS = 3;

/**
 * EditorScreen — Éditeur de parcours personnalisé (Section 6 du cahier des charges LA MARELLE).
 * Permet de placer des cases dans l'ordre souhaité, choisir la mécanique, tester et enregistrer
 * séparément sans jamais altérer les variantes officielles.
 */
export function EditorScreen() {
  const { actions } = useMalulo();
  const [name, setName] = useState('Mon Parcours de Cour');
  const [mechanic, setMechanic] = useState('roundtrip');
  const [cells, setCells] = useState([
    { x: 0, y: 1 },
    { x: 1, y: 1 },
    { x: 2, y: 1 },
    { x: 3, y: 1 },
  ]);
  const [notice, setNotice] = useState('');

  const toggleCell = (x, y) => {
    const idx = cells.findIndex((c) => c.x === x && c.y === y);
    if (idx >= 0) {
      setCells((prev) => prev.filter((_, i) => i !== idx));
    } else if (cells.length < 12) {
      setCells((prev) => [...prev, { x, y }]);
    }
  };

  const buildPayload = () => ({
    id: `custom_${Date.now()}`,
    name: name.trim() || 'Parcours personnalisé',
    mechanic,
    cells,
  });

  const handleSave = () => {
    if (cells.length < 2) {
      setNotice('Ajoutez au moins 2 cases pour enregistrer ce parcours.');
      return;
    }
    actions.saveCustomBoard(buildPayload());
    setNotice('Parcours enregistré dans votre Collection !');
    setTimeout(() => setNotice(''), 2200);
  };

  const handleTest = () => {
    if (cells.length < 2) {
      setNotice('Ajoutez au moins 2 cases pour tester ce parcours.');
      return;
    }
    actions.playCustomBoard(buildPayload());
  };

  return (
    <Screen label="Éditeur de parcours">
      <TopBar title="Éditeur de parcours" onBack={() => actions.navigate('collection')} />

      <Card title="Paramètres du parcours" rightMeta={`${cells.length}/12 cases`}>
        <label className="field-label" htmlFor="custom-board-name">Nom du parcours</label>
        <input
          id="custom-board-name"
          type="text"
          className="text-input"
          maxLength={28}
          value={name}
          onChange={(e) => setName(e.target.value)}
          style={{ marginBottom: '10px' }}
        />

        <div className="field-label">Règles de déplacement</div>
        <PillGroup
          value={mechanic}
          onChange={setMechanic}
          options={[
            { value: 'roundtrip', label: 'Aller-Retour (Classique)' },
            { value: 'push', label: 'Pousse-Pousse (Marelle)' },
          ]}
        />
      </Card>

      <Card title="Tracez vos cases (touchez dans l'ordre 1 → N)">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${COLS}, 1fr)`,
            gap: '8px',
            marginBottom: '10px',
          }}
        >
          {Array.from({ length: ROWS * COLS }).map((_, i) => {
            const x = i % COLS;
            const y = Math.floor(i / COLS);
            const orderIdx = cells.findIndex((c) => c.x === x && c.y === y);
            const selected = orderIdx >= 0;
            return (
              <button
                key={`${x}-${y}`}
                type="button"
                onClick={() => toggleCell(x, y)}
                style={{
                  aspectRatio: '1 / 1',
                  borderRadius: '12px',
                  border: selected ? '2.5px solid var(--terracotta)' : '2px dashed var(--border-strong)',
                  background: selected ? 'var(--terracotta)' : 'var(--bg-input)',
                  color: selected ? '#fffbf4' : 'var(--text-muted)',
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.15rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {selected ? orderIdx + 1 : '+'}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          style={{ minHeight: '38px', fontSize: '0.82rem' }}
          onClick={() => setCells([])}
        >
          🗑️ Effacer la grille
        </button>
      </Card>

      {notice && <div className="notice-box success" style={{ marginBottom: '10px' }}>{notice}</div>}

      <div className="grid-2">
        <button type="button" className="btn btn-success" onClick={handleTest}>
          ▶ TESTER CE PARCOURS
        </button>
        <button type="button" className="btn btn-primary" onClick={handleSave}>
          💾 ENREGISTRER
        </button>
      </div>
    </Screen>
  );
}
