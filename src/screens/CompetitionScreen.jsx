import { useEffect, useState } from 'react';
import { useMalulo } from '../context/MaluloContext.jsx';
import { SupabaseService } from '../services/SupabaseService.js';
import { Screen, TopBar } from '../components/ui/Primitives.jsx';

/**
 * CompetitionScreen — Compétitions structurées (Pré-qualifications 4×4 → Quarts → Demi-finales → Finale)
 * + Liste des vrais joueurs enregistrés sur Supabase (aucun compte démo codé en dur).
 */
export function CompetitionScreen() {
  const { state, actions } = useMalulo();
  const { profile, competition, onlineReady } = state;
  const [tab, setTab] = useState('bracket'); // 'bracket' | 'players'
  const [players, setPlayers] = useState([]);
  const [loadingPlayers, setLoadingPlayers] = useState(false);

  const playerName = profile.pseudo || 'Vous';
  const bracket = competition;

  useEffect(() => {
    if (tab !== 'players' || !onlineReady) return;
    let cancelled = false;
    setLoadingPlayers(true);
    SupabaseService.listOnlinePlayers(25)
      .then((rows) => {
        if (!cancelled) setPlayers(Array.isArray(rows) ? rows : []);
      })
      .finally(() => {
        if (!cancelled) setLoadingPlayers(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, onlineReady]);

  const openOnlineMultiplayer = () => {
    actions.setSelectedMode('online');
    actions.navigate('modes');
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
                Affrontez les meilleures équipes IA dans un véritable tableau de coupe : <strong>Pré-qualifications (4 groupes) → Quarts de finale → Demi-finales → Finale</strong> !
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
                  ↻ Réinitialiser l&apos;arbre
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'players' && (
        <div className="wood-panel" style={{ marginTop: '6px' }}>
          <div className="wood-panel-banner">🌐 Joueurs inscrits &amp; Salles en ligne</div>

          <button
            type="button"
            className="btn btn-congo-green"
            style={{ marginBottom: '12px' }}
            onClick={openOnlineMultiplayer}
          >
            🌐 Créer ou rejoindre une salle temps réel
          </button>

          {!onlineReady ? (
            <div className="notice-box">
              Connexion au serveur requise pour afficher la liste des joueurs inscrits sur MBOKA PLAY.
            </div>
          ) : loadingPlayers ? (
            <div className="notice-box" style={{ textAlign: 'center' }}>
              Chargement des joueurs inscrits…
            </div>
          ) : players.length === 0 ? (
            <div className="notice-box" style={{ textAlign: 'center' }}>
              Aucun joueur enregistré sur le serveur pour le moment. Partagez un code de salle multijoueur (<code>MBK-XXXX</code>) pour inviter vos amis en direct !
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {players.map((p) => (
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
                      <strong style={{ fontSize: '0.88rem' }}>{p.pseudo}</strong>
                      <span className="balance-chip">Niv. {p.level || 1}</span>
                    </div>
                    <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                      {p.city || 'Brazzaville'} • 🏆 {p.wins || 0} victoires • {p.best_score || 0} pts
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-congo-blue"
                    style={{ width: 'auto', minHeight: '38px', padding: '6px 12px', fontSize: '0.78rem' }}
                    onClick={openOnlineMultiplayer}
                  >
                    ✉️ Salle
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Screen>
  );
}
