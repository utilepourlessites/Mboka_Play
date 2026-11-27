/**
 * BoardGeometry — Terrains A (6 cases 3×2 en U), B (8 cases Terre -> Ciel)
 * & C (8 cases 4×2 en U — Cour d'école / Sable)
 * + transformation matricielle exacte pour les rotations 0° / 90° / 180° / 270°.
 * Zéro dépendance DOM/Canvas : 100% testable en headless.
 */
export class BoardGeometry {
  constructor(type = 'A', customCells = null) {
    this.type = type === 'B' ? 'B' : type === 'C' ? 'C' : type === 'CUSTOM' && Array.isArray(customCells) && customCells.length >= 2 ? 'CUSTOM' : 'A';
    this.customCells = customCells;
    this.rotationDeg = 0;
    this.cells = [];
    this.cellMap = new Map();
    this.startZone = null;
    this.exitZone = null;
    this.sequence = [];
    this.bounds = { minX: 0, maxX: 1, minY: 0, maxY: 1, cx: 0.5, cy: 0.5, w: 1, h: 1 };
    this.view = { w: 400, h: 400, scale: 80, vcx: 200, vcy: 200, cos: 1, sin: 0 };
    this._buildLayout();
  }

  _buildLayout() {
    this.cells = [];
    this.cellMap.clear();

    if (this.type === 'A') {
      const defs = [
        { id: 1, col: 0, row: 0, x: 0, y: 0, w: 1, h: 1 },
        { id: 2, col: 1, row: 0, x: 1, y: 0, w: 1, h: 1 },
        { id: 3, col: 2, row: 0, x: 2, y: 0, w: 1, h: 1 },
        { id: 4, col: 2, row: 1, x: 2, y: 1, w: 1, h: 1 },
        { id: 5, col: 1, row: 1, x: 1, y: 1, w: 1, h: 1 },
        { id: 6, col: 0, row: 1, x: 0, y: 1, w: 1, h: 1 },
      ];
      for (const d of defs) {
        const c = { ...d, cx: d.x + d.w / 2, cy: d.y + d.h / 2, shape: 'rect' };
        this.cells.push(c);
        this.cellMap.set(c.id, c);
      }

      this.startZone = {
        id: 0, label: 'DÉPART', shape: 'rect',
        x: -0.84, y: 0.02, w: 0.72, h: 0.94,
        cx: -0.48, cy: 0.49,
      };
      this.exitZone = {
        id: 99, label: '★ SORTIE', shape: 'rect',
        x: -0.84, y: 1.04, w: 0.72, h: 0.94,
        cx: -0.48, cy: 1.51,
      };
      this.sequence = [0, 1, 2, 3, 4, 5, 6, 99];
      this.bounds = { minX: -0.88, maxX: 3.04, minY: -0.05, maxY: 2.05 };
    } else if (this.type === 'C') {
      // Terrain C : 8 cases rectangulaires 4×2 tracées dans le sable (cour d'école africaine / Suwe)
      const defs = [
        { id: 1, col: 0, row: 0, x: 0, y: 0, w: 1, h: 1 },
        { id: 2, col: 1, row: 0, x: 1, y: 0, w: 1, h: 1 },
        { id: 3, col: 2, row: 0, x: 2, y: 0, w: 1, h: 1 },
        { id: 4, col: 3, row: 0, x: 3, y: 0, w: 1, h: 1 },
        { id: 5, col: 3, row: 1, x: 3, y: 1, w: 1, h: 1 },
        { id: 6, col: 2, row: 1, x: 2, y: 1, w: 1, h: 1 },
        { id: 7, col: 1, row: 1, x: 1, y: 1, w: 1, h: 1 },
        { id: 8, col: 0, row: 1, x: 0, y: 1, w: 1, h: 1 },
      ];
      for (const d of defs) {
        const c = { ...d, cx: d.x + d.w / 2, cy: d.y + d.h / 2, shape: 'rect' };
        this.cells.push(c);
        this.cellMap.set(c.id, c);
      }

      this.startZone = {
        id: 0, label: 'DÉPART', shape: 'rect',
        x: -0.84, y: 0.02, w: 0.72, h: 0.94,
        cx: -0.48, cy: 0.49,
      };
      this.exitZone = {
        id: 99, label: '★ SORTIE', shape: 'rect',
        x: -0.84, y: 1.04, w: 0.72, h: 0.94,
        cx: -0.48, cy: 1.51,
      };
      this.sequence = [0, 1, 2, 3, 4, 5, 6, 7, 8, 99];
      this.bounds = { minX: -0.88, maxX: 4.04, minY: -0.05, maxY: 2.05 };
    } else if (this.type === 'CUSTOM' && Array.isArray(this.customCells)) {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      this.customCells.forEach((d, idx) => {
        const id = idx + 1;
        const c = { id, col: d.col ?? d.x, row: d.row ?? d.y, x: d.x, y: d.y, w: 1, h: 1, cx: d.x + 0.5, cy: d.y + 0.5, shape: 'rect' };
        this.cells.push(c);
        this.cellMap.set(id, c);
        if (c.x < minX) minX = c.x;
        if (c.x + 1 > maxX) maxX = c.x + 1;
        if (c.y < minY) minY = c.y;
        if (c.y + 1 > maxY) maxY = c.y + 1;
      });
      const first = this.cells[0];
      const last = this.cells[this.cells.length - 1];
      this.startZone = {
        id: 0, label: 'DÉPART', shape: 'rect',
        x: first.x - 0.88, y: first.y + 0.04, w: 0.76, h: 0.92,
        cx: first.x - 0.5, cy: first.y + 0.5,
      };
      this.exitZone = {
        id: 99, label: '★ ARRIVÉE', shape: 'rect',
        x: last.x + 1.12, y: last.y + 0.04, w: 0.76, h: 0.92,
        cx: last.x + 1.5, cy: last.y + 0.5,
      };
      this.sequence = [0, ...this.cells.map((c) => c.id), 99];
      this.bounds = {
        minX: Math.min(minX, this.startZone.x) - 0.08,
        maxX: Math.max(maxX, this.exitZone.x + this.exitZone.w) + 0.08,
        minY: Math.min(minY, this.startZone.y, this.exitZone.y) - 0.08,
        maxY: Math.max(maxY, this.startZone.y + this.startZone.h, this.exitZone.y + this.exitZone.h) + 0.08,
      };
    } else {
      const defs = [
        { id: 1, row: 5, x: -0.5, y: 4, w: 1, h: 1 },
        { id: 2, row: 4, x: -0.5, y: 3, w: 1, h: 1 },
        { id: 3, row: 3, x: -0.5, y: 2, w: 1, h: 1 },
        { id: 4, row: 2, x: -1.0, y: 1, w: 1, h: 1 },
        { id: 5, row: 2, x: 0.0, y: 1, w: 1, h: 1 },
        { id: 6, row: 1, x: -0.5, y: 0, w: 1, h: 1 },
        { id: 7, row: 0, x: -1.0, y: -1, w: 1, h: 1 },
        { id: 8, row: 0, x: 0.0, y: -1, w: 1, h: 1 },
      ];
      for (const d of defs) {
        const c = { ...d, cx: d.x + d.w / 2, cy: d.y + d.h / 2, shape: 'rect' };
        this.cells.push(c);
        this.cellMap.set(c.id, c);
      }

      this.startZone = {
        id: 0, label: 'TERRE', shape: 'rect',
        x: -0.78, y: 5.12, w: 1.56, h: 0.78,
        cx: 0, cy: 5.51,
      };
      this.exitZone = {
        id: 99, label: '★ CIEL', shape: 'semicircle',
        x: -1.0, y: -2.0, w: 2.0, h: 1.0,
        cx: 0, cy: -1.42, arcCx: 0, arcCy: -1.0, radius: 1.0,
      };
      this.sequence = [0, 1, 2, 3, 4, 5, 6, 7, 8, 99];
      this.bounds = { minX: -1.08, maxX: 1.08, minY: -2.06, maxY: 5.96 };
    }

    this.bounds.w = this.bounds.maxX - this.bounds.minX;
    this.bounds.h = this.bounds.maxY - this.bounds.minY;
    this.bounds.cx = (this.bounds.minX + this.bounds.maxX) / 2;
    this.bounds.cy = (this.bounds.minY + this.bounds.maxY) / 2;
  }

  setRotation(deg) {
    const norm = ((Math.round(deg / 90) * 90) % 360 + 360) % 360;
    this.rotationDeg = norm;
    const rad = (norm * Math.PI) / 180;
    this.view.cos = Math.cos(rad);
    this.view.sin = Math.sin(rad);
    this.fitViewport(this.view.w, this.view.h);
  }

  fitViewport(w, h) {
    this.view.w = Math.max(100, w);
    this.view.h = Math.max(100, h);
    const rad = (this.rotationDeg * Math.PI) / 180;
    this.view.cos = Math.cos(rad);
    this.view.sin = Math.sin(rad);

    const swapped = (this.rotationDeg % 180) !== 0;
    const effW = swapped ? this.bounds.h : this.bounds.w;
    const effH = swapped ? this.bounds.w : this.bounds.h;

    const padX = Math.max(16, w * 0.045);
    const topHeadroom = Math.max(54, h * 0.14);
    const botPad = Math.max(18, h * 0.055);

    const scaleX = (w - padX * 2) / effW;
    const scaleY = (h - topHeadroom - botPad) / effH;
    this.view.scale = Math.max(28, Math.min(scaleX, scaleY, 148));

    this.view.vcx = w / 2;
    this.view.vcy = topHeadroom + (h - topHeadroom - botPad) / 2;
  }

  boardToScreen(bx, by) {
    const dx = (bx - this.bounds.cx) * this.view.scale;
    const dy = (by - this.bounds.cy) * this.view.scale;
    return {
      x: this.view.vcx + dx * this.view.cos - dy * this.view.sin,
      y: this.view.vcy + dx * this.view.sin + dy * this.view.cos,
    };
  }

  screenToBoard(sx, sy) {
    const rx = sx - this.view.vcx;
    const ry = sy - this.view.vcy;
    const invScale = 1 / this.view.scale;
    return {
      x: this.bounds.cx + (rx * this.view.cos + ry * this.view.sin) * invScale,
      y: this.bounds.cy + (-rx * this.view.sin + ry * this.view.cos) * invScale,
    };
  }

  boardAngleToScreen(bAngle) {
    return bAngle + (this.rotationDeg * Math.PI) / 180;
  }

  screenAngleToBoard(sAngle) {
    return sAngle - (this.rotationDeg * Math.PI) / 180;
  }

  getZoneCenter(posId) {
    if (posId === 0) return { x: this.startZone.cx, y: this.startZone.cy };
    if (posId === 99) return { x: this.exitZone.cx, y: this.exitZone.cy };
    const c = this.cellMap.get(posId);
    return c ? { x: c.cx, y: c.cy } : { x: 0, y: 0 };
  }

  findZoneAtBoard(bx, by, margin = 0.03) {
    const ez = this.exitZone;
    if (ez.shape === 'semicircle') {
      const dist = Math.hypot(bx - ez.arcCx, by - ez.arcCy);
      if (by <= ez.arcCy + 0.04 && dist <= ez.radius + 0.08) return 99;
    } else if (
      bx >= ez.x - 0.12 && bx <= ez.x + ez.w + 0.06 &&
      by >= ez.y - 0.06 && by <= ez.y + ez.h + 0.12
    ) {
      return 99;
    }

    for (const c of this.cells) {
      if (bx >= c.x + margin && bx <= c.x + c.w - margin && by >= c.y + margin && by <= c.y + c.h - margin) {
        return c.id;
      }
    }

    const sz = this.startZone;
    if (
      bx >= sz.x - 0.1 && bx <= sz.x + sz.w + 0.06 &&
      by >= sz.y - 0.08 && by <= sz.y + sz.h + 0.1
    ) {
      return 0;
    }

    return -1;
  }

  hitTestScreen(sx, sy) {
    const bp = this.screenToBoard(sx, sy);
    return this.findZoneAtBoard(bp.x, bp.y, 0.0);
  }

  getCellCount() {
    return this.cells.length;
  }
}
