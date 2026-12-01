import { useState } from 'react';
import { useMalulo } from '../context/MaluloContext.jsx';
import { SupabaseService, translateAuthError } from '../services/SupabaseService.js';
import { AvatarPreview } from '../components/AvatarPreview.jsx';
import { KubaStrip, Screen, TopBar } from '../components/ui/Primitives.jsx';

/**
 * AuthScreen — Authentification & Inscription officielle MBOKA PLAY (Supabase Auth).
 * Permet de créer un compte communautaire unique, de se connecter, de réinitialiser
 * son mot de passe, et de migrer automatiquement une progression locale vers le cloud.
 */
export function AuthScreen({ initialTab = 'register' }) {
  const { state, actions } = useMalulo();
  const { profile, onlineReady } = state;

  const [mode, setMode] = useState(state.authTab || initialTab); // 'register' | 'login' | 'forgot'
  const [displayName, setDisplayName] = useState(profile.displayName || '');
  const [pseudo, setPseudo] = useState(profile.isGuest ? '' : profile.pseudo || '');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState(profile.city || 'Brazzaville');
  const [hairStyle, setHairStyle] = useState(profile.hairStyle || 'afro');
  const [outfit, setOutfit] = useState(profile.outfit || 'school');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!SupabaseService.isConfigured() || !onlineReady) {
      setError('Connexion au serveur indisponible. Vous pouvez jouer en Mode Local en attendant.');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Veuillez entrer une adresse e-mail valide.');
      return;
    }

    if (mode === 'forgot') {
      setBusy(true);
      try {
        const { error: resetErr } = await SupabaseService.resetPassword(cleanEmail);
        if (resetErr) {
          setError(translateAuthError(resetErr));
        } else {
          setSuccess('Un lien de réinitialisation a été envoyé à votre adresse e-mail.');
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'register') {
        const cleanPseudo = pseudo.trim();
        if (cleanPseudo.length < 2 || cleanPseudo.length > 24) {
          setError('Le pseudonyme doit contenir entre 2 et 24 caractères.');
          return;
        }
        const taken = await SupabaseService.isPseudoTaken(cleanPseudo);
        if (taken) {
          setError(`Le pseudonyme « ${cleanPseudo} » est déjà utilisé. Choisissez-en un autre.`);
          return;
        }

        const { data, error: signUpErr } = await SupabaseService.signUpEmail(cleanEmail, password, {
          pseudo: cleanPseudo,
          displayName: displayName.trim() || cleanPseudo,
          city: city.trim() || 'Brazzaville',
        });

        if (signUpErr) {
          setError(translateAuthError(signUpErr));
          return;
        }

        const user = data?.user;
        const session = data?.session;

        if (session && user) {
          await actions.completeOnlineAuth(user, {
            pseudo: cleanPseudo,
            displayName: displayName.trim() || cleanPseudo,
            city: city.trim() || 'Brazzaville',
            hairStyle,
            outfit,
          });
          setSuccess(`Compte « ${cleanPseudo} » créé et synchronisé ! Ouverture du Dashboard…`);
          setTimeout(() => actions.navigate('home'), 650);
        } else {
          setSuccess(
            'Compte créé avec succès ! Vérifiez votre boîte e-mail pour confirmer votre adresse, puis connectez-vous.'
          );
          setMode('login');
        }
      } else {
        const { data, error: signInErr } = await SupabaseService.signInEmail(cleanEmail, password);
        if (signInErr) {
          setError(translateAuthError(signInErr));
          return;
        }
        if (data?.user) {
          await actions.completeOnlineAuth(data.user);
          setSuccess('Connexion réussie ! Synchronisation de votre profil…');
          setTimeout(() => actions.navigate('home'), 550);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const backTarget = profile.onboarded ? 'home' : 'landing';

  return (
    <>
      <div className="auth-backdrop" aria-hidden="true" />
      <Screen label="Connexion et inscription en ligne">
        <div className="auth-screen-wrap">
          <TopBar
            title={
              mode === 'register'
                ? 'Créer un compte en ligne'
                : mode === 'forgot'
                ? 'Mot de passe oublié'
                : 'Connexion en ligne'
            }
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
                  setSuccess('');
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
                  setSuccess('');
                  setMode('register');
                }}
              >
                ✨ Inscription
              </button>
            </div>

            {profile.accountMode === 'local' && profile.gamesPlayed > 0 && mode === 'register' && (
              <div className="notice-box success" style={{ marginTop: 0, marginBottom: '10px' }}>
                🔄 Votre progression locale ({profile.xp || 0} XP • {profile.gamesPlayed} parties) sera automatiquement fusionnée avec votre nouveau compte en ligne !
              </div>
            )}

            <div className="auth-grid">
              <div style={{ textAlign: 'center' }}>
                <AvatarPreview
                  hairStyle={hairStyle}
                  jerseyColor={profile.jerseyColor}
                  outfit={outfit}
                  barefoot={profile.barefoot !== undefined ? profile.barefoot : true}
                  supportFoot={profile.supportFoot}
                  pseudo={pseudo.trim() || profile.pseudo || 'Joueur'}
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
                  {mode === 'register'
                    ? 'Identité unique dans la communauté'
                    : 'Retrouvez vos amis et votre progression'}
                </div>
              </div>

              <form onSubmit={handleSubmit} className="stack" style={{ gap: '9px' }}>
                {mode === 'register' && (
                  <>
                    <div>
                      <label className="field-label" htmlFor="auth-pseudo">Pseudonyme unique</label>
                      <div className="auth-input-wrap">
                        <span className="auth-input-icon" aria-hidden="true">🏷️</span>
                        <input
                          id="auth-pseudo"
                          type="text"
                          className="text-input"
                          maxLength={24}
                          placeholder="Votre pseudo unique"
                          value={pseudo}
                          onChange={(e) => setPseudo(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="field-label" htmlFor="auth-displayname">Nom public (optionnel)</label>
                      <div className="auth-input-wrap">
                        <span className="auth-input-icon" aria-hidden="true">👤</span>
                        <input
                          id="auth-displayname"
                          type="text"
                          className="text-input"
                          maxLength={28}
                          placeholder="Votre prénom ou nom"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="field-label" htmlFor="auth-email">Adresse e-mail</label>
                  <div className="auth-input-wrap">
                    <span className="auth-input-icon" aria-hidden="true">✉️</span>
                    <input
                      id="auth-email"
                      type="email"
                      className="text-input"
                      autoComplete="email"
                      placeholder="vous@exemple.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <label className="field-label" htmlFor="auth-pass">Mot de passe (6+ caractères)</label>
                    <div className="auth-input-wrap">
                      <span className="auth-input-icon" aria-hidden="true">🔒</span>
                      <input
                        id="auth-pass"
                        type={showPass ? 'text' : 'password'}
                        className="text-input"
                        autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        className="auth-pass-toggle"
                        onClick={() => setShowPass((v) => !v)}
                        aria-label="Afficher le mot de passe"
                      >
                        {showPass ? '🙈' : '👁️'}
                      </button>
                    </div>
                  </div>
                )}

                {mode === 'register' && (
                  <div className="grid-2" style={{ gap: '8px' }}>
                    <div>
                      <label className="field-label" htmlFor="auth-city">Ville</label>
                      <input
                        id="auth-city"
                        type="text"
                        className="text-input"
                        maxLength={24}
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="auth-hair">Coiffure</label>
                      <select
                        id="auth-hair"
                        className="text-input"
                        value={hairStyle}
                        onChange={(e) => setHairStyle(e.target.value)}
                      >
                        <option value="afro">Afro</option>
                        <option value="puffs">Macarons</option>
                        <option value="braids">Tresses</option>
                      </select>
                    </div>
                  </div>
                )}

                {mode === 'login' && (
                  <div style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--sky)',
                        fontWeight: 800,
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                      }}
                      onClick={() => {
                        setError('');
                        setSuccess('');
                        setMode('forgot');
                      }}
                    >
                      Mot de passe oublié ?
                    </button>
                  </div>
                )}

                {error && <div className="notice-box error" style={{ marginTop: 0 }}>{error}</div>}
                {success && <div className="notice-box success" style={{ marginTop: 0 }}>{success}</div>}

                <button type="submit" className="btn btn-congo-green" disabled={busy}>
                  {busy
                    ? '⏳ Traitement…'
                    : mode === 'register'
                    ? '✨ CRÉER MON COMPTE EN LIGNE'
                    : mode === 'forgot'
                    ? '📧 ENVOYER LE LIEN'
                    : '🚀 ME CONNECTER'}
                </button>

                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ minHeight: '40px', fontSize: '0.82rem' }}
                  onClick={actions.enterLocalMode}
                >
                  🎮 Jouer en Mode Local (sans compte)
                </button>
              </form>
            </div>
          </div>
        </div>
      </Screen>
    </>
  );
}
