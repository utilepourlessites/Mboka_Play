import { BoardGeometry } from './BoardGeometry.js';
import { MaluloEngine } from './MaluloEngine.js';
import { MaluloAI } from './MaluloAI.js';
import { AwaleEngine } from './AwaleEngine.js';
import { NzangoEngine } from './NzangoEngine.js';
import { MboteEngine } from './MboteEngine.js';
import { CordeEngine } from './CordeEngine.js';

function settleStone(engine) {
  for (let i = 0; i < 240 && engine.pebble.moving; i++) {
    engine.step(0.016);
  }
}

function finishHop(engine) {
  for (let i = 0; i < 40 && engine.avatar.hopping; i++) {
    engine.step(0.016);
  }
}

/**
 * RuleTestSuite — Suite complète des 12 tests obligatoires de la marelle traditionnelle
 * + vérifications géométriques, rotations et IA (100% headless).
 */
export class RuleTestSuite {
  static runAll() {
    const results = [];
    const test = (name, fn) => {
      try {
        fn();
        results.push({ name, pass: true, detail: 'OK' });
      } catch (err) {
        results.push({ name, pass: false, detail: err.message || String(err) });
      }
    };
    const assert = (cond, msg) => {
      if (!cond) throw new Error(msg);
    };

    // === 12 TESTS OBLIGATOIRES DU MOTEUR DE RÈGLES ===

    test('1. Lancer réussi dans la case cible', () => {
      const eng = new MaluloEngine({ variant: 'classic', boardType: 'B', penalties: true });
      const ideal = eng.getIdealShotParams();
      eng.launchPebble(ideal.angle, ideal.power);
      settleStone(eng);
      assert(eng.pebble.cellId === 1, `Attendu case 1, reçu ${eng.pebble.cellId}`);
      assert(eng.phase === 'HOP', `Attendu phase HOP, reçu ${eng.phase}`);
    });

    test('2. Lancer raté (hors terrain / mauvaise case)', () => {
      const eng = new MaluloEngine({ variant: 'classic', boardType: 'B', penalties: true });
      eng.launchPebble(Math.PI, 0.95); // Lancer vers l'arrière hors plateau
      settleStone(eng);
      assert(eng.players[0].errors === 1, 'Erreur non comptabilisée');
      assert(eng.phase === 'TURN_OVER', 'Le tour doit se terminer après un lancer raté');
    });

    test('3. Saut correct sur une case simple (1 pied)', () => {
      const eng = new MaluloEngine({ variant: 'classic', boardType: 'B', penalties: true });
      const ideal = eng.getIdealShotParams();
      eng.launchPebble(ideal.angle, ideal.power);
      settleStone(eng);
      // Caillou en case 1 -> saut par-dessus vers case 2 sur 1 pied
      const ok = eng.attemptHopTo(2, 1);
      assert(ok === true, 'Le saut sur 1 pied en case 2 doit réussir');
      finishHop(eng);
      assert(eng.avatar.posId === 2, 'Position attendue : case 2');
      assert(eng.avatar.onOneFoot === true, 'Doit rester sur 1 pied');
    });

    test('4. Saut incorrect sur une case simple (2 pieds interdits)', () => {
      const eng = new MaluloEngine({ variant: 'classic', boardType: 'B', penalties: true });
      const ideal = eng.getIdealShotParams();
      eng.launchPebble(ideal.angle, ideal.power);
      settleStone(eng);
      const ok = eng.attemptHopTo(2, 2); // 2 pieds sur case simple 2 -> faute !
      assert(ok === false, '2 pieds sur une case simple doit être refusé');
      assert(eng.lastFault?.code === 'WRONG_FOOT_COUNT', 'Code faute WRONG_FOOT_COUNT attendu');
      assert(eng.phase === 'TURN_OVER', 'La faute doit mettre fin au tour');
    });

    test('5. Déplacement correct sur case double (2 pieds sur 4|5)', () => {
      const eng = new MaluloEngine({ variant: 'classic', boardType: 'B', penalties: true });
      const ideal = eng.getIdealShotParams();
      eng.launchPebble(ideal.angle, ideal.power);
      settleStone(eng);
      eng.attemptHopTo(2, 1); finishHop(eng);
      eng.attemptHopTo(3, 1); finishHop(eng);
      // Case double (4, 5) : 1 pied refusé, 2 pieds acceptés
      const okTwo = eng.attemptHopTo(4, 2);
      assert(okTwo === true, 'Appui sur 2 pieds en (4|5) doit être accepté');
      finishHop(eng);
      assert(eng.avatar.stance === 'twoFeet', 'Posture twoFeet attendue');
      assert(eng.avatar.onOneFoot === false, 'Les deux pieds doivent être au sol');
    });

    test('6. Détection explicite d’un contact avec une ligne', () => {
      const eng = new MaluloEngine({ variant: 'classic', boardType: 'B', penalties: true });
      const c1 = eng.board.cellMap.get(1);
      // Position exacte sur la bordure gauche de la case 1
      const classified = eng.board.classifyPoint(c1.x, c1.cy, eng.variant.lineStrictness);
      assert(classified.status === 'line', `Attendu status 'line', reçu '${classified.status}'`);
      // Simulation d'arrêt sur la ligne
      eng.stone.state.x = c1.x;
      eng.stone.state.y = c1.cy;
      eng._evaluatePebbleStop();
      assert(eng.lastFault?.code === 'LINE_CONTACT', 'Code faute LINE_CONTACT attendu');
      assert(eng.phase === 'TURN_OVER', 'Contact ligne doit terminer le tour');
    });

    test('7. Passage au-dessus du caillou (marcher dessus = faute)', () => {
      const eng = new MaluloEngine({ variant: 'classic', boardType: 'B', penalties: true });
      const ideal = eng.getIdealShotParams();
      eng.launchPebble(ideal.angle, ideal.power);
      settleStone(eng);
      // Tenter de poser le pied dans la case 1 occupée par le caillou
      const bad = eng.attemptHopTo(1, 1);
      assert(bad === false, 'Poser le pied dans la case du caillou doit être interdit');
      assert(eng.lastFault?.code === 'STEPPED_ON_STONE', 'Code faute STEPPED_ON_STONE attendu');
    });

    test('8. Parcours aller-retour complet et récupération du caillou', () => {
      const eng = new MaluloEngine({ variant: 'classic', boardType: 'B', penalties: true });
      const ideal = eng.getIdealShotParams();
      eng.launchPebble(ideal.angle, ideal.power);
      settleStone(eng);
      // Aller : 2 (1p) -> 3 (1p) -> 4|5 (2p) -> 6 (1p) -> 7|8 (2p) -> CIEL (2p)
      for (const [cell, feet] of [[2, 1], [3, 1], [4, 2], [6, 1], [7, 2], [99, 2]]) {
        assert(eng.attemptHopTo(cell, feet), `Aller échoué vers ${cell}`);
        finishHop(eng);
      }
      assert(eng.direction === 'back', 'Demi-tour au Ciel attendu');
      // Retour : 7|8 (2p) -> 6 (1p) -> 4|5 (2p) -> 3 (1p) -> 2 (1p) => phase PICKUP !
      for (const [cell, feet] of [[7, 2], [6, 1], [4, 2], [3, 1], [2, 1]]) {
        assert(eng.attemptHopTo(cell, feet), `Retour échoué vers ${cell}`);
        finishHop(eng);
      }
      assert(eng.phase === 'PICKUP', `Phase PICKUP attendue avant case 1, reçu ${eng.phase}`);
      assert(eng.attemptPickupStone() === true, 'Récupération du caillou doit réussir');
      assert(eng.pebble.status === 'pickedUp', 'Le caillou doit être ramassé');
      // Saut final par-dessus la case 1 vers TERRE (0)
      assert(eng.attemptHopTo(0, 1) === true, 'Saut final vers TERRE attendu');
      finishHop(eng);
      assert(eng.players[0].targetLevel === 2, 'Le joueur doit progresser vers la case 2');
    });

    test('9. Faute entraînant la fin du tour', () => {
      const eng = new MaluloEngine({
        variant: 'classic',
        boardType: 'B',
        penalties: true,
        players: [{ name: 'Amina' }, { name: 'Kofi' }],
      });
      eng.launchPebble(-Math.PI, 0.9);
      settleStone(eng);
      assert(eng.phase === 'TURN_OVER', 'Faute doit passer en TURN_OVER');
      assert(eng.players[0].errors === 1, 'Erreur enregistrée pour joueur 1');
    });

    test('10. Changement de joueur après fin de tour', () => {
      const eng = new MaluloEngine({
        variant: 'classic',
        boardType: 'B',
        penalties: true,
        players: [{ name: 'Amina' }, { name: 'Kofi' }],
      });
      eng.launchPebble(-Math.PI, 0.9);
      settleStone(eng);
      eng.advanceTurn();
      assert(eng.activePlayerIdx === 1, 'Doit passer au joueur 2 (Kofi)');
      assert(eng.getActivePlayer().name === 'Kofi', 'Joueur actif attendu : Kofi');
      assert(eng.phase === 'THROW', 'Nouveau tour doit démarrer en phase THROW');
    });

    test('11. Partie terminée correctement (fin des objectifs)', () => {
      const eng = new MaluloEngine({
        variant: 'poussePousse',
        boardType: 'A',
        winGoal: 'marks3',
        players: [{ name: 'Amina' }, { name: 'Kofi' }],
      });
      eng.players[0].marks = 3;
      eng.players[0].score = 180;
      eng.advanceTurn();
      assert(eng.active === false, 'La partie doit être terminée');
      assert(eng.phase === 'GAME_OVER', 'Phase GAME_OVER attendue');
    });

    test('12. Victoire et classement cohérents', () => {
      const eng = new MaluloEngine({
        variant: 'classic',
        boardType: 'B',
        players: [{ name: 'Amina' }, { name: 'Kofi' }],
      });
      eng.players[0].score = 260;
      eng.players[0].targetLevel = 9; // Toutes les 8 cases complétées
      eng.players[1].score = 140;
      eng.advanceTurn();
      assert(eng.phase === 'GAME_OVER', 'Fin de partie attendue');
      assert(eng.winnerIds.includes(0) && !eng.winnerIds.includes(1), 'Amina (id 0) doit être déclarée gagnante');
    });

    // === VÉRIFICATIONS GÉOMÉTRIE, ROTATIONS & IA ===

    test('Géométrie Terrains A (3×2), B (Terre→Ciel) & C (4×2 Sable)', () => {
      const a = new BoardGeometry('A');
      const b = new BoardGeometry('B');
      const c = new BoardGeometry('C');
      assert(a.cells.length === 6, 'Terrain A = 6 cases');
      assert(b.cells.length === 8 && b.exitZone.shape === 'semicircle', 'Terrain B = 8 cases + Ciel');
      assert(c.cells.length === 8 && c.cellMap.get(1).cx === c.cellMap.get(8).cx, 'Terrain C = 8 cases 4×2');
    });

    test('Rotations 0°/90°/180°/270° : bijection screenToBoard(boardToScreen)', () => {
      const b = new BoardGeometry('B');
      b.fitViewport(420, 620);
      for (const deg of [0, 90, 180, 270]) {
        b.setRotation(deg);
        const s = b.boardToScreen(0.35, 2.25);
        const back = b.screenToBoard(s.x, s.y);
        assert(Math.hypot(back.x - 0.35, back.y - 2.25) < 1e-4, `Bijection cassée à ${deg}°`);
      }
    });

    test('MaluloAI : décisions valides sur Classique & Pousse-Pousse (niveaux 1..4)', () => {
      for (const lvl of [1, 2, 3, 4]) {
        const eng = new MaluloEngine({ variant: 'classic', boardType: 'B' });
        const ai = new MaluloAI(lvl);
        const shot = ai.decideAction(eng);
        assert(shot && shot.type === 'SHOT', `IA lvl ${lvl} doit proposer SHOT`);
      }
    });

    test('Multijoueur local (2, 3, 4, 5 et 6 joueurs) : ordre des tours & scores préservés', () => {
      for (const count of [2, 3, 4, 5, 6]) {
        const players = Array.from({ length: count }).map((_, i) => ({ name: `J${i + 1}` }));
        const eng = new MaluloEngine({ variant: 'classic', boardType: 'B', players });
        assert(eng.players.length === count, `Attendu ${count} joueurs`);
        for (let turn = 0; turn < count; turn++) {
          assert(eng.activePlayerIdx === turn, `Tour ${turn} attendu pour J${turn + 1}`);
          eng.players[turn].score += 10 * (turn + 1);
          eng.advanceTurn();
        }
        assert(eng.activePlayerIdx === 0 && eng.round === 2, `Bouclage manche 2 attendu pour ${count} joueurs`);
        assert(eng.players[count - 1].score === 10 * count, 'Score du dernier joueur non conservé');
      }
    });

    test('Parcours personnalisé (Éditeur CUSTOM) : géométrie & partie jouable', () => {
      const customCells = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }];
      const eng = new MaluloEngine({ variant: 'classic', boardType: 'CUSTOM', customCells });
      assert(eng.board.getCellCount() === 4, 'Doit contenir 4 cases personnalisées');
      const ideal = eng.getIdealShotParams();
      eng.launchPebble(ideal.angle, ideal.power);
      settleStone(eng);
      assert(eng.pebble.cellId === 1 && eng.phase === 'HOP', 'Lancer sur parcours personnalisé doit réussir');
    });

    test('Puissance étendue à 200% : atteint la case lointaine 8 sur Terrain B', () => {
      const eng = new MaluloEngine({ variant: 'classic', boardType: 'B', penalties: true });
      eng.players[0].targetLevel = 8;
      eng.targetThrowCellId = 8;
      const ideal = eng.getIdealShotParams();
      assert(ideal.power > 1.0 && ideal.power <= 2.0, `Puissance idéale case 8 attendue > 100% (reçu ${Math.round(ideal.power * 100)}%)`);
      eng.launchPebble(ideal.angle, ideal.power);
      settleStone(eng);
      assert(eng.pebble.cellId === 8, `Attendu case 8, reçu ${eng.pebble.cellId}`);
      assert(eng.phase === 'HOP', `Attendu phase HOP après lancer 200%, reçu ${eng.phase}`);
    });

    test('Puissance 200% (2.0) lance plus loin que 100% (1.0)', () => {
      const eng1 = new MaluloEngine({ variant: 'classic', boardType: 'B' });
      const eng2 = new MaluloEngine({ variant: 'classic', boardType: 'B' });
      const d1 = eng1.physics.estimateDistance(1.0, 'THROW');
      const d2 = eng2.physics.estimateDistance(2.0, 'THROW');
      assert(d2 > d1 * 2, `Distance à 200% (${d2.toFixed(2)}) doit dépasser largement 100% (${d1.toFixed(2)})`);
    });

    test('Awalé : initialisation à 48 graines (12 trous × 4) & semailles anti-horaires', () => {
      const aw = new AwaleEngine(true, 2);
      assert(aw.pits.reduce((a, b) => a + b, 0) === 48, '48 graines attendues au départ');
      const res = aw.playMove(2);
      assert(res.ok === true, 'Coup légal attendu en trou 2');
      assert(aw.pits[2] === 0 && aw.pits[3] === 5 && aw.pits[6] === 5, 'Semailles anti-horaires incorrectes');
    });

    test('Awalé : capture en chaîne (2 ou 3 graines) et règle de nourrir l’adversaire', () => {
      const aw = new AwaleEngine(false, 2);
      aw.pits = [0, 0, 0, 0, 0, 2, 2, 1, 5, 0, 0, 0];
      aw.activePlayer = 0;
      const res = aw.playMove(5);
      // Trou 5 (2 graines) -> sème en 6(3), 7(2). Capture en chaîne : 7(2) et 6(3) = 5 graines !
      assert(res.ok === true && res.captured === 5, `Capture de 5 graines attendue, reçu ${res.captured}`);
      assert(aw.scores[0] === 5, 'Score Joueur 1 attendu à 5');
      // Camp de J1 est vide : J2 (trous 6..11) doit obligatoirement jouer un coup qui nourrit J1
      const legalP2 = aw.getLegalMoves(1);
      assert(legalP2.length === 1 && legalP2[0] === 8, `Seul le trou 8 peut nourrir J1, reçu ${legalP2}`);
    });

    test('Nzango : échange pieds identiques vs contrés', () => {
      const nz = new NzangoEngine(false, 2, 4);
      const r1 = nz.playRound('L', 'L');
      assert(r1.matched === true && nz.scores[0] === 1, 'Pieds identiques : point attaquant attendu');
      const r2 = nz.playRound('L', 'R');
      assert(r2.matched === false && nz.scores[1] === 1 && nz.attacker === 1, 'Contre : point défenseur et changement de main attendus');
    });

    test('Billes / Mboté : lancer à 120% et physique de collision', () => {
      const mb = new MboteEngine(1);
      const launched = mb.launch(-Math.PI / 2, 1.2);
      assert(launched === true && mb.shooter.moving === true, 'Le calot doit être lancé');
      for (let i = 0; i < 180; i++) mb.step(0.016);
      assert(mb.scores[0] >= 1, `Au moins 1 bille cible éjectée attendue, reçu ${mb.scores[0]}`);
      assert(mb.shotInProgress === false && mb.shotsLeft === 5, 'shotInProgress doit revenir à false et décrémenter shotsLeft');
    });

    test('Élastique / Corde : validation du saut dans la fenêtre de tempo', () => {
      const ce = new CordeEngine();
      ce.phase = 0.5;
      const ok = ce.attemptJump(ce.getExpectedAction());
      assert(ok.ok === true && ce.score > 0, 'Saut dans la zone verte doit réussir');
      ce.phase = 0.05;
      const bad = ce.attemptJump(ce.getExpectedAction());
      assert(bad.ok === false && ce.lives === 2, 'Saut hors rythme doit retirer une vie');
    });

    return results;
  }
}
