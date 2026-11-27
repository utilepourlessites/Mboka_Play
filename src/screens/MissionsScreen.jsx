import { useMalulo } from '../context/MaluloContext.jsx';
import { Screen, TopBar } from '../components/ui/Primitives.jsx';

const TOTAL_STAGES = 30;

/**
 * Calcule le palier interne de l'IA selon l'étape (1..30) sans le révéler avant le match :
 * - Étapes 1–10  : Moyen (niveau 2)
 * - Étapes 11–12 : Pro (niveau 3)
 * - Étapes 13–14 : Expert (niveau 3.5)
 * - Étapes 15–20 : Très Bon (niveau 4)
 * - Étapes 21–30 : Ultra Expert (niveau 5)
 */
export function getMissionStageConfig(stageNum) {
  const boards = ['A', 'C', 'B'];
  const variants = ['poussePousse', 'classic', 'suwe', 'tuumatu'];
  let aiLevel = 2;
  if (stageNum >= 21) aiLevel = 5;
  else if (stageNum >= 15) aiLevel = 4;
  else if (stageNum >= 13) aiLevel = 3.5;
  else if (stageNum >= 11) aiLevel = 3;

  return {
    stage: stageNum,
    aiLevel,
    boardType: boards[(stageNum - 1) % boards.length],
    variant: variants[(stageNum - 1) % variants.length],
    hasTrophy: stageNum % 5 === 0,
    trophyName: stageNum % 5 === 0 ? `Trophée Palier ${stageNum}` : null,
  };
}

/**
 * MissionsScreen — Mode Missions en 30 étapes progressives.
 * - Étapes verrouillées 🔒 / débloquées 🔓 / réussies ✅
 * - 1 Trophée gagné automatiquement tous les 5 niveaux (5, 10, 15, 20, 25, 30)
 * - Capacité de l'agent IA masquée (« Niveau Mystère ») et évolutive avec la progression.
 */
export function MissionsScreen() {
  const { state, actions } = useMalulo();
  const { profile } = state;

  const unlockedStage = Math.max(1, Math.min(TOTAL_STAGES, profile.missionStage || 1));
  const completedStages = Math.max(0, unlockedStage - 1);
  const trophiesEarned = Math.floor(completedStages / 5);

  return (
    <Screen label="Missions 30 étapes">
      <TopBar
        title="Missions — 30 Étapes"
        onBack={() => actions.navigate('home')}
        onHome={() => actions.navigate('home')}
      />

      <div className="wood-panel" style={{ marginTop: '6px' }}>
        <div className="wood-panel-banner">🗺️ Parcours des 30 Étapes</div>

        <div className="kpi-grid" style={{ marginBottom: '10px' }}>
          <div className="kpi-box">
            <span className="kpi-val">{completedStages} / {TOTAL_STAGES}</span>
            <span className="kpi-lbl">Étapes ouvertes</span>
          </div>
          <div className="kpi-box">
            <span className="kpi-val">🏆 {trophiesEarned} / 6</span>
            <span className="kpi-lbl">Trophées (1 / 5 niv.)</span>
          </div>
          <div className="kpi-box">
            <span className="kpi-val">Étape {unlockedStage}</span>
            <span className="kpi-lbl">Prochain défi</span>
          </div>
          <div className="kpi-box">
            <span className="kpi-val">❓ Mystère</span>
            <span className="kpi-lbl">Niveau de l'Agent</span>
          </div>
        </div>

        <p style={{ margin: '0 0 10px', fontSize: '0.79rem', color: 'var(--text-muted)', textAlign: 'center' }}>
          Débloquez les 30 cases étape par étape face à un <strong>Agent IA évolutif</strong> dont le niveau reste mystérieux et progresse avec vous (Moyen → Pro → Expert → Très Bon → Ultra Expert). Un <strong>trophée 🏆</strong> est gagné tous les 5 niveaux !
        </p>

        <div className="mission-grid">
          {Array.from({ length: TOTAL_STAGES }).map((_, idx) => {
            const num = idx + 1;
            const isDone = num < unlockedStage;
            const isCurrent = num === unlockedStage;
            const isLocked = num > unlockedStage;
            const isTrophy = num % 5 === 0;

            return (
              <button
                key={num}
                type="button"
                disabled={isLocked}
                onClick={() => actions.startMissionStage(getMissionStageConfig(num))}
                className={`mission-node ${isDone ? 'done' : isCurrent ? 'current' : 'locked'} ${isTrophy ? 'trophy' : ''}`}
                title={
                  isLocked
                    ? `Étape ${num} verrouillée`
                    : `Lancer la Mission Étape ${num}${isTrophy ? ' (Trophée à gagner !)' : ''}`
                }
              >
                <span className="mission-num">{num}</span>
                <span className="mission-icon">
                  {isLocked ? '🔒' : isDone ? (isTrophy ? '🏆' : '✅') : isTrophy ? '🏆' : '▶'}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="btn btn-congo-green"
          style={{ marginTop: '12px' }}
          onClick={() => actions.startMissionStage(getMissionStageConfig(unlockedStage))}
        >
          ▶ JOUER L'ÉTAPE {unlockedStage} {unlockedStage % 5 === 0 ? '(🏆 Trophée en jeu !)' : ''}
        </button>
      </div>
    </Screen>
  );
}
