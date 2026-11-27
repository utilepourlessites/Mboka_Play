/**
 * AchievementsService — Gestion des trophées & succès débloquables.
 */
export const ACHIEVEMENTS = [
  {
    id: 'first_sky',
    icon: '🌤️',
    title: 'Premier Ciel',
    desc: 'Terminer votre première partie de Malulo.',
  },
  {
    id: 'first_win',
    icon: '🏆',
    title: 'Première Victoire',
    desc: 'Remporter une partie face à un adversaire.',
  },
  {
    id: 'pro_beater',
    icon: '👑',
    title: 'Maître de Kinshasa',
    desc: "Battre l'IA au niveau Professionnel (3) ou Maître (4).",
  },
  {
    id: 'no_fault',
    icon: '✨',
    title: 'Zéro Faute',
    desc: 'Gagner une partie sans commettre aucune faute.',
  },
  {
    id: 'x_collector',
    icon: '✖️',
    title: 'Collectionneur de X',
    desc: 'Cumuler au moins 10 cases X marquées à la craie.',
  },
  {
    id: 'blitz_master',
    icon: '⚡',
    title: 'Éclair du Fleuve',
    desc: 'Gagner une partie avec le mode Chrono (12s) activé.',
  },
  {
    id: 'streak_3',
    icon: '🔥',
    title: 'Enchaînement',
    desc: 'Réaliser une série de 3 réussites ou plus.',
  },
  {
    id: 'score_500',
    icon: '💎',
    title: 'Légende du Malulo',
    desc: 'Atteindre 500 points ou plus dans une partie.',
  },
];

export const AchievementsService = {
  evaluate(profile, matchInfo) {
    const existing = new Set(profile.achievements || []);
    const unlockedNow = [];

    const check = (id, cond) => {
      if (cond && !existing.has(id)) {
        existing.add(id);
        const def = ACHIEVEMENTS.find((a) => a.id === id);
        if (def) unlockedNow.push(def);
      }
    };

    check('first_sky', profile.gamesPlayed >= 1);
    check('first_win', matchInfo.won && matchInfo.isCompetitive);
    check('pro_beater', matchInfo.won && matchInfo.mode === 'ai' && matchInfo.aiLevel >= 3);
    check('no_fault', matchInfo.won && matchInfo.faults === 0);
    check('x_collector', profile.totalMarks >= 10);
    check('blitz_master', matchInfo.won && matchInfo.blitzMode);
    check('streak_3', profile.bestStreak >= 3);
    check('score_500', profile.bestScore >= 500);

    return {
      unlockedNow,
      allUnlocked: Array.from(existing),
    };
  },
};
