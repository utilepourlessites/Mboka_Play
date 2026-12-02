import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { MaluloProvider, useMalulo } from './context/MaluloContext.jsx';
import { LandingScreen } from './screens/LandingScreen.jsx';
import { PauseModal } from './components/PauseModal.jsx';
import { SplashScreen } from './components/SplashScreen.jsx';
import { PWABanners } from './components/PWABanners.jsx';
import { InvitationToast } from './components/InvitationToast.jsx';
import { BottomNav } from './components/ui/Primitives.jsx';
import { PWAService } from './services/PWAService.js';

const lazyScreen = (loader, exportName) =>
  lazy(() => loader().then((mod) => ({ default: mod[exportName] })));

const SCREENS = {
  landing: LandingScreen,
  home: lazyScreen(() => import('./screens/HomeScreen.jsx'), 'HomeScreen'),
  modes: lazyScreen(() => import('./screens/ModesScreen.jsx'), 'ModesScreen'),
  profile: lazyScreen(() => import('./screens/ProfileScreen.jsx'), 'ProfileScreen'),
  tutorial: lazyScreen(() => import('./screens/TutorialScreen.jsx'), 'TutorialScreen'),
  settings: lazyScreen(() => import('./screens/SettingsScreen.jsx'), 'SettingsScreen'),
  game: lazyScreen(() => import('./screens/GameScreen.jsx'), 'GameScreen'),
  results: lazyScreen(() => import('./screens/ResultsScreen.jsx'), 'ResultsScreen'),
  collection: lazyScreen(() => import('./screens/CollectionScreen.jsx'), 'CollectionScreen'),
  editor: lazyScreen(() => import('./screens/EditorScreen.jsx'), 'EditorScreen'),
  auth: lazyScreen(() => import('./screens/AuthScreen.jsx'), 'AuthScreen'),
  environments: lazyScreen(() => import('./screens/EnvironmentsScreen.jsx'), 'EnvironmentsScreen'),
  missions: lazyScreen(() => import('./screens/MissionsScreen.jsx'), 'MissionsScreen'),
  competition: lazyScreen(() => import('./screens/CompetitionScreen.jsx'), 'CompetitionScreen'),
  community: lazyScreen(() => import('./screens/CommunityScreen.jsx'), 'CommunityScreen'),
  awale: lazyScreen(() => import('./screens/AwaleScreen.jsx'), 'AwaleScreen'),
  nzango: lazyScreen(() => import('./screens/NzangoScreen.jsx'), 'NzangoScreen'),
  mbote: lazyScreen(() => import('./screens/MboteScreen.jsx'), 'MboteScreen'),
  corde: lazyScreen(() => import('./screens/CordeScreen.jsx'), 'CordeScreen'),
};

function MaluloRouter() {
  const { state, actions } = useMalulo();
  const [showSplash, setShowSplash] = useState(true);
  const [isOnline, setIsOnline] = useState(() => PWAService.getState().online);

  useEffect(() => {
    return PWAService.subscribe((next) => setIsOnline(next.online));
  }, []);

  // Gestion des raccourcis PWA (?shortcut=play|online|missions) sans contourner la page publique si non connecté
  useEffect(() => {
    if (showSplash || !state.profile?.onboarded || state.profile?.isGuest) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const shortcut = params.get('shortcut');
      if (shortcut === 'online') {
        actions.setSelectedMode('online');
        actions.navigate('modes');
      } else if (shortcut === 'missions') {
        actions.navigate('missions');
      } else if (shortcut === 'play') {
        actions.navigate('home');
      }
      if (shortcut) {
        window.history.replaceState({}, '', '/');
      }
    } catch (_) {}
  }, [showSplash, state.profile?.onboarded, state.profile?.isGuest, actions]);

  const handleSplashDone = useCallback(() => setShowSplash(false), []);

  const ActiveScreen = SCREENS[state.screen] || LandingScreen;
  const showBottomNav =
    state.screen !== 'game' && state.screen !== 'landing' && state.screen !== 'auth';

  return (
    <div className="app-root">
      {showSplash && (
        <SplashScreen
          onlineReady={state.onlineReady}
          isOnline={isOnline}
          onDone={handleSplashDone}
        />
      )}
      <PWABanners currentScreen={state.screen} />
      <InvitationToast />
      <Suspense fallback={<div className="screen" style={{ textAlign: 'center', paddingTop: '28vh', fontWeight: 800 }}>Chargement de MBOKA PLAY…</div>}>
        <ActiveScreen />
      </Suspense>
      {showBottomNav && (
        <BottomNav
          activeScreen={state.screen}
          onNavigate={(next) => {
            if (next === 'settings') actions.setSettingsReturnScreen('home');
            actions.navigate(next);
          }}
        />
      )}
      <PauseModal />
    </div>
  );
}

export default function App() {
  return (
    <MaluloProvider>
      <MaluloRouter />
    </MaluloProvider>
  );
}
