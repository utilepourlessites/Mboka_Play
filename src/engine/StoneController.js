/**
 * StoneController — Cycle de vie du caillou / palet (en main, en mouvement, posé, ramassé).
 */
export class StoneController {
  constructor() {
    this.state = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      moving: false,
      cellId: 0,
      rot: 0,
      status: 'inHand', // 'inHand' | 'moving' | 'placed' | 'pickedUp'
    };
  }

  placeInHand(x, y) {
    this.state.x = x;
    this.state.y = y;
    this.state.vx = 0;
    this.state.vy = 0;
    this.state.moving = false;
    this.state.cellId = 0;
    this.state.status = 'inHand';
  }

  launch(vx, vy) {
    this.state.vx = vx;
    this.state.vy = vy;
    this.state.moving = true;
    this.state.status = 'moving';
  }

  settleOnCell(cellId) {
    this.state.cellId = cellId;
    this.state.moving = false;
    this.state.vx = 0;
    this.state.vy = 0;
    this.state.status = 'placed';
  }

  pickUp(holderX, holderY) {
    this.state.x = holderX;
    this.state.y = holderY;
    this.state.vx = 0;
    this.state.vy = 0;
    this.state.moving = false;
    this.state.cellId = -1;
    this.state.status = 'pickedUp';
  }

  serialize() {
    return { ...this.state };
  }

  restore(data) {
    if (!data) return;
    Object.assign(this.state, data);
  }
}
