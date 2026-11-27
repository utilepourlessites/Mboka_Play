import { GameManager } from './GameManager.js';

/**
 * MaluloEngine — Façade rétro-compatible déléguant au moteur modulaire GameManager
 * (BoardManager, PhysicsController, StoneController, PlayerController, RulesEngine).
 */
export class MaluloEngine extends GameManager {
  constructor(config = {}) {
    super(config);
  }
}
