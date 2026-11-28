import { SupabaseService, supabase } from './SupabaseService.js';

const DEVICE_PLAYER_KEY = 'mboka_device_player_id_v1';
const ACTIVE_ROOM_KEY = 'mboka_active_room_v1';

function getOrCreateDeviceId() {
  try {
    let id = localStorage.getItem(DEVICE_PLAYER_KEY);
    if (!id) {
      id = `mbk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(DEVICE_PLAYER_KEY, id);
    }
    return id;
  } catch (_) {
    return `mbk_${Math.random().toString(36).slice(2, 10)}`;
  }
}

/**
 * CloudService — Synchronisation temps réel & persistance via Supabase
 * (Supabase Realtime Broadcast + Presence + Auth + PostgreSQL + Sync Queue hors ligne).
 */
export class CloudService {
  constructor() {
    this.available = false;
    this.authUser = null;
    this.deviceId = getOrCreateDeviceId();

    this.roomCode = null;
    this.localPlayerIdx = 0;
    this.channel = null;
    this.roomData = null;
    this.roomPlayers = [];
    this.heartbeatTimer = null;
    this.lastRemoteActionCount = -1;
    this.opponentDisconnected = false;
    this.onUpdateCb = null;
    this.onErrorCb = null;
    this._onlineListener = null;
    this._offlineListener = null;
    this._pushing = false;
  }

  async init() {
    if (!SupabaseService.isConfigured() || !supabase) {
      this.available = false;
      return false;
    }

    try {
      const session = await SupabaseService.getSession();
      this.authUser = session?.user || null;
      this.available = true;

      if (typeof window !== 'undefined' && !this._onlineListener) {
        this._onlineListener = () => {
          SupabaseService.flushSyncQueue().catch(() => {});
          if (this.roomCode && this.channel) {
            this._sendBroadcast('sync_request', {
              senderId: this.getUserId(),
              playerIdx: this.localPlayerIdx,
            });
          }
        };
        this._offlineListener = () => {
          if (this.roomCode && this.onUpdateCb && this.roomData) {
            this.onUpdateCb(
              { ...this.roomData, localOffline: true },
              true
            );
          }
        };
        window.addEventListener('online', this._onlineListener);
        window.addEventListener('offline', this._offlineListener);
      }

      if (this.authUser) {
        SupabaseService.flushSyncQueue().catch(() => {});
      }

      return true;
    } catch (_) {
      this.available = false;
      return false;
    }
  }

  setAuthUser(user) {
    this.authUser = user || null;
    if (this.authUser) {
      SupabaseService.flushSyncQueue().catch(() => {});
    }
  }

  getUserId() {
    return this.authUser?.id || this.deviceId;
  }

  isAuthenticated() {
    return Boolean(this.authUser?.id);
  }

  async loadProfile() {
    if (!this.available || !this.authUser?.id) return null;
    const row = await SupabaseService.fetchProfile(this.authUser.id);
    if (!row) return null;
    return {
      pseudo: row.pseudo,
      city: row.city,
      hairStyle: row.hair_style,
      outfit: row.outfit,
      jerseyColor: row.jersey_color,
      barefoot: row.barefoot,
      supportFoot: row.support_foot,
      xp: row.xp,
      level: row.level,
      missionStage: row.mission_stage,
      missionTrophies: row.mission_trophies,
      gamesPlayed: row.games_played,
      wins: row.wins,
      losses: row.losses,
      bestScore: row.best_score,
      totalMarks: row.total_marks,
      bestStreak: row.best_streak,
      achievements: Array.isArray(row.achievements) ? row.achievements : [],
      isGuest: false,
      onboarded: true,
    };
  }

  async saveProfile(profileObj) {
    if (!this.available || !this.authUser?.id || !profileObj) return false;
    return SupabaseService.upsertProfile({
      id: this.authUser.id,
      pseudo: (profileObj.pseudo || 'Joueur').slice(0, 24),
      city: profileObj.city || 'Brazzaville',
      hair_style: profileObj.hairStyle || 'afro',
      outfit: profileObj.outfit || 'school',
      jersey_color: profileObj.jerseyColor || '#1d64d8',
      barefoot: profileObj.barefoot !== undefined ? profileObj.barefoot : true,
      support_foot: profileObj.supportFoot || 'right',
      xp: profileObj.xp || 0,
      level: profileObj.level || 1,
      mission_stage: Math.max(1, Math.min(30, profileObj.missionStage || 1)),
      mission_trophies: profileObj.missionTrophies || 0,
      games_played: profileObj.gamesPlayed || 0,
      wins: profileObj.wins || 0,
      losses: profileObj.losses || 0,
      best_score: profileObj.bestScore || 0,
      total_marks: profileObj.totalMarks || 0,
      best_streak: profileObj.bestStreak || 0,
      achievements: Array.isArray(profileObj.achievements) ? profileObj.achievements : [],
    });
  }

  async saveMatchResult(entry) {
    if (!this.available || !this.authUser?.id || !entry) return false;
    return SupabaseService.insertMatch({
      user_id: this.authUser.id,
      variant: entry.variant || 'classic',
      board_type: entry.boardType || 'B',
      opponent_name: entry.opponentName || 'Solo',
      score: entry.score || 0,
      marks: entry.marks || 0,
      won: Boolean(entry.won),
      elapsed_sec: entry.elapsedSec || 0,
    });
  }

  generateRoomCode() {
    const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    let code = 'MBK-';
    for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  _saveActiveRoomSession(info) {
    try {
      if (!info) sessionStorage.removeItem(ACTIVE_ROOM_KEY);
      else sessionStorage.setItem(ACTIVE_ROOM_KEY, JSON.stringify(info));
    } catch (_) {}
  }

  getActiveRoomSession() {
    try {
      const raw = sessionStorage.getItem(ACTIVE_ROOM_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  async createRoom(hostProfile, settingsSnapshot, onUpdate, onError) {
    if (!this.available || !supabase) {
      throw new Error('Service Supabase en ligne indisponible.');
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Vous êtes hors ligne. Vérifiez votre connexion internet.');
    }
    await this.leaveRoom(false);

    const code = this.generateRoomCode();
    const now = Date.now();
    const uid = this.getUserId();

    this.roomData = {
      code,
      status: 'waiting',
      variant: settingsSnapshot.variant || 'classic',
      boardType: settingsSnapshot.boardType || 'B',
      xRule: settingsSnapshot.xRule || 'suweHome',
      winGoal: settingsSnapshot.winGoal || 'marks3',
      penalties: settingsSnapshot.penalties !== undefined ? settingsSnapshot.penalties : true,
      hostUid: uid,
      hostName: hostProfile.pseudo || 'Hôte',
      hostColor: hostProfile.jerseyColor || '#f4c145',
      hostHair: hostProfile.hairStyle || 'afro',
      hostFoot: hostProfile.supportFoot || 'right',
      hostHeartbeat: now,
      guestUid: null,
      guestName: null,
      guestColor: '#3b96f6',
      guestHair: 'puffs',
      guestFoot: 'left',
      guestHeartbeat: 0,
      stateJson: null,
      updatedBy: uid,
      updatedAt: now,
    };

    this.roomCode = code;
    this.localPlayerIdx = 0;
    this.lastRemoteActionCount = -1;
    this.opponentDisconnected = false;
    this.onUpdateCb = onUpdate;
    this.onErrorCb = onError;

    // Persistance PostgreSQL si connecté avec Supabase Auth
    if (this.authUser?.id) {
      supabase
        .from('rooms')
        .upsert({
          code,
          host_id: this.authUser.id,
          variant: this.roomData.variant,
          board_type: this.roomData.boardType,
          status: 'waiting',
          state: this.roomData,
          updated_at: new Date().toISOString(),
        })
        .then(() => {})
        .catch(() => {});
    }

    await this._subscribeRealtimeRoom(code, {
      playerId: uid,
      pseudo: this.roomData.hostName,
      role: 'host',
      color: this.roomData.hostColor,
    });

    this._saveActiveRoomSession({ code, role: 'host', localPlayerIdx: 0 });
    this._startHeartbeat();
    return code;
  }

  async joinRoom(rawCode, guestProfile, onUpdate, onError) {
    if (!this.available || !supabase) {
      throw new Error('Service Supabase en ligne indisponible.');
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Vous êtes hors ligne. Vérifiez votre connexion internet.');
    }
    const code = rawCode.trim().toUpperCase();
    if (!code || code.length < 4) throw new Error("Code d'invitation invalide.");
    await this.leaveRoom(false);

    const uid = this.getUserId();
    this.roomCode = code;
    this.localPlayerIdx = 1;
    this.lastRemoteActionCount = -1;
    this.opponentDisconnected = false;
    this.onUpdateCb = onUpdate;
    this.onErrorCb = onError;

    const guestPayload = {
      guestUid: uid,
      guestName: guestProfile.pseudo || 'Invité',
      guestColor: guestProfile.jerseyColor || '#3b96f6',
      guestHair: guestProfile.hairStyle || 'puffs',
      guestFoot: guestProfile.supportFoot || 'left',
      ts: Date.now(),
    };

    await this._subscribeRealtimeRoom(code, {
      playerId: uid,
      pseudo: guestPayload.guestName,
      role: 'guest',
      color: guestPayload.guestColor,
    });

    // Demande de jonction vers l'hôte (avec retry si l'hôte reçoit avec léger décalage)
    const joinConfirmed = await new Promise((resolve) => {
      let done = false;
      const finish = (ok) => {
        if (done) return;
        done = true;
        clearInterval(retryId);
        clearTimeout(timeoutId);
        resolve(ok);
      };

      const prevCb = this.onUpdateCb;
      this.onUpdateCb = (data, disconnected) => {
        if (!done && data && data.code === code) {
          finish(true);
        }
        prevCb?.(data, disconnected);
      };

      const sendJoin = () => this._sendBroadcast('room_join_request', guestPayload);
      sendJoin();
      const retryId = setInterval(sendJoin, 900);
      const timeoutId = setTimeout(() => finish(false), 7000);
    });

    if (!joinConfirmed) {
      await this.leaveRoom(false);
      throw new Error(
        `Aucune salle active trouvée pour le code ${code}. Vérifiez que l'hôte est bien connecté.`
      );
    }

    this._saveActiveRoomSession({ code, role: 'guest', localPlayerIdx: 1 });
    this._startHeartbeat();
    return code;
  }

  async _subscribeRealtimeRoom(code, presenceMeta) {
    const channelName = `mboka-room:${code}`;
    const channel = supabase.channel(channelName, {
      config: {
        broadcast: { self: false, ack: true },
        presence: { key: presenceMeta.playerId },
      },
    });

    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      const players = Object.values(state)
        .flat()
        .map((p) => ({
          playerId: p.playerId,
          pseudo: p.pseudo,
          role: p.role,
          color: p.color,
        }));
      this.roomPlayers = players;
      if (this.roomData && this.roomData.status === 'playing') {
        const oppUid =
          this.localPlayerIdx === 0 ? this.roomData.guestUid : this.roomData.hostUid;
        if (oppUid && !players.some((p) => p.playerId === oppUid)) {
          this.opponentDisconnected = true;
          this.onUpdateCb?.({ ...this.roomData, onlinePlayers: players }, true);
        } else if (oppUid && players.some((p) => p.playerId === oppUid)) {
          this.opponentDisconnected = false;
        }
      }
    });

    // Hôte : reçoit une demande de jonction ou de reconnexion d'un invité
    channel.on('broadcast', { event: 'room_join_request' }, ({ payload }) => {
      if (this.localPlayerIdx !== 0 || !this.roomData || !payload) return;
      const isSameGuest = this.roomData.guestUid === payload.guestUid;
      if (this.roomData.guestUid && !isSameGuest) {
        return; // Salle déjà complète
      }

      const now = Date.now();
      this.roomData = {
        ...this.roomData,
        guestUid: payload.guestUid,
        guestName: payload.guestName || 'Invité',
        guestColor:
          payload.guestColor === this.roomData.hostColor
            ? '#3b96f6'
            : payload.guestColor || '#3b96f6',
        guestHair: payload.guestHair || 'puffs',
        guestFoot: payload.guestFoot || 'left',
        guestHeartbeat: now,
        status: 'playing',
        updatedAt: now,
      };

      this._sendBroadcast('room_state', this.roomData);
      this.onUpdateCb?.({ ...this.roomData, onlinePlayers: this.roomPlayers }, false);

      if (this.authUser?.id) {
        supabase
          .from('rooms')
          .update({
            status: 'playing',
            state: this.roomData,
            updated_at: new Date().toISOString(),
          })
          .eq('code', code)
          .then(() => {})
          .catch(() => {});
      }
    });

    // Tous les joueurs : réception d'un état complet de la salle
    channel.on('broadcast', { event: 'room_state' }, ({ payload }) => {
      if (!payload || payload.code !== code) return;
      // Protection anti-doublon / anti-désynchronisation
      if (payload.stateJson && payload.updatedBy !== this.getUserId()) {
        try {
          const parsed = JSON.parse(payload.stateJson);
          if (parsed.actionCount < this.lastRemoteActionCount) {
            return;
          }
        } catch (_) {}
      }
      this.roomData = { ...payload };
      this.opponentDisconnected = false;
      this.onUpdateCb?.(
        { ...this.roomData, onlinePlayers: this.roomPlayers },
        payload.status === 'abandoned'
      );
    });

    // Demande de resynchronisation après reconnexion
    channel.on('broadcast', { event: 'sync_request' }, () => {
      if (this.roomData && this.localPlayerIdx === 0) {
        this._sendBroadcast('room_state', this.roomData);
      }
    });

    // Heartbeat léger
    channel.on('broadcast', { event: 'heartbeat' }, ({ payload }) => {
      if (!this.roomData || !payload) return;
      if (payload.playerIdx === 0) this.roomData.hostHeartbeat = payload.ts;
      else this.roomData.guestHeartbeat = payload.ts;
    });

    await new Promise((resolve, reject) => {
      let settled = false;
      const timeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error('Délai de connexion temps réel dépassé.'));
        }
      }, 20000);

      channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          try {
            await channel.track({ ...presenceMeta, joinedAt: Date.now() });
          } catch (_) {}
          if (!settled) {
            settled = true;
            clearTimeout(timeout);
            resolve();
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          if (!settled) {
            settled = true;
            clearTimeout(timeout);
            reject(new Error('Impossible de rejoindre le canal temps réel Supabase.'));
          } else {
            this.onErrorCb?.(new Error('Connexion temps réel interrompue.'));
          }
        }
      });
    });

    this.channel = channel;
  }

  _sendBroadcast(event, payload) {
    if (!this.channel) return;
    this.channel
      .send({
        type: 'broadcast',
        event,
        payload,
      })
      .catch(() => {});
  }

  async pushEngineState(engine) {
    if (!this.available || !this.roomCode || !this.channel || this._pushing) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    this._pushing = true;
    try {
      const serialized = engine.serializeState();
      if (serialized.actionCount < this.lastRemoteActionCount) {
        return;
      }
      this.lastRemoteActionCount = serialized.actionCount;
      const now = Date.now();
      const uid = this.getUserId();

      this.roomData = {
        ...(this.roomData || { code: this.roomCode }),
        status: engine.active ? 'playing' : 'finished',
        stateJson: JSON.stringify(serialized),
        updatedBy: uid,
        updatedAt: now,
      };

      this._sendBroadcast('room_state', this.roomData);

      if (this.authUser?.id) {
        supabase
          .from('rooms')
          .update({
            status: this.roomData.status,
            state: this.roomData,
            updated_at: new Date().toISOString(),
          })
          .eq('code', this.roomCode)
          .then(() => {})
          .catch(() => {});
      }
    } finally {
      this._pushing = false;
    }
  }

  _startHeartbeat() {
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = setInterval(() => {
      if (!this.channel || !this.roomCode) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      this._sendBroadcast('heartbeat', {
        playerIdx: this.localPlayerIdx,
        ts: Date.now(),
      });
    }, 5000);
  }

  async leaveRoom(markAbandoned = false) {
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = null;

    if (markAbandoned && this.channel && this.roomData) {
      this._sendBroadcast('room_state', {
        ...this.roomData,
        status: 'abandoned',
        updatedAt: Date.now(),
      });
    }

    if (this.channel && supabase) {
      try {
        await supabase.removeChannel(this.channel);
      } catch (_) {}
      this.channel = null;
    }

    this._saveActiveRoomSession(null);
    this.roomCode = null;
    this.roomData = null;
    this.roomPlayers = [];
    this.lastRemoteActionCount = -1;
    this.opponentDisconnected = false;
  }
}
