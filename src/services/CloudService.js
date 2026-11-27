/**
 * CloudService — Intégration Firebase optionnelle (chargée dynamiquement si __firebase_config est présent).
 * Aucune dépendance réseau bloquante en mode hors ligne.
 */
export class CloudService {
  constructor() {
    this.appId = typeof __app_id !== 'undefined' ? __app_id : 'malulo-digital';
    this.db = null;
    this.auth = null;
    this.user = null;
    this.available = false;
    this.fs = null;

    this.roomCode = null;
    this.localPlayerIdx = 0;
    this.roomUnsub = null;
    this.heartbeatTimer = null;
    this.lastRemoteActionCount = -1;
    this.opponentDisconnected = false;
  }

  async init() {
    try {
      if (typeof __firebase_config === 'undefined' || !__firebase_config) {
        this.available = false;
        return false;
      }
      const cfg =
        typeof __firebase_config === 'string'
          ? JSON.parse(__firebase_config)
          : __firebase_config;
      if (!cfg || !cfg.apiKey) {
        this.available = false;
        return false;
      }

      const [{ initializeApp }, authMod, fsMod] = await Promise.all([
        import(/* @vite-ignore */ 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js'),
        import(/* @vite-ignore */ 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js'),
        import(/* @vite-ignore */ 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js'),
      ]);

      const app = initializeApp(cfg);
      this.auth = authMod.getAuth(app);
      this.db = fsMod.getFirestore(app);
      this.fs = fsMod;

      if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
        const cred = await authMod.signInWithCustomToken(this.auth, __initial_auth_token);
        this.user = cred.user;
      } else {
        const cred = await authMod.signInAnonymously(this.auth);
        this.user = cred.user;
      }
      this.available = Boolean(this.user);
      return this.available;
    } catch (_) {
      this.available = false;
      return false;
    }
  }

  getUserId() {
    return this.user ? this.user.uid : 'session-locale';
  }

  async loadProfile() {
    if (!this.available || !this.user || !this.fs) return null;
    try {
      const ref = this.fs.doc(this.db, 'artifacts', this.appId, 'users', this.user.uid, 'profile', 'main');
      const snap = await this.fs.getDoc(ref);
      return snap.exists() ? snap.data() : null;
    } catch (_) {
      return null;
    }
  }

  async saveProfile(profileObj) {
    if (!this.available || !this.user || !this.fs) return false;
    try {
      const ref = this.fs.doc(this.db, 'artifacts', this.appId, 'users', this.user.uid, 'profile', 'main');
      await this.fs.setDoc(ref, { ...profileObj, updatedAt: Date.now() }, { merge: true });
      return true;
    } catch (_) {
      return false;
    }
  }

  generateRoomCode() {
    const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    let code = 'MLU-';
    for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  async createRoom(hostProfile, settingsSnapshot, onUpdate, onError) {
    if (!this.available || !this.user || !this.fs) {
      throw new Error('Service en ligne indisponible.');
    }
    this.leaveRoom();

    const code = this.generateRoomCode();
    const ref = this.fs.doc(this.db, 'artifacts', this.appId, 'public', 'data', 'malulo_rooms', code);
    const now = Date.now();

    const roomDoc = {
      code,
      status: 'waiting',
      boardType: settingsSnapshot.boardType,
      xRule: settingsSnapshot.xRule,
      winGoal: settingsSnapshot.winGoal,
      penalties: settingsSnapshot.penalties,
      hostUid: this.user.uid,
      hostName: hostProfile.pseudo,
      hostColor: hostProfile.jerseyColor,
      hostHair: hostProfile.hairStyle,
      hostFoot: hostProfile.supportFoot,
      hostHeartbeat: now,
      guestUid: null,
      guestName: null,
      guestColor: '#3b96f6',
      guestHair: 'puffs',
      guestFoot: 'right',
      guestHeartbeat: 0,
      stateJson: null,
      updatedBy: this.user.uid,
      updatedAt: now,
    };

    await this.fs.setDoc(ref, roomDoc);
    this.roomCode = code;
    this.localPlayerIdx = 0;
    this.opponentDisconnected = false;
    this._subscribeRoom(code, onUpdate, onError);
    this._startHeartbeat();
    return code;
  }

  async joinRoom(rawCode, guestProfile, onUpdate, onError) {
    if (!this.available || !this.user || !this.fs) {
      throw new Error('Service en ligne indisponible.');
    }
    const code = rawCode.trim().toUpperCase();
    if (!code || code.length < 4) throw new Error("Code d'invitation invalide.");
    this.leaveRoom();

    const ref = this.fs.doc(this.db, 'artifacts', this.appId, 'public', 'data', 'malulo_rooms', code);
    const snap = await this.fs.getDoc(ref);
    if (!snap.exists()) throw new Error(`Aucune salle trouvée pour le code ${code}.`);
    const data = snap.data();
    if (data.status === 'abandoned') throw new Error('Cette salle a été fermée.');
    if (data.guestUid && data.guestUid !== this.user.uid && data.hostUid !== this.user.uid) {
      throw new Error('Cette salle est déjà complète.');
    }

    const now = Date.now();
    if (data.hostUid === this.user.uid) {
      this.localPlayerIdx = 0;
    } else {
      this.localPlayerIdx = 1;
      await this.fs.updateDoc(ref, {
        guestUid: this.user.uid,
        guestName: guestProfile.pseudo,
        guestColor: guestProfile.jerseyColor === data.hostColor ? '#3b96f6' : guestProfile.jerseyColor,
        guestHair: guestProfile.hairStyle,
        guestFoot: guestProfile.supportFoot,
        guestHeartbeat: now,
        status: 'playing',
        updatedAt: now,
      });
    }

    this.roomCode = code;
    this.opponentDisconnected = false;
    this._subscribeRoom(code, onUpdate, onError);
    this._startHeartbeat();
    return code;
  }

  async pushEngineState(engine) {
    if (!this.available || !this.user || !this.roomCode || !this.fs) return;
    try {
      const ref = this.fs.doc(this.db, 'artifacts', this.appId, 'public', 'data', 'malulo_rooms', this.roomCode);
      const serialized = engine.serializeState();
      this.lastRemoteActionCount = serialized.actionCount;
      await this.fs.updateDoc(ref, {
        stateJson: JSON.stringify(serialized),
        updatedBy: this.user.uid,
        updatedAt: Date.now(),
      });
    } catch (_) {}
  }

  _subscribeRoom(code, onUpdate, onError) {
    const ref = this.fs.doc(this.db, 'artifacts', this.appId, 'public', 'data', 'malulo_rooms', code);
    this.roomUnsub = this.fs.onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        const now = Date.now();
        const oppHb = this.localPlayerIdx === 0 ? data.guestHeartbeat : data.hostHeartbeat;
        const oppPresent = this.localPlayerIdx === 0 ? Boolean(data.guestUid) : Boolean(data.hostUid);
        const stale = oppPresent && oppHb > 0 && now - oppHb > 20000;
        onUpdate(data, stale || data.status === 'abandoned');
      },
      (err) => {
        if (onError) onError(err);
      }
    );
  }

  _startHeartbeat() {
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = setInterval(async () => {
      if (!this.available || !this.user || !this.roomCode || !this.fs) return;
      try {
        const ref = this.fs.doc(this.db, 'artifacts', this.appId, 'public', 'data', 'malulo_rooms', this.roomCode);
        const field = this.localPlayerIdx === 0 ? 'hostHeartbeat' : 'guestHeartbeat';
        await this.fs.updateDoc(ref, { [field]: Date.now() });
      } catch (_) {}
    }, 5000);
  }

  async leaveRoom(markAbandoned = false) {
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = null;
    if (this.roomUnsub) {
      this.roomUnsub();
      this.roomUnsub = null;
    }
    if (markAbandoned && this.available && this.user && this.roomCode && this.fs) {
      try {
        const ref = this.fs.doc(this.db, 'artifacts', this.appId, 'public', 'data', 'malulo_rooms', this.roomCode);
        await this.fs.updateDoc(ref, { status: 'abandoned', updatedAt: Date.now() });
      } catch (_) {}
    }
    this.roomCode = null;
    this.lastRemoteActionCount = -1;
    this.opponentDisconnected = false;
  }
}
