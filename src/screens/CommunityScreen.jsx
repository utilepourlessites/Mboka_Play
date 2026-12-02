import { useEffect, useMemo, useState } from 'react';
import { useMalulo } from '../context/MaluloContext.jsx';
import { listVariants } from '../engine/VariantsCatalog.js';
import { CommunityService } from '../services/CommunityService.js';
import { SupabaseService } from '../services/SupabaseService.js';
import { AvatarPreview } from '../components/AvatarPreview.jsx';
import { Screen, TopBar } from '../components/ui/Primitives.jsx';

const CITIES = ['all', 'Brazzaville', 'Pointe-Noire', 'Dolisie', 'Owando', 'Diaspora'];

const STATUS_META = {
  available: { label: 'En ligne • Disponible', dot: '#22c55e' },
  busy: { label: 'En ligne • En partie', dot: '#f59e0b' },
  away: { label: 'Absent', dot: '#f59e0b' },
  offline: { label: 'Hors ligne', dot: '#94a3b8' },
};

/**
 * CommunityScreen — Espace Communauté / Joueurs en ligne (temps réel).
 * Aucune donnée codée en dur : 100 % issu de Supabase Realtime Presence + PostgreSQL.
 */
export function CommunityScreen() {
  const { state, actions } = useMalulo();
  const { profile, community, settings } = state;

  const [tab, setTab] = useState('available'); // available | busy | away | offline | invites | friends | leaderboard | history
  const [search, setSearch] = useState('');
  const [selectedGame, setSelectedGame] = useState(settings.variant || 'classic');
  const [publicProfile, setPublicProfile] = useState(null);
  const [inviteError, setInviteError] = useState('');
  const [invitingUid, setInvitingUid] = useState(null);
  const [cityFilter, setCityFilter] = useState('all');
  const [weeklyOnly, setWeeklyOnly] = useState(true);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loadingBoard, setLoadingBoard] = useState(false);

  useEffect(() => {
    if (tab !== 'leaderboard') return undefined;
    let cancelled = false;
    setLoadingBoard(true);
    SupabaseService.fetchLeaderboard({ city: cityFilter, weekly: weeklyOnly, limit: 25 })
      .then((rows) => {
        if (!cancelled) setLeaderboard(rows);
      })
      .finally(() => {
        if (!cancelled) setLoadingBoard(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, cityFilter, weeklyOnly]);

  const isOnlineAccount = profile.accountMode === 'online' && !profile.isGuest;
  const variants = listVariants();
  const friendsSet = useMemo(() => new Set(profile.friends || []), [profile.friends]);

  const otherPlayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (community.players || []).filter((p) => {
      if (p.uid === community.myUid) return false;
      if (q && !p.pseudo.toLowerCase().includes(q) && !(p.displayName || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [community.players, community.myUid, search]);

  const counts = useMemo(() => {
    const c = { available: 0, busy: 0, away: 0, offline: 0 };
    for (const p of otherPlayers) {
      if (c[p.status] !== undefined) c[p.status]++;
    }
    return c;
  }, [otherPlayers]);

  const visiblePlayers = useMemo(() => {
    if (tab === 'friends') return otherPlayers.filter((p) => friendsSet.has(p.uid));
    if (['available', 'busy', 'away', 'offline'].includes(tab)) {
      return otherPlayers.filter((p) => p.status === tab);
    }
    return otherPlayers;
  }, [otherPlayers, tab, friendsSet]);

  const handleInvite = async (targetPlayer) => {
    setInviteError('');
    setInvitingUid(targetPlayer.uid);
    try {
      await actions.sendPlayerInvitation(targetPlayer, selectedGame);
    } catch (err) {
      setInviteError(err.message || 'Impossible d’envoyer l’invitation.');
    } finally {
      setInvitingUid(null);
    }
  };

  return (
    <Screen label="Communauté et joueurs en ligne">
      <TopBar
        title="Communauté & Joueurs"
        onBack={() => actions.navigate('home')}
        onHome={() => actions.navigate('home')}
      />

      {!isOnlineAccount && (
        <div className="wood-panel" style={{ marginTop: '4px', textAlign: 'center' }}>
          <div className="wood-panel-banner">Mode Local actif</div>
          <p style={{ margin: '0 0 10px', fontSize: '0.84rem' }}>
            En mode local, vous n&apos;apparaissez pas dans la communauté et ne pouvez pas envoyer ou recevoir d&apos;invitations en ligne.
          </p>
          <button
            type="button"
            className="btn btn-congo-green"
            onClick={() => {
              actions.setAuthTab('register');
              actions.navigate('auth');
            }}
          >
            ✨ Passer en compte en ligne (migrer ma progression)
          </button>
        </div>
      )}

      <div className="wood-panel" style={{ marginTop: '8px' }}>
        <div className="wood-panel-banner">
          🌐 Joueurs en ligne ({counts.available + counts.busy + counts.away})
        </div>

        <div className="grid-2" style={{ gap: '8px', marginBottom: '10px' }}>
          <input
            type="text"
            className="text-input"
            placeholder="🔍 Rechercher un pseudonyme…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="text-input"
            aria-label="Jeu pour l'invitation"
            value={selectedGame}
            onChange={(e) => setSelectedGame(e.target.value)}
          >
            {variants.map((v) => (
              <option key={v.id} value={v.id}>
                🎯 {v.shortName}
              </option>
            ))}
          </select>
        </div>

        <div className="pills" style={{ marginBottom: '10px' }}>
          <button type="button" className={`pill ${tab === 'available' ? 'active' : ''}`} onClick={() => setTab('available')}>
            🟢 Disponibles ({counts.available})
          </button>
          <button type="button" className={`pill ${tab === 'busy' ? 'active' : ''}`} onClick={() => setTab('busy')}>
            🟠 En partie ({counts.busy})
          </button>
          <button type="button" className={`pill ${tab === 'away' ? 'active' : ''}`} onClick={() => setTab('away')}>
            🌙 Absents ({counts.away})
          </button>
          <button type="button" className={`pill ${tab === 'offline' ? 'active' : ''}`} onClick={() => setTab('offline')}>
            ⚪ Hors ligne ({counts.offline})
          </button>
          <button type="button" className={`pill ${tab === 'invites' ? 'active' : ''}`} onClick={() => setTab('invites')}>
            ✉️ Invitations ({(community.invitations || []).length})
          </button>
          <button type="button" className={`pill ${tab === 'friends' ? 'active' : ''}`} onClick={() => setTab('friends')}>
            ⭐ Amis ({friendsSet.size})
          </button>
          <button type="button" className={`pill ${tab === 'leaderboard' ? 'active' : ''}`} onClick={() => setTab('leaderboard')}>
            🏆 Classement
          </button>
          <button type="button" className={`pill ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>
            📜 Historique
          </button>
        </div>

        {inviteError && <div className="notice-box error" style={{ marginBottom: '10px' }}>{inviteError}</div>}

        {['available', 'busy', 'away', 'offline', 'friends'].includes(tab) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {visiblePlayers.length === 0 ? (
              <div className="notice-box" style={{ textAlign: 'center' }}>
                {tab === 'friends'
                  ? 'Aucun ami ajouté pour le moment. Touchez ⭐ sur la carte d’un joueur pour l’ajouter.'
                  : 'Aucun joueur dans cette catégorie pour le moment.'}
                <div style={{ marginTop: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ width: 'auto', minHeight: '36px', padding: '6px 12px', fontSize: '0.78rem' }}
                    onClick={() => CommunityService.refreshDirectory()}
                  >
                    🔄 Actualiser la communauté
                  </button>
                </div>
              </div>
            ) : (
              visiblePlayers.map((p) => {
                const st = STATUS_META[p.status] || STATUS_META.offline;
                const isFriend = friendsSet.has(p.uid);
                const canInvite = isOnlineAccount && p.status === 'available' && p.allowInvites !== false;
                return (
                  <div key={p.uid} className="community-player-card">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <div
                        className="community-avatar-dot"
                        style={{ background: p.jerseyColor || '#1d64d8' }}
                      >
                        {(p.pseudo || 'J').slice(0, 2).toUpperCase()}
                        <span
                          className="presence-indicator"
                          style={{ background: st.dot }}
                          title={st.label}
                        />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '0.9rem' }}>{p.pseudo}</strong>
                          <span className="balance-chip">Niv. {p.level || 1}</span>
                        </div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                          {st.label}
                          {p.currentGame ? ` • ${p.currentGame}` : ''}
                          {p.city ? ` • ${p.city}` : ''}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-secondary pwa-mini-btn"
                        title="Profil public"
                        onClick={() => setPublicProfile(p)}
                      >
                        👤
                      </button>
                      {isOnlineAccount && (
                        <button
                          type="button"
                          className="btn btn-secondary pwa-mini-btn"
                          title={isFriend ? 'Retirer des amis' : 'Ajouter aux amis'}
                          onClick={() => actions.toggleFriend(p.uid)}
                        >
                          {isFriend ? '⭐' : '☆'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-congo-green pwa-mini-btn"
                        disabled={!canInvite || invitingUid === p.uid}
                        onClick={() => handleInvite(p)}
                      >
                        {invitingUid === p.uid ? '⏳' : '✉️ Inviter'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'invites' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {(community.invitations || []).length === 0 ? (
              <div className="notice-box" style={{ textAlign: 'center' }}>
                Aucune invitation envoyée ou reçue pour le moment.
              </div>
            ) : (
              community.invitations.map((inv) => (
                <div key={inv.id} className="community-player-card">
                  <div>
                    <strong style={{ fontSize: '0.86rem' }}>
                      {inv.direction === 'incoming'
                        ? `De ${inv.senderPseudo}`
                        : `Vers ${inv.receiverPseudo}`}
                    </strong>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {inv.gameName} • Salle <code>{inv.roomCode}</code> • Statut : <strong>{inv.status}</strong>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    {inv.direction === 'incoming' && inv.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          className="btn btn-congo-green pwa-mini-btn"
                          onClick={() => actions.acceptPlayerInvitation(inv)}
                        >
                          ✅ Accepter
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger pwa-mini-btn"
                          onClick={() => actions.declinePlayerInvitation(inv.id)}
                        >
                          ✕
                        </button>
                      </>
                    )}
                    {inv.direction === 'outgoing' && inv.status === 'pending' && (
                      <button
                        type="button"
                        className="btn btn-secondary pwa-mini-btn"
                        onClick={() => CommunityService.cancelInvitation(inv.id)}
                      >
                        Annuler
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'leaderboard' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
              <select
                className="text-input"
                aria-label="Filtrer par ville"
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                style={{ flex: 1, minWidth: '140px' }}
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c === 'all' ? '🇨🇬 Toutes les villes' : `📍 ${c}`}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={`pill ${weeklyOnly ? 'active' : ''}`}
                onClick={() => setWeeklyOnly((w) => !w)}
              >
                {weeklyOnly ? '📅 7 derniers jours' : '🌐 Tout temps'}
              </button>
            </div>
            {loadingBoard ? (
              <div className="notice-box" style={{ textAlign: 'center' }}>Chargement du classement…</div>
            ) : leaderboard.length === 0 ? (
              <div className="notice-box" style={{ textAlign: 'center' }}>
                Aucun score enregistré pour ce filtre ({cityFilter === 'all' ? 'toutes villes' : cityFilter}).
              </div>
            ) : (
              leaderboard.map((row, idx) => (
                <div key={row.id} className="mini-row" style={{ padding: '8px 10px' }}>
                  <span>
                    <strong>#{idx + 1}</strong> {row.pseudo}
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.74rem', marginLeft: 6 }}>
                      • {row.city || 'Brazzaville'} • Niv.{row.level || 1}
                    </span>
                  </span>
                  <span>
                    <strong>{row.best_score || 0} pts</strong> • {row.wins || 0} 🏆
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'history' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            {(profile.matchHistory || []).length === 0 ? (
              <div className="notice-box" style={{ textAlign: 'center' }}>
                Aucune partie enregistrée pour le moment.
              </div>
            ) : (
              profile.matchHistory.map((m) => (
                <div key={m.id} className="community-player-card">
                  <div>
                    <strong style={{ color: m.isCompetitive ? (m.won ? '#009543' : '#dc241f') : 'var(--gold)' }}>
                      {m.isCompetitive ? (m.won ? '🏆 Victoire' : 'Défaite') : '🎯 Solo'}
                    </strong>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      Terrain {m.boardType} {m.opponent ? `• vs ${m.opponent}` : ''}
                    </div>
                  </div>
                  <div style={{ fontWeight: 900, fontSize: '0.84rem' }}>
                    {m.score} pts • {m.marks} X
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {publicProfile && (
        <div className="modal-bg" onClick={() => setPublicProfile(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <AvatarPreview
              hairStyle={publicProfile.hairStyle || 'afro'}
              jerseyColor={publicProfile.jerseyColor || '#1d64d8'}
              outfit={publicProfile.outfit || 'school'}
              barefoot
              supportFoot="right"
              pseudo={publicProfile.pseudo}
            />
            <h3 style={{ margin: '6px 0 2px' }}>{publicProfile.pseudo}</h3>
            <p style={{ margin: '0 0 10px' }}>
              {publicProfile.displayName && publicProfile.displayName !== publicProfile.pseudo
                ? `${publicProfile.displayName} • `
                : ''}
              {publicProfile.city || 'Brazzaville'} •{' '}
              {(STATUS_META[publicProfile.status] || STATUS_META.offline).label}
            </p>
            <div className="kpi-grid" style={{ marginBottom: '12px' }}>
              <div className="kpi-box">
                <span className="kpi-val">Niv. {publicProfile.level || 1}</span>
                <span className="kpi-lbl">Niveau</span>
              </div>
              <div className="kpi-box">
                <span className="kpi-val">{publicProfile.wins || 0}</span>
                <span className="kpi-lbl">Victoires</span>
              </div>
              <div className="kpi-box">
                <span className="kpi-val">{publicProfile.gamesPlayed || 0}</span>
                <span className="kpi-lbl">Parties</span>
              </div>
              <div className="kpi-box">
                <span className="kpi-val">{publicProfile.bestScore || 0}</span>
                <span className="kpi-lbl">Record</span>
              </div>
            </div>
            <div className="grid-2">
              {isOnlineAccount && publicProfile.status === 'available' && (
                <button
                  type="button"
                  className="btn btn-congo-green"
                  onClick={() => {
                    const target = publicProfile;
                    setPublicProfile(null);
                    handleInvite(target);
                  }}
                >
                  ✉️ Inviter
                </button>
              )}
              <button type="button" className="btn btn-secondary" onClick={() => setPublicProfile(null)}>
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </Screen>
  );
}
