import { PhysicsController } from './PhysicsController.js';

/**
 * MboteEngine — Moteur du jeu de Billes / Mboté dans la cour en terre rouge.
 * Réutilise PhysicsController (puissance 0-200% et frottement) :
 * le joueur lance son calot pour éjecter les billes cibles hors du cercle.
 * Détails des variantes (cercle, triangle, pot) : À confirmer.
 */
export class MboteEngine {
  constructor(playersCount = 1) {
    this.physics = new PhysicsController();
    this.playersCount = playersCount === 2 ? 2 : 1;
    this.circleRadius = 1.1;
    this.reset();
  }

  reset() {
    this.scores = [0, 0];
    this.activePlayer = 0;
    this.shotsLeft = this.playersCount === 1 ? 6 : 8;
    this.active = true;
    this.winner = null;

    // 5 billes cibles disposées en croix au centre du cercle
    this.targets = [
      { id: 1, x: 0, y: 0, vx: 0, vy: 0, active: true, color: '#fbde4a' },
      { id: 2, x: -0.28, y: -0.2, vx: 0, vy: 0, active: true, color: '#009543' },
      { id: 3, x: 0.28, y: -0.2, vx: 0, vy: 0, active: true, color: '#dc241f' },
      { id: 4, x: -0.22, y: 0.26, vx: 0, vy: 0, active: true, color: '#1d64d8' },
      { id: 5, x: 0.22, y: 0.26, vx: 0, vy: 0, active: true, color: '#e67628' },
    ];
    this.shooter = { x: 0, y: 1.55, vx: 0, vy: 0, moving: false, rot: 0 };
    this.shotInProgress = false;
    this.lastEjected = 0;
  }

  launch(angle, power01) {
    if (!this.active || this.shooter.moving || this.shotInProgress) return false;
    const { vx, vy } = this.physics.computeLaunchVelocity(angle, power01, 'THROW');
    this.shooter.x = 0;
    this.shooter.y = 1.55;
    this.shooter.vx = vx;
    this.shooter.vy = vy;
    this.shooter.moving = true;
    this.shotInProgress = true;
    this.lastEjected = 0;
    return true;
  }

  step(dt) {
    if (!this.active) return;
    let anyMoving = false;

    if (this.shooter.moving) {
      const res = this.physics.stepStone(this.shooter, dt);
      if (!res.stopped) anyMoving = true;
    }

    // Collisions bille <-> billes cibles
    const minDist = 0.17;
    for (const t of this.targets) {
      if (!t.active) continue;
      if (this.shooter.moving) {
        const dx = t.x - this.shooter.x;
        const dy = t.y - this.shooter.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.001 && d < minDist) {
          const nx = dx / d;
          const ny = dy / d;
          const push = Math.max(1.8, Math.hypot(this.shooter.vx, this.shooter.vy) * 0.92);
          t.vx += nx * push;
          t.vy += ny * push;
          this.shooter.vx *= 0.45;
          this.shooter.vy *= 0.45;
          t.x = this.shooter.x + nx * minDist;
          t.y = this.shooter.y + ny * minDist;
        }
      }

      const tSpd = Math.hypot(t.vx, t.vy);
      if (tSpd > 0.05) {
        anyMoving = true;
        t.x += t.vx * dt;
        t.y += t.vy * dt;
        const next = Math.max(0, tSpd - this.physics.FRICTION * 0.85 * dt);
        t.vx *= next / tSpd;
        t.vy *= next / tSpd;

        if (Math.hypot(t.x, t.y) > this.circleRadius) {
          t.active = false;
          t.vx = 0;
          t.vy = 0;
          this.scores[this.activePlayer] += 1;
          this.lastEjected += 1;
        }
      } else {
        t.vx = 0;
        t.vy = 0;
      }
    }

    // Collisions bille cible <-> bille cible (réactions en chaîne)
    const tMinDist = 0.15;
    for (let i = 0; i < this.targets.length; i++) {
      const a = this.targets[i];
      if (!a.active) continue;
      for (let j = i + 1; j < this.targets.length; j++) {
        const b = this.targets[j];
        if (!b.active) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.001 && d < tMinDist) {
          const nx = dx / d;
          const ny = dy / d;
          const relVx = a.vx - b.vx;
          const relVy = a.vy - b.vy;
          const imp = Math.max(0, relVx * nx + relVy * ny) * 0.85;
          a.vx -= nx * imp;
          a.vy -= ny * imp;
          b.vx += nx * imp;
          b.vy += ny * imp;
          const overlap = (tMinDist - d) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
        }
      }
    }

    // Fin du coup quand tout est immobile
    if (!anyMoving && !this.shooter.moving && this.shotInProgress) {
      this.shotInProgress = false;
      this.shooter.x = 0;
      this.shooter.y = 1.55;
      this.shotsLeft -= 1;
      const remaining = this.targets.filter((t) => t.active).length;
      if (remaining === 0 || this.shotsLeft <= 0) {
        this.active = false;
        if (this.playersCount === 1) {
          this.winner = this.scores[0] >= 3 ? 0 : null;
        } else {
          this.winner = this.scores[0] > this.scores[1] ? 0 : this.scores[1] > this.scores[0] ? 1 : 'draw';
        }
      } else if (this.playersCount === 2) {
        this.activePlayer = 1 - this.activePlayer;
      }
    }
  }
}
