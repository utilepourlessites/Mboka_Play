import { useMalulo } from '../context/MaluloContext.jsx';

/**
 * InvitationToast — Notification temps réel lorsqu'un joueur en ligne vous invite à jouer.
 */
export function InvitationToast() {
  const { state, actions } = useMalulo();
  const pending = state.community?.incomingPending || [];
  if (pending.length === 0) return null;

  const inv = pending[0];

  return (
    <div className="pwa-floating-banner invite" role="alertdialog" aria-label="Invitation à jouer">
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 900, fontSize: '0.86rem' }}>
          🎮 Invitation de {inv.senderPseudo}
        </div>
        <div style={{ fontSize: '0.75rem', opacity: 0.92 }}>
          {inv.senderPseudo} souhaite jouer avec vous à <strong>{inv.gameName || 'La Marelle'}</strong>.
        </div>
      </div>
      <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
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
          Refuser
        </button>
        <button
          type="button"
          className="pwa-close-btn"
          aria-label="Ignorer"
          onClick={() => actions.ignorePlayerInvitation(inv.id)}
        >
          ✕
        </button>
      </div>
    </div>
  );
}
