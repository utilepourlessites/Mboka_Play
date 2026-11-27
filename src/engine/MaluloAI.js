/**
 * MaluloAI — Agent autonome (4 niveaux) compatible avec toutes les variantes
 * (Marelle Classique Aller-Retour, Malulo Pousse-Pousse, Suwe, Éducative).
 */
export class MaluloAI {
  constructor(level = 2) {
    this.level = Math.max(1, Math.min(5, Number(level) || 2));
  }

  decideAction(engine) {
    if (!engine.active) return null;
    const player = engine.getActivePlayer();

    if (engine.phase === 'PICKUP') {
      return { type: 'PICKUP' };
    }

    if (engine.phase === 'HOP') {
      const info = engine.getExpectedNextHopInfo(player);
      return {
        type: 'HOP',
        targetPosId: info.posId,
        feetCount: info.allowedFeet[0],
      };
    }

    if (engine.phase === 'MARK_X') {
      const cellId = this._chooseBestXCell(engine);
      return { type: 'MARK_X', cellId };
    }

    if (engine.phase === 'THROW' || engine.phase === 'PUSH') {
      const ideal = engine.getIdealShotParams();
      if (!ideal) return null;

      const angleJitter =
        this.level <= 1 ? 0.24 : this.level <= 2 ? 0.085 : this.level <= 3 ? 0.025 : this.level <= 4 ? 0.01 : 0.004;
      const powerJitter =
        this.level <= 1 ? 0.2 : this.level <= 2 ? 0.075 : this.level <= 3 ? 0.02 : this.level <= 4 ? 0.008 : 0.003;

      const angle = ideal.angle + (Math.random() * 2 - 1) * angleJitter;
      const power = Math.max(0.06, Math.min(0.96, ideal.power + (Math.random() * 2 - 1) * powerJitter));
      return { type: 'SHOT', angle, power, targetPos: ideal.targetPos };
    }

    return null;
  }

  _chooseBestXCell(engine) {
    const free = engine.cellsState.filter((c) => c.status === 'free');
    if (free.length === 0) return -1;

    if (this.level === 1) {
      return free[Math.floor(Math.random() * free.length)].id;
    }

    if (this.level === 2) {
      const mid = free.filter((c) => c.id >= 2 && c.id <= engine.board.getCellCount() - 1);
      const pool = mid.length ? mid : free;
      return pool[Math.floor(Math.random() * pool.length)].id;
    }

    const strategicOrder =
      engine.board.type === 'A'
        ? [3, 4, 1, 6, 2, 5]
        : engine.board.type === 'C'
          ? [4, 5, 1, 8, 2, 7, 3, 6]
          : [6, 3, 4, 5, 1, 7, 8, 2];
    for (const id of strategicOrder) {
      if (free.some((f) => f.id === id)) return id;
    }
    return free[0].id;
  }

  getThinkDelayMs() {
    if (this.level <= 1) return 680;
    if (this.level <= 2) return 430;
    if (this.level <= 3) return 270;
    if (this.level <= 4) return 200;
    return 150;
  }
}
