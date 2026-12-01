import { useCallback, useEffect, useState } from 'react';
import { MaluloProvider, useMalulo } from './context/MaluloContext.jsx';
import { LandingScreen } from './screens/LandingScreen.jsx';
import { HomeScreen } from './screens/HomeScreen.jsx';
import { ModesScreen } from './screens/ModesScreen.jsx';
import { ProfileScreen } from './screens/ProfileScreen.jsx';
import { TutorialScreen } from './screens/TutorialScreen.jsx';
import { SettingsScreen } from './screens/SettingsScreen.jsx';
import { GameScreen } from './screens/GameScreen.jsx';
import { ResultsScreen } from './screens/ResultsScreen.jsx';
import { CollectionScreen } from './screens/CollectionScreen.jsx';
import { EditorScreen } from './screens/EditorScreen.jsx';
import { AuthScreen } from './screens/AuthScreen.jsx';
import { EnvironmentsScreen } from './screens/EnvironmentsScreen.jsx';
import { MissionsScreen } from './screens/MissionsScreen.jsx';
import { CompetitionScreen } from './screens/CompetitionScreen.jsx';
import { CommunityScreen } from './screens/CommunityScreen.jsx';
import { PauseModal } from './components/PauseModal.jsx';
import { SplashScreen } from './components/SplashScreen.jsx';
import { PWABanners } from './components/PWABanners.jsx';
import { InvitationToast } from './components/InvitationToast.jsx';
import { BottomNav } from './components/ui/Primitives.jsx';
import { PWAService } from './services/PWAService.js';

const SCREENS = {
  landing: LandingScreen,
  home: HomeScreen,
  modes: ModesScreen,
  profile: ProfileScreen,
  tutorial: TutorialScreen,
  settings: SettingsScreen,
  game: GameScreen,
  results: ResultsScreen,
  collection: CollectionScreen,
  editor: EditorScreen,
  auth: AuthScreen,
  environments: EnvironmentsScreen,
  missions: MissionsScreen,
  competition: CompetitionScreen,
  community: CommunityScreen,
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
      <ActiveScreen />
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
