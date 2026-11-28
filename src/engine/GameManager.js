import { BoardManager } from './BoardManager.js';
import { PhysicsController } from './PhysicsController.js';
import { StoneController } from './StoneController.js';
import { PlayerController } from './PlayerController.js';
import { RulesEngine } from './RulesEngine.js';
import { getVariantConfig } from './VariantsCatalog.js';

/**
 * GameManager — Orchestrateur central reliant BoardManager, PhysicsController,
 * StoneController, PlayerController et RulesEngine.
 * Zéro dépendance DOM/Canvas : 100% testable en headless.
 */
export class GameManager {
  constructor(config = {}) {
    this.listeners = [];
    this.physics = new PhysicsController();
    this.stone = new StoneController();
    this.playerCtrl = new PlayerController();
    this.rulesEngine = new RulesEngine();

    // Rétro-compatibilité constantes physiques
    this.FRICTION = this.physics.FRICTION;
    this.HOP_DURATION = this.playerCtrl.HOP_DURATION;
    this.MIN_SPEED = this.physics.MIN_SPEED;
    this.MAX_THROW_SPEED = this.physics.MAX_THROW_SPEED;
    this.MAX_PUSH_SPEED = this.physics.MAX_PUSH_SPEED;

    this.reset(config);
  }

  // Rétro-compatibilité : accès directs à pebble et avatar
  get pebble() {
    return this.stone.state;
  }

  get avatar() {
    return this.playerCtrl.avatar;
  }

  onEvent(fn) {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== fn);
    };
  }

  emit(type, payload = {}) {
    for (const fn of this.listeners) {
      try {
        fn(type, payload);
      } catch (_) {}
    }
  }

  reset(config = {}) {
    this.variant = getVariantConfig(config.variant || 'poussePousse');
    const boardType = config.boardType || this.variant.defaultBoard || 'A';
    this.board = new BoardManager(boardType, config.customCells || null);
    this.mode = config.mode || 'solo';
    this.aiLevel = config.aiLevel || 2;

    this.rules = {
      variantId: this.variant.id,
      xRule: config.xRule || this.variant.xRule || 'blockEnemy',
      penalties: config.penalties !== undefined ? Boolean(config.penalties) : true,
      winGoal: config.winGoal || 'marks3',
      points: {
        throwSuccess: 10,
        pushSuccess: 10,
        hopSuccess: 5,
        pickupSuccess: 15,
        courseComplete: 50,
        noErrorBonus: 30,
        markX: 20,
        finishBonus: 20,
        ...(config.points || {}),
      },
    };

    const cellCount = this.board.getCellCount();
    if (this.rules.winGoal === 'marks3') {
      this.targetMarks = 3;
      this.maxRounds = 24;
    } else if (this.rules.winGoal === 'marks4') {
      this.targetMarks = 4;
      this.maxRounds = 28;
    } else if (this.rules.winGoal === 'marksAll') {
      this.targetMarks = cellCount;
      this.maxRounds = 36;
    } else {
      this.targetMarks = cellCount;
      this.maxRounds = 5;
    }

    this.players = (
      config.players || [
        { id: 0, name: 'Joueur', color: '#1d64d8', trimColor: '#137a63', hairStyle: 'afro', supportFoot: 'right', isAI: false },
      ]
    ).map((p, idx) => ({
      id: idx,
      name: p.name || `Joueur ${idx + 1}`,
      color: p.color || (idx === 0 ? '#1d64d8' : '#d95b26'),
      trimColor: p.trimColor || (idx === 0 ? '#137a63' : '#fde047'),
      hairStyle: p.hairStyle || (idx === 0 ? 'afro' : 'puffs'),
      outfit: p.outfit || 'school',
      barefoot: p.barefoot !== undefined ? Boolean(p.barefoot) : true,
      supportFoot: p.supportFoot || 'right',
      isAI: Boolean(p.isAI),
      targetLevel: 1, // Progression classique 1 -> N (reprise exacte au tour suivant)
      score: 0,
      successes: 0,
      errors: 0,
      marks: 0,
      streak: 0,
      bestStreak: 0,
      coursesCompleted: 0,
    }));

    this.cellsState = this.board.cells.map((c) => ({
      id: c.id,
      ownerId: null,
      ownerName: null,
      ownerColor: null,
      markedAt: null,
      status: 'free',
      accessibleByOthers: true,
      animProgress: 0,
    }));
    this.cellStateMap = new Map(this.cellsState.map((s) => [s.id, s]));

    this.active = true;
    this.round = 1;
    this.activePlayerIdx = 0;
    this.phase = 'THROW';
    this.direction = 'out'; // 'out' (aller) | 'back' (retour)
    this.turnErrors = 0;
    this.targetThrowCellId = 1;
    this.lastFault = null;
    this.startTimeMs = Date.now();
    this.winnerIds = [];
    this.actionCount = 0;

    this.beginTurn(false);
  }

  getActivePlayer() {
    return this.players[this.activePlayerIdx];
  }

  getMaxLaunchSpeed() {
    return this.physics.getMaxSpeed(this.phase);
  }

  isCellForbidden(cellId, player = this.getActivePlayer()) {
    return this.rulesEngine.isCellForbidden(cellId, player, this.cellStateMap, this.rules.xRule);
  }

  getNextValidPos(fromPosId, player = this.getActivePlayer()) {
    if (this.variant.mechanic === 'roundtrip') {
      const info = this.getExpectedNextHopInfo(player);
      return info ? info.posId : 99;
    }
    const seq = this.board.sequence;
    const idx = seq.indexOf(fromPosId);
    if (idx < 0) return 99;
    for (let i = idx + 1; i < seq.length; i++) {
      const cand = seq[i];
      if (cand === 99) return 99;
      if (!this.isCellForbidden(cand, player)) return cand;
    }
    return 99;
  }

  getExpectedNextHopInfo(player = this.getActivePlayer()) {
    if (this.variant.mechanic === 'roundtrip') {
      const skippedCellId = this.targetThrowCellId;
      const step = this.rulesEngine.getExpectedNextStepRoundtrip(
        this.avatar.stepIndex,
        this.direction,
        skippedCellId,
        this.board,
        player,
        this.cellStateMap,
        this.variant,
        this.rules.xRule
      );
      const allowedFeet = this.rulesEngine.getAllowedFeetForStep(
        step,
        skippedCellId,
        player,
        this.cellStateMap,
        this.variant,
        this.rules.xRule
      );
      const cells = step.availableCells || step.cells;
      return {
        posId: cells[0],
        cells,
        step,
        allowedFeet,
        direction: this.direction,
      };
    }

    const nextPos = this.getNextValidPos(this.avatar.posId, player);
    const step = this.board.getStepForCell(nextPos) || this.board.steps[this.board.steps.length - 1];
    return {
      posId: nextPos,
      cells: [nextPos],
      step,
      allowedFeet: [1],
      direction: 'out',
    };
  }

  getNaturalAimAngle() {
    const player = this.getActivePlayer();
    const targetPos =
      this.phase === 'THROW'
        ? this.targetThrowCellId
        : this.getNextValidPos(this.pebble.cellId, player);
    const tgt = this.board.getZoneCenter(targetPos);
    return Math.atan2(tgt.y - this.pebble.y, tgt.x - this.pebble.x);
  }

  getIdealShotParams() {
    const player = this.getActivePlayer();
    const targetPos =
      this.phase === 'THROW'
        ? this.targetThrowCellId
        : this.phase === 'PUSH'
          ? this.getNextValidPos(this.pebble.cellId, player)
          : null;
    if (targetPos === null) return null;

    const tgt = this.board.getZoneCenter(targetPos);
    const shot = this.physics.computeIdealShot(this.pebble.x, this.pebble.y, tgt.x, tgt.y, this.phase);
    return { targetPos, ...shot };
  }

  beginTurn(isHandover = true) {
    const player = this.getActivePlayer();
    this.turnErrors = 0;
    this.direction = 'out';
    this.lastFault = null;

    let firstTarget;
    if (this.variant.mechanic === 'roundtrip') {
      // Reprend exactement à la case cible non encore validée par ce joueur
      const total = this.board.getCellCount();
      let candidate = Math.max(1, Math.min(total, player.targetLevel || 1));
      while (candidate <= total && this.isCellForbidden(candidate, player)) {
        candidate++;
      }
      if (candidate > total) {
        this.finishGame();
        return;
      }
      firstTarget = candidate;
    } else {
      firstTarget = this.getNextValidPos(0, player);
      if (firstTarget === 99) {
        this.finishGame();
        return;
      }
    }
    this.targetThrowCellId = firstTarget;

    const sc = this.board.getZoneCenter(0);
    const firstC = this.board.getZoneCenter(firstTarget);
    const ang = Math.atan2(firstC.y - sc.y, firstC.x - sc.x);

    this.playerCtrl.resetAtStart(
      sc.x - Math.cos(ang) * 0.12,
      sc.y - Math.sin(ang) * 0.12,
      Math.cos(ang),
      Math.sin(ang),
      player.supportFoot || 'right'
    );
    this.stone.placeInHand(sc.x + Math.cos(ang) * 0.18, sc.y + Math.sin(ang) * 0.18);

    this.phase = 'THROW';
    this.emit('turnChange', { player, isHandover, round: this.round });
    this.emit('phaseChange', { phase: this.phase, player });
  }

  launchPebble(angleBoard, power01) {
    if (!this.active || (this.phase !== 'THROW' && this.phase !== 'PUSH')) return false;
    if (this.pebble.moving || this.avatar.hopping) return false;

    const { vx, vy } = this.physics.computeLaunchVelocity(angleBoard, power01, this.phase);
    this.stone.launch(vx, vy);
    this.avatar.dirBx = Math.cos(angleBoard);
    this.avatar.dirBy = Math.sin(angleBoard);
    this.actionCount++;

    if (this.phase === 'PUSH') {
      this.avatar.kickT = 1.0;
      this.emit('kick', { x: this.pebble.x, y: this.pebble.y });
    } else {
      this.avatar.throwT = 1.0;
      this.emit('throw', { x: this.pebble.x, y: this.pebble.y });
    }
    return true;
  }

  /**
   * Tente un saut vers targetPosId avec feetCount pieds (1 ou 2).
   * En mode Aller-Retour, feetCount est strictement validé par RulesEngine.
   */
  attemptHopTo(targetPosId, feetCount = null) {
    if (!this.active || this.phase !== 'HOP' || this.avatar.hopping) return false;
    const player = this.getActivePlayer();

    if (this.variant.mechanic === 'roundtrip') {
      const expectedInfo = this.getExpectedNextHopInfo(player);
      const chosenFeet = feetCount !== null ? feetCount : expectedInfo.allowedFeet[0];

      const check = this.rulesEngine.validateRoundtripHop({
        targetCellId: targetPosId,
        feetUsed: chosenFeet,
        currentStepIdx: this.avatar.stepIndex,
        direction: this.direction,
        stoneCellId: this.targetThrowCellId,
        boardManager: this.board,
        player,
        cellStateMap: this.cellStateMap,
        variant: this.variant,
        xRule: this.rules.xRule,
      });

      if (!check.valid) {
        this._triggerError(check.message, check.cellId, check.faultCode);
        return false;
      }

      const step = check.step;
      let destX = step.cx;
      let destY = step.cy;
      // Si étape double mais 1 seul pied autorisé (l'autre case a le caillou ou est bloquée), atterrir dans la case libre
      if (step.kind === 'double' && chosenFeet === 1) {
        const freeCell = this.board.getZoneCenter(check.landCellId);
        destX = freeCell.x;
        destY = freeCell.y;
      }

      this.playerCtrl.startHop(destX, destY, check.landCellId, step.index, chosenFeet);
      this.actionCount++;
      this.emit('hopStart', {
        fromX: this.avatar.fromX,
        fromY: this.avatar.fromY,
        toPosId: check.landCellId,
        feetUsed: chosenFeet,
      });
      return true;
    }

    // Mode Pousse-Pousse (comportement historique préservé + contrôle 1 pied)
    if (feetCount === 2) {
      this._triggerError('Faute d’appui : 1 seul pied autorisé en mode Pousse-Pousse !', targetPosId, 'WRONG_FOOT_COUNT');
      return false;
    }

    const expected = this.getNextValidPos(this.avatar.posId, player);
    if (targetPosId !== expected) {
      if (targetPosId >= 1 && targetPosId <= this.board.getCellCount()) {
        const msg = this.isCellForbidden(targetPosId, player)
          ? "Saut interdit : cette case est marquée d'un X !"
          : `Saut incorrect ! Sautez sur un pied vers ${expected === 99 ? this.board.exitZone.label : 'la case ' + expected}.`;
        this._triggerError(msg, targetPosId, 'WRONG_HOP_CELL');
      }
      return false;
    }

    const dest = this.board.getZoneCenter(targetPosId);
    let destX = dest.x;
    let destY = dest.y;

    if (targetPosId === this.pebble.cellId && targetPosId >= 1 && targetPosId <= this.board.getCellCount()) {
      const nextAfter = this.getNextValidPos(targetPosId, player);
      const nextC = this.board.getZoneCenter(nextAfter);
      const pushAng = Math.atan2(nextC.y - this.pebble.y, nextC.x - this.pebble.x);
      const cell = this.board.cellMap.get(targetPosId);
      destX = Math.max(cell.x + 0.18, Math.min(cell.x + cell.w - 0.18, this.pebble.x - Math.cos(pushAng) * 0.25));
      destY = Math.max(cell.y + 0.18, Math.min(cell.y + cell.h - 0.18, this.pebble.y - Math.sin(pushAng) * 0.25));
    }

    const step = this.board.getStepForCell(targetPosId);
    this.playerCtrl.startHop(destX, destY, targetPosId, step ? step.index : 0, 1);
    this.actionCount++;
    this.emit('hopStart', { fromX: this.avatar.fromX, fromY: this.avatar.fromY, toPosId: targetPosId, feetUsed: 1 });
    return true;
  }

  /**
   * Récupération du caillou en équilibre sur le chemin du retour (Marelle Classique / Suwe / Éducative).
   */
  attemptPickupStone() {
    if (!this.active || this.phase !== 'PICKUP') return false;
    const player = this.getActivePlayer();
    const stoneX = this.pebble.x;
    const stoneY = this.pebble.y;

    this.stone.pickUp(this.avatar.x, this.avatar.y);
    this.playerCtrl.triggerPickupAnimation();
    player.successes++;
    this.actionCount++;

    this._awardPoints(player, this.rules.points.pickupSuccess, 'Caillou récupéré !', stoneX, stoneY);
    this.emit('stonePickup', { x: stoneX, y: stoneY, player });

    this.phase = 'HOP';
    this.emit('phaseChange', { phase: this.phase, player });
    return true;
  }

  markCell(cellId) {
    if (!this.active || this.phase !== 'MARK_X') return false;
    const st = this.cellStateMap.get(cellId);
    if (!st || st.status !== 'free') {
      this.emit('error', { message: 'Cette case est déjà marquée !', cellId, fatal: false });
      return false;
    }

    const player = this.getActivePlayer();
    st.ownerId = player.id;
    st.ownerName = player.name;
    st.ownerColor = player.color;
    st.markedAt = new Date().toISOString();
    st.status = 'marked';
    st.accessibleByOthers = this.rules.xRule === 'bonusFree';
    st.animProgress = 0.01;

    player.marks++;
    this.actionCount++;
    const c = this.board.getZoneCenter(cellId);
    this._awardPoints(player, this.rules.points.markX, 'Maison X !', c.x, c.y);
    this.emit('markX', { cellId, player, x: c.x, y: c.y });

    this.phase = 'TURN_OVER';
    this.emit('phaseChange', { phase: this.phase, player, reason: 'marked' });
    return true;
  }

  advanceTurn() {
    if (!this.active) return;

    const victory = this.rulesEngine.checkVictory({
      players: this.players,
      cellsState: this.cellsState,
      round: this.round,
      maxRounds: this.maxRounds,
      variant: this.variant,
      targetMarks: this.targetMarks,
      totalCells: this.board.getCellCount(),
    });
    if (victory.finished) {
      this.finishGame();
      return;
    }

    this.activePlayerIdx = (this.activePlayerIdx + 1) % this.players.length;
    if (this.activePlayerIdx === 0) {
      this.round++;
      if (this.round > this.maxRounds) {
        this.finishGame();
        return;
      }
    }
    this.beginTurn(true);
  }

  step(dt) {
    if (!this.active) return;

    const stoneRes = this.physics.stepStone(this.pebble, dt);
    if (stoneRes.trail) {
      this.emit('pebbleTrail', { x: this.pebble.x, y: this.pebble.y });
    }
    if (stoneRes.stopped) {
      this._evaluatePebbleStop();
    }

    const playerRes = this.playerCtrl.step(dt);
    if (playerRes.landed) {
      this._onHopLanded();
    }

    for (const st of this.cellsState) {
      if (st.status === 'marked' && st.animProgress < 1) {
        st.animProgress = Math.min(1, st.animProgress + dt * 2.6);
      }
    }
  }

  _evaluatePebbleStop() {
    const player = this.getActivePlayer();
    const { x, y } = this.pebble;
    const classified = this.board.classifyPoint(x, y, this.variant.lineStrictness);
    const landed = classified.status === 'inside' ? classified.zoneId : -1;
    this.emit('pebbleStop', { x, y, landed, status: classified.status });

    if (this.phase === 'THROW') {
      const check = this.rulesEngine.validateThrow(
        classified,
        this.targetThrowCellId,
        player,
        this.cellStateMap,
        this.rules.xRule
      );
      if (!check.valid) {
        this._triggerError(check.message, check.cellId, check.faultCode);
        return;
      }

      this.stone.settleOnCell(check.cellId);
      player.successes++;
      this._awardPoints(player, this.rules.points.throwSuccess, 'Lancer réussi', x, y);
      this.phase = 'HOP';
      this.emit('phaseChange', { phase: this.phase, player });
      return;
    }

    if (this.phase === 'PUSH') {
      const prevId = this.pebble.cellId;
      const nextAllowed = this.getNextValidPos(prevId, player);

      if (classified.status === 'line') {
        this._triggerError('Faute : le caillou s’est arrêté sur une ligne !', classified.cellId, 'LINE_CONTACT');
        return;
      }

      if (landed === 99) {
        if (this._canReachExitDirectly(prevId, nextAllowed)) {
          this.stone.settleOnCell(99);
          const ec = this.board.getZoneCenter(99);
          this.pebble.x = (x + ec.x) * 0.5;
          this.pebble.y = (y + ec.y) * 0.5;
          player.successes++;
          this._awardPoints(player, this.rules.points.pushSuccess, this.board.exitZone.label, this.pebble.x, this.pebble.y);
          this.phase = 'HOP';
          this.emit('phaseChange', { phase: this.phase, player });
        } else {
          this._triggerError("Respectez l'ordre du parcours avant d'atteindre la sortie !", -1, 'WRONG_ORDER');
        }
        return;
      }

      if (landed <= 0) {
        this._triggerError('Faute : sortie des limites du terrain !', -1, 'OUT_OF_BOUNDS');
        return;
      }
      if (this.isCellForbidden(landed, player)) {
        this._triggerError("Faute : le caillou s'est arrêté sur une Maison (X) interdite !", landed, 'FORBIDDEN_HOUSE');
        return;
      }
      if (landed <= prevId) {
        this._triggerError('Faute : poussée trop courte ou en arrière !', landed, 'SHORT_PUSH');
        return;
      }
      if (!this._isValidForwardPush(prevId, landed, nextAllowed)) {
        this._triggerError("Faute : sens incorrect ! Suivez l'ordre des cases.", landed, 'WRONG_ORDER');
        return;
      }

      this.stone.settleOnCell(landed);
      player.successes++;
      this._awardPoints(player, this.rules.points.pushSuccess, 'Poussée', x, y);
      this.phase = 'HOP';
      this.emit('phaseChange', { phase: this.phase, player });
    }
  }

  _canReachExitDirectly(prevId, nextAllowed) {
    if (nextAllowed === 99) return true;
    if (this.board.type === 'A') return prevId >= 4;
    if (this.board.type === 'C') return prevId >= 5;
    return prevId >= 7;
  }

  _isValidForwardPush(prevId, landed, nextAllowed) {
    if (landed === nextAllowed) return true;
    if (this.board.type === 'A' || this.board.type === 'C') {
      const prevC = this.board.cellMap.get(prevId);
      const landC = this.board.cellMap.get(landed);
      return Boolean(prevC && landC && prevC.row === landC.row && landed > prevId);
    }
    return landed > prevId && landed <= nextAllowed + 1;
  }

  _onHopLanded() {
    const player = this.getActivePlayer();
    this.emit('hopLand', { x: this.avatar.x, y: this.avatar.y, posId: this.avatar.posId });

    // Mode Suwe : poser les deux pieds dans sa propre Maison pour reprendre son souffle (+5 pts)
    if (this.rules.xRule === 'suweHome' && this.avatar.posId >= 1 && this.avatar.posId !== 99) {
      if (this.rulesEngine.isOwnHouse(this.avatar.posId, player, this.cellStateMap, this.rules.xRule)) {
        this.playerCtrl.restOnTwoFeet();
        this._awardPoints(player, 5, 'Repos Maison 🏠', this.avatar.x, this.avatar.y - 0.12);
      }
    }

    // === MÉCANIQUE ALLER-RETOUR (Marelle Classique / Suwe / Éducative) ===
    if (this.variant.mechanic === 'roundtrip') {
      // Arrivée au CIEL : demi-tour automatique vers le retour !
      if (this.direction === 'out' && this.avatar.posId === 99) {
        this.playerCtrl.restOnTwoFeet();
        this.direction = 'back';
        const ec = this.board.getZoneCenter(99);
        this._awardPoints(player, 15, 'Demi-tour CIEL !', ec.x, ec.y);
        // Si le caillou est sur la toute dernière étape avant Ciel, il faut le ramasser dès maintenant ou avant sa case
        if (
          this.rulesEngine.mustPickupStoneHere(
            this.avatar.stepIndex,
            this.direction,
            this.pebble.cellId,
            this.pebble.status,
            this.board,
            this.variant
          )
        ) {
          this.phase = 'PICKUP';
        }
        this.emit('phaseChange', { phase: this.phase, player, reason: 'turnaround' });
        return;
      }

      // Sur le chemin du retour : vérifier si le joueur est juste devant le caillou pour le ramasser
      if (
        this.rulesEngine.mustPickupStoneHere(
          this.avatar.stepIndex,
          this.direction,
          this.pebble.cellId,
          this.pebble.status,
          this.board,
          this.variant
        )
      ) {
        this.phase = 'PICKUP';
        this.emit('phaseChange', { phase: this.phase, player, reason: 'pickupReady' });
        return;
      }

      // Retour réussi à TERRE / DÉPART avec le caillou récupéré !
      if (this.direction === 'back' && this.avatar.posId === 0) {
        this.playerCtrl.restOnTwoFeet();
        this.avatar.celebrateT = 1.2;
        player.coursesCompleted++;
        player.successes++;
        player.targetLevel = (player.targetLevel || 1) + 1;

        if (this.turnErrors === 0) {
          player.streak++;
          if (player.streak > player.bestStreak) player.bestStreak = player.streak;
        } else {
          player.streak = 0;
        }

        const sc = this.board.getZoneCenter(0);
        this._awardPoints(player, this.rules.points.courseComplete, 'ALLER-RETOUR !', sc.x, sc.y - 0.15);
        if (this.turnErrors === 0) {
          this._awardPoints(player, this.rules.points.noErrorBonus, 'SANS FAUTE !', sc.x, sc.y + 0.18);
        }

        if (this.variant.allowHouseMarking && this.cellsState.some((c) => c.status === 'free')) {
          this.phase = 'MARK_X';
          this.emit('phaseChange', { phase: this.phase, player });
          return;
        }

        const victory = this.rulesEngine.checkVictory({
          players: this.players,
          cellsState: this.cellsState,
          round: this.round,
          maxRounds: this.maxRounds,
          variant: this.variant,
          targetMarks: this.targetMarks,
          totalCells: this.board.getCellCount(),
        });
        if (victory.finished) {
          this.finishGame();
          return;
        }

        this.phase = 'TURN_OVER';
        this.emit('phaseChange', { phase: this.phase, player, reason: 'completed' });
        return;
      }

      this.emit('phaseChange', { phase: this.phase, player });
      return;
    }

    // === MÉCANIQUE POUSSE-POUSSE (Malulo historique) ===
    if (this.avatar.posId === 99 && this.pebble.cellId === 99) {
      this.playerCtrl.restOnTwoFeet();
      this.avatar.celebrateT = 1.2;
      player.coursesCompleted++;
      player.successes++;

      if (this.turnErrors === 0) {
        player.streak++;
        if (player.streak > player.bestStreak) player.bestStreak = player.streak;
      } else {
        player.streak = 0;
      }

      const ec = this.board.getZoneCenter(99);
      this._awardPoints(player, this.rules.points.courseComplete, 'PARCOURS !', ec.x, ec.y - 0.15);
      if (this.turnErrors === 0) {
        this._awardPoints(player, this.rules.points.noErrorBonus, 'SANS ERREUR !', ec.x, ec.y + 0.2);
      }

      const hasFree = this.cellsState.some((c) => c.status === 'free');
      if (hasFree) {
        this.phase = 'MARK_X';
        this.emit('phaseChange', { phase: this.phase, player });
      } else {
        this.phase = 'TURN_OVER';
        this.emit('phaseChange', { phase: this.phase, player, reason: 'noFreeCell' });
      }
      return;
    }

    if (this.avatar.posId === this.pebble.cellId && this.pebble.cellId !== 99) {
      this.phase = 'PUSH';
      this.emit('phaseChange', { phase: this.phase, player });
    } else {
      this.emit('phaseChange', { phase: this.phase, player });
    }
  }

  _triggerError(message, cellId = -1, faultCode = 'RULE_FAULT') {
    const player = this.getActivePlayer();
    player.errors++;
    player.streak = 0;
    this.turnErrors++;
    this.lastFault = { code: faultCode, message, cellId };

    if (this.rules.penalties) {
      this.emit('error', { message, cellId, faultCode, fatal: true });
      this.phase = 'TURN_OVER';
      this.emit('phaseChange', { phase: this.phase, player, reason: 'error' });
    } else {
      if (this.phase === 'THROW') {
        const sc = this.board.getZoneCenter(0);
        const firstC = this.board.getZoneCenter(this.targetThrowCellId);
        const ang = Math.atan2(firstC.y - sc.y, firstC.x - sc.x);
        this.stone.placeInHand(sc.x + Math.cos(ang) * 0.18, sc.y + Math.sin(ang) * 0.18);
      } else if (this.phase === 'PUSH') {
        const curC = this.board.getZoneCenter(this.pebble.cellId);
        this.pebble.x = curC.x;
        this.pebble.y = curC.y;
        this.pebble.moving = false;
      }
      this.emit('error', { message: `${message} (Mode détente : réessayez !)`, cellId, faultCode, fatal: false });
      this.emit('phaseChange', { phase: this.phase, player });
    }
  }

  _awardPoints(player, pts, label, x, y) {
    player.score += pts;
    this.emit('score', { player, pts, label, x, y });
  }

  finishGame() {
    if (!this.active) return;
    this.active = false;
    this.phase = 'GAME_OVER';
    const sorted = [...this.players].sort((a, b) => b.score - a.score || b.marks - a.marks);
    const top = sorted[0];
    if (top && top.score > 0) {
      top.score += this.rules.points.finishBonus;
    }
    const ranked = [...this.players].sort((a, b) => b.score - a.score || b.marks - a.marks);
    const maxScore = ranked[0].score;
    this.winnerIds = ranked.filter((p) => p.score === maxScore).map((p) => p.id);

    const elapsedSec = Math.max(1, Math.floor((Date.now() - this.startTimeMs) / 1000));
    this.emit('gameOver', { ranked, winnerIds: this.winnerIds, elapsedSec });
  }

  serializeSnapshot() {
    return {
      boardType: this.board.type,
      variantId: this.variant.id,
      mode: this.mode,
      rules: this.rules,
      active: this.active,
      round: this.round,
      maxRounds: this.maxRounds,
      targetMarks: this.targetMarks,
      activePlayerIdx: this.activePlayerIdx,
      phase: this.phase,
      direction: this.direction,
      turnErrors: this.turnErrors,
      targetThrowCellId: this.targetThrowCellId,
      winnerIds: [...this.winnerIds],
      actionCount: this.actionCount,
      players: this.players.map((p) => ({ ...p })),
      cellsState: this.cellsState.map((c) => ({ ...c })),
      pebble: this.stone.serialize(),
      avatar: this.playerCtrl.serialize(),
    };
  }

  applySnapshot(snap) {
    if (!snap) return;
    if (snap.variantId) this.variant = getVariantConfig(snap.variantId);
    if (snap.boardType && snap.boardType !== this.board.type) {
      const prevRot = this.board.rotationDeg;
      this.board = new BoardManager(snap.boardType);
      this.board.setRotation(prevRot);
    }
    this.active = snap.active;
    this.round = snap.round;
    this.maxRounds = snap.maxRounds;
    this.targetMarks = snap.targetMarks;
    this.activePlayerIdx = snap.activePlayerIdx;
    this.phase = snap.phase;
    this.direction = snap.direction || 'out';
    this.turnErrors = snap.turnErrors;
    this.targetThrowCellId = snap.targetThrowCellId;
    this.winnerIds = [...(snap.winnerIds || [])];
    this.actionCount = snap.actionCount || 0;
    this.players = snap.players.map((p) => ({ ...p }));
    this.cellsState = snap.cellsState.map((c) => ({ ...c }));
    this.cellStateMap = new Map(this.cellsState.map((s) => [s.id, s]));
    this.stone.restore(snap.pebble);
    this.playerCtrl.restore(snap.avatar);
    this.emit('remoteSync', { snap });
  }

  serializeState() {
    return this.serializeSnapshot();
  }

  applyRemoteState(snap) {
    return this.applySnapshot(snap);
  }
}
