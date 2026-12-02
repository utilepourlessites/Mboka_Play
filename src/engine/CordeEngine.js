/**
 * CordeEngine — Moteur du jeu de l'Élastique / Corde à sauter (rythme & hauteur).
 * Sauts séquentiels sur 3 paliers : Chevilles (1) -> Genoux (2) -> Taille (3).
 * Variantes locales : À confirmer.
 */
export const CORDE_LEVELS = [
  { level: 1, label: 'Chevilles', speed: 1.05, pattern: ['1 pied', '2 pieds', '1 pied', 'Croisé'] },
  { level: 2, label: 'Genoux', speed: 1.32, pattern: ['2 pieds', 'Croisé', '1 pied', '2 pieds'] },
  { level: 3, label: 'Taille', speed: 1.58, pattern: ['Croisé', '1 pied', '2 pieds', 'Croisé'] },
];

export class CordeEngine {
  constructor() {
    this.reset();
  }

  reset() {
    this.levelIdx = 0;
    this.stepIdx = 0;
    this.score = 0;
    this.lives = 3;
    this.streak = 0;
    this.phase = 0; // 0..1 oscillation de la corde (zone de saut idéale : 0.36..0.64)
    this.active = true;
    this.won = false;
    this.lastFeedback = '';
  }

  getCurrentLevel() {
    return CORDE_LEVELS[this.levelIdx];
  }

  getExpectedAction() {
    return this.getCurrentLevel().pattern[this.stepIdx];
  }

  step(dt) {
    if (!this.active) return;
    const spd = this.getCurrentLevel().speed;
    this.phase = (this.phase + dt * spd) % 1;
  }

  attemptJump(action) {
    if (!this.active) return { ok: false };
    const expected = this.getExpectedAction();
    const inWindow = this.phase >= 0.32 && this.phase <= 0.68;

    if (action === expected && inWindow) {
      this.streak += 1;
      this.score += 15 + this.streak * 5;
      this.lastFeedback = `Parfait ! ${expected} (+${15 + this.streak * 5} pts)`;
      this.stepIdx += 1;
      if (this.stepIdx >= this.getCurrentLevel().pattern.length) {
        this.stepIdx = 0;
        if (this.levelIdx < CORDE_LEVELS.length - 1) {
          this.levelIdx += 1;
          this.lastFeedback = `Palier supérieur : ${this.getCurrentLevel().label} !`;
        } else {
          this.active = false;
          this.won = true;
          this.lastFeedback = '🏆 Parcours complet réussi !';
        }
      }
      return { ok: true, won: this.won };
    }

    this.streak = 0;
    this.lives -= 1;
    this.lastFeedback =
      action !== expected
        ? `Mauvais saut ! Attendu : ${expected}`
        : 'Hors rythme ! Sautez quand le curseur est au centre.';
    if (this.lives <= 0) {
      this.active = false;
      this.won = false;
    }
    return { ok: false, gameOver: !this.active };
  }
}
