import { useState } from 'react';
import { useMalulo } from '../context/MaluloContext.jsx';
import { AvatarPreview } from '../components/AvatarPreview.jsx';
import { KubaStrip, Screen, TopBar } from '../components/ui/Primitives.jsx';

const ACCOUNTS_KEY = 'mboka_play_accounts_v2';

async function hashPassword(password, salt) {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < data.length; i++) {
    h ^= data[i];
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function loadAccounts() {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '{}');
  } catch (_) {
    return {};
  }
}

function saveAccounts(accounts) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch (_) {}
}

/**
 * AuthScreen — Page de Connexion & Création de Profil MBOKA PLAY
 * avec l'affiche officielle MBOKA PLAY en arrière-plan dédié.
 */
export function AuthScreen({ initialTab = 'register' }) {
  const { state, actions } = useMalulo();
  const { profile } = state;

  const [mode, setMode] = useState(state.authTab || initialTab);
  const [identifier, setIdentifier] = useState(profile.isGuest ? '' : profile.pseudo);
  const [city, setCity] = useState(profile.city || 'Brazzaville');
  const [hairStyle, setHairStyle] = useState(profile.hairStyle || 'afro');
  const [outfit, setOutfit] = useState(profile.outfit || 'school');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const cleanId = identifier.trim();
    if (cleanId.length < 2) {
      setError('Entrez un pseudo d’au moins 2 caractères.');
      return;
    }
    if (password.length < 4) {
      setError('Le mot de passe doit contenir au moins 4 caractères.');
      return;
    }

    const accounts = loadAccounts();
    const key = cleanId.toLowerCase();

    if (mode === 'register') {
      if (accounts[key]) {
        setError('Ce pseudo existe déjà. Passez sur l’onglet Connexion !');
        return;
      }
      const salt = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const passHash = await hashPassword(password, salt);
      accounts[key] = {
        pseudo: cleanId,
        city: city.trim() || 'Brazzaville',
        hairStyle,
        outfit,
        salt,
        passHash,
        createdAt: new Date().toISOString(),
      };
      saveAccounts(accounts);
      await actions.saveProfileData({
        pseudo: cleanId,
        city: city.trim() || 'Brazzaville',
        hairStyle,
        outfit,
        isGuest: false,
        onboarded: true,
      });
      setSuccess(`Profil « ${cleanId} » créé ! Ouverture du Dashboard...`);
      setTimeout(() => actions.navigate('home'), 600);
    } else {
      const acc = accounts[key];
      if (!acc) {
        setError('Aucun compte trouvé avec ce pseudo. Créez d’abord votre profil.');
        return;
      }
      const passHash = await hashPassword(password, acc.salt);
      if (passHash !== acc.passHash) {
        setError('Mot de passe incorrect.');
        return;
      }
      await actions.saveProfileData({
        pseudo: acc.pseudo,
        city: acc.city || 'Brazzaville',
        hairStyle: acc.hairStyle || profile.hairStyle,
        outfit: acc.outfit || profile.outfit,
        isGuest: false,
        onboarded: true,
      });
      setSuccess(`Bon retour, ${acc.pseudo} ! Ouverture du Dashboard...`);
      setTimeout(() => actions.navigate('home'), 550);
    }
  };

  const backTarget = profile.onboarded ? 'home' : 'landing';

  return (
    <>
      <div className="auth-backdrop" aria-hidden="true" />
      <Screen label="Connexion et création de profil">
        <div className="auth-screen-wrap">
          <TopBar
            title={mode === 'register' ? 'Créer mon profil' : 'Connexion'}
            onBack={() => actions.navigate(backTarget)}
          />

          <div className="auth-card">
            <KubaStrip />

            <div className="auth-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
                onClick={() => {
                  setError('');
                  setMode('login');
                }}
              >
                🔐 Connexion
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
                onClick={() => {
                  setError('');
                  setMode('register');
                }}
              >
                ✨ Créer mon profil
              </button>
            </div>

            <div className="auth-grid">
              <div style={{ textAlign: 'center' }}>
                <AvatarPreview
                  hairStyle={hairStyle}
                  jerseyColor={profile.jerseyColor}
                  outfit={outfit}
                  barefoot={profile.barefoot !== undefined ? profile.barefoot : true}
                  supportFoot={profile.supportFoot}
                  pseudo={identifier.trim() || 'Joueur'}
                />
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', justifyContent: 'center', marginTop: '4px' }}>
                  <img
                    src="/favicon-32x32.png"
                    alt="Logo MBOKA PLAY"
                    width="24"
                    height="24"
                    style={{ borderRadius: '6px', border: '1.5px solid #FBDE4A' }}
                  />
                  <span style={{ fontSize: '0.84rem', fontWeight: 900, color: 'var(--congo-green-dark)' }}>
                    MBOKA PLAY 🇨🇬
                  </span>
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                  {mode === 'register' ? 'Personnalisez votre joueur' : 'Retrouvez votre progression'}
                </div>
              </div>

              <form onSubmit={handleSubmit} className="stack" style={{ gap: '10px' }}>
                <div>
                  <label className="field-label" htmlFor="auth-id">Pseudo joueur</label>
                  <div className="auth-input-wrap">
                    <span className="auth-input-icon" aria-hidden="true">👤</span>
                    <input
                      id="auth-id"
                      type="text"
                      className="auth-input"
                      placeholder="Entrez votre pseudo"
                      maxLength={24}
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                    />
                  </div>
                </div>

                {mode === 'register' && (
                  <>
                    <div>
                      <label className="field-label" htmlFor="auth-city">Ville / Quartier (facultatif)</label>
                      <div className="auth-input-wrap">
                        <span className="auth-input-icon" aria-hidden="true">📍</span>
                        <input
                          id="auth-city"
                          type="text"
                          className="auth-input"
                          placeholder="Brazzaville, Pointe-Noire..."
                          maxLength={24}
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="grid-2">
                      <div>
                        <label className="field-label" htmlFor="auth-hair">Coiffure</label>
                        <select
                          id="auth-hair"
                          className="auth-input"
                          style={{ paddingLeft: '12px', paddingRight: '10px' }}
                          value={hairStyle}
                          onChange={(e) => setHairStyle(e.target.value)}
                        >
                          <option value="afro">Afro</option>
                          <option value="puffs">Macarons</option>
                          <option value="braids">Tresses</option>
                        </select>
                      </div>
                      <div>
                        <label className="field-label" htmlFor="auth-outfit">Tenue</label>
                        <select
                          id="auth-outfit"
                          className="auth-input"
                          style={{ paddingLeft: '12px', paddingRight: '10px' }}
                          value={outfit}
                          onChange={(e) => setOutfit(e.target.value)}
                        >
                          <option value="school">Uniforme</option>
                          <option value="wax">Pagne Wax</option>
                          <option value="sport">Maillot</option>
                        </select>
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="field-label" htmlFor="auth-pass">Mot de passe</label>
                  <div className="auth-input-wrap">
                    <span className="auth-input-icon" aria-hidden="true">🔒</span>
                    <input
                      id="auth-pass"
                      type={showPass ? 'text' : 'password'}
                      className="auth-input"
                      placeholder="Minimum 4 caractères"
                      maxLength={40}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="auth-eye-btn"
                      aria-label={showPass ? 'Masquer' : 'Afficher'}
                      onClick={() => setShowPass((v) => !v)}
                    >
                      {showPass ? '🙈' : '👁️'}
                    </button>
                  </div>
                </div>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '7px',
                    fontSize: '0.78rem',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    fontWeight: 700,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                  />
                  Se souvenir de moi sur cet appareil
                </label>

                {error && <div className="notice-box error">{error}</div>}
                {success && <div className="notice-box success">{success}</div>}

                <button type="submit" className="btn btn-congo-green btn-hero-play">
                  {mode === 'register' ? '✨ CRÉER MON PROFIL' : '🚪 SE CONNECTER'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </Screen>
    </>
  );
}
