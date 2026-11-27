# MBOKA PLAY 🇨🇬

> **Les jeux de notre enfance reviennent !**  
> Plateforme multi-jeux africains en **3D WebGL (Three.js)** & **2D Performance**, React 19 + Vite, prête pour **GitHub**, **Vercel** et **Supabase**.

## Jeux & Fonctionnalités
- **6 variantes documentées** : *Marelle Classique (Aller-Retour & Cases Doubles)*, *Marelle (Pousse-Pousse 3×2)*, *Kédé (8 cases)*, *Suwe (Maisons)*, *Tuumatu (Grille Sable 4×2)*, *Marelle Éducative*.
- **Prévisualisation dynamique** animée sur le véritable plateau avant de lancer chaque jeu.
- **Scène 3D WebGL** de cour congolaise + **Mode 2D Performance** commutable en 1 clic.
- **Mode Missions (30 étapes)** avec Agent IA Mystère évolutif (*Moyen → Pro → Expert → Très Bon → Ultra Expert*) et **1 trophée tous les 5 niveaux**.
- **Compétitions (Coupe 4×4 → Quarts → Demi-finales → Finale)** + Lobby Joueurs & Invitations.
- **Multijoueur local de 2 à 6 joueurs** + **Éditeur de parcours personnalisé** + **PWA hors ligne**.

---

## 1. Lancement local

```bash
npm install
npm test        # Exécute les 17 tests unitaires du moteur de règles
npm run dev     # Lance http://localhost:5173
npm run build   # Compile la version de production dans dist/
```

---

## 2. Déploiement sur GitHub

```bash
git remote add origin https://github.com/VOTRE-COMPTE/mboka-play.git
git push -u origin main
```

---

## 3. Déploiement sur Vercel

1. Connectez votre dépôt GitHub **mboka-play** sur [vercel.com/new](https://vercel.com/new).
2. Vercel détecte automatiquement `vercel.json` (`Framework: Vite`, `Build: npm run build`, `Output: dist`).
3. Dans **Project Settings → Environment Variables**, ajoutez :
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Cliquez sur **Deploy**.

---

## 4. Configuration de Supabase

1. Créez un projet sur [supabase.com](https://supabase.com).
2. Ouvrez **SQL Editor → New Query**, collez le contenu de [`supabase/schema.sql`](./supabase/schema.sql) et exécutez-le.
3. Copiez **Project URL** et **anon public key** (dans *Settings → API*) dans `.env.local` (en local) et dans les variables d'environnement Vercel (en production).
