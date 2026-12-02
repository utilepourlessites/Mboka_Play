/**
 * AvatarRenderer — Rendu squelettique articulé sur Canvas 2D.
 * Distingue strictement l'appui sur 2 pieds (repos) du saut sur 1 seul pied (parcours).
 */
export class AvatarRenderer {
  constructor() {
    this.facingLerp = 1;
  }

  draw(ctx, board, avatar, player, aimState, phase, dt) {
    if (!player) return;

    const ground = board.boardToScreen(avatar.x, avatar.y);
    const sDirX = avatar.dirBx * board.view.cos - avatar.dirBy * board.view.sin;
    const targetFacing =
      Math.abs(sDirX) > 0.15 ? (sDirX >= 0 ? 1 : -1) : this.facingLerp >= 0 ? 1 : -1;
    this.facingLerp += (targetFacing - this.facingLerp) * Math.min(1, dt * 16);

    const unit = Math.max(0.62, Math.min(1.18, board.view.scale / 86));

    let altitude = 0;
    let scaleX = 1;
    let scaleY = 1;
    let bodyLean = 0;
    let airFactor = 0;
    let squatFactor = 0;

    if (avatar.hopping) {
      const jt = avatar.hopT;
      if (jt < 0.16) {
        const p = Math.sin((jt / 0.16) * Math.PI * 0.5);
        squatFactor = p * 0.95;
        scaleX = 1 + p * 0.1;
        scaleY = 1 - p * 0.12;
        bodyLean = 0.18 * p;
      } else if (jt <= 0.88) {
        const airT = (jt - 0.16) / 0.72;
        airFactor = Math.sin(airT * Math.PI);
        altitude = airFactor * 44;
        scaleX = 1 - airFactor * 0.04;
        scaleY = 1 + airFactor * 0.08;
        bodyLean = 0.2 * (1 - airT * 0.45);
      } else {
        const p = 1 - (jt - 0.88) / 0.12;
        squatFactor = p * 0.75;
        scaleX = 1 + p * 0.09;
        scaleY = 1 - p * 0.1;
        bodyLean = 0.1 * p;
      }
    } else if (avatar.landSquashT > 0) {
      const p = Math.sin(avatar.landSquashT * Math.PI);
      squatFactor = p * 0.55;
      scaleX = 1 + p * 0.07;
      scaleY = 1 - p * 0.08;
    } else if (avatar.celebrateT > 0) {
      const bounce = Math.abs(Math.sin(avatar.celebrateT * 11));
      altitude = bounce * 20;
      airFactor = bounce * 0.7;
    }

    const idleBob =
      !avatar.hopping && avatar.celebrateT <= 0
        ? Math.sin(avatar.idlePhase) * (avatar.onOneFoot ? 2.2 : 1.4)
        : 0;

    const chargeAmt = aimState.active && (phase === 'THROW' || phase === 'PUSH') ? aimState.power : 0;
    const kickAmt = Math.sin(avatar.kickT * Math.PI);
    const throwAmt = Math.sin(avatar.throwT * Math.PI);

    // Ombre portée
    const zNorm = Math.min(1, altitude / 44);
    ctx.save();
    ctx.fillStyle = `rgba(18, 8, 3, ${0.38 - zNorm * 0.22})`;
    ctx.beginPath();
    ctx.ellipse(
      ground.x,
      ground.y + 4 * unit,
      (avatar.onOneFoot ? 15 : 18) * (1 - zNorm * 0.44) * unit,
      6.8 * (1 - zNorm * 0.44) * unit,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    // Squelette articulé
    ctx.save();
    ctx.translate(ground.x, ground.y + 2 * unit - altitude * unit);
    const faceSign =
      Math.abs(this.facingLerp) < 0.24 ? (this.facingLerp >= 0 ? 0.24 : -0.24) : this.facingLerp;
    ctx.scale(unit * faceSign * scaleX, unit * scaleY);

    const skinMain = '#6B3A22';
    const skinDark = '#4E2613';
    const skinHi = '#8E5436';
    const hairCol = '#160F0B';
    const jersey = player.color;
    const trim = player.trimColor || '#2aa86b';
    const shortCol = '#1e293b';

    const hipY = -17.5 + squatFactor * 4.5 + idleBob * 0.5;
    const shX = Math.sin(bodyLean) * 15;
    const shY = hipY - Math.cos(bodyLean) * 15;

    let supKneeX = 4.5, supKneeY = hipY + 8.5, supFootX = 6, supFootY = -1.5;
    let freeKneeX = -4.5, freeKneeY = hipY + 8.5, freeFootX = -6, freeFootY = -1.5;

    if (avatar.stance === 'twoFeet' && !avatar.onOneFoot) {
      // Écartement des deux jambes sur une case double (4|5 ou 7|8)
      supKneeX = 8.5; supKneeY = hipY + 8.0; supFootX = 12.0; supFootY = -1.2;
      freeKneeX = -8.5; freeKneeY = hipY + 8.0; freeFootX = -12.0; freeFootY = -1.2;
    } else if (avatar.onOneFoot) {
      const freeBob = Math.sin(avatar.idlePhase * 1.1) * 1.4;
      freeKneeX = -6.5 - airFactor * 3;
      freeKneeY = hipY + 6.5 - airFactor * 3.5;
      freeFootX = -15.5 - airFactor * 4;
      freeFootY = hipY - 0.5 - airFactor * 4 + freeBob;

      if (airFactor > 0.08) {
        supKneeX = 3.5 + airFactor * 3.5;
        supKneeY = hipY + 9.5 - airFactor * 1.5;
        supFootX = 3 + airFactor * 3;
        supFootY = hipY + 18.5 - airFactor * 2.5;
      } else if (squatFactor > 0.05) {
        supKneeX = 7.5 + squatFactor * 3.5;
        supKneeY = hipY + 7;
        supFootX = 2.5;
        supFootY = -1;
      } else if (kickAmt > 0.02) {
        supKneeX = 4 + kickAmt * 9;
        supKneeY = hipY + 7.5 - kickAmt * 1.5;
        supFootX = 3 + kickAmt * 17;
        supFootY = -1 - kickAmt * 2.5;
      } else if (chargeAmt > 0.05 && phase === 'PUSH') {
        supKneeX = 1 - chargeAmt * 3;
        supKneeY = hipY + 8.5;
        supFootX = 1 - chargeAmt * 7;
        supFootY = -1.2;
      } else {
        supKneeX = 3.5;
        supKneeY = hipY + 8.5;
        supFootX = 2.5;
        supFootY = -1.2;
      }
    } else if (avatar.celebrateT > 0) {
      const b = Math.abs(Math.sin(avatar.celebrateT * 11));
      supFootY = -1 - b * 4;
      freeFootY = -1 - b * 4;
    }

    let bElbX = shX - 8, bElbY = shY + 7, bHandX = shX - 11, bHandY = shY + 13;
    let fElbX = shX + 7, fElbY = shY + 7, fHandX = shX + 11, fHandY = shY + 12;

    if (avatar.celebrateT > 0) {
      bElbX = shX - 10; bElbY = shY - 6; bHandX = shX - 14; bHandY = shY - 15;
      fElbX = shX + 10; fElbY = shY - 6; fHandX = shX + 14; fHandY = shY - 15;
    } else if (airFactor > 0.08) {
      bElbX = shX - 11 * airFactor - 6 * (1 - airFactor);
      bElbY = shY - 2 * airFactor + 6 * (1 - airFactor);
      bHandX = shX - 19 * airFactor - 9 * (1 - airFactor);
      bHandY = shY - 9 * airFactor + 11 * (1 - airFactor);
      fElbX = shX + 11 * airFactor + 6 * (1 - airFactor);
      fElbY = shY - 2 * airFactor + 6 * (1 - airFactor);
      fHandX = shX + 18 * airFactor + 10 * (1 - airFactor);
      fHandY = shY - 9 * airFactor + 11 * (1 - airFactor);
    } else if (avatar.onOneFoot) {
      const bal = Math.sin(avatar.idlePhase * 1.15) * 2.5;
      bElbX = shX - 10; bElbY = shY + 3 + bal * 0.4; bHandX = shX - 16; bHandY = shY + 5 + bal;
      fElbX = shX + 10; fElbY = shY + 3 - bal * 0.4; fHandX = shX + 16; fHandY = shY + 4 - bal;
    } else if (throwAmt > 0.02) {
      fElbX = shX + 11 * throwAmt + 6 * (1 - throwAmt);
      fElbY = shY + 1;
      fHandX = shX + 19 * throwAmt + 10 * (1 - throwAmt);
      fHandY = shY - 3 * throwAmt + 9 * (1 - throwAmt);
    } else if (chargeAmt > 0.05 && phase === 'THROW') {
      fElbX = shX - 6 * chargeAmt + 6 * (1 - chargeAmt);
      fElbY = shY + 6;
      fHandX = shX - 13 * chargeAmt + 10 * (1 - chargeAmt);
      fHandY = shY + 4;
    }

    const swapLayer = avatar.supportFoot === 'left';
    const outfit = player.outfit || 'school';
    const barefoot = Boolean(player.barefoot);
    const bottomCol = outfit === 'school' ? '#137a63' : outfit === 'wax' ? '#9d3b12' : shortCol;

    this._drawLimb(ctx, shX - 3, shY + 2, bElbX, bElbY, bHandX, bHandY, 4.3, skinDark);
    this._drawDot(ctx, bHandX, bHandY, 2.4, skinDark);

    if (!swapLayer) {
      this._drawLimb(ctx, -2.5, hipY + 1, freeKneeX, freeKneeY, freeFootX, freeFootY, 5.2, skinDark);
      this._drawFoot(ctx, freeFootX, freeFootY, avatar.onOneFoot ? -0.78 : 0.02, jersey, barefoot, skinDark);
    } else {
      this._drawLimb(ctx, 2, hipY + 1, supKneeX, supKneeY, supFootX, supFootY, 5.3, skinDark);
      this._drawFoot(ctx, supFootX, supFootY, airFactor > 0.2 ? 0.16 : 0.02, trim, barefoot, skinDark);
    }

    ctx.fillStyle = bottomCol;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-7.4, hipY - 2);
    ctx.lineTo(7.4, hipY - 2);
    ctx.lineTo(9.4, hipY + 7.4);
    ctx.lineTo(1.5, hipY + 7.2);
    ctx.lineTo(0, hipY + 3.5);
    ctx.lineTo(-1.5, hipY + 7.2);
    ctx.lineTo(-9.4, hipY + 7.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.translate(0, hipY - 1);
    ctx.rotate(bodyLean);
    ctx.fillStyle = jersey;
    ctx.strokeStyle = '#20130c';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(-7.1, 0);
    ctx.lineTo(-8.3, -14.5);
    ctx.quadraticCurveTo(0, -17.4, 8.3, -14.5);
    ctx.lineTo(7.1, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (outfit === 'wax') {
      ctx.strokeStyle = 'rgba(251, 222, 74, 0.7)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-5, -10);
      ctx.lineTo(0, -14);
      ctx.lineTo(5, -10);
      ctx.lineTo(0, -6);
      ctx.closePath();
      ctx.stroke();
    }
    if (outfit === 'school') {
      // Col jaune vif d'uniforme d'école africaine
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-4.8, -15.4);
      ctx.lineTo(0, -11.4);
      ctx.lineTo(4.8, -15.4);
      ctx.lineTo(2.4, -16.4);
      ctx.lineTo(0, -13.6);
      ctx.lineTo(-2.4, -16.4);
      ctx.closePath();
      ctx.fill();
    } else if (outfit === 'wax') {
      // Motif géométrique pagne wax (losanges dorés)
      ctx.fillStyle = '#f4c145';
      [-4.2, 0, 4.2].forEach((dx) => {
        ctx.beginPath();
        ctx.moveTo(dx, -10.5);
        ctx.lineTo(dx + 2.2, -7.8);
        ctx.lineTo(dx, -5.1);
        ctx.lineTo(dx - 2.2, -7.8);
        ctx.closePath();
        ctx.fill();
      });
    } else {
      ctx.fillStyle = trim;
      ctx.fillRect(-7.3, -5.8, 14.6, 2.8);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -15, 3.5, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
    ctx.restore();

    if (!swapLayer) {
      this._drawLimb(ctx, 2, hipY + 1, supKneeX, supKneeY, supFootX, supFootY, 5.4, skinMain);
      this._drawFoot(ctx, supFootX, supFootY, airFactor > 0.2 ? 0.16 : kickAmt > 0.1 ? -0.25 : 0.02, trim, barefoot, skinMain);
    } else {
      this._drawLimb(ctx, -2.5, hipY + 1, freeKneeX, freeKneeY, freeFootX, freeFootY, 5.3, skinMain);
      this._drawFoot(ctx, freeFootX, freeFootY, avatar.onOneFoot ? -0.78 : 0.02, jersey, barefoot, skinMain);
    }

    const headX = shX + Math.sin(bodyLean) * 7;
    const headY = shY - 10.5;
    this._drawHead(
      ctx,
      headX,
      headY,
      bodyLean * 0.42,
      skinMain,
      skinDark,
      skinHi,
      hairCol,
      player.hairStyle,
      jersey,
      airFactor > 0.2 || avatar.celebrateT > 0
    );

    this._drawLimb(ctx, shX + 3, shY + 2, fElbX, fElbY, fHandX, fHandY, 4.4, skinMain);
    this._drawDot(ctx, fHandX, fHandY, 2.4, skinMain);

    ctx.restore();
  }

  _drawHead(ctx, x, y, rot, skinMain, skinDark, skinHi, hairCol, hairStyle, accent, bigSmile) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    ctx.fillStyle = skinDark;
    ctx.fillRect(-2.3, 6.4, 4.6, 4.4);

    ctx.fillStyle = hairCol;
    if (hairStyle === 'puffs') {
      ctx.beginPath();
      ctx.arc(-1, -1.4, 9.4, 0, Math.PI * 2);
      ctx.arc(-9.4, -7.2, 5.2, 0, Math.PI * 2);
      ctx.arc(5.4, -10.2, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(-7.1, -5.6, 2.1, 0, Math.PI * 2);
      ctx.stroke();
    } else if (hairStyle === 'braids') {
      ctx.beginPath();
      ctx.arc(-1, -1.8, 9.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hairCol;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      [[-8, -4, -11, 5], [-6, -7, -10, 1], [-3, -9, -7, -2]].forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(x2, y2, 1.5, 0, Math.PI * 2);
        ctx.fill();
      });
    } else {
      ctx.beginPath();
      ctx.arc(-1.2, -3.2, 10.2, 0, Math.PI * 2);
      ctx.arc(-8.1, -2.5, 5.1, 0, Math.PI * 2);
      ctx.arc(5.1, -5.4, 5.2, 0, Math.PI * 2);
      ctx.arc(-1.5, -9.6, 5.0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = skinMain;
    ctx.strokeStyle = '#29140a';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.arc(1.2, 0.8, 8.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = skinMain;
    ctx.beginPath();
    ctx.arc(-6.6, 1.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skinHi;
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.ellipse(3.5, -1.1, 2.7, 1.7, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(4.9, -0.5, 1.95, 2.2, 0, 0, Math.PI * 2);
    ctx.ellipse(0.6, -0.5, 1.65, 1.95, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#120a07';
    ctx.beginPath();
    ctx.arc(5.5, -0.4, 1.08, 0, Math.PI * 2);
    ctx.arc(1.1, -0.4, 0.98, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(5.8, -1.0, 0.4, 0, Math.PI * 2);
    ctx.arc(1.4, -1.0, 0.36, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1b0f09';
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(3.4, -3.4);
    ctx.lineTo(6.4, -3.7);
    ctx.moveTo(-0.7, -3.3);
    ctx.lineTo(2.0, -3.4);
    ctx.stroke();

    if (bigSmile) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(3.7, 3.2, 3.0, 0.05, Math.PI - 0.05);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = '#fff5eb';
      ctx.lineWidth = 1.65;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(1.6, 3.5);
      ctx.quadraticCurveTo(4.2, 6.0, 6.7, 3.3);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawLimb(ctx, x1, y1, x2, y2, x3, y3, w, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();
    ctx.restore();
  }

  _drawDot(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawFoot(ctx, x, y, angle, accent, barefoot, skinCol) {
    ctx.save();
    ctx.translate(x + 1.8, y + 0.8);
    ctx.rotate(angle);
    if (barefoot) {
      // Pieds nus dans le sable
      ctx.fillStyle = skinCol;
      ctx.strokeStyle = '#3b1d0d';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.1, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Chaussure d'école sombre + chaussette blanche
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3.4, -3.5, 4.4, 2.6);
      ctx.fillStyle = '#1f2937';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0.4, 0.2, 5.6, 3.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-2.2, -0.3);
      ctx.lineTo(2.8, -0.3);
      ctx.stroke();
    }
    ctx.restore();
  }
}
