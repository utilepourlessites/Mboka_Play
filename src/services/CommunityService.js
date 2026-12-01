import { SupabaseService, supabase } from './SupabaseService.js';

const PRESENCE_CHANNEL = 'mboka-community-presence';
const INVITE_TTL_MS = 2 * 60 * 1000; // 2 minutes
const AWAY_IDLE_MS = 3 * 60 * 1000; // 3 minutes d'inactivité -> Absent

/**
 * CommunityService — Présence temps réel (façon WhatsApp) + Invitations instantanées
 * + Notifications internes/web via Supabase Realtime Presence & Broadcast.
 *
 * Règle stricte : un utilisateur en mode local (non authentifié en ligne)
 * n'apparaît JAMAIS dans la présence et ne reçoit/n'envoie aucune invitation.
 */
class CommunityServiceImpl {
  constructor() {
    this.channel = null;
    this.currentUser = null;
    this.status = 'offline'; // 'available' | 'busy' | 'away' | 'offline'
    this.currentGame = null;
    this.presenceMap = new Map();
    this.directoryPlayers = [];
    this.invitations = []; // { id, direction, senderId, senderPseudo, receiverId, receiverPseudo, gameId, gameName, roomCode, status, createdAt, expiresAt }
    this.notifications = [];
    this.listeners = new Set();
    this.idleTimer = null;
    this.expiryTimer = null;
    this._activityHandler = null;
    this._visibilityHandler = null;
    this._lastInviteSentAt = new Map();
  }

  getSnapshot() {
    const now = Date.now();
    const merged = new Map();

    // 1. Membres enregistrés en base (Hors ligne par défaut tant que non présents en temps réel)
    for (const row of this.directoryPlayers) {
      merged.set(row.id, {
        uid: row.id,
        pseudo: row.pseudo,
        displayName: row.display_name || row.pseudo,
        city: row.city || 'Brazzaville',
        hairStyle: row.hair_style || 'afro',
        outfit: row.outfit || 'school',
        jerseyColor: row.jersey_color || '#1d64d8',
        level: row.level || 1,
        wins: row.wins || 0,
        losses: row.losses || 0,
        gamesPlayed: row.games_played || 0,
        bestScore: row.best_score || 0,
        achievements: Array.isArray(row.achievements) ? row.achievements : [],
        status: 'offline',
        currentGame: null,
        allowInvites: true,
        showOnlineStatus: true,
        lastSeen: row.updated_at || null,
      });
    }

    // 2. Surcouche temps réel Supabase Presence (vérité temps réel)
    for (const [uid, p] of this.presenceMap.entries()) {
      if (p.showOnlineStatus === false && uid !== this.currentUser?.uid) continue;
      const existing = merged.get(uid) || {};
      merged.set(uid, {
        ...existing,
        uid,
        pseudo: p.pseudo || existing.pseudo || 'Joueur',
        displayName: p.displayName || p.pseudo || existing.displayName || 'Joueur',
        city: p.city || existing.city || 'Brazzaville',
        hairStyle: p.hairStyle || existing.hairStyle || 'afro',
        outfit: p.outfit || existing.outfit || 'school',
        jerseyColor: p.jerseyColor || existing.jerseyColor || '#1d64d8',
        level: p.level || existing.level || 1,
        wins: p.wins ?? existing.wins ?? 0,
        losses: p.losses ?? existing.losses ?? 0,
        gamesPlayed: p.gamesPlayed ?? existing.gamesPlayed ?? 0,
        bestScore: p.bestScore ?? existing.bestScore ?? 0,
        achievements: p.achievements || existing.achievements || [],
        status: p.status || 'available',
        currentGame: p.currentGame || null,
        allowInvites: p.allowInvites !== false,
        showOnlineStatus: p.showOnlineStatus !== false,
        lastSeen: new Date().toISOString(),
      });
    }

    const order = { available: 0, busy: 1, away: 2, offline: 3 };
    const players = Array.from(merged.values()).sort(
      (a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3) || (b.level || 1) - (a.level || 1)
    );

    const activeInvitations = this.invitations.map((inv) =>
      inv.status === 'pending' && inv.expiresAt <= now ? { ...inv, status: 'expired' } : inv
    );

    return {
      connected: Boolean(this.channel && this.currentUser),
      myUid: this.currentUser?.uid || null,
      myStatus: this.status,
      players,
      invitations: activeInvitations,
      incomingPending: activeInvitations.filter(
        (i) => i.direction === 'incoming' && i.status === 'pending'
      ),
      notifications: this.notifications.slice(0, 20),
    };
  }

  subscribe(fn) {
    this.listeners.add(fn);
    fn(this.getSnapshot());
    return () => this.listeners.delete(fn);
  }

  _emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  async refreshDirectory() {
    if (!SupabaseService.isConfigured()) return;
    const rows = await SupabaseService.listOnlinePlayers(60);
    this.directoryPlayers = rows;
    this._emit();
  }

  async connect(userProfile) {
    if (!SupabaseService.isConfigured() || !supabase || !userProfile?.uid) {
      return false;
    }
    if (this.channel && this.currentUser?.uid === userProfile.uid) {
      await this.updatePresence(userProfile);
      return true;
    }

    await this.disconnect();
    this.currentUser = { ...userProfile };
    this.status = 'available';
    this.currentGame = null;

    await this.refreshDirectory();

    const channel = supabase.channel(PRESENCE_CHANNEL, {
      config: {
        broadcast: { self: false, ack: true },
        presence: { key: userProfile.uid },
      },
    });

    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      const nextMap = new Map();
      for (const [key, metas] of Object.entries(state)) {
        const latest = Array.isArray(metas) && metas.length > 0 ? metas[metas.length - 1] : null;
        if (latest) nextMap.set(key, latest);
      }
      this.presenceMap = nextMap;
      this._emit();
    });

    channel.on('broadcast', { event: 'invite_send' }, ({ payload }) => {
      if (!payload || payload.receiverId !== this.currentUser?.uid) return;
      if (this.currentUser?.privacy?.allowInvites === false) {
        this._sendBroadcast('invite_response', {
          invitationId: payload.id,
          senderId: payload.senderId,
          receiverId: this.currentUser.uid,
          receiverPseudo: this.currentUser.pseudo,
          status: 'declined',
          reason: 'Le joueur n’accepte pas les invitations actuellement.',
        });
        return;
      }
      if (this.invitations.some((i) => i.id === payload.id)) return;

      const inv = { ...payload, direction: 'incoming', status: 'pending' };
      this.invitations = [inv, ...this.invitations].slice(0, 30);
      this._pushNotification({
        type: 'invite',
        title: 'Invitation à jouer',
        body: `${inv.senderPseudo} souhaite jouer avec vous à ${inv.gameName || 'La Marelle'}.`,
      });
      this._emit();
    });

    channel.on('broadcast', { event: 'invite_response' }, ({ payload }) => {
      if (!payload) return;
      if (payload.senderId !== this.currentUser?.uid && payload.receiverId !== this.currentUser?.uid) {
        return;
      }
      this.invitations = this.invitations.map((inv) =>
        inv.id === payload.invitationId ? { ...inv, status: payload.status } : inv
      );
      if (payload.senderId === this.currentUser?.uid) {
        if (payload.status === 'accepted') {
          this._pushNotification({
            type: 'invite_accepted',
            title: 'Invitation acceptée !',
            body: `${payload.receiverPseudo || 'Votre adversaire'} a rejoint la salle.`,
          });
        } else if (payload.status === 'declined') {
          this._pushNotification({
            type: 'invite_declined',
            title: 'Invitation refusée',
            body: payload.reason || `${payload.receiverPseudo || 'Le joueur'} a refusé l’invitation.`,
          });
        }
      }
      this._emit();
    });

    channel.on('broadcast', { event: 'invite_cancel' }, ({ payload }) => {
      if (!payload) return;
      this.invitations = this.invitations.map((inv) =>
        inv.id === payload.invitationId ? { ...inv, status: 'cancelled' } : inv
      );
      this._emit();
    });

    await new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve();
      };
      const timer = setTimeout(finish, 12000);
      channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          clearTimeout(timer);
          this.channel = channel;
          await this._trackCurrentPresence();
          finish();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          clearTimeout(timer);
          finish();
        }
      });
    });

    this._bindLifecycle();
    this._emit();
    return Boolean(this.channel);
  }

  async _trackCurrentPresence() {
    if (!this.channel || !this.currentUser) return;
    const privacy = this.currentUser.privacy || {};
    try {
      await this.channel.track({
        uid: this.currentUser.uid,
        pseudo: this.currentUser.pseudo,
        displayName: this.currentUser.displayName || this.currentUser.pseudo,
        city: this.currentUser.city || 'Brazzaville',
        hairStyle: this.currentUser.hairStyle || 'afro',
        outfit: this.currentUser.outfit || 'school',
        jerseyColor: this.currentUser.jerseyColor || '#1d64d8',
        level: this.currentUser.level || 1,
        wins: this.currentUser.wins || 0,
        losses: this.currentUser.losses || 0,
        gamesPlayed: this.currentUser.gamesPlayed || 0,
        bestScore: this.currentUser.bestScore || 0,
        achievements: this.currentUser.achievements || [],
        status: this.status,
        currentGame: this.currentGame,
        allowInvites: privacy.allowInvites !== false,
        showOnlineStatus: privacy.showOnlineStatus !== false,
        updatedAt: Date.now(),
      });
    } catch (_) {}
  }

  async updatePresence(patchProfile = null, nextStatus = null, currentGame = undefined) {
    if (patchProfile && this.currentUser) {
      this.currentUser = { ...this.currentUser, ...patchProfile };
    }
    if (nextStatus) this.status = nextStatus;
    if (currentGame !== undefined) this.currentGame = currentGame;
    await this._trackCurrentPresence();
    this._emit();
  }

  sendInvitation({ receiver, gameId, gameName, roomCode }) {
    if (!this.currentUser || !this.channel) {
      throw new Error('Connectez-vous avec un compte en ligne pour inviter un joueur.');
    }
    if (!receiver?.uid || receiver.uid === this.currentUser.uid) {
      throw new Error('Destinataire invalide.');
    }
    if (receiver.status === 'offline') {
      throw new Error(`${receiver.pseudo} est actuellement hors ligne.`);
    }
    if (receiver.status === 'busy') {
      throw new Error(`${receiver.pseudo} est déjà en partie.`);
    }
    if (receiver.allowInvites === false) {
      throw new Error(`${receiver.pseudo} n’accepte pas les invitations.`);
    }

    const now = Date.now();
    // Anti-spam & anti-doublon (15s cooldown par destinataire)
    const lastSent = this._lastInviteSentAt.get(receiver.uid) || 0;
    if (now - lastSent < 15000) {
      throw new Error('Une invitation vient déjà d’être envoyée à ce joueur.');
    }
    const duplicate = this.invitations.find(
      (i) =>
        i.direction === 'outgoing' &&
        i.receiverId === receiver.uid &&
        i.status === 'pending' &&
        i.expiresAt > now
    );
    if (duplicate) {
      throw new Error(`Invitation déjà en attente pour ${receiver.pseudo}.`);
    }

    this._lastInviteSentAt.set(receiver.uid, now);
    const inv = {
      id: `inv_${now}_${Math.random().toString(36).slice(2, 7)}`,
      direction: 'outgoing',
      senderId: this.currentUser.uid,
      senderPseudo: this.currentUser.pseudo,
      receiverId: receiver.uid,
      receiverPseudo: receiver.pseudo,
      gameId: gameId || 'classic',
      gameName: gameName || 'La Marelle',
      roomCode,
      status: 'pending',
      createdAt: now,
      expiresAt: now + INVITE_TTL_MS,
    };

    this.invitations = [inv, ...this.invitations].slice(0, 30);
    this._sendBroadcast('invite_send', inv);
    this._emit();
    return inv;
  }

  respondInvitation(invitationId, decision) {
    const inv = this.invitations.find((i) => i.id === invitationId);
    if (!inv || !this.currentUser) return null;
    if (decision === 'accepted' && inv.expiresAt <= Date.now()) {
      this.invitations = this.invitations.map((i) =>
        i.id === invitationId ? { ...i, status: 'expired' } : i
      );
      this._emit();
      throw new Error('Cette invitation a expiré.');
    }

    const finalStatus = decision === 'ignored' ? 'declined' : decision;
    this.invitations = this.invitations.map((i) =>
      i.id === invitationId ? { ...i, status: finalStatus } : i
    );

    if (decision !== 'ignored') {
      this._sendBroadcast('invite_response', {
        invitationId,
        senderId: inv.senderId,
        receiverId: this.currentUser.uid,
        receiverPseudo: this.currentUser.pseudo,
        status: finalStatus,
      });
    }
    this._emit();
    return inv;
  }

  cancelInvitation(invitationId) {
    const inv = this.invitations.find((i) => i.id === invitationId);
    if (!inv) return;
    this.invitations = this.invitations.map((i) =>
      i.id === invitationId ? { ...i, status: 'cancelled' } : i
    );
    this._sendBroadcast('invite_cancel', { invitationId });
    this._emit();
  }

  _sendBroadcast(event, payload) {
    if (!this.channel) return;
    this.channel.send({ type: 'broadcast', event, payload }).catch(() => {});
  }

  _pushNotification(notif) {
    const item = { id: `n_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, ts: Date.now(), ...notif };
    this.notifications = [item, ...this.notifications].slice(0, 25);

    // Notification Web native uniquement si le navigateur la supporte ET si l'utilisateur a donné son accord
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted' &&
      this.currentUser?.privacy?.notifications !== false &&
      document.hidden
    ) {
      try {
        new Notification(notif.title || 'MBOKA PLAY', {
          body: notif.body,
          icon: '/icon-192.png',
        });
      } catch (_) {}
    }
  }

  async requestNotificationPermission() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    if (Notification.permission === 'granted') return 'granted';
    try {
      return await Notification.requestPermission();
    } catch (_) {
      return 'denied';
    }
  }

  _bindLifecycle() {
    if (typeof window === 'undefined') return;
    this._unbindLifecycle();

    const resetIdle = () => {
      clearTimeout(this.idleTimer);
      if (this.status === 'away') {
        this.updatePresence(null, 'available');
      }
      this.idleTimer = setTimeout(() => {
        if (this.status === 'available') {
          this.updatePresence(null, 'away');
        }
      }, AWAY_IDLE_MS);
    };

    this._activityHandler = resetIdle;
    this._visibilityHandler = () => {
      if (document.hidden && this.status === 'available') {
        this.updatePresence(null, 'away');
      } else if (!document.hidden && this.status === 'away') {
        this.updatePresence(null, 'available');
      }
    };

    window.addEventListener('pointerdown', this._activityHandler, { passive: true });
    window.addEventListener('keydown', this._activityHandler, { passive: true });
    document.addEventListener('visibilitychange', this._visibilityHandler);
    resetIdle();

    this.expiryTimer = setInterval(() => {
      const hasPending = this.invitations.some((i) => i.status === 'pending');
      if (hasPending) this._emit();
    }, 15000);
  }

  _unbindLifecycle() {
    clearTimeout(this.idleTimer);
    clearInterval(this.expiryTimer);
    if (typeof window !== 'undefined' && this._activityHandler) {
      window.removeEventListener('pointerdown', this._activityHandler);
      window.removeEventListener('keydown', this._activityHandler);
    }
    if (typeof document !== 'undefined' && this._visibilityHandler) {
      document.removeEventListener('visibilitychange', this._visibilityHandler);
    }
    this._activityHandler = null;
    this._visibilityHandler = null;
  }

  async disconnect() {
    this._unbindLifecycle();
    if (this.channel && supabase) {
      try {
        await this.channel.untrack();
        await supabase.removeChannel(this.channel);
      } catch (_) {}
    }
    this.channel = null;
    this.currentUser = null;
    this.status = 'offline';
    this.currentGame = null;
    this.presenceMap = new Map();
    this.invitations = [];
    this._emit();
  }
}

export const CommunityService = new CommunityServiceImpl();
