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
    this.MAX_POWER = 2.0; // 200% de puissance max pour atteindre toutes les cases lointaines
  }

  getMaxSpeed(phase) {
    return phase === 'THROW' ? this.MAX_THROW_SPEED : this.MAX_PUSH_SPEED;
  }

  computeLaunchVelocity(angleBoard, power01, phase) {
    const p = Math.max(0.02, Math.min(this.MAX_POWER, Number(power01) || 0.02));
    const maxSpd = this.getMaxSpeed(phase);
    const spd = this.MIN_SPEED + p * (maxSpd - this.MIN_SPEED);
    return {
      vx: Math.cos(angleBoard) * spd,
      vy: Math.sin(angleBoard) * spd,
      speed: spd,
    };
  }

  estimateDistance(power01, phase) {
    const { speed } = this.computeLaunchVelocity(0, power01, phase);
    return (speed * speed) / (2 * this.FRICTION);
  }

  computeIdealShot(originX, originY, targetX, targetY, phase) {
    const dx = targetX - originX;
    const dy = targetY - originY;
    const dist = Math.max(0.42, Math.hypot(dx, dy));
    const idealSpeed = Math.sqrt(2 * this.FRICTION * dist);
    const maxSpd = this.getMaxSpeed(phase);
    const power = Math.max(0.07, Math.min(1.92, (idealSpeed - this.MIN_SPEED) / (maxSpd - this.MIN_SPEED)));
    return {
      angle: Math.atan2(dy, dx),
      dist,
      power,
      sweetMin: Math.max(0, power - 0.1),
      sweetMax: Math.min(this.MAX_POWER, power + 0.1),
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
