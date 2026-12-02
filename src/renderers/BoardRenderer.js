import { AvatarRenderer } from './AvatarRenderer.js';

function hexToRgba(hex, a) {
  const c = hex.replace('#', '');
  const n = parseInt(c, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

function roundRectPath(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r);
  c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.closePath();
}

/**
 * BoardRenderer — Rendu Canvas 2D haute résolution avec cache statique hors écran.
 */
export class BoardRenderer {
  constructor(canvasEl, stageEl) {
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d', { alpha: false });
    this.stage = stageEl;
    this.staticCanvas = document.createElement('canvas');
    this.staticCtx = this.staticCanvas.getContext('2d');
    this.staticDirty = true;
    this.dpr = 1;
    this.avatarRenderer = new AvatarRenderer();

    this.particles = [];
    this.floats = [];
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.cheerTimer = 0;
    this.errorFlashCellId = null;
    this.errorFlashTimer = 0;
  }

  triggerCheer(duration = 1.6) {
    this.cheerTimer = Math.max(this.cheerTimer, duration);
  }

  invalidateStatic() {
    this.staticDirty = true;
  }

  resize(board) {
    if (!this.stage || !this.canvas) return;
    const rect = this.stage.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this.staticCanvas.width = this.canvas.width;
    this.staticCanvas.height = this.canvas.height;
    this.staticCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    board.fitViewport(rect.width, rect.height);
    this.staticDirty = true;
  }

  addFloat(board, bx, by, text, color = '#f4c145') {
    const pt = board.boardToScreen(bx, by);
    this.floats.push({ text, x: pt.x, y: pt.y - 10, color, life: 0, maxLife: 1.25 });
  }

  spawnBurst(board, bx, by, color, count = 12) {
    const pt = board.boardToScreen(bx, by);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 28 + Math.random() * 88;
      this.particles.push({
        x: pt.x + (Math.random() - 0.5) * 14,
        y: pt.y + (Math.random() - 0.5) * 10,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color,
        size: 2.1 + Math.random() * 2.8,
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65,
      });
    }
  }

  triggerShake(intensity = 6, duration = 0.24) {
    this.shakeIntensity = intensity;
    this.shakeTimer = duration;
  }

  flashErrorCell(cellId) {
    this.errorFlashCellId = cellId;
    this.errorFlashTimer = 0.55;
  }

  updateEffects(dt) {
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.cheerTimer > 0) this.cheerTimer = Math.max(0, this.cheerTimer - dt);
    if (this.errorFlashTimer > 0) {
      this.errorFlashTimer = Math.max(0, this.errorFlashTimer - dt);
      if (this.errorFlashTimer === 0) this.errorFlashCellId = null;
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life += dt;
      f.y -= dt * 36;
      if (f.life >= f.maxLife) this.floats.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const drag = Math.pow(0.08, dt);
      p.vx *= drag;
      p.vy *= drag;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  _rebuildStatic(board, visualCfg) {
    this.staticDirty = false;
    const c = this.staticCtx;
    const { w, h, scale, vcx, vcy } = board.view;
    const isSunset = visualCfg.environment === 'sunset';
    const isSand = visualCfg.environment === 'sand';
    const isTrad = visualCfg.environment === 'traditional' || isSunset || isSand;

    c.save();
    if (isSand) {
      // Cour d'école en sable doré (inspirée de la marelle tracée au bâton dans le sable)
      const g = c.createLinearGradient(0, 0, w * 0.4, h);
      g.addColorStop(0, '#DFC89E');
      g.addColorStop(0.55, '#D1B684');
      g.addColorStop(1, '#BE9F6A');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);

      let seed = 7331;
      const rnd = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      const count = Math.min(1300, Math.floor((w * h) / 160));
      for (let i = 0; i < count; i++) {
        const px = rnd() * w;
        const py = rnd() * h;
        const r = 0.6 + rnd() * 2.1;
        const t = rnd();
        c.fillStyle =
          t < 0.45
            ? 'rgba(110, 82, 42, 0.24)'
            : t < 0.8
              ? 'rgba(255, 245, 220, 0.28)'
              : 'rgba(155, 118, 64, 0.18)';
        c.beginPath();
        c.arc(px, py, r, 0, Math.PI * 2);
        c.fill();
      }
    } else if (isSunset) {
      const g = c.createLinearGradient(0, 0, w * 0.35, h);
      g.addColorStop(0, '#4c1d4b');
      g.addColorStop(0.5, '#9d3c3b');
      g.addColorStop(1, '#d97736');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);

      c.strokeStyle = 'rgba(255, 224, 178, 0.12)';
      c.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        c.strokeRect(8 + i * 5, 8 + i * 5, w - 16 - i * 10, h - 16 - i * 10);
      }
    } else if (isTrad) {
      // Terre battue ocre ensoleillée + bordure haie verte de cour d'école
      const g = c.createLinearGradient(0, 0, w * 0.45, h);
      g.addColorStop(0, '#D8844A');
      g.addColorStop(0.55, '#BD6834');
      g.addColorStop(1, '#9A4D22');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);

      // Bande de végétation discrète en haut (rappel de la haie verte de cour d'école)
      const hedge = c.createLinearGradient(0, 0, 0, 22);
      hedge.addColorStop(0, 'rgba(19, 122, 99, 0.42)');
      hedge.addColorStop(1, 'rgba(19, 122, 99, 0)');
      c.fillStyle = hedge;
      c.fillRect(0, 0, w, 22);

      c.strokeStyle = 'rgba(255, 232, 188, 0.08)';
      c.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        c.strokeRect(8 + i * 5, 8 + i * 5, w - 16 - i * 10, h - 16 - i * 10);
      }

      let seed = 4219;
      const rnd = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      const count = Math.min(1150, Math.floor((w * h) / 190));
      for (let i = 0; i < count; i++) {
        const px = rnd() * w;
        const py = rnd() * h;
        const r = 0.55 + rnd() * 1.8;
        const t = rnd();
        c.fillStyle =
          t < 0.46
            ? 'rgba(65,24,8,0.22)'
            : t < 0.8
              ? 'rgba(210,136,86,0.17)'
              : 'rgba(246,210,168,0.13)';
        c.beginPath();
        c.arc(px, py, r, 0, Math.PI * 2);
        c.fill();
      }
    } else {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#d4dae1');
      g.addColorStop(1, '#bac4ce');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);

      c.strokeStyle = 'rgba(51, 65, 85, 0.11)';
      c.lineWidth = 1;
      for (let x = 0; x < w; x += 72) {
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x, h);
        c.stroke();
      }
      for (let y = 0; y < h; y += 72) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(w, y);
        c.stroke();
      }
    }

    const vig = c.createRadialGradient(w / 2, h / 2, scale * 1.1, w / 2, h / 2, Math.max(w, h) * 0.78);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, isTrad ? 'rgba(24,10,4,0.34)' : 'rgba(15,23,42,0.16)');
    c.fillStyle = vig;
    c.fillRect(0, 0, w, h);

    c.save();
    c.translate(vcx, vcy);
    c.rotate((board.rotationDeg * Math.PI) / 180);
    c.translate(-board.bounds.cx * scale, -board.bounds.cy * scale);

    const modernCols = ['#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#f97316', '#14b8a6'];

    this._drawStaticZone(c, board.startZone, scale, isTrad, false, board.rotationDeg);
    this._drawStaticZone(c, board.exitZone, scale, isTrad, true, board.rotationDeg);

    for (const cell of board.cells) {
      const x = cell.x * scale;
      const y = cell.y * scale;
      const cw = cell.w * scale;
      const ch = cell.h * scale;
      if (isSand) {
        // Sillon creusé au bâton dans le sable : ombre creuse + rebord clair de sable soulevé
        c.fillStyle = 'rgba(255, 248, 228, 0.08)';
        c.fillRect(x, y, cw, ch);
        c.save();
        c.strokeStyle = 'rgba(255, 245, 218, 0.52)';
        c.lineWidth = 6.2;
        c.strokeRect(x + 1, y + 1, cw - 2, ch - 2);
        c.strokeStyle = 'rgba(92, 64, 30, 0.78)';
        c.lineWidth = 2.8;
        c.strokeRect(x + 1, y + 1, cw - 2, ch - 2);
        c.restore();
      } else if (isTrad) {
        c.fillStyle = 'rgba(255, 246, 232, 0.06)';
        c.fillRect(x, y, cw, ch);
        this._drawChalkRect(c, x, y, cw, ch, visualCfg.cellColor, cell.id);
      } else {
        c.fillStyle = hexToRgba(modernCols[(cell.id - 1) % modernCols.length], 0.22);
        c.fillRect(x + 1.5, y + 1.5, cw - 3, ch - 3);
        c.strokeStyle = visualCfg.cellColor === '#fff9f0' ? '#1e293b' : visualCfg.cellColor;
        c.lineWidth = 2.6;
        c.strokeRect(x + 1.5, y + 1.5, cw - 3, ch - 3);
      }

      c.save();
      const numCx = (cell.x + 0.2) * scale;
      const numCy = (cell.y + 0.22) * scale;
      c.translate(numCx, numCy);
      c.rotate((-board.rotationDeg * Math.PI) / 180);
      const fSize = Math.max(13, Math.min(22, scale * 0.24));
      c.fillStyle = isSand ? '#4A3114' : isTrad ? visualCfg.cellColor : '#1e293b';
      c.globalAlpha = isTrad ? 0.92 : 0.85;
      c.font = `900 ${fSize}px "Trebuchet MS", sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(cell.id), 0, 0);
      c.restore();
    }

    const arrowCol = isTrad ? 'rgba(255, 245, 224, 0.48)' : 'rgba(30, 41, 59, 0.38)';
    if (board.type === 'A') {
      this._drawArrow(c, 0 * scale, 0.5 * scale, 0, arrowCol, scale * 0.09);
      this._drawArrow(c, 1 * scale, 0.5 * scale, 0, arrowCol, scale * 0.09);
      this._drawArrow(c, 2 * scale, 0.5 * scale, 0, arrowCol, scale * 0.09);
      this._drawArrow(c, 2.5 * scale, 1.0 * scale, Math.PI / 2, arrowCol, scale * 0.09);
      this._drawArrow(c, 2 * scale, 1.5 * scale, Math.PI, arrowCol, scale * 0.09);
      this._drawArrow(c, 1 * scale, 1.5 * scale, Math.PI, arrowCol, scale * 0.09);
      this._drawArrow(c, 0 * scale, 1.5 * scale, Math.PI, arrowCol, scale * 0.09);
    } else {
      this._drawArrow(c, 0, 5.0 * scale, -Math.PI / 2, arrowCol, scale * 0.085);
      this._drawArrow(c, 0, 4.0 * scale, -Math.PI / 2, arrowCol, scale * 0.085);
      this._drawArrow(c, 0, 3.0 * scale, -Math.PI / 2, arrowCol, scale * 0.085);
      this._drawArrow(c, 0, 1.5 * scale, 0, arrowCol, scale * 0.085);
      this._drawArrow(c, 0, 0.0 * scale, -Math.PI / 2, arrowCol, scale * 0.085);
      this._drawArrow(c, 0, -0.5 * scale, 0, arrowCol, scale * 0.085);
      this._drawArrow(c, 0, -1.0 * scale, -Math.PI / 2, arrowCol, scale * 0.085);
    }

    c.restore();
    c.restore();
  }

  _drawStaticZone(c, zone, scale, isTrad, isExit, rotDeg) {
    c.save();
    if (zone.shape === 'semicircle') {
      c.beginPath();
      c.arc(zone.arcCx * scale, zone.arcCy * scale, zone.radius * scale, Math.PI, 0, false);
      c.closePath();
      c.fillStyle = isTrad ? 'rgba(244, 193, 69, 0.16)' : 'rgba(16, 185, 129, 0.18)';
      c.fill();
      c.strokeStyle = isTrad ? 'rgba(244, 193, 69, 0.72)' : 'rgba(5, 150, 105, 0.72)';
      c.lineWidth = 2.4;
      c.stroke();
    } else {
      const x = zone.x * scale;
      const y = zone.y * scale;
      const w = zone.w * scale;
      const h = zone.h * scale;
      roundRectPath(c, x, y, w, h, 9);
      c.fillStyle = isExit
        ? isTrad
          ? 'rgba(244, 193, 69, 0.16)'
          : 'rgba(16, 185, 129, 0.18)'
        : isTrad
          ? 'rgba(0, 0, 0, 0.16)'
          : 'rgba(30, 41, 59, 0.1)';
      c.fill();
      c.strokeStyle = isExit
        ? isTrad
          ? 'rgba(244, 193, 69, 0.7)'
          : 'rgba(5, 150, 105, 0.72)'
        : isTrad
          ? 'rgba(255, 246, 232, 0.45)'
          : 'rgba(51, 65, 85, 0.45)';
      c.lineWidth = 1.9;
      c.setLineDash([5, 4]);
      c.stroke();
      c.setLineDash([]);
    }

    c.translate(zone.cx * scale, zone.cy * scale);
    c.rotate((-rotDeg * Math.PI) / 180);
    const fSize = Math.max(9.5, Math.min(13, scale * 0.16));
    c.fillStyle = isExit ? (isTrad ? '#fde79c' : '#065f46') : isTrad ? '#fff6e8' : '#1e293b';
    c.font = `900 ${fSize}px "Trebuchet MS", sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(zone.label, 0, 0);
    c.restore();
  }

  _drawChalkRect(c, x, y, w, h, color, seed) {
    c.save();
    c.strokeStyle = color;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const j = (k) => Math.sin(seed * 13.7 + k * 4.3) * 1.05;
    const side = (x1, y1, x2, y2, k) => {
      c.beginPath();
      c.moveTo(x1, y1);
      c.quadraticCurveTo((x1 + x2) / 2 + j(k), (y1 + y2) / 2 + j(k + 5), x2, y2);
      c.stroke();
    };
    c.globalAlpha = 0.88;
    c.lineWidth = 3.1;
    side(x, y, x + w, y, 1);
    side(x + w, y, x + w, y + h, 2);
    side(x + w, y + h, x, y + h, 3);
    side(x, y + h, x, y, 4);
    c.globalAlpha = 0.28;
    c.lineWidth = 1.5;
    side(x + 1, y - 0.7, x + w - 1, y + 0.6, 6);
    side(x + w - 1, y + h + 0.7, x + 1, y + h - 0.6, 8);
    c.restore();
  }

  _drawArrow(c, x, y, ang, color, sz) {
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.strokeStyle = color;
    c.lineWidth = Math.max(1.8, sz * 0.24);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-sz, 0);
    c.lineTo(sz, 0);
    c.moveTo(sz * 0.25, -sz * 0.6);
    c.lineTo(sz, 0);
    c.lineTo(sz * 0.25, sz * 0.6);
    c.stroke();
    c.restore();
  }

  render(engine, visualCfg, aimState, dt) {
    const board = engine.board;
    if (this.staticDirty) this._rebuildStatic(board, visualCfg);

    const ctx = this.ctx;
    const { w, h, scale, vcx, vcy } = board.view;
    const player = engine.getActivePlayer();
    const nowSec = performance.now() / 1000;

    ctx.save();
    if (this.shakeTimer > 0) {
      const mag = this.shakeIntensity * (this.shakeTimer / 0.24);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    ctx.drawImage(this.staticCanvas, 0, 0, w, h);
    this._drawSpectators(ctx, w, nowSec);

    ctx.save();
    ctx.translate(vcx, vcy);
    ctx.rotate((board.rotationDeg * Math.PI) / 180);
    ctx.translate(-board.bounds.cx * scale, -board.bounds.cy * scale);

    const nextHopInfo =
      engine.phase === 'HOP' && player ? engine.getExpectedNextHopInfo(player) : null;
    const nextHopCells = nextHopInfo ? nextHopInfo.cells : [];

    for (const cell of board.cells) {
      const st = engine.cellStateMap.get(cell.id);
      const x = cell.x * scale;
      const y = cell.y * scale;
      const cw = cell.w * scale;
      const ch = cell.h * scale;
      const forbidden = player && engine.isCellForbidden(cell.id, player);

      let hl = null;
      if (engine.phase === 'THROW' && cell.id === engine.targetThrowCellId && !engine.pebble.moving) {
        hl = `rgba(244, 193, 69, ${0.22 + Math.sin(nowSec * 5.5) * 0.08})`;
      } else if (engine.phase === 'PICKUP' && cell.id === engine.pebble.cellId) {
        hl = `rgba(244, 193, 69, ${0.32 + Math.sin(nowSec * 7.5) * 0.12})`;
      } else if (engine.phase === 'HOP' && nextHopCells.includes(cell.id) && !engine.avatar.hopping) {
        hl = `rgba(42, 168, 107, ${0.28 + Math.sin(nowSec * 6.5) * 0.1})`;
      } else if (engine.phase === 'MARK_X' && st && st.status === 'free') {
        hl = `rgba(244, 193, 69, ${0.2 + Math.sin(nowSec * 5 + cell.id) * 0.08})`;
      }

      if (hl) {
        ctx.fillStyle = hl;
        ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);
      }

      if (this.errorFlashCellId === cell.id && this.errorFlashTimer > 0) {
        ctx.fillStyle = `rgba(224, 77, 67, ${0.5 * (this.errorFlashTimer / 0.55)})`;
        ctx.fillRect(x + 1, y + 1, cw - 2, ch - 2);
      }

      if (forbidden) {
        ctx.save();
        ctx.translate((cell.x + 0.72) * scale, (cell.y + 0.2) * scale);
        ctx.rotate((-board.rotationDeg * Math.PI) / 180);
        ctx.fillStyle = 'rgba(224, 77, 67, 0.94)';
        ctx.font = `900 ${Math.max(8, Math.min(10.5, scale * 0.11))}px "Trebuchet MS", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('BLOQUÉ', 0, 0);
        ctx.restore();
      }

      if (st && st.status === 'marked') {
        this._drawMarkX(
          ctx,
          x,
          y,
          cw,
          ch,
          st.ownerColor || '#f4c145',
          st.animProgress,
          visualCfg.xStyle,
          visualCfg.colorblindMode,
          st.ownerId
        );
        if (engine.rules.xRule === 'suweHome' && player && st.ownerId === player.id) {
          ctx.save();
          ctx.translate((cell.x + 0.78) * scale, (cell.y + 0.22) * scale);
          ctx.rotate((-board.rotationDeg * Math.PI) / 180);
          ctx.font = `${Math.max(11, Math.min(16, scale * 0.18))}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🏠', 0, 0);
          ctx.restore();
        }
      }
    }

    if (engine.phase === 'HOP' && nextHopCells.includes(99) && !engine.avatar.hopping) {
      const ez = board.exitZone;
      ctx.fillStyle = `rgba(42, 168, 107, ${0.28 + Math.sin(nowSec * 6.5) * 0.1})`;
      if (ez.shape === 'semicircle') {
        ctx.beginPath();
        ctx.arc(ez.arcCx * scale, ez.arcCy * scale, ez.radius * scale, Math.PI, 0, false);
        ctx.closePath();
        ctx.fill();
      } else {
        roundRectPath(ctx, ez.x * scale, ez.y * scale, ez.w * scale, ez.h * scale, 9);
        ctx.fill();
      }
    }
    if (engine.phase === 'HOP' && nextHopCells.includes(0) && !engine.avatar.hopping) {
      const sz = board.startZone;
      ctx.fillStyle = `rgba(42, 168, 107, ${0.28 + Math.sin(nowSec * 6.5) * 0.1})`;
      roundRectPath(ctx, sz.x * scale, sz.y * scale, sz.w * scale, sz.h * scale, 9);
      ctx.fill();
    }
    ctx.restore();

    if ((engine.phase === 'THROW' || engine.phase === 'PUSH') && !engine.pebble.moving && !engine.avatar.hopping) {
      this._drawAimGuide(ctx, engine, visualCfg, aimState);
    }

    if (engine.pebble.status !== 'pickedUp') {
      this._drawPebble(ctx, board, engine.pebble, visualCfg);
    }
    this.avatarRenderer.draw(ctx, board, engine.avatar, player, aimState, engine.phase, dt);

    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const f of this.floats) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - f.life / f.maxLife);
      ctx.font = '900 14px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = 'rgba(18, 12, 8, 0.88)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawSpectators(ctx, w, nowSec) {
    // 4 petits camarades d'école au bord du terrain qui applaudissent et sautent !
    const cheering = this.cheerTimer > 0;
    const kids = [
      { rx: 0.14, shirt: '#137a63', collar: '#fde047', phase: 0.0 },
      { rx: 0.26, shirt: '#1d64d8', collar: '#fde047', phase: 1.4 },
      { rx: 0.74, shirt: '#d95b26', collar: '#fffbf4', phase: 2.3 },
      { rx: 0.86, shirt: '#137a63', collar: '#fde047', phase: 3.6 },
    ];
    ctx.save();
    for (const k of kids) {
      const x = w * k.rx;
      const jump = cheering ? Math.abs(Math.sin(nowSec * 12 + k.phase)) * 8 : Math.sin(nowSec * 2.4 + k.phase) * 1.2;
      const y = 26 - jump;
      const armWave = cheering ? Math.sin(nowSec * 16 + k.phase) * 0.65 - 1.15 : 0.25;

      // Ombre
      ctx.fillStyle = 'rgba(36, 23, 17, 0.22)';
      ctx.beginPath();
      ctx.ellipse(x, 34, 8, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bras
      ctx.strokeStyle = '#6B3A22';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 5, y + 1);
      ctx.lineTo(x - 10, y + 1 + Math.sin(armWave) * 7);
      ctx.moveTo(x + 5, y + 1);
      ctx.lineTo(x + 10, y + 1 + Math.sin(armWave) * 7);
      ctx.stroke();

      // Corps (uniforme)
      ctx.fillStyle = k.shirt;
      roundRectPath(ctx, x - 5.5, y - 2, 11, 10, 3);
      ctx.fill();

      // Col d'école
      ctx.fillStyle = k.collar;
      ctx.beginPath();
      ctx.moveTo(x - 3, y - 2);
      ctx.lineTo(x, y + 1.5);
      ctx.lineTo(x + 3, y - 2);
      ctx.closePath();
      ctx.fill();

      // Tête
      ctx.fillStyle = '#6B3A22';
      ctx.beginPath();
      ctx.arc(x, y - 6.5, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18100c';
      ctx.beginPath();
      ctx.arc(x, y - 8, 4.4, Math.PI, 0);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawMarkX(ctx, x, y, w, h, color, progress, style, colorblindMode = false, ownerId = 0) {
    if (colorblindMode && progress > 0.25) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 2, y + 2, w - 4, h - 4);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.6;
      if ((ownerId ?? 0) % 2 === 0) {
        // Diagonal hatch for Player 1
        for (let d = -h; d < w + h; d += 12) {
          ctx.beginPath();
          ctx.moveTo(x + d, y);
          ctx.lineTo(x + d + h, y + h);
          ctx.stroke();
        }
      } else {
        // Polka dots for Player 2 / AI
        for (let px = x + 12; px < x + w - 8; px += 14) {
          for (let py = y + 12; py < y + h - 8; py += 14) {
            ctx.beginPath();
            ctx.arc(px, py, 2.1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }
    const pad = w * 0.24;
    const x1 = x + pad;
    const y1 = y + pad;
    const x2 = x + w - pad;
    const y2 = y + h - pad;
    const p1 = Math.min(1, progress * 2);
    const p2 = Math.max(0, Math.min(1, (progress - 0.5) * 2));

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 4;

    if (style === 'double') {
      ctx.lineWidth = Math.max(2.2, w * 0.032);
      [-3.2, 3.2].forEach((off) => {
        ctx.beginPath();
        ctx.moveTo(x1 + off, y1);
        ctx.lineTo(x1 + off + (x2 - x1) * p1, y1 + (y2 - y1) * p1);
        ctx.stroke();
        if (p2 > 0) {
          ctx.beginPath();
          ctx.moveTo(x2 + off, y1);
          ctx.lineTo(x2 + off + (x1 - x2) * p2, y1 + (y2 - y1) * p2);
          ctx.stroke();
        }
      });
    } else {
      ctx.lineWidth = Math.max(4.2, w * 0.068);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + (x2 - x1) * p1, y1 + (y2 - y1) * p1);
      ctx.stroke();
      if (p2 > 0) {
        ctx.beginPath();
        ctx.moveTo(x2, y1);
        ctx.lineTo(x2 + (x1 - x2) * p2, y1 + (y2 - y1) * p2);
        ctx.stroke();
      }
      if (style === 'star' && progress > 0.65) {
        const sp = (progress - 0.65) / 0.35;
        const r = w * 0.27 * sp;
        const cx = x + w / 2;
        const cy = y + h / 2;
        ctx.lineWidth = 2.1;
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx, cy + r);
        ctx.moveTo(cx - r, cy);
        ctx.lineTo(cx + r, cy);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawAimGuide(ctx, engine, visualCfg, aimState) {
    const board = engine.board;
    const origin = board.boardToScreen(engine.pebble.x, engine.pebble.y);

    // Optional Coach Guide: ideal trajectory line & target ring
    if (visualCfg.coachGuide && aimState.source !== 'ai') {
      const ideal = engine.getIdealShotParams();
      if (ideal && ideal.targetPos !== null) {
        const tgt = board.getZoneCenter(ideal.targetPos);
        const idealScreenAngle = board.boardAngleToScreen(ideal.angle);
        const targetScreen = board.boardToScreen(tgt.x, tgt.y);
        ctx.save();
        ctx.strokeStyle = 'rgba(55, 194, 125, 0.52)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(targetScreen.x, targetScreen.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(targetScreen.x, targetScreen.y, Math.max(10, board.view.scale * 0.16), 0, Math.PI * 2);
        ctx.stroke();
        // Small angle tick
        ctx.fillStyle = 'rgba(55, 194, 125, 0.78)';
        ctx.beginPath();
        ctx.arc(
          origin.x + Math.cos(idealScreenAngle) * Math.max(24, board.view.scale * 0.42),
          origin.y + Math.sin(idealScreenAngle) * Math.max(24, board.view.scale * 0.42),
          3.5,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.restore();
      }
    }

    const sAngle = board.boardAngleToScreen(aimState.angleBoard);
    const maxSpd = engine.getMaxLaunchSpeed();

    let lenPx;
    let estCells = 0;
    if (aimState.active) {
      const spd = engine.MIN_SPEED + Math.min(2, aimState.power) * (maxSpd - engine.MIN_SPEED);
      estCells = (spd * spd) / (2 * engine.FRICTION);
      lenPx = Math.min(board.view.scale * 3.4, Math.max(26, estCells * board.view.scale * 0.85));
    } else {
      lenPx = Math.max(30, board.view.scale * 0.56);
    }

    const ex = origin.x + Math.cos(sAngle) * lenPx;
    const ey = origin.y + Math.sin(sAngle) * lenPx;
    const inSweet = aimState.power >= aimState.sweetMin && aimState.power <= aimState.sweetMax;

    const color = !aimState.active
      ? visualCfg.environment === 'traditional'
        ? 'rgba(255,248,232,0.84)'
        : 'rgba(30,41,59,0.72)'
      : inSweet
        ? '#37c27d'
        : aimState.power < 1.0
          ? '#f4c145'
          : '#e04d43';

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = aimState.active ? 3.8 : 2.6;
    ctx.lineCap = 'round';
    ctx.setLineDash([7, 5]);
    ctx.lineDashOffset = -(performance.now() / 45) % 12;
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;

    if (aimState.active && estCells > 0) {
      const landBx = engine.pebble.x + Math.cos(aimState.angleBoard) * estCells;
      const landBy = engine.pebble.y + Math.sin(aimState.angleBoard) * estCells;
      const landPt = board.boardToScreen(landBx, landBy);
      const pulseR = 7.5 + Math.sin(performance.now() / 130) * 1.6;
      ctx.beginPath();
      ctx.arc(landPt.x, landPt.y, pulseR, 0, Math.PI * 2);
      ctx.fillStyle = inSweet ? 'rgba(55, 194, 125, 0.35)' : 'rgba(251, 222, 74, 0.25)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    const head = 10.5;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - head * Math.cos(sAngle - 0.48), ey - head * Math.sin(sAngle - 0.48));
    ctx.lineTo(ex - head * Math.cos(sAngle + 0.48), ey - head * Math.sin(sAngle + 0.48));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawPebble(ctx, board, pebble, visualCfg) {
    const pt = board.boardToScreen(pebble.x, pebble.y);
    const r = Math.max(7, Math.min(12.2, board.view.scale * 0.125));

    ctx.save();
    ctx.translate(pt.x, pt.y);

    if (!pebble.moving) {
      const haloR = r * (1.42 + Math.sin(performance.now() / 220) * 0.12);
      ctx.strokeStyle = 'rgba(251, 222, 74, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, haloR, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(2, 3.2, r * 1.1, r * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(pebble.rot);
    ctx.fillStyle = visualCfg.pebbleColor;
    ctx.strokeStyle = 'rgba(24, 16, 10, 0.6)';
    ctx.lineWidth = 1.5;

    if (visualCfg.pebbleShape === 'stone') {
      ctx.beginPath();
      ctx.moveTo(-r, -r * 0.16);
      ctx.quadraticCurveTo(-r * 0.6, -r * 0.95, r * 0.25, -r * 0.84);
      ctx.quadraticCurveTo(r * 1.04, -r * 0.46, r * 0.86, r * 0.38);
      ctx.quadraticCurveTo(r * 0.36, r * 0.96, -r * 0.56, r * 0.74);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (visualCfg.pebbleShape === 'flat') {
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.18, r * 0.76, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (visualCfg.pebbleShape === 'tile') {
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, -r * 0.6);
      ctx.lineTo(r * 0.85, -r * 0.8);
      ctx.lineTo(r * 0.95, r * 0.52);
      ctx.lineTo(-r * 0.58, r * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.24, -r * 0.22, r * 0.3, r * 0.16, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
