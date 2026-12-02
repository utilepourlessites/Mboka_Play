import { createClient } from '@supabase/supabase-js';

/**
 * SupabaseService — Client officiel Supabase (Auth, PostgreSQL REST, Realtime & Sync Queue hors ligne).
 * S'active automatiquement dès que VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY sont définis.
 */
const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env?.VITE_SUPABASE_ANON_KEY || '';
const SYNC_QUEUE_KEY = 'mboka_sync_queue_v1';

const isConfigured = Boolean(
  SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_URL.includes('VOTRE-PROJET')
);

export const supabase = isConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'mboka_play_supabase_auth_v1',
      },
      realtime: {
        timeout: 20000,
        params: {
          eventsPerSecond: 10,
        },
      },
    })
  : null;

function readQueue() {
  try {
    const raw = localStorage.getItem(SYNC_QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function writeQueue(items) {
  try {
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(items.slice(-40)));
  } catch (_) {}
}

function enqueueSync(op) {
  const q = readQueue();
  q.push({ ...op, queuedAt: Date.now() });
  writeQueue(q);
}

export function translateAuthError(error) {
  const msg = String(error?.message || error || '').toLowerCase();
  if (msg.includes('already registered') || msg.includes('already been registered')) {
    return 'Cette adresse e-mail est déjà utilisée. Connectez-vous ou réinitialisez votre mot de passe.';
  }
  if (msg.includes('invalid login credentials')) {
    return 'Adresse e-mail ou mot de passe incorrect.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Votre adresse e-mail n’est pas encore vérifiée. Consultez votre boîte de réception.';
  }
  if (msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return 'Adresse e-mail invalide.';
  }
  if (msg.includes('password') && (msg.includes('6') || msg.includes('short') || msg.includes('weak'))) {
    return 'Le mot de passe doit contenir au moins 6 caractères.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Trop de tentatives. Veuillez patienter quelques instants avant de réessayer.';
  }
  if (msg.includes('network') || msg.includes('fetch')) {
    return 'Impossible de joindre le serveur. Vérifiez votre connexion internet.';
  }
  return error?.message || 'Erreur d’authentification.';
}

/**
 * Fusion sans perte entre progression locale et profil distant (résolution de conflits).
 * Ne remplace jamais aveuglément les progrès locaux par des valeurs inférieures.
 */
export function mergeProfileProgress(localProf, remoteProf) {
  if (!remoteProf) return localProf;
  const localAch = Array.isArray(localProf?.achievements) ? localProf.achievements : [];
  const remoteAch = Array.isArray(remoteProf?.achievements) ? remoteProf.achievements : [];
  const mergedAch = Array.from(new Set([...remoteAch, ...localAch]));

  const xp = Math.max(localProf?.xp || 0, remoteProf?.xp || 0);
  return {
    ...localProf,
    ...remoteProf,
    xp,
    level: Math.max(1, 1 + Math.floor(xp / 120), localProf?.level || 1, remoteProf?.level || 1),
    missionStage: Math.max(localProf?.missionStage || 1, remoteProf?.missionStage || 1),
    missionTrophies: Math.max(localProf?.missionTrophies || 0, remoteProf?.missionTrophies || 0),
    gamesPlayed: Math.max(localProf?.gamesPlayed || 0, remoteProf?.gamesPlayed || 0),
    wins: Math.max(localProf?.wins || 0, remoteProf?.wins || 0),
    losses: Math.max(localProf?.losses || 0, remoteProf?.losses || 0),
    bestScore: Math.max(localProf?.bestScore || 0, remoteProf?.bestScore || 0),
    totalMarks: Math.max(localProf?.totalMarks || 0, remoteProf?.totalMarks || 0),
    bestStreak: Math.max(localProf?.bestStreak || 0, remoteProf?.bestStreak || 0),
    achievements: mergedAch,
    privacy: { ...(localProf?.privacy || {}), ...(remoteProf?.privacy || {}) },
    accountMode: 'online',
    isGuest: false,
    onboarded: true,
  };
}

export const SupabaseService = {
  client: supabase,

  isConfigured() {
    return isConfigured && Boolean(supabase);
  },

  async getSession() {
    if (!this.isConfigured()) return null;
    try {
      const { data } = await supabase.auth.getSession();
      return data?.session || null;
    } catch (_) {
      return null;
    }
  },

  onAuthStateChange(callback) {
    if (!this.isConfigured()) return () => {};
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      callback(session);
    });
    return () => data?.subscription?.unsubscribe();
  },

  async isPseudoTaken(pseudo, excludeUserId = null) {
    if (!this.isConfigured() || !pseudo) return false;
    try {
      let query = supabase
        .from('profiles')
        .select('id,pseudo')
        .ilike('pseudo', pseudo.trim())
        .limit(1);
      const { data, error } = await query;
      if (error || !Array.isArray(data) || data.length === 0) return false;
      if (excludeUserId && data[0].id === excludeUserId) return false;
      return true;
    } catch (_) {
      return false;
    }
  },

  async signUpEmail(email, password, { pseudo, displayName, city }) {
    if (!this.isConfigured()) return { error: { message: 'Supabase non configuré' } };
    return supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: {
          pseudo: pseudo.trim(),
          display_name: (displayName || pseudo).trim(),
          city: city || 'Brazzaville',
        },
      },
    });
  },

  async signInEmail(email, password) {
    if (!this.isConfigured()) return { error: { message: 'Supabase non configuré' } };
    return supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
  },

  async resetPassword(email) {
    if (!this.isConfigured()) return { error: { message: 'Supabase non configuré' } };
    const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;
    return supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo });
  },

  async signOut() {
    if (!this.isConfigured()) return;
    try {
      await supabase.auth.signOut();
    } catch (_) {}
  },

  async fetchProfile(userId) {
    if (!this.isConfigured() || !userId) return null;
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      if (error || !data) return null;
      return data;
    } catch (_) {
      return null;
    }
  },

  async upsertProfile(profileRow, { allowQueue = true } = {}) {
    if (!this.isConfigured() || !profileRow?.id) return false;
    try {
      const { error } = await supabase
        .from('profiles')
        .upsert({ ...profileRow, updated_at: new Date().toISOString() }, { onConflict: 'id' });
      if (error) {
        if (allowQueue && typeof navigator !== 'undefined' && !navigator.onLine) {
          enqueueSync({ type: 'profile', payload: profileRow });
        }
        return false;
      }
      return true;
    } catch (_) {
      if (allowQueue) enqueueSync({ type: 'profile', payload: profileRow });
      return false;
    }
  },

  async insertMatch(matchRow, { allowQueue = true } = {}) {
    if (!this.isConfigured() || !matchRow?.user_id) return false;
    try {
      const { error } = await supabase.from('match_history').insert(matchRow);
      if (error) {
        if (allowQueue && typeof navigator !== 'undefined' && !navigator.onLine) {
          enqueueSync({ type: 'match', payload: matchRow });
        }
        return false;
      }
      return true;
    } catch (_) {
      if (allowQueue) enqueueSync({ type: 'match', payload: matchRow });
      return false;
    }
  },

  async fetchMatchHistory(userId, limit = 20) {
    if (!this.isConfigured() || !userId) return [];
    try {
      const { data, error } = await supabase
        .from('match_history')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error || !Array.isArray(data)) return [];
      return data;
    } catch (_) {
      return [];
    }
  },

  async upsertCustomBoard(boardRow, { allowQueue = true } = {}) {
    if (!this.isConfigured() || !boardRow?.owner_id) return false;
    try {
      const { error } = await supabase.from('custom_boards').upsert(boardRow);
      if (error) {
        if (allowQueue && typeof navigator !== 'undefined' && !navigator.onLine) {
          enqueueSync({ type: 'board', payload: boardRow });
        }
        return false;
      }
      return true;
    } catch (_) {
      if (allowQueue) enqueueSync({ type: 'board', payload: boardRow });
      return false;
    }
  },

  async listOnlinePlayers(limit = 50) {
    if (!this.isConfigured()) return [];
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id,pseudo,city,hair_style,outfit,jersey_color,level,wins,losses,games_played,best_score,achievements,updated_at')
        .order('updated_at', { ascending: false })
        .limit(limit);
      if (error || !Array.isArray(data)) return [];
      return data;
    } catch (_) {
      return [];
    }
  },

  async fetchLeaderboard({ city = 'all', weekly = true, limit = 25 } = {}) {
    if (!this.isConfigured()) return [];
    try {
      let query = supabase
        .from('profiles')
        .select('id,pseudo,city,level,wins,games_played,best_score,updated_at')
        .order('best_score', { ascending: false })
        .order('wins', { ascending: false })
        .limit(limit);
      if (city && city !== 'all') {
        query = query.ilike('city', `%${city}%`);
      }
      if (weekly) {
        const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
        query = query.gte('updated_at', weekAgo);
      }
      const { data, error } = await query;
      if (error || !Array.isArray(data)) return [];
      return data;
    } catch (_) {
      return [];
    }
  },

  async flushSyncQueue() {
    if (!this.isConfigured() || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      return 0;
    }
    const queue = readQueue();
    if (!queue.length) return 0;

    const remaining = [];
    let flushed = 0;
    for (const item of queue) {
      let ok = false;
      if (item.type === 'profile') {
        ok = await this.upsertProfile(item.payload, { allowQueue: false });
      } else if (item.type === 'match') {
        ok = await this.insertMatch(item.payload, { allowQueue: false });
      } else if (item.type === 'board') {
        ok = await this.upsertCustomBoard(item.payload, { allowQueue: false });
      }
      if (ok) flushed++;
      else remaining.push(item);
    }
    writeQueue(remaining);
    return flushed;
  },
};
