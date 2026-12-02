/**
 * NzangoEngine — Moteur pur du jeu traditionnel congolais Nzango (jeu de pied rythmé).
 * Deux joueurs (Attaquant vs Défenseur) choisissent simultanément Pied Gauche ('L') ou Pied Droit ('R').
 * Les variantes exactes de comptage par équipe restent signalées « À confirmer ».
 */
export class NzangoEngine {
  constructor(vsAI = true, aiLevel = 2, maxRounds = 10) {
    this.vsAI = Boolean(vsAI);
    this.aiLevel = Math.max(1, Math.min(5, Number(aiLevel) || 2));
    this.maxRounds = maxRounds;
    this.reset();
  }

  reset() {
    this.round = 1;
    this.scores = [0, 0];
    this.attacker = 0; // 0 ou 1 (change de rôle quand le défenseur bloque)
    this.active = true;
    this.winner = null;
    this.history = [];
    this.lastRound = null;
  }

  chooseAIFoot() {
    if (this.aiLevel >= 3 && this.history.length >= 2) {
      const last = this.history[this.history.length - 1].p1;
      // Légère adaptation sur le dernier choix humain
      return Math.random() < 0.62 ? (last === 'L' ? 'R' : 'L') : last;
    }
    return Math.random() < 0.5 ? 'L' : 'R';
  }

  /**
   * Résout un échange : p1Foot ('L'|'R'), p2Foot ('L'|'R').
   * Si identiques : l'attaquant marque 1 point. Sinon : le défenseur prend la main (et marque 1 point en contre).
   */
  playRound(p1Foot, p2Foot) {
    if (!this.active) return { ok: false };
    const f1 = p1Foot === 'R' ? 'R' : 'L';
    const f2 = p2Foot === 'R' ? 'R' : 'L';

    const matched = f1 === f2;
    const pointWinner = matched ? this.attacker : 1 - this.attacker;
    this.scores[pointWinner] += 1;
    if (!matched) {
      this.attacker = 1 - this.attacker;
    }

    const entry = {
      round: this.round,
      p1: f1,
      p2: f2,
      matched,
      pointWinner,
    };
    this.history.push(entry);
    this.lastRound = entry;

    if (this.round >= this.maxRounds) {
      this.active = false;
      this.winner = this.scores[0] > this.scores[1] ? 0 : this.scores[1] > this.scores[0] ? 1 : 'draw';
    } else {
      this.round += 1;
    }

    return { ok: true, ...entry, finished: !this.active };
  }
}
