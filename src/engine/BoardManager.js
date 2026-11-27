import { BoardGeometry } from './BoardGeometry.js';

/**
 * BoardManager — Gère le plateau, la structure des étapes (simples & doubles)
 * et la classification géométrique précise : intérieur / contact ligne / hors terrain.
 */
export class BoardManager {
  constructor(boardType = 'A', customCells = null) {
    this.geometry = new BoardGeometry(boardType, customCells);
    this.steps = this._buildSteps();
  }

  get type() {
    return this.geometry.type;
  }

  get cells() {
    return this.geometry.cells;
  }

  get cellMap() {
    return this.geometry.cellMap;
  }

  get startZone() {
    return this.geometry.startZone;
  }

  get exitZone() {
    return this.geometry.exitZone;
  }

  get sequence() {
    return this.geometry.sequence;
  }

  get bounds() {
    return this.geometry.bounds;
  }

  get view() {
    return this.geometry.view;
  }

  get rotationDeg() {
    return this.geometry.rotationDeg;
  }

  setRotation(deg) {
    this.geometry.setRotation(deg);
  }

  fitViewport(w, h) {
    this.geometry.fitViewport(w, h);
  }

  boardToScreen(bx, by) {
    return this.geometry.boardToScreen(bx, by);
  }

  screenToBoard(sx, sy) {
    return this.geometry.screenToBoard(sx, sy);
  }

  boardAngleToScreen(a) {
    return this.geometry.boardAngleToScreen(a);
  }

  screenAngleToBoard(a) {
    return this.geometry.screenAngleToBoard(a);
  }

  getZoneCenter(posId) {
    return this.geometry.getZoneCenter(posId);
  }

  findZoneAtBoard(bx, by, margin = 0.03) {
    return this.geometry.findZoneAtBoard(bx, by, margin);
  }

  hitTestScreen(sx, sy) {
    return this.geometry.hitTestScreen(sx, sy);
  }

  getCellCount() {
    return this.geometry.getCellCount();
  }

  /**
   * Construit les étapes logiques pour la marelle classique / Suwe (incluant paires doubles sur Terrain B).
   * Chaque étape a : { index, kind: 'start'|'single'|'double'|'exit', cells: number[], cx, cy }
   */
  _buildSteps() {
    const start = {
      index: 0,
      kind: 'start',
      cells: [0],
      cx: this.startZone.cx,
      cy: this.startZone.cy,
    };
    const exit = {
      kind: 'exit',
      cells: [99],
      cx: this.exitZone.cx,
      cy: this.exitZone.cy,
    };

    if (this.type === 'B') {
      const c = (id) => this.cellMap.get(id);
      const raw = [
        start,
        { kind: 'single', cells: [1], cx: c(1).cx, cy: c(1).cy },
        { kind: 'single', cells: [2], cx: c(2).cx, cy: c(2).cy },
        { kind: 'single', cells: [3], cx: c(3).cx, cy: c(3).cy },
        { kind: 'double', cells: [4, 5], cx: (c(4).cx + c(5).cx) / 2, cy: c(4).cy },
        { kind: 'single', cells: [6], cx: c(6).cx, cy: c(6).cy },
        { kind: 'double', cells: [7, 8], cx: (c(7).cx + c(8).cx) / 2, cy: c(7).cy },
        exit,
      ];
      return raw.map((s, idx) => ({ ...s, index: idx }));
    }

    // Terrains A (3×2) et C (4×2) : chaque case est une étape simple
    const raw = [
      start,
      ...this.cells.map((cell) => ({
        kind: 'single',
        cells: [cell.id],
        cx: cell.cx,
        cy: cell.cy,
      })),
      exit,
    ];
    return raw.map((s, idx) => ({ ...s, index: idx }));
  }

  getStepForCell(cellId) {
    return this.steps.find((s) => s.cells.includes(cellId)) || null;
  }

  /**
   * Classe précisément un point (bx, by) :
   * - 'inside' : strictement à l'intérieur d'une case ou zone (distance aux lignes >= lineMargin)
   * - 'line'   : le caillou/pied touche une ligne de séparation ou bordure de case
   * - 'outside': complètement en dehors du plateau
   */
  classifyPoint(bx, by, lineMargin = 0.04) {
    // Vérifier d'abord la zone de sortie (Ciel / Sortie)
    const ez = this.exitZone;
    if (ez.shape === 'semicircle') {
      const dist = Math.hypot(bx - ez.arcCx, by - ez.arcCy);
      if (by <= ez.arcCy + 0.02 && dist <= ez.radius - lineMargin) {
        return { status: 'inside', zoneId: 99, cellId: 99 };
      }
      if (by <= ez.arcCy + lineMargin && dist <= ez.radius + lineMargin) {
        return { status: 'line', zoneId: 99, cellId: 99 };
      }
    } else {
      if (
        bx >= ez.x + lineMargin && bx <= ez.x + ez.w - lineMargin &&
        by >= ez.y + lineMargin && by <= ez.y + ez.h - lineMargin
      ) {
        return { status: 'inside', zoneId: 99, cellId: 99 };
      }
    }

    // Vérifier chaque case numérotée : d'abord intérieur strict, puis contact ligne
    let lineTouchCellId = null;
    for (const c of this.cells) {
      const inOuter = bx >= c.x - lineMargin * 0.5 && bx <= c.x + c.w + lineMargin * 0.5 &&
        by >= c.y - lineMargin * 0.5 && by <= c.y + c.h + lineMargin * 0.5;
      if (!inOuter) continue;

      const inStrict =
        bx >= c.x + lineMargin && bx <= c.x + c.w - lineMargin &&
        by >= c.y + lineMargin && by <= c.y + c.h - lineMargin;
      if (inStrict) {
        return { status: 'inside', zoneId: c.id, cellId: c.id };
      }
      lineTouchCellId = c.id;
    }

    if (lineTouchCellId !== null) {
      return { status: 'line', zoneId: lineTouchCellId, cellId: lineTouchCellId };
    }

    // Zone de départ
    const sz = this.startZone;
    if (bx >= sz.x - 0.08 && bx <= sz.x + sz.w + 0.08 && by >= sz.y - 0.08 && by <= sz.y + sz.h + 0.08) {
      return { status: 'inside', zoneId: 0, cellId: 0 };
    }

    return { status: 'outside', zoneId: -1, cellId: -1 };
  }
}
