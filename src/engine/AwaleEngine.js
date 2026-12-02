/**
 * AwaleEngine — Moteur pur et déterministe du jeu traditionnel Awalé (Mancala 2×6).
 * Zéro dépendance DOM : 100% testable en headless.
 *
 * Disposition des 12 trous (sens anti-horaire) :
 *   Camp Joueur 2 (haut, droite -> gauche) : 11, 10, 9, 8, 7, 6
 *   Camp Joueur 1 (bas,  gauche -> droite) :  0,  1, 2, 3, 4, 5
 */
export class AwaleEngine {
  constructor(vsAI = true, aiLevel = 2) {
    this.vsAI = Boolean(vsAI);
    this.aiLevel = Math.max(1, Math.min(5, Number(aiLevel) || 2));
    this.reset();
  }

  reset() {
    this.pits = new Array(12).fill(4);
    this.scores = [0, 0];
    this.activePlayer = 0; // 0 = Joueur 1 (bas 0..5), 1 = Joueur 2 / IA (haut 6..11)
    this.active = true;
    this.winner = null; // null | 0 | 1 | 'draw'
    this.turnCount = 0;
    this.lastMove = null; // { player, pit, path: number[], capturedPits: number[], capturedCount: number }
  }

  isOwnPit(player, pit) {
    return player === 0 ? pit >= 0 && pit <= 5 : pit >= 6 && pit <= 11;
  }

  _opponentSeedsOnBoard(player, pits = this.pits) {
    const start = player === 0 ? 6 : 0;
    let sum = 0;
    for (let i = start; i < start + 6; i++) sum += pits[i];
    return sum;
  }

  _simulateMove(player, pit, pitsInput = this.pits) {
    const pits = [...pitsInput];
    let seeds = pits[pit];
    if (seeds <= 0) return null;

    pits[pit] = 0;
    let cur = pit;
    const path = [];
    while (seeds > 0) {
      cur = (cur + 1) % 12;
      if (cur === pit) continue; // Sauter le trou de départ si tour complet (>= 12 graines)
      pits[cur] += 1;
      path.push(cur);
      seeds -= 1;
    }

    // Captures en chaîne dans le camp adverse si dernier trou contient 2 ou 3 graines
    const capturedPits = [];
    let capturedCount = 0;
    let check = cur;
    while (!this.isOwnPit(player, check) && (pits[check] === 2 || pits[check] === 3)) {
      capturedPits.push(check);
      capturedCount += pits[check];
      pits[check] = 0;
      check = (check + 11) % 12;
    }

    return { pits, lastPit: cur, path, capturedPits, capturedCount };
  }

  /**
   * Liste des trous légaux pour le joueur actif, en respectant la règle « nourrir l'adversaire ».
   */
  getLegalMoves(player = this.activePlayer, pits = this.pits) {
    const start = player === 0 ? 0 : 6;
    const nonEmpty = [];
    for (let i = start; i < start + 6; i++) {
      if (pits[i] > 0) nonEmpty.push(i);
    }
    if (nonEmpty.length === 0) return [];

    const oppEmpty = this._opponentSeedsOnBoard(player, pits) === 0;
    if (!oppEmpty) return nonEmpty;

    // L'adversaire n'a aucune graine : seuls les coups qui lui en donnent sont légaux
    return nonEmpty.filter((pit) => {
      const sim = this._simulateMove(player, pit, pits);
      return sim && this._opponentSeedsOnBoard(player, sim.pits) > 0;
    });
  }

  playMove(pit) {
    if (!this.active) return { ok: false, reason: 'GAME_OVER' };
    if (!this.isOwnPit(this.activePlayer, pit)) return { ok: false, reason: 'NOT_YOUR_PIT' };

    const legal = this.getLegalMoves(this.activePlayer);
    if (!legal.includes(pit)) return { ok: false, reason: 'ILLEGAL_MOVE' };

    const sim = this._simulateMove(this.activePlayer, pit);
    let finalPits = sim.pits;
    let actualCaptured = sim.capturedCount;
    let actualCapturedPits = sim.capturedPits;

    // Protection contre l'affamement total : si la capture vide tout le camp adverse, on ne capture pas
    if (this._opponentSeedsOnBoard(this.activePlayer, finalPits) === 0 && actualCaptured > 0) {
      const sowedOnly = [...this.pits];
      let seeds = sowedOnly[pit];
      sowedOnly[pit] = 0;
      let cur = pit;
      while (seeds > 0) {
        cur = (cur + 1) % 12;
        if (cur === pit) continue;
        sowedOnly[cur] += 1;
        seeds -= 1;
      }
      finalPits = sowedOnly;
      actualCaptured = 0;
      actualCapturedPits = [];
    }
    this.pits = finalPits;

    this.scores[this.activePlayer] += actualCaptured;
    this.lastMove = {
      player: this.activePlayer,
      pit,
      path: sim.path,
      capturedPits: actualCapturedPits,
      capturedCount: actualCaptured,
    };
    this.turnCount += 1;

    // Victoire immédiate à 25+ graines
    if (this.scores[0] >= 25 || this.scores[1] >= 25) {
      this.active = false;
      this.winner = this.scores[0] > this.scores[1] ? 0 : this.scores[1] > this.scores[0] ? 1 : 'draw';
      return { ok: true, finished: true, captured: actualCaptured };
    }

    // Passer au joueur suivant et vérifier s'il a un coup légal
    this.activePlayer = 1 - this.activePlayer;
    const nextLegal = this.getLegalMoves(this.activePlayer);
    if (nextLegal.length === 0) {
      // Fin de partie : le joueur qui ne peut plus être nourri / jouer cède les graines restantes
      for (let i = 0; i < 12; i++) {
        const owner = i < 6 ? 0 : 1;
        this.scores[owner] += this.pits[i];
        this.pits[i] = 0;
      }
      this.active = false;
      this.winner = this.scores[0] > this.scores[1] ? 0 : this.scores[1] > this.scores[0] ? 1 : 'draw';
      return { ok: true, finished: true, captured: actualCaptured };
    }

    return { ok: true, finished: false, captured: actualCaptured };
  }

  chooseAIMove() {
    const legal = this.getLegalMoves(this.activePlayer);
    if (legal.length === 0) return -1;
    if (this.aiLevel <= 1) {
      return legal[Math.floor(Math.random() * legal.length)];
    }

    let bestPit = legal[0];
    let bestVal = -Infinity;
    for (const pit of legal) {
      const sim = this._simulateMove(this.activePlayer, pit);
      let val = sim.capturedCount * 10;
      if (this.aiLevel >= 3) {
        // Pénaliser les trous vulnérables (1 ou 2 graines) chez soi
        const ownStart = this.activePlayer === 0 ? 0 : 6;
        for (let i = ownStart; i < ownStart + 6; i++) {
          if (sim.pits[i] === 1 || sim.pits[i] === 2) val -= 1.5;
        }
      }
      if (this.aiLevel >= 4) {
        // Lookahead 1 coup : pénaliser la meilleure réplique adverse
        const opp = 1 - this.activePlayer;
        const oppMoves = this.getLegalMoves(opp, sim.pits);
        let maxOppCap = 0;
        for (const om of oppMoves) {
          const oppSim = this._simulateMove(opp, om, sim.pits);
          if (oppSim && oppSim.capturedCount > maxOppCap) maxOppCap = oppSim.capturedCount;
        }
        val -= maxOppCap * 8;
      }
      if (val > bestVal) {
        bestVal = val;
        bestPit = pit;
      }
    }
    return bestPit;
  }
}
