import { useState } from 'react';
import { useMalulo } from '../context/MaluloContext.jsx';
import { RuleTestSuite } from '../engine/RuleTestSuite.js';
import { getVariantConfig, listVariants } from '../engine/VariantsCatalog.js';
import { Card, ColorSwatches, PillGroup, Screen, ToggleSwitch, TopBar } from '../components/ui/Primitives.jsx';

const PEBBLE_COLORS = [
  { value: '#dcd0be', label: 'Pierre claire' },
  { value: '#cb5d39', label: 'Latérite' },
  { value: '#e4ae3c', label: 'Ambre' },
  { value: '#557d9e', label: 'Ardoise' },
  { value: '#498d6c', label: 'Jade' },
];

const CHALK_COLORS = [
  { value: '#fff9f0', label: 'Craie blanche' },
  { value: '#137a63', label: 'Craie turquoise' },
  { value: '#f4c145', label: 'Craie or' },
  { value: '#60a5fa', label: 'Craie bleue' },
  { value: '#34d399', label: 'Craie verte' },
];

export function SettingsScreen() {
  const { state, actions } = useMalulo();
  const { settings, settingsReturnScreen } = state;
  const [tab, setTab] = useState('rules');
  const [testResults, setTestResults] = useState(null);

  const runTests = () => {
    setTestResults(RuleTestSuite.runAll());
  };

  const passCount = testResults ? testResults.filter((r) => r.pass).length : 0;

  return (
    <Screen label="Paramètres et tests">
      <TopBar title="Paramètres & Tests" onBack={() => actions.navigate(settingsReturnScreen)} />

      <div className="tabs-bar">
        <button
          type="button"
          className={`tab-btn ${tab === 'rules' ? 'active' : ''}`}
          onClick={() => setTab('rules')}
        >
          Terrain &amp; Règles
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'visuals' ? 'active' : ''}`}
          onClick={() => setTab('visuals')}
        >
          Style &amp; Audio
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'tests' ? 'active' : ''}`}
          onClick={() => setTab('tests')}
        >
          Tests &amp; Diag.
        </button>
      </div>

      {tab === 'rules' && (
        <div>
          <Card title="Variante & Configuration du terrain">
            <div className="field-label">Variante de règles</div>
            <PillGroup
              value={settings.variant || 'classic'}
              onChange={(val) => {
                const v = getVariantConfig(val);
                actions.updateSetting('variant', val);
                actions.updateSetting('boardType', v.defaultBoard);
                actions.updateSetting('xRule', v.xRule);
              }}
              style={{ marginBottom: '10px' }}
              options={listVariants().map((v) => ({ value: v.id, label: v.shortName }))}
            />
            <div className="field-label">Plateau</div>
            <PillGroup
              value={settings.boardType}
              onChange={(v) => actions.updateSetting('boardType', v)}
              style={{ marginBottom: '10px' }}
              options={[
                { value: 'B', label: 'Terrain B (Terre → Ciel)' },
                { value: 'C', label: 'Terrain C (4×2 Sable)' },
                { value: 'A', label: 'Terrain A (3×2)' },
              ]}
            />
            <div className="field-label">Orientation (Rotation du terrain)</div>
            <PillGroup
              value={settings.rotation}
              onChange={(v) => actions.updateSetting('rotation', v)}
              options={[
                { value: 0, label: '0°' },
                { value: 90, label: '90°' },
                { value: 180, label: '180°' },
                { value: 270, label: '270°' },
              ]}
            />
          </Card>

          <Card title="Règles configurables">
            <div className="setting-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <div>
                <div className="setting-title">Effet d'une case marquée X</div>
                <div className="setting-desc">Propriété traditionnelle d'une case conquise</div>
              </div>
              <PillGroup
                value={settings.xRule}
                onChange={(v) => actions.updateSetting('xRule', v)}
                style={{ marginTop: '5px' }}
                options={[
                  { value: 'suweHome', label: '🏠 Suwe (Maisons)' },
                  { value: 'blockEnemy', label: 'Bloque adversaire' },
                  { value: 'blockAll', label: 'Interdit à tous' },
                  { value: 'bonusFree', label: 'Bonus libre' },
                ]}
              />
            </div>

            <div className="setting-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <div>
                <div className="setting-title">Objectif de victoire</div>
                <div className="setting-desc">Condition de fin de partie</div>
              </div>
              <PillGroup
                value={settings.winGoal}
                onChange={(v) => actions.updateSetting('winGoal', v)}
                style={{ marginTop: '5px' }}
                options={[
                  { value: 'marks3', label: '3 X' },
                  { value: 'marks4', label: '4 X' },
                  { value: 'marksAll', label: 'Toutes les cases' },
                  { value: 'rounds5', label: '5 manches' },
                ]}
              />
            </div>

            <ToggleSwitch
              title="Pénalités d'erreur strictes"
              description="Désactivez pour le mode détente (réessai sans perdre son tour)"
              checked={settings.penalties}
              onChange={(v) => actions.updateSetting('penalties', v)}
            />
            <ToggleSwitch
              title="Mode Chrono (Blitz 12s)"
              description="Limite de 12 secondes par tour"
              checked={settings.blitzMode}
              onChange={(v) => actions.updateSetting('blitzMode', v)}
            />
            <ToggleSwitch
              title="Guide Coach (Trajectoire idéale)"
              description="Affiche la ligne et la cible recommandée sur le plateau"
              checked={settings.coachGuide}
              onChange={(v) => actions.updateSetting('coachGuide', v)}
            />
          </Card>
        </div>
      )}

      {tab === 'visuals' && (
        <div>
          <Card title="Fonds d'écran, Rendu 3D & Environnement">
            <div className="field-label">Fond d'écran de la plateforme</div>
            <PillGroup
              value={settings.wallpaper || 'mboka'}
              onChange={(v) => actions.updateSetting('wallpaper', v)}
              style={{ marginBottom: '10px' }}
              options={[
                { value: 'mboka', label: '🇨🇬 Affiche MBOKA PLAY' },
                { value: 'brazza', label: '🏙️ Brazzaville (Nabemba)' },
                { value: 'terre', label: '🌍 Cour terre battue' },
                { value: 'sable', label: '🏖️ Cour sable 4×2' },
              ]}
            />
            <div className="field-label">Transparence des panneaux sur le fond</div>
            <PillGroup
              value={settings.wallpaperClarity || 'vivid'}
              onChange={(v) => actions.updateSetting('wallpaperClarity', v)}
              style={{ marginBottom: '10px' }}
              options={[
                { value: 'vivid', label: '✨ Fond très visible' },
                { value: 'balanced', label: 'Équilibré' },
                { value: 'soft', label: 'Lecture maximale' },
              ]}
            />
            <div className="field-label">Moteur d'affichage</div>
            <PillGroup
              value={settings.renderMode || '3d'}
              onChange={(v) => actions.updateSetting('renderMode', v)}
              style={{ marginBottom: '10px' }}
              options={[
                { value: '3d', label: '🎥 Scène 3D (Cour WebGL)' },
                { value: '2d', label: '⚡ Mode 2D (Performance)' },
              ]}
            />
            <div className="field-label">Qualité graphique 3D</div>
            <PillGroup
              value={settings.graphicsQuality || 'high'}
              onChange={(v) => actions.updateSetting('graphicsQuality', v)}
              style={{ marginBottom: '11px' }}
              options={[
                { value: 'high', label: 'Élevée (Ombres)' },
                { value: 'medium', label: 'Moyenne' },
                { value: 'low', label: 'Appareil modeste' },
              ]}
            />
            <div className="field-label">Environnement africain</div>
            <PillGroup
              value={settings.environment}
              onChange={(v) => actions.updateSetting('environment', v)}
              style={{ marginBottom: '11px' }}
              options={[
                { value: 'sand', label: "🏫 Cour d'école" },
                { value: 'traditional', label: '🏘️ Village africain' },
                { value: 'sunset', label: '🏡 Cour familiale' },
                { value: 'modern', label: '🛣️ Rue de quartier' },
              ]}
            />

            <div className="field-label">Objet de jeu (physique identique)</div>
            <PillGroup
              value={settings.pebbleShape}
              onChange={(v) => actions.updateSetting('pebbleShape', v)}
              style={{ marginBottom: '11px' }}
              options={[
                { value: 'stone', label: 'Caillou' },
                { value: 'flat', label: 'Pierre plate' },
                { value: 'tile', label: 'Tuile' },
                { value: 'puck', label: 'Palet' },
              ]}
            />

            <div className="field-label">Couleur de l'objet</div>
            <ColorSwatches
              colors={PEBBLE_COLORS}
              value={settings.pebbleColor}
              onChange={(v) => actions.updateSetting('pebbleColor', v)}
              style={{ marginBottom: '11px' }}
            />

            <div className="field-label">Couleur des tracés / craie</div>
            <ColorSwatches
              colors={CHALK_COLORS}
              value={settings.cellColor}
              onChange={(v) => actions.updateSetting('cellColor', v)}
              style={{ marginBottom: '11px' }}
            />

            <div className="field-label">Style du marquage X</div>
            <PillGroup
              value={settings.xStyle}
              onChange={(v) => actions.updateSetting('xStyle', v)}
              options={[
                { value: 'chalk', label: 'Craie' },
                { value: 'double', label: 'Double trait' },
                { value: 'star', label: 'Étoilé' },
              ]}
            />
          </Card>

          <Card>
            <ToggleSwitch
              title="Effets sonores (Web Audio)"
              description="Synthèse audio hors connexion"
              checked={settings.sound}
              onChange={(v) => actions.updateSetting('sound', v)}
            />
            <div className="setting-row">
              <div>
                <div className="setting-title">Volume des effets ({Math.round((settings.sfxVolume ?? 0.85) * 100)}%)</div>
                <div className="setting-desc">Lancer, sauts, réception et fautes</div>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={settings.sfxVolume ?? 0.85}
                onChange={(e) => actions.updateSetting('sfxVolume', Number(e.target.value))}
                style={{ width: '110px' }}
              />
            </div>
            <ToggleSwitch
              title="Ambiance percussive (Djembé & Marimba)"
              description="Boucle rythmique douce synthétisée"
              checked={settings.music}
              onChange={(v) => actions.updateSetting('music', v)}
            />
            <div className="setting-row">
              <div>
                <div className="setting-title">Volume de la musique ({Math.round((settings.musicVolume ?? 0.55) * 100)}%)</div>
                <div className="setting-desc">Ambiance musicale de cour d'école</div>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={settings.musicVolume ?? 0.55}
                onChange={(e) => actions.updateSetting('musicVolume', Number(e.target.value))}
                style={{ width: '110px' }}
              />
            </div>
            <ToggleSwitch
              title="Ambiance de cour"
              description="Souffle léger et encouragements en arrière-plan"
              checked={settings.ambience ?? true}
              onChange={(v) => actions.updateSetting('ambience', v)}
            />
            <div className="setting-row">
              <div>
                <div className="setting-title">Volume de l&apos;ambiance ({Math.round((settings.ambienceVolume ?? 0.4) * 100)}%)</div>
                <div className="setting-desc">Réglage indépendant des effets et de la musique</div>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={settings.ambienceVolume ?? 0.4}
                onChange={(e) => actions.updateSetting('ambienceVolume', Number(e.target.value))}
                style={{ width: '110px' }}
              />
            </div>
            <ToggleSwitch
              title="Mode Dalatonien / Haut contraste"
              description="Ajoute des motifs (hachures vs points) sur les cases X"
              checked={settings.colorblindMode}
              onChange={(v) => actions.updateSetting('colorblindMode', v)}
            />
            <ToggleSwitch
              title="Vibrations haptiques"
              description="Retour tactile léger sur mobile"
              checked={settings.haptics}
              onChange={(v) => actions.updateSetting('haptics', v)}
            />
            <ToggleSwitch
              title="Indicateur FPS (Performance)"
              description="Affiche la fluidité en partie (recommande Moyen/2D si < 30 FPS)"
              checked={Boolean(settings.showFps)}
              onChange={(v) => actions.updateSetting('showFps', v)}
            />
          </Card>
        </div>
      )}

      {tab === 'tests' && (
        <Card
          title="Suite de tests du moteur (Headless)"
          rightMeta={
            testResults ? `${passCount}/${testResults.length} réussis` : 'Prêt'
          }
        >
          <p style={{ margin: '0 0 10px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Exécute des vérifications réelles sur <code>BoardGeometry</code> (Terrains A &amp; B), les transformations de rotation (0°/90°/180°/270°), le moteur <code>MaluloEngine</code> (saut sur un pied, physique, fautes, X) et l'agent <code>MaluloAI</code>.
          </p>
          <button
            type="button"
            className="btn btn-success"
            style={{ minHeight: '44px' }}
            onClick={runTests}
          >
            ▶ Lancer les tests unitaires
          </button>
          <div className="test-log">
            {!testResults ? (
              <div style={{ color: 'var(--text-muted)' }}>
                Appuyez sur « Lancer les tests unitaires » pour auditer le moteur.
              </div>
            ) : (
              testResults.map((r, idx) => (
                <div key={idx} className="test-item">
                  <span className={r.pass ? 'test-pass' : 'test-fail'}>
                    {r.pass ? '[PASS]' : '[FAIL]'}
                  </span>
                  <div>
                    <div style={{ color: 'var(--text-main)' }}>{r.name}</div>
                    {!r.pass && <div style={{ color: '#fca5a5' }}>{r.detail}</div>}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      )}
    </Screen>
  );
}
