import { useState } from 'react';
import { useMalulo } from '../context/MaluloContext.jsx';
import { Screen, TopBar } from '../components/ui/Primitives.jsx';

const LOBBY_PLAYERS = [
  { id: 'pl_1', name: 'Amina_BZV', city: 'Brazzaville', level: 6, status: 'En ligne', aiLevel: 2 },
  { id: 'pl_2', name: 'Kofi_PNR', city: 'Pointe-Noire', level: 8, status: 'Prêt', aiLevel: 3 },
  { id: 'pl_3', name: 'Grace_K', city: 'Dolisie', level: 4, status: 'En ligne', aiLevel: 2 },
  { id: 'pl_4', name: 'Junior_242', city: 'Oyo', level: 11, status: 'Prêt', aiLevel: 4 },
  { id: 'pl_5', name: 'Fanny_M', city: 'Brazzaville', level: 9, status: 'En ligne', aiLevel: 3 },
  { id: 'pl_6', name: 'Samba_Pro', city: 'Pointe-Noire', level: 14, status: 'Prêt', aiLevel: 5 },
];

/**
 * CompetitionScreen — Compétitions structurées (Pré-qualifications 4×4 → Quarts → Demi-finales → Finale)
 * + Liste des joueurs connectés / disponibles avec envoi d'invitation à un match.
 */
export function CompetitionScreen() {
  const { state, actions } = useMalulo();
  const { profile, competition, onlineReady } = state;
  const [tab, setTab] = useState('bracket'); // 'bracket' | 'players'
  const [invitedId, setInvitedId] = useState(null);

  const playerName = profile.pseudo || 'Vous';
  const bracket = competition;

  const handleInvite = (p) => {
    setInvitedId(p.id);
    setTimeout(() => {
      setInvitedId(null);
      actions.startChallengeMatch(p);
    }, 650);
  };

  return (
    <Screen label="Compétitions et joueurs">
      <TopBar
        title="Compétitions & Joueurs"
        onBack={() => actions.navigate('home')}
        onHome={() => actions.navigate('home')}
      />

      <div className="tabs-bar">
        <button
          type="button"
          className={`tab-btn ${tab === 'bracket' ? 'active' : ''}`}
          onClick={() => setTab('bracket')}
        >
          🏆 Arbre de Compétition
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'players' ? 'active' : ''}`}
          onClick={() => setTab('players')}
        >
          🌐 Joueurs &amp; Invitations
        </button>
      </div>

      {tab === 'bracket' && (
        <div className="wood-panel" style={{ marginTop: '6px' }}>
          <div className="wood-panel-banner">🏆 Coupe MBOKA PLAY (4×4 → Finale)</div>

          {!bracket.joined ? (
            <div style={{ textAlign: 'center', padding: '6px 0' }}>
              <p style={{ margin: '0 0 12px', fontSize: '0.84rem', color: 'var(--text-main)' }}>
                Affrontez les meilleures équipes dans un véritable tableau de coupe : <strong>Pré-qualifications (4 groupes) → Quarts de finale → Demi-finales → Finale</strong> !
              </p>
              <button type="button" className="btn btn-congo-green" onClick={actions.joinCompetition}>
                🏆 Rejoindre la Compétition ({playerName})
              </button>
            </div>
          ) : (
            <div>
              <div className="notice-box success" style={{ marginTop: 0, marginBottom: '12px', textAlign: 'center' }}>
                {bracket.champion ? (
                  <strong>👑 Champion de la Coupe MBOKA PLAY : {bracket.champion} !</strong>
                ) : (
                  <>
                    Phase actuelle : <strong>{bracket.stageLabel}</strong> • Prochain adversaire :{' '}
                    <strong>{bracket.nextOpponent}</strong>
                  </>
                )}
              </div>

              {/* Chaîne complète affichée visuellement : Pré-qualifs -> Quarts -> Demis -> Finale */}
              <div className="bracket-wrap">
                <div className="bracket-col">
                  <div className="bracket-head">Pré-qualifs (4×4)</div>
                  {bracket.preQuals.map((m, i) => (
                    <div key={i} className={`bracket-match ${m.highlight ? 'mine' : ''}`}>
                      <span>{m.a}</span>
                      <span className="vs-tag">vs</span>
                      <span>{m.b}</span>
                      {m.winner && <div className="b-win">✓ {m.winner}</div>}
                    </div>
                  ))}
                </div>

                <div className="bracket-col">
                  <div className="bracket-head">Quarts (4 matchs)</div>
                  {bracket.quarters.map((m, i) => (
                    <div key={i} className={`bracket-match ${m.highlight ? 'mine' : ''}`}>
                      <span>{m.a}</span>
                      <span className="vs-tag">vs</span>
                      <span>{m.b}</span>
                      {m.winner && <div className="b-win">✓ {m.winner}</div>}
                    </div>
                  ))}
                </div>

                <div className="bracket-col">
                  <div className="bracket-head">Demi-finales</div>
                  {bracket.semis.map((m, i) => (
                    <div key={i} className={`bracket-match ${m.highlight ? 'mine' : ''}`}>
                      <span>{m.a}</span>
                      <span className="vs-tag">vs</span>
                      <span>{m.b}</span>
                      {m.winner && <div className="b-win">✓ {m.winner}</div>}
                    </div>
                  ))}
                </div>

                <div className="bracket-col">
                  <div className="bracket-head">🏆 Finale</div>
                  <div className={`bracket-match final ${bracket.final.highlight ? 'mine' : ''}`}>
                    <span>{bracket.final.a}</span>
                    <span className="vs-tag">vs</span>
                    <span>{bracket.final.b}</span>
                    {bracket.champion && <div className="b-win">👑 {bracket.champion}</div>}
                  </div>
                </div>
              </div>

              <div className="grid-2" style={{ marginTop: '12px' }}>
                {!bracket.champion ? (
                  <button type="button" className="btn btn-congo-green" onClick={actions.playCompetitionMatch}>
                    ▶ JOUER MON MATCH ({bracket.stageLabel})
                  </button>
                ) : (
                  <button type="button" className="btn btn-congo-gold" onClick={actions.joinCompetition}>
                    🔄 NOUVELLE COUPE
                  </button>
                )}
                <button type="button" className="btn btn-secondary" onClick={actions.joinCompetition}>
                  ↻ Réinitialiser l'arbre
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'players' && (
        <div className="wood-panel" style={{ marginTop: '6px' }}>
          <div className="wood-panel-banner">🌐 Joueurs connectés &amp; Défis</div>
          <p style={{ margin: '0 0 10px', fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'center' }}>
            {onlineReady
              ? 'Serveur en ligne actif : invitez un joueur connecté à un match.'
              : 'Mode Lobby Local/Défi : défiez instantanément un joueur de la communauté ou créez une salle dans Modes.'}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {LOBBY_PLAYERS.map((p) => (
              <div
                key={p.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  background: 'var(--bg-surface)',
                  border: '2px solid var(--border-soft)',
                  borderRadius: '14px',
                  padding: '9px 11px',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span className="status-dot online" />
                    <strong style={{ fontSize: '0.88rem' }}>{p.name}</strong>
                    <span className="balance-chip">Niv. {p.level}</span>
                  </div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {p.city} • {p.status}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-congo-blue"
                  style={{ width: 'auto', minHeight: '38px', padding: '6px 12px', fontSize: '0.78rem' }}
                  disabled={invitedId === p.id}
                  onClick={() => handleInvite(p)}
                >
                  {invitedId === p.id ? '⏳ Lancement...' : '✉️ Inviter'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </Screen>
  );
}
