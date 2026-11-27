/**
 * SupabaseService — Connecteur léger prêt pour la production (Auth & REST PostgreSQL).
 * S'active automatiquement dès que VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY sont définis
 * (dans .env.local ou les variables d'environnement Vercel).
 */
const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env?.VITE_SUPABASE_ANON_KEY || '';

export const SupabaseService = {
  isConfigured() {
    return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_URL.includes('VOTRE-PROJET'));
  },

  _headers(accessToken = null) {
    const h = {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    };
    if (accessToken) h.Authorization = `Bearer ${accessToken}`;
    else h.Authorization = `Bearer ${SUPABASE_ANON_KEY}`;
    return h;
  },

  async fetchProfile(userId, accessToken) {
    if (!this.isConfigured() || !userId) return null;
    const res = await fetch(`${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=*`, {
      headers: this._headers(accessToken),
    });
    if (!res.ok) return null;
    const rows = await res.json();
    return rows[0] || null;
  },

  async upsertProfile(profileRow, accessToken) {
    if (!this.isConfigured() || !profileRow?.id) return false;
    const res = await fetch(`${SUPABASE_URL}/rest/v1/profiles`, {
      method: 'POST',
      headers: {
        ...this._headers(accessToken),
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify(profileRow),
    });
    return res.ok;
  },

  async listOnlinePlayers(limit = 20) {
    if (!this.isConfigured()) return [];
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?select=id,pseudo,city,level,wins,best_score&order=updated_at.desc&limit=${limit}`,
      { headers: this._headers() }
    );
    if (!res.ok) return [];
    return res.json();
  },
};
