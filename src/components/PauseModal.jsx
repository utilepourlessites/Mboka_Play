import { useState } from 'react';
import { useMalulo } from '../context/MaluloContext.jsx';

export function PauseModal() {
  const { state, actions, meta } = useMalulo();
  const [confirmAction, setConfirmAction] = useState(null); // null | 'quit' | 'restart'

  if (!state.paused) return null;

  const { settings } = state;

  const closePause = () => {
    setConfirmAction(null);
    actions.setPaused(false);
  };

  return (
    <div className="modal-bg" role="dialog" aria-modal="true" aria-label="Jeu en pause">
      <div className="modal-box">
        <h3>⏸ Jeu en pause</h3>
        <p>Ajustez vos options rapides ou reprenez votre parcours.</p>

        <div className="grid-2" style={{ marginBottom: '10px' }}>
          <button
            type="button"
            className={`btn ${settings.sound ? 'btn-success' : 'btn-secondary'}`}
            style={{ minHeight: '42px', fontSize: '0.84rem' }}
            onClick={() => actions.updateSetting('sound', !settings.sound)}
          >
            {settings.sound ? '🔊 Sons ON' : '🔇 Sons OFF'}
          </button>
          <button
            type="button"
            className={`btn ${settings.music ? 'btn-gold' : 'btn-secondary'}`}
            style={{ minHeight: '42px', fontSize: '0.84rem' }}
            onClick={() => actions.updateSetting('music', !settings.music)}
          >
            {settings.music ? '🎵 Musique ON' : '🔕 Musique OFF'}
          </button>
        </div>

        <div className="stack" style={{ marginBottom: '10px' }}>
          <button type="button" className="btn btn-primary" onClick={closePause}>
            ▶ Reprendre la partie
          </button>
          <button type="button" className="btn btn-secondary" onClick={actions.rotateBoard90}>
            🔄 Tourner le terrain (+90°)
          </button>
          <button
            type="button"
            className="btn btn-congo-purple"
            onClick={() => {
              closePause();
              actions.navigate('tutorial');
            }}
          >
            📖 Règles du jeu
          </button>

          {confirmAction === 'restart' ? (
            <div className="notice-box" style={{ textAlign: 'center' }}>
              <div style={{ marginBottom: '8px' }}>Recommencer cette manche depuis le début ?</div>
              <div className="grid-2">
                <button
                  type="button"
                  className="btn btn-congo-orange"
                  style={{ minHeight: '38px', fontSize: '0.82rem' }}
                  onClick={() => {
                    closePause();
                    actions.startLocalOrAIGame(state.selectedMode);
                  }}
                >
                  Oui, recommencer
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ minHeight: '38px', fontSize: '0.82rem' }}
                  onClick={() => setConfirmAction(null)}
                >
                  Annuler
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn btn-secondary" onClick={() => setConfirmAction('restart')}>
              ↻ Recommencer la manche
            </button>
          )}

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              closePause();
              actions.setSettingsReturnScreen('game');
              actions.navigate('settings');
            }}
          >
            ⚙️ Paramètres complets
          </button>

          {confirmAction !== 'quit' ? (
            <button type="button" className="btn btn-danger" onClick={() => setConfirmAction('quit')}>
              🏠 Quitter vers l'accueil
            </button>
          ) : (
            <div className="notice-box error" style={{ textAlign: 'center' }}>
              <div style={{ marginBottom: '8px' }}>Quitter la partie en cours ?</div>
              <div className="grid-2">
                <button
                  type="button"
                  className="btn btn-danger"
                  style={{ minHeight: '38px', fontSize: '0.82rem' }}
                  onClick={() => {
                    closePause();
                    meta.cloud.leaveRoom(true);
                    actions.navigate('home');
                  }}
                >
                  Oui, quitter
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ minHeight: '38px', fontSize: '0.82rem' }}
                  onClick={() => setConfirmAction(null)}
                >
                  Annuler
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
