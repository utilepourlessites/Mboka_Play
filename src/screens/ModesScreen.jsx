import { useState } from 'react';
import { useMalulo } from '../context/MaluloContext.jsx';
import { getVariantConfig, listVariants } from '../engine/VariantsCatalog.js';
import { Card, PillGroup, Screen, ToggleSwitch, TopBar } from '../components/ui/Primitives.jsx';

const AI_DESCS = {
  1: 'Lancers imprécis, choix aléatoires des cases X — idéal pour découvrir.',
  2: 'Calcul précis des lancers et poussées, choix équilibré des cases X.',
  3: 'Visée quasi parfaite et blocage stratégique des goulots du parcours.',
  4: 'Maître de Kinshasa : précision chirurgicale, réflexes rapides et contrôle total.',
};

export function ModesScreen() {
  const { state, actions } = useMalulo();
  const { settings, selectedMode, selectedAILevel, localPlayerCount, localNames, onlineReady, onlineUid, roomState } = state;
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!roomState.code) return;
    navigator.clipboard?.writeText(roomState.code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <Screen label="Modes de jeu">
      <TopBar title="Modes de jeu" onBack={() => actions.navigate('home')} />

      <Card title="Variante de règles & Terrain" rightMeta="Modifiable aussi en Paramètres">
        <div className="field-label">Variante traditionnelle</div>
        <PillGroup
          value={settings.variant || 'classic'}
          onChange={(val) => {
            const v = getVariantConfig(val);
            actions.updateSetting('variant', val);
            actions.updateSetting('boardType', v.defaultBoard);
            actions.updateSetting('xRule', v.xRule);
          }}
          style={{ marginBottom: '6px' }}
          options={listVariants().map((v) => ({ value: v.id, label: v.shortName }))}
        />
        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: '10px' }}>
          {getVariantConfig(settings.variant || 'classic').description}
        </div>

        <div className="field-label">Plateau de jeu</div>
        <PillGroup
          value={settings.boardType}
          onChange={(val) => actions.updateSetting('boardType', val)}
          style={{ marginBottom: '10px' }}
          options={[
            { value: 'B', label: 'Terrain B (Terre → Ciel)' },
            { value: 'C', label: 'Terrain C (4×2 Sable)' },
            { value: 'A', label: 'Terrain A (3×2)' },
          ]}
        />
        <ToggleSwitch
          title="Mode Chrono (Blitz 12s)"
          description="12 secondes maximum par tour pour dynamiser la partie"
          checked={settings.blitzMode}
          onChange={(v) => actions.updateSetting('blitzMode', v)}
        />
        <ToggleSwitch
          title="Mode Entraînement (Guide Coach)"
          description="Affiche la trajectoire idéale sur le terrain"
          checked={settings.coachGuide}
          onChange={(v) => actions.updateSetting('coachGuide', v)}
        />
      </Card>

      <div
        className={`card mode-card ${selectedMode === 'tournament' ? 'selected' : ''}`}
        onClick={() => actions.setSelectedMode('tournament')}
      >
        <div className="mode-head">
          <div className="mode-icon">🏆</div>
          <div className="mode-meta">
            <h3>RÉCRÉATION — TOURNOI DE L'ÉCOLE (3 Manches)</h3>
            <p>Enchaînez Terrain A (3×2) → Terrain C (4×2 Sable) → Terrain B (Terre-Ciel) jusqu'au podium final !</p>
          </div>
        </div>
      </div>

      <div
        className={`card mode-card ${selectedMode === 'solo' ? 'selected' : ''}`}
        onClick={() => actions.setSelectedMode('solo')}
      >
        <div className="mode-head">
          <div className="mode-icon">🎯</div>
          <div className="mode-meta">
            <h3>SOLO (Hors connexion)</h3>
            <p>Maîtrisez le saut sur un pied, enchaînez les parcours et améliorez vos records réels.</p>
          </div>
        </div>
      </div>

      <div
        className={`card mode-card ${selectedMode === 'local2p' ? 'selected' : ''}`}
        onClick={() => actions.setSelectedMode('local2p')}
      >
        <div className="mode-head">
          <div className="mode-icon">👥</div>
          <div className="mode-meta">
            <h3>MULTIJOUEUR LOCAL (2 à 6 Joueurs)</h3>
            <p>Jouez à tour de rôle sur le même appareil avec changements de tour guidés.</p>
          </div>
        </div>
        {selectedMode === 'local2p' && (
          <div className="sub-panel" onClick={(e) => e.stopPropagation()}>
            <label className="field-label">Nombre de participants</label>
            <PillGroup
              value={localPlayerCount || 2}
              onChange={(v) => actions.setLocalPlayerCount(v)}
              style={{ marginBottom: '10px' }}
              options={[
                { value: 2, label: '2 J' },
                { value: 3, label: '3 J' },
                { value: 4, label: '4 J' },
                { value: 5, label: '5 J' },
                { value: 6, label: '6 J' },
              ]}
            />
            <div className="grid-2">
              {Array.from({ length: localPlayerCount || 2 }).map((_, idx) => {
                const key = `p${idx + 1}`;
                return (
                  <div key={key}>
                    <label className="field-label" htmlFor={`input-${key}`}>Joueur {idx + 1}</label>
                    <input
                      id={`input-${key}`}
                      type="text"
                      className="text-input"
                      maxLength={14}
                      value={localNames[key] || ''}
                      onChange={(e) => actions.setLocalNames((n) => ({ ...n, [key]: e.target.value }))}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div
        className={`card mode-card ${selectedMode === 'ai' ? 'selected' : ''}`}
        onClick={() => actions.setSelectedMode('ai')}
      >
        <div className="mode-head">
          <div className="mode-icon">🤖</div>
          <div className="mode-meta">
            <h3>CONTRE L'IA LOCALE</h3>
            <p>Adversaire autonome prenant ses décisions à partir de la physique réelle du jeu.</p>
          </div>
        </div>
        {selectedMode === 'ai' && (
          <div className="sub-panel" onClick={(e) => e.stopPropagation()}>
            <label className="field-label">Difficulté de l'IA</label>
            <PillGroup
              value={selectedAILevel}
              onChange={(val) => actions.setSelectedAILevel(val)}
              options={[
                { value: 1, label: 'Débutant' },
                { value: 2, label: 'Intermédiaire' },
                { value: 3, label: 'Pro' },
                { value: 4, label: 'Maître' },
              ]}
            />
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '7px' }}>
              {AI_DESCS[selectedAILevel]}
            </div>
          </div>
        )}
      </div>

      <div
        className={`card mode-card ${selectedMode === 'online' ? 'selected' : ''}`}
        onClick={() => actions.setSelectedMode('online')}
      >
        <div className="mode-head">
          <div className="mode-icon">🌐</div>
          <div className="mode-meta">
            <h3>MULTIJOUEUR EN LIGNE</h3>
            <p>Créez une salle avec code d'invitation et jouez à distance en temps réel.</p>
          </div>
        </div>
        {selectedMode === 'online' && (
          <div className="sub-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: '8px' }}>
              Votre ID joueur : <code style={{ color: 'var(--gold)', wordBreak: 'break-all' }}>{onlineUid}</code>
            </div>

            {!onlineReady ? (
              <div className="notice-box">
                Mode hors ligne détecté : connectez-vous à internet pour activer les salles temps réel MBOKA PLAY (Supabase Realtime). Les modes Solo, Local et IA restent 100 % jouables hors connexion.
              </div>
            ) : (
              <div>
                <div className="grid-2" style={{ marginBottom: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-success"
                    style={{ minHeight: '44px', fontSize: '0.84rem' }}
                    onClick={actions.createOnlineRoom}
                  >
                    + Créer une salle
                  </button>
                  <button
                    type="button"
                    className="btn btn-blue"
                    style={{ minHeight: '44px', fontSize: '0.84rem' }}
                    onClick={() => actions.joinOnlineRoom(joinCode)}
                  >
                    Rejoindre
                  </button>
                </div>
                <label className="field-label" htmlFor="input-room-code">
                  Code d&apos;invitation (ex: MBK-4829)
                </label>
                <input
                  id="input-room-code"
                  type="text"
                  className="text-input"
                  placeholder="MBK-XXXX"
                  maxLength={10}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                />
                {roomState.error && <div className="notice-box error">{roomState.error}</div>}
                {roomState.code && (
                  <div style={{ marginTop: '10px' }}>
                    <div className="room-code-box">
                      <div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>CODE D'INVITATION</div>
                        <div className="room-code-val">{roomState.code}</div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ width: 'auto', minHeight: '38px', padding: '6px 12px', fontSize: '0.8rem' }}
                        onClick={handleCopy}
                      >
                        {copied ? '✓ Copié' : '📋 Copier'}
                      </button>
                    </div>
                    <div className="notice-box">{roomState.message}</div>
                    <button
                      type="button"
                      className="btn btn-danger"
                      style={{ marginTop: '8px', minHeight: '40px', fontSize: '0.83rem' }}
                      onClick={actions.leaveOnlineRoom}
                    >
                      Annuler la salle
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {selectedMode !== 'online' && (
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => actions.startLocalOrAIGame(selectedMode)}
        >
          LANCER LA PARTIE
        </button>
      )}
    </Screen>
  );
}
