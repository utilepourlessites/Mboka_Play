import { useMalulo } from '../context/MaluloContext.jsx';
import { Card, Screen } from '../components/ui/Primitives.jsx';
import { ConfettiBurst } from '../components/ConfettiBurst.jsx';

function formatTime(sec) {
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

export function ResultsScreen() {
  const { state, actions, meta } = useMalulo();
  const { gameOverData, selectedMode, tournament } = state;
  const { engine } = meta;

  if (!gameOverData) {
    return (
      <Screen label="Résultats">
        <button type="button" className="btn btn-primary" onClick={() => actions.navigate('home')}>
          🏠 Retour à l'accueil
        </button>
      </Screen>
    );
  }

  const { ranked, winnerIds, elapsedSec } = gameOverData;
  const top = ranked[0];
  const totalMarks = ranked.reduce((acc, p) => acc + p.marks, 0);
  const totalSucc = ranked.reduce((acc, p) => acc + p.successes, 0);
  const totalErr = ranked.reduce((acc, p) => acc + p.errors, 0);
  const isDraw = winnerIds.length > 1;

  const isTournament = tournament?.active;
  const hasNextStage = isTournament && tournament.stageIdx < tournament.stages.length - 1;
  const isFinalPodium = isTournament && !hasNextStage;

  return (
    <Screen label="Résultats">
      <ConfettiBurst active={!isDraw && winnerIds.length > 0} />
      <div className="result-banner">
        <div className="result-icon">{isFinalPodium ? '🥇' : isDraw ? '🤝' : '🏆'}</div>
        <h2>
          {isFinalPodium
            ? tournament.totals[0] >= tournament.totals[1]
              ? `Champion de la Récréation : ${tournament.names[0]} !`
              : `Victoire du Tournoi : ${tournament.names[1]} !`
            : isDraw
              ? 'Égalité parfaite !'
              : `Victoire de ${top.name} !`}
        </h2>
        <p>
          {isTournament
            ? `Tournoi de l'École — Manche ${tournament.stageIdx + 1}/3 (Terrain ${engine.board.type}) • Cumul : ${tournament.totals[0]} vs ${tournament.totals[1]} pts`
            : `Belle partie sur MBOKA PLAY (${engine.variant?.name || 'La Marelle'} — Terrain ${engine.board.type}).`}
        </p>
      </div>

      <div className="kpi-grid">
        <div className="kpi-box">
          <span className="kpi-val">{top.score} pts</span>
          <span className="kpi-lbl">Meilleur score</span>
        </div>
        <div className="kpi-box">
          <span className="kpi-val">{formatTime(elapsedSec)}</span>
          <span className="kpi-lbl">Durée</span>
        </div>
        <div className="kpi-box">
          <span className="kpi-val">
            {totalMarks} / {engine.board.getCellCount()}
          </span>
          <span className="kpi-lbl">Cases marquées (X)</span>
        </div>
        <div className="kpi-box">
          <span className="kpi-val">
            {totalSucc} / {totalErr}
          </span>
          <span className="kpi-lbl">Réussites / Erreurs</span>
        </div>
      </div>

      <Card>
        <table className="score-table">
          <thead>
            <tr>
              <th>Joueur</th>
              <th>Score</th>
              <th>X</th>
              <th>Réuss.</th>
              <th>Err.</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map((p) => (
              <tr key={p.id}>
                <td>
                  <span
                    style={{
                      display: 'inline-block',
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: p.color,
                      marginRight: 6,
                    }}
                  />
                  <strong>{p.name}</strong>
                </td>
                <td><strong>{p.score}</strong></td>
                <td>{p.marks}</td>
                <td>{p.successes}</td>
                <td>{p.errors}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <div className="stack">
        {state.competition?.joined && (
          <button type="button" className="btn btn-congo-gold" onClick={() => actions.navigate('competition')}>
            🏆 VOIR L'ARBRE DE LA COUPE
          </button>
        )}
        {hasNextStage ? (
          <button type="button" className="btn btn-success" onClick={actions.nextTournamentStage}>
            ▶ MANCHE SUIVANTE ({tournament.stageIdx + 2}/3 — Terrain {tournament.stages[tournament.stageIdx + 1]})
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => actions.startLocalOrAIGame(selectedMode === 'online' ? 'solo' : selectedMode)}
          >
            🔄 {isFinalPodium ? 'NOUVEAU TOURNOI' : 'REJOUER'}
          </button>
        )}
        <div className="grid-2">
          <button type="button" className="btn btn-congo-blue" onClick={() => actions.navigate('missions')}>
            🗺️ MISSIONS (30)
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => actions.navigate('home')}>
            🏠 ACCUEIL
          </button>
        </div>
      </div>
    </Screen>
  );
}
