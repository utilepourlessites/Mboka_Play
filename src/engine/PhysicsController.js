/**
 * PhysicsController — Simulation physique 2D déterministe du caillou.
 * Responsabilité unique : vitesse initiale, frottement au sol, calcul de tir idéal.
 */
export class PhysicsController {
  constructor() {
    this.FRICTION = 5.4;
    this.MIN_SPEED = 1.6;
    this.MAX_THROW_SPEED = 6.7;
    this.MAX_PUSH_SPEED = 7.0;
  }

  getMaxSpeed(phase) {
    return phase === 'THROW' ? this.MAX_THROW_SPEED : this.MAX_PUSH_SPEED;
  }

  computeLaunchVelocity(angleBoard, power01, phase) {
    const p = Math.max(0.02, Math.min(1, Number(power01) || 0.02));
    const maxSpd = this.getMaxSpeed(phase);
    const spd = this.MIN_SPEED + p * (maxSpd - this.MIN_SPEED);
    return {
      vx: Math.cos(angleBoard) * spd,
      vy: Math.sin(angleBoard) * spd,
      speed: spd,
    };
  }

  computeIdealShot(originX, originY, targetX, targetY, phase) {
    const dx = targetX - originX;
    const dy = targetY - originY;
    const dist = Math.max(0.42, Math.hypot(dx, dy));
    const idealSpeed = Math.sqrt(2 * this.FRICTION * dist);
    const maxSpd = this.getMaxSpeed(phase);
    const power = Math.max(0.07, Math.min(0.95, (idealSpeed - this.MIN_SPEED) / (maxSpd - this.MIN_SPEED)));
    return {
      angle: Math.atan2(dy, dx),
      dist,
      power,
      sweetMin: Math.max(0, power - 0.09),
      sweetMax: Math.min(1, power + 0.09),
    };
  }

  /**
   * Avance le caillou d'un pas dt. Renvoie { stopped: boolean, trail: boolean }.
   */
  stepStone(stone, dt) {
    if (!stone.moving) return { stopped: false, trail: false };
    const spd = Math.hypot(stone.vx, stone.vy);
    if (spd > 0.06) {
      stone.x += stone.vx * dt;
      stone.y += stone.vy * dt;
      stone.rot += spd * dt * 2.8;
      const trail = spd > 1.7;
      const nextSpd = Math.max(0, spd - this.FRICTION * dt);
      const ratio = nextSpd / spd;
      stone.vx *= ratio;
      stone.vy *= ratio;
      return { stopped: false, trail };
    }
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
    return { stopped: true, trail: false };
  }
}
