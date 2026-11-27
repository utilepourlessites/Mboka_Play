/**
 * RulesEngine — Moteur de règles pur, indépendant de l'affichage et des animations.
 * Valide : lancer, contact ligne, saut 1 pied vs 2 pieds, évitement du caillou,
 * récupération du caillou, maisons Suwe, fautes et victoire.
 */
export class RulesEngine {
  isCellForbidden(cellId, player, cellStateMap, xRule) {
    const st = cellStateMap.get(cellId);
    if (!st || st.status !== 'marked') return false;
    if (xRule === 'bonusFree') return false;
    if (xRule === 'blockAll') return true;
    return st.ownerId !== player.id;
  }

  isOwnHouse(cellId, player, cellStateMap, xRule) {
    if (xRule !== 'suweHome') return false;
    const st = cellStateMap.get(cellId);
    return Boolean(st && st.status === 'marked' && st.ownerId === player.id);
  }

  /**
   * Valide l'arrêt du caillou après un lancer initial (phase THROW).
   */
  validateThrow(classified, targetCellId, player, cellStateMap, xRule) {
    if (classified.status === 'line') {
      return {
        valid: false,
        faultCode: 'LINE_CONTACT',
        cellId: classified.cellId,
        message: 'Faute : le caillou touche une ligne !',
      };
    }
    if (classified.status === 'outside' || classified.zoneId <= 0 || classified.zoneId === 99) {
      return {
        valid: false,
        faultCode: 'OUT_OF_BOUNDS',
        cellId: -1,
        message: 'Faute : caillou hors terrain ! Visez la case ' + targetCellId + '.',
      };
    }
    if (this.isCellForbidden(classified.zoneId, player, cellStateMap, xRule)) {
      return {
        valid: false,
        faultCode: 'FORBIDDEN_HOUSE',
        cellId: classified.zoneId,
        message: 'Faute : cette case est une Maison (X) interdite !',
      };
    }
    if (classified.zoneId !== targetCellId) {
      return {
        valid: false,
        faultCode: 'WRONG_CELL',
        cellId: classified.zoneId,
        message: `Faute : mauvaise case (${classified.zoneId}) ! Visez la case ${targetCellId}.`,
      };
    }
    return { valid: true, cellId: classified.zoneId };
  }

  /**
   * Calcule le nombre de pieds autorisés sur une étape donnée dans la variante active.
   */
  getAllowedFeetForStep(step, stoneCellId, player, cellStateMap, variant, xRule) {
    if (step.kind === 'start' || step.kind === 'exit') {
      return [1, 2]; // Terre et Ciel : 2 pieds autorisés (demi-tour / repos)
    }

    if (step.kind === 'double' && variant.usesDoubleCells) {
      const hasStone = step.cells.includes(stoneCellId);
      const blockedCount = step.cells.filter((id) => this.isCellForbidden(id, player, cellStateMap, xRule)).length;
      if (hasStone || blockedCount === 1) {
        // Une des deux cases est occupée par le caillou ou bloquée : on saute sur 1 pied dans l'autre case libre
        return [1];
      }
      return [2]; // Case double libre : 2 pieds (un pied dans chaque case)
    }

    // Case simple : 2 pieds autorisés uniquement si c'est sa propre Maison en mode Suwe
    if (step.cells.length === 1 && this.isOwnHouse(step.cells[0], player, cellStateMap, xRule)) {
      return [1, 2];
    }

    return [1]; // Règle d'or de la marelle : 1 seul pied dans une case simple
  }

  /**
   * Calcule la prochaine étape attendue en mode Aller-Retour (Marelle Classique / Suwe / Éducative).
   */
  getExpectedNextStepRoundtrip(currentStepIdx, direction, stoneCellId, boardManager, player, cellStateMap, variant, xRule) {
    const steps = boardManager.steps;
    const delta = direction === 'out' ? 1 : -1;

    for (let i = currentStepIdx + delta; i >= 0 && i < steps.length; i += delta) {
      const s = steps[i];
      if (s.kind === 'start' || s.kind === 'exit') return s;

      // Vérifie si l'étape entière est occupée par le caillou (case simple) ou complètement bloquée
      const availableCells = s.cells.filter((id) => {
        if (variant.avoidStoneCell && id === stoneCellId) return false;
        if (this.isCellForbidden(id, player, cellStateMap, xRule)) return false;
        return true;
      });
      if (availableCells.length > 0) {
        return { ...s, availableCells };
      }
    }
    return direction === 'out' ? steps[steps.length - 1] : steps[0];
  }

  /**
   * Valide une tentative de saut en mode Aller-Retour (vérifie la case, le caillou et le nombre de pieds).
   */
  validateRoundtripHop({
    targetCellId,
    feetUsed,
    currentStepIdx,
    direction,
    stoneCellId,
    boardManager,
    player,
    cellStateMap,
    variant,
    xRule,
  }) {
    // 1. Vérifier si le joueur tente de marcher dans la case occupée par le caillou
    if (variant.avoidStoneCell && targetCellId === stoneCellId) {
      return {
        valid: false,
        faultCode: 'STEPPED_ON_STONE',
        cellId: targetCellId,
        message: 'Faute : interdit de poser le pied dans la case du caillou ! Sautez par-dessus.',
      };
    }

    // 2. Vérifier si la case est une Maison (X) interdite
    if (targetCellId >= 1 && targetCellId <= boardManager.getCellCount()) {
      if (this.isCellForbidden(targetCellId, player, cellStateMap, xRule)) {
        return {
          valid: false,
          faultCode: 'FORBIDDEN_HOUSE',
          cellId: targetCellId,
          message: 'Faute : cette Maison (X) appartient à votre adversaire !',
        };
      }
    }

    // 3. Vérifier que la cible appartient bien à la prochaine étape attendue
    const expectedStep = this.getExpectedNextStepRoundtrip(
      currentStepIdx,
      direction,
      stoneCellId,
      boardManager,
      player,
      cellStateMap,
      variant,
      xRule
    );

    const validTargets = expectedStep.availableCells || expectedStep.cells;
    if (!validTargets.includes(targetCellId)) {
      const label =
        expectedStep.kind === 'exit'
          ? boardManager.exitZone.label
          : expectedStep.kind === 'start'
            ? boardManager.startZone.label
            : expectedStep.cells.length === 2
              ? `cases ${expectedStep.cells.join(' & ')}`
              : `case ${expectedStep.cells[0]}`;
      return {
        valid: false,
        faultCode: 'WRONG_HOP_CELL',
        cellId: targetCellId,
        message: `Faute : mauvaise case ! Vous deviez sauter vers ${label}.`,
      };
    }

    // 4. Vérifier le nombre de pieds utilisés (1 pied vs 2 pieds)
    const allowedFeet = this.getAllowedFeetForStep(expectedStep, stoneCellId, player, cellStateMap, variant, xRule);
    if (!allowedFeet.includes(feetUsed)) {
      const reason =
        allowedFeet[0] === 1
          ? 'Faute d’appui : 1 seul pied autorisé sur cette case simple !'
          : 'Faute d’appui : posez les 2 pieds simultanément sur les cases doubles !';
      return {
        valid: false,
        faultCode: 'WRONG_FOOT_COUNT',
        cellId: targetCellId,
        message: reason,
      };
    }

    return {
      valid: true,
      step: expectedStep,
      feetUsed,
      landCellId: validTargets[0],
    };
  }

  /**
   * Vérifie si le joueur doit ramasser le caillou à cette étape du retour.
   */
  mustPickupStoneHere(currentStepIdx, direction, stoneCellId, stoneStatus, boardManager, variant) {
    if (!variant.requiresPickupOnReturn || direction !== 'back' || stoneStatus !== 'placed') return false;
    const stoneStep = boardManager.getStepForCell(stoneCellId);
    if (!stoneStep) return false;
    // Sur le chemin du retour, on s'arrête sur l'étape juste avant (index + 1) celle du caillou pour le ramasser
    return currentStepIdx === stoneStep.index + 1;
  }

  checkVictory({ players, cellsState, round, maxRounds, variant, targetMarks, totalCells }) {
    if (variant.victoryType === 'completeAllTargets') {
      const completed = players.find((p) => (p.targetLevel || 1) > totalCells);
      if (completed) return { finished: true, reason: 'allTargetsCompleted' };
    } else {
      const freeCount = cellsState.filter((c) => c.status === 'free').length;
      const winnerByMarks = players.find((p) => p.marks >= targetMarks);
      if (freeCount === 0 || winnerByMarks) return { finished: true, reason: 'marksGoalReached' };
    }
    if (round > maxRounds) return { finished: true, reason: 'maxRounds' };
    return { finished: false };
  }
}
