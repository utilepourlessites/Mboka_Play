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

  async signUpEmail(email, password, pseudo) {
    if (!this.isConfigured()) return { error: { message: 'Supabase non configuré' } };
    return supabase.auth.signUp({
      email,
      password,
      options: {
        data: { pseudo },
      },
    });
  },

  async signInEmail(email, password) {
    if (!this.isConfigured()) return { error: { message: 'Supabase non configuré' } };
    return supabase.auth.signInWithPassword({ email, password });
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
        if (allowQueue && !navigator.onLine) enqueueSync({ type: 'profile', payload: profileRow });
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
        if (allowQueue && !navigator.onLine) enqueueSync({ type: 'match', payload: matchRow });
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
        if (allowQueue && !navigator.onLine) enqueueSync({ type: 'board', payload: boardRow });
        return false;
      }
      return true;
    } catch (_) {
      if (allowQueue) enqueueSync({ type: 'board', payload: boardRow });
      return false;
    }
  },

  async listOnlinePlayers(limit = 20) {
    if (!this.isConfigured()) return [];
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id,pseudo,city,level,wins,best_score')
        .order('updated_at', { ascending: false })
        .limit(limit);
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
