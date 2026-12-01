export function KubaStrip() {
  return <div className="kuba-strip" aria-hidden="true" />;
}

export function Screen({ children, variant = 'default', label }) {
  const cls = variant === 'game' ? 'screen screen-game' : 'screen';
  return (
    <section className={cls} aria-label={label}>
      {children}
    </section>
  );
}

export function TopBar({ title, onBack, onHome }) {
  return (
    <div className="top-bar">
      <button type="button" className="btn btn-icon" onClick={onBack} aria-label="Retour" title="Retour">
        ←
      </button>
      <h2>{title}</h2>
      {onHome ? (
        <button type="button" className="btn btn-icon" onClick={onHome} aria-label="Accueil" title="Accueil">
          🏠
        </button>
      ) : (
        <div className="spacer-44" />
      )}
    </div>
  );
}

export function BottomNav({ activeScreen, onNavigate }) {
  const items = [
    { id: 'home', icon: '🏠', label: 'Accueil' },
    { id: 'community', icon: '🌐', label: 'Joueurs' },
    { id: 'missions', icon: '🗺️', label: 'Missions' },
    { id: 'competition', icon: '🏆', label: 'Coupe' },
    { id: 'profile', icon: '🧑', label: 'Profil' },
  ];
  return (
    <nav className="bottom-nav" aria-label="Navigation principale">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          className={`nav-item ${activeScreen === it.id ? 'active' : ''}`}
          onClick={() => onNavigate(it.id)}
          aria-current={activeScreen === it.id ? 'page' : undefined}
        >
          <span className="nav-item-icon" aria-hidden="true">{it.icon}</span>
          <span>{it.label}</span>
        </button>
      ))}
    </nav>
  );
}

export function Card({ title, rightMeta, children, className = '', onClick }) {
  return (
    <div className={`card ${className}`.trim()} onClick={onClick}>
      {title && (
        <div className="card-title">
          <span>{title}</span>
          {rightMeta && <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{rightMeta}</span>}
        </div>
      )}
      {children}
    </div>
  );
}

export function PillGroup({ options, value, onChange, style }) {
  return (
    <div className="pills" style={style}>
      {options.map((opt) => (
        <button
          key={String(opt.value)}
          type="button"
          className={`pill ${value === opt.value ? 'active' : ''}`}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function ColorSwatches({ colors, value, onChange, style }) {
  return (
    <div className="swatches" style={style}>
      {colors.map((c) => (
        <button
          key={c.value}
          type="button"
          className={`swatch ${value === c.value ? 'active' : ''}`}
          style={{ background: c.value }}
          aria-label={c.label}
          onClick={() => onChange(c.value)}
        />
      ))}
    </div>
  );
}

export function ToggleSwitch({ title, description, checked, onChange }) {
  return (
    <div className="setting-row">
      <div>
        <div className="setting-title">{title}</div>
        {description && <div className="setting-desc">{description}</div>}
      </div>
      <label className="switch">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="switch-track" />
      </label>
    </div>
  );
}
