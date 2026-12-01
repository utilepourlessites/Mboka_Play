import { useState } from 'react';
import { useMalulo } from '../context/MaluloContext.jsx';
import { ACHIEVEMENTS } from '../services/AchievementsService.js';
import { AvatarPreview } from '../components/AvatarPreview.jsx';
import { Card, ColorSwatches, PillGroup, Screen, ToggleSwitch, TopBar } from '../components/ui/Primitives.jsx';

const JERSEY_COLORS = [
  { value: '#f4c145', label: 'Or' },
  { value: '#e67628', label: 'Ocre' },
  { value: '#2aa86b', label: 'Vert' },
  { value: '#3b96f6', label: 'Bleu' },
  { value: '#e04d43', label: 'Rouge' },
];

export function ProfileScreen() {
  const { state, actions } = useMalulo();
  const { profile, onlineReady, onlineUid } = state;

  const [pseudo, setPseudo] = useState(profile.pseudo);
  const [hairStyle, setHairStyle] = useState(profile.hairStyle);
  const [jerseyColor, setJerseyColor] = useState(profile.jerseyColor);
  const [outfit, setOutfit] = useState(profile.outfit || 'school');
  const [barefoot, setBarefoot] = useState(profile.barefoot !== undefined ? profile.barefoot : true);
  const [supportFoot, setSupportFoot] = useState(profile.supportFoot);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = async () => {
    await actions.saveProfileData({
      pseudo: pseudo.trim() || 'Joueur',
      hairStyle,
      jerseyColor,
      outfit,
      barefoot,
      supportFoot,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <Screen label="Profil joueur">
      <TopBar title="Mon Profil" onBack={() => actions.navigate('home')} />

      <Card title="Identité & Avatar">
        <AvatarPreview
          hairStyle={hairStyle}
          jerseyColor={jerseyColor}
          outfit={outfit}
          barefoot={barefoot}
          supportFoot={supportFoot}
          pseudo={pseudo}
        />

        <label className="field-label" htmlFor="profile-pseudo">Pseudo</label>
        <input
          id="profile-pseudo"
          type="text"
          className="text-input"
          maxLength={16}
          value={pseudo}
          onChange={(e) => setPseudo(e.target.value)}
          style={{ marginBottom: '10px' }}
        />

        <div className="field-label">Coiffure de l'avatar</div>
        <PillGroup
          value={hairStyle}
          onChange={setHairStyle}
          style={{ marginBottom: '10px' }}
          options={[
            { value: 'afro', label: 'Afro naturel' },
            { value: 'puffs', label: 'Macarons (Puffs)' },
            { value: 'braids', label: 'Tresses' },
          ]}
        />

        <div className="field-label">Couleur du maillot</div>
        <ColorSwatches
          colors={JERSEY_COLORS}
          value={jerseyColor}
          onChange={setJerseyColor}
          style={{ marginBottom: '10px' }}
        />

        <div className="field-label">Tenue de cour d'école</div>
        <PillGroup
          value={outfit}
          onChange={setOutfit}
          style={{ marginBottom: '10px' }}
          options={[
            { value: 'school', label: "🎒 Uniforme d'école" },
            { value: 'wax', label: '🎨 Pagne Wax' },
            { value: 'sport', label: '👕 Maillot libre' },
          ]}
        />

        <div className="field-label">Chaussures ou pieds nus</div>
        <PillGroup
          value={barefoot ? 'barefoot' : 'shoes'}
          onChange={(v) => setBarefoot(v === 'barefoot')}
          style={{ marginBottom: '10px' }}
          options={[
            { value: 'barefoot', label: '🦶 Pieds nus (Sable)' },
            { value: 'shoes', label: "👞 Chaussures d'école" },
          ]}
        />

        <div className="field-label">Pied d'appui préféré (saut &amp; poussée)</div>
        <PillGroup
          value={supportFoot}
          onChange={setSupportFoot}
          options={[
            { value: 'right', label: 'Pied droit d’appui' },
            { value: 'left', label: 'Pied gauche d’appui' },
          ]}
        />
      </Card>

      <Card
        title={`Statistiques — Niveau ${profile.level || 1} (${profile.xp || 0} XP)`}
        rightMeta={onlineReady ? 'Cloud + Local' : 'Profil local'}
      >
        <div className="kpi-grid" style={{ marginBottom: '8px' }}>
          <div className="kpi-box">
            <span className="kpi-val">{profile.gamesPlayed}</span>
            <span className="kpi-lbl">Parties jouées</span>
          </div>
          <div className="kpi-box">
            <span className="kpi-val">{profile.wins} / {profile.losses || 0}</span>
            <span className="kpi-lbl">Victoires / Défaites</span>
          </div>
          <div className="kpi-box">
            <span className="kpi-val">{profile.bestScore} pts</span>
            <span className="kpi-lbl">Meilleur score</span>
          </div>
          <div className="kpi-box">
            <span className="kpi-val">{profile.totalMarks}</span>
            <span className="kpi-lbl">Cases X gagnées</span>
          </div>
        </div>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', wordBreak: 'break-all' }}>
          Identifiant de compte : <code style={{ color: 'var(--gold)' }}>{onlineUid}</code>
        </div>
      </Card>

      <Card
        title="Trophées & Succès"
        rightMeta={`${(profile.achievements || []).length}/${ACHIEVEMENTS.length}`}
      >
        <div className="grid-2" style={{ gap: '8px' }}>
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = (profile.achievements || []).includes(ach.id);
            return (
              <div
                key={ach.id}
                style={{
                  padding: '8px 10px',
                  borderRadius: '10px',
                  background: unlocked ? 'rgba(244, 193, 69, 0.12)' : 'var(--bg-input)',
                  border: `1px solid ${unlocked ? 'rgba(244, 193, 69, 0.45)' : 'var(--border-soft)'}`,
                  opacity: unlocked ? 1 : 0.52,
                }}
              >
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: unlocked ? 'var(--gold)' : 'var(--text-main)' }}>
                  {ach.icon} {ach.title}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                  {ach.desc}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="Historique des dernières parties" rightMeta={`${(profile.matchHistory || []).length}/10`}>
        {(profile.matchHistory || []).length === 0 ? (
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Aucune partie enregistrée pour le moment. Lancez une partie pour voir vos statistiques détaillées !
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {(profile.matchHistory || []).map((m) => (
              <div
                key={m.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '7px 10px',
                  borderRadius: '10px',
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-soft)',
                  fontSize: '0.78rem',
                }}
              >
                <div>
                  <strong style={{ color: m.isCompetitive ? (m.won ? '#37c27d' : '#fca5a5') : 'var(--gold)' }}>
                    {m.isCompetitive ? (m.won ? 'Victoire' : 'Défaite') : 'Solo'}
                  </strong>{' '}
                  <span style={{ color: 'var(--text-muted)' }}>
                    • Terrain {m.boardType} {m.isCompetitive ? `vs ${m.opponent}` : ''}
                  </span>
                </div>
                <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                  {m.score} pts • {m.marks} X
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Confidentialité & Notifications">
        <ToggleSwitch
          title="Profil public visible"
          description="Autorise les autres joueurs à consulter vos statistiques publiques (votre e-mail reste toujours privé)"
          checked={profile.privacy?.publicProfile !== false}
          onChange={(v) => actions.updatePrivacy('publicProfile', v)}
        />
        <ToggleSwitch
          title="Afficher mon statut en ligne"
          description="Permet à la communauté de voir quand vous êtes disponible"
          checked={profile.privacy?.showOnlineStatus !== false}
          onChange={(v) => actions.updatePrivacy('showOnlineStatus', v)}
        />
        <ToggleSwitch
          title="Accepter les invitations à jouer"
          description="Recevez des invitations temps réel des joueurs disponibles"
          checked={profile.privacy?.allowInvites !== false}
          onChange={(v) => actions.updatePrivacy('allowInvites', v)}
        />
        <ToggleSwitch
          title="Notifications navigateur"
          description="Alerte lors d’une invitation lorsque l’application est en arrière-plan (si supporté)"
          checked={profile.privacy?.notifications !== false}
          onChange={(v) => actions.updatePrivacy('notifications', v)}
        />
      </Card>

      {savedNotice && <div className="notice-box success" style={{ marginBottom: '10px' }}>Profil enregistré !</div>}

      <div className="stack">
        <button type="button" className="btn btn-primary" onClick={handleSave}>
          Enregistrer le profil
        </button>
        {profile.accountMode === 'online' && !profile.isGuest ? (
          <button type="button" className="btn btn-danger" onClick={actions.signOutOnline}>
            🚪 Se déconnecter du compte en ligne
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-congo-green"
            onClick={() => {
              actions.setAuthTab('register');
              actions.navigate('auth');
            }}
          >
            ✨ Convertir en compte en ligne (Synchroniser)
          </button>
        )}
        <button
          type="button"
          className="btn btn-danger"
          onClick={async () => {
            await actions.saveProfileData({ onboarded: false, isGuest: true });
            actions.navigate('landing');
          }}
        >
          🚪 Déconnexion / Retour à la page publique
        </button>
      </div>
    </Screen>
  );
}
