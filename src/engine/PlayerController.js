/**
 * PlayerController — Gère la posture, les déplacements, les pieds d'appui et l'équilibre du personnage.
 */
export class PlayerController {
  constructor() {
    this.HOP_DURATION = 0.28;
    this.avatar = {
      posId: 0,
      stepIndex: 0,
      x: 0,
      y: 0,
      fromX: 0,
      fromY: 0,
      toX: 0,
      toY: 0,
      dirBx: 1,
      dirBy: 0,
      onOneFoot: false,
      stance: 'rest', // 'rest' | 'oneFoot' | 'twoFeet'
      supportFoot: 'right',
      balance: 1.0, // 0..1 (gestion d'équilibre)
      hopping: false,
      hopT: 0,
      landSquashT: 0,
      kickT: 0,
      throwT: 0,
      pickupT: 0,
      celebrateT: 0,
      idlePhase: 0,
    };
  }

  resetAtStart(x, y, dirBx, dirBy, supportFoot = 'right') {
    this.avatar.posId = 0;
    this.avatar.stepIndex = 0;
    this.avatar.x = x;
    this.avatar.y = y;
    this.avatar.fromX = x;
    this.avatar.fromY = y;
    this.avatar.toX = x;
    this.avatar.toY = y;
    this.avatar.dirBx = dirBx;
    this.avatar.dirBy = dirBy;
    this.avatar.onOneFoot = false;
    this.avatar.stance = 'rest';
    this.avatar.supportFoot = supportFoot;
    this.avatar.balance = 1.0;
    this.avatar.hopping = false;
    this.avatar.hopT = 0;
    this.avatar.landSquashT = 0;
    this.avatar.kickT = 0;
    this.avatar.throwT = 0;
    this.avatar.pickupT = 0;
    this.avatar.celebrateT = 0;
  }

  startHop(destX, destY, targetPosId, stepIndex, feetCount = 1) {
    const dx = destX - this.avatar.x;
    const dy = destY - this.avatar.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.05) {
      this.avatar.dirBx = dx / d;
      this.avatar.dirBy = dy / d;
    }
    this.avatar.fromX = this.avatar.x;
    this.avatar.fromY = this.avatar.y;
    this.avatar.toX = destX;
    this.avatar.toY = destY;
    this.avatar.posId = targetPosId;
    this.avatar.stepIndex = stepIndex;
    this.avatar.onOneFoot = feetCount === 1;
    this.avatar.stance = feetCount === 2 ? 'twoFeet' : 'oneFoot';
    this.avatar.hopping = true;
    this.avatar.hopT = 0;
    this.avatar.landSquashT = 0;
    // Légère fatigue d'équilibre sur 1 pied, récupération complète sur 2 pieds
    if (feetCount === 2) {
      this.avatar.balance = 1.0;
    } else {
      this.avatar.balance = Math.max(0.45, this.avatar.balance - 0.05);
    }
  }

  restOnTwoFeet() {
    this.avatar.onOneFoot = false;
    this.avatar.stance = 'rest';
    this.avatar.balance = 1.0;
  }

  triggerPickupAnimation() {
    this.avatar.pickupT = 1.0;
  }

  step(dt) {
    this.avatar.idlePhase += dt * 4.8;
    let landed = false;

    if (this.avatar.hopping) {
      this.avatar.hopT += dt / this.HOP_DURATION;
      if (this.avatar.hopT >= 1) {
        this.avatar.hopT = 1;
        this.avatar.x = this.avatar.toX;
        this.avatar.y = this.avatar.toY;
        this.avatar.hopping = false;
        this.avatar.landSquashT = 1.0;
        landed = true;
      } else {
        const airT = Math.max(0, Math.min(1, (this.avatar.hopT - 0.16) / 0.72));
        const ease = 1 - Math.pow(1 - airT, 2);
        this.avatar.x = this.avatar.fromX + (this.avatar.toX - this.avatar.fromX) * ease;
        this.avatar.y = this.avatar.fromY + (this.avatar.toY - this.avatar.fromY) * ease;
      }
    }

    if (this.avatar.landSquashT > 0) this.avatar.landSquashT = Math.max(0, this.avatar.landSquashT - dt * 8.0);
    if (this.avatar.kickT > 0) this.avatar.kickT = Math.max(0, this.avatar.kickT - dt * 4.8);
    if (this.avatar.throwT > 0) this.avatar.throwT = Math.max(0, this.avatar.throwT - dt * 4.5);
    if (this.avatar.pickupT > 0) this.avatar.pickupT = Math.max(0, this.avatar.pickupT - dt * 3.8);
    if (this.avatar.celebrateT > 0) this.avatar.celebrateT = Math.max(0, this.avatar.celebrateT - dt);

    return { landed };
  }

  serialize() {
    return { ...this.avatar };
  }

  restore(data) {
    if (!data) return;
    Object.assign(this.avatar, data);
  }
}
