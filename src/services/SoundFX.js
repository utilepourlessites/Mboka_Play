/**
 * SoundFX — Synthèse audio Web Audio API (100% hors connexion) + vibrations haptiques.
 */
class SoundFXManager {
  constructor() {
    this.ac = null;
    this.enabled = true;
    this.musicEnabled = false;
    this.ambienceEnabled = true;
    this.sfxVolume = 0.85;
    this.musicVolume = 0.55;
    this.ambienceVolume = 0.4;
    this.hapticsEnabled = true;
    this._musicTimer = null;
    this._musicStep = 0;
    this._ambienceTimer = null;
  }

  _getCtx() {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ac) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (Ctor) this.ac = new Ctor();
    }
    if (this.ac && this.ac.state === 'suspended') {
      this.ac.resume().catch(() => {});
    }
    return this.ac;
  }

  _tone(freq, dur, type = 'triangle', vol = 0.11, endFreq = null, delay = 0, isMusic = false) {
    const c = this._getCtx();
    if (!c) return;
    const gainScale = isMusic ? this.musicVolume : this.sfxVolume;
    const finalVol = Math.max(0.001, vol * gainScale);
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), t + dur);
    }
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(finalVol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(dur, freq = 1200, vol = 0.07, delay = 0, isMusic = false) {
    const c = this._getCtx();
    if (!c) return;
    const gainScale = isMusic ? this.musicVolume : this.sfxVolume;
    const finalVol = Math.max(0.001, vol * gainScale);
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const flt = c.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = freq;
    const g = c.createGain();
    const t = c.currentTime + delay;
    g.gain.setValueAtTime(finalVol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(c.destination);
    src.start(t);
  }

  setSfxVolume(v) {
    this.sfxVolume = Math.max(0, Math.min(1, Number(v) || 0));
  }

  setMusicVolume(v) {
    this.musicVolume = Math.max(0, Math.min(1, Number(v) || 0));
  }

  setAmbienceVolume(v) {
    this.ambienceVolume = Math.max(0, Math.min(1, Number(v) || 0));
  }

  setEnabled(v) {
    this.enabled = Boolean(v);
    if (!this.enabled) {
      this._stopMusicLoop();
      this._stopAmbienceLoop();
    } else {
      if (this.musicEnabled) this._startMusicLoop();
      if (this.ambienceEnabled) this._startAmbienceLoop();
    }
  }

  setMusic(v) {
    this.musicEnabled = Boolean(v);
    if (this.enabled && this.musicEnabled) {
      this._startMusicLoop();
    } else {
      this._stopMusicLoop();
    }
  }

  setAmbience(v) {
    this.ambienceEnabled = Boolean(v);
    if (this.enabled && this.ambienceEnabled) {
      this._startAmbienceLoop();
    } else {
      this._stopAmbienceLoop();
    }
  }

  _startAmbienceLoop() {
    if (this._ambienceTimer || typeof window === 'undefined') return;
    // Ambiance douce de cour congolaise : bruissement léger + applaudissements lointains
    const pulse = () => {
      if (!this.enabled || !this.ambienceEnabled || this.ambienceVolume <= 0.01) return;
      if (document.hidden || !this.ac || this.ac.state !== 'running') return;
      const vol = 0.018 * this.ambienceVolume;
      this._noise(0.18, 950, vol, 0, false);
      if (Math.random() < 0.35) {
        // Petits battements de mains doux en fond
        this._noise(0.035, 1800, vol * 1.4, 0.2, false);
        this._noise(0.035, 1900, vol * 1.2, 0.36, false);
      }
    };
    this._ambienceTimer = window.setInterval(pulse, 2600);
  }

  _stopAmbienceLoop() {
    if (this._ambienceTimer) {
      clearInterval(this._ambienceTimer);
      this._ambienceTimer = null;
    }
  }

  _startMusicLoop() {
    if (this._musicTimer || typeof window === 'undefined') return;
    const pentatonic = [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66];
    const playStep = () => {
      if (!this.enabled || !this.musicEnabled) return;
      const step = this._musicStep % 8;
      if (step === 0 || step === 3 || step === 6) {
        this._tone(step === 0 ? 92 : 124, 0.14, 'sine', 0.065, 58, 0, true);
      }
      if (step === 2 || step === 5 || step === 7) {
        this._noise(0.05, 1600, 0.03, 0, true);
      }
      if (step % 2 === 0) {
        this._tone(pentatonic[step], 0.18, 'triangle', 0.04, pentatonic[step] * 0.99, 0, true);
      }
      this._musicStep += 1;
    };
    this._musicTimer = window.setInterval(playStep, 260);
  }

  _stopMusicLoop() {
    if (this._musicTimer) {
      clearInterval(this._musicTimer);
      this._musicTimer = null;
    }
  }

  setHaptics(v) {
    this.hapticsEnabled = Boolean(v);
  }

  buzz(pattern) {
    if (!this.hapticsEnabled) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch (_) {}
  }

  click() {
    this._tone(520, 0.04, 'triangle', 0.06, 410);
  }

  throwStone() {
    this._tone(220, 0.08, 'sine', 0.09, 320);
    this._noise(0.11, 1300, 0.05);
    this.buzz(12);
  }

  kickPush() {
    this._tone(165, 0.08, 'triangle', 0.13, 76);
    this._noise(0.14, 900, 0.06, 0.01);
    this.buzz(14);
  }

  stoneStop() {
    this._tone(150, 0.05, 'sine', 0.07, 88);
  }

  hop() {
    this._tone(280, 0.12, 'sine', 0.11, 540);
    this.buzz(10);
  }

  land() {
    this._tone(132, 0.06, 'triangle', 0.1, 68);
    this._noise(0.05, 520, 0.04);
  }

  chalk() {
    this._noise(0.12, 2800, 0.08, 0);
    this._noise(0.13, 2400, 0.08, 0.14);
    this._tone(660, 0.13, 'triangle', 0.08, 880, 0.13);
    this.buzz([18, 22, 18]);
  }

  success() {
    this._tone(392, 0.12, 'triangle', 0.1, null, 0);
    this._tone(523.25, 0.16, 'triangle', 0.11, null, 0.07);
  }

  error() {
    this._tone(196, 0.12, 'triangle', 0.11, 150, 0);
    this._tone(145, 0.18, 'triangle', 0.11, 110, 0.1);
    this.buzz([38, 28, 38]);
  }

  win() {
    [392, 440, 523.25, 587.33, 659.25, 784].forEach((f, i) =>
      this._tone(f, 0.24, 'triangle', 0.11, null, i * 0.075)
    );
    this.buzz([24, 30, 24, 30, 48]);
  }

  awaleSeed() {
    this._tone(420, 0.045, 'triangle', 0.09, 260);
    this._noise(0.03, 1400, 0.05);
    this.buzz(8);
  }

  marbleHit() {
    this._tone(1280, 0.07, 'sine', 0.09, 860);
    this._tone(1920, 0.05, 'sine', 0.06, 1400, 0.015);
    this.buzz(12);
  }

  nzangoClap() {
    this._noise(0.045, 2100, 0.1);
    this._tone(210, 0.05, 'triangle', 0.07, 130);
    this.buzz(10);
  }
}

export const SoundFX = new SoundFXManager();
