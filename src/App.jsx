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
import { PauseModal } from './components/PauseModal.jsx';
import { BottomNav } from './components/ui/Primitives.jsx';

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
};

function MaluloRouter() {
  const { state, actions } = useMalulo();
  const ActiveScreen = SCREENS[state.screen] || LandingScreen;
  const showBottomNav = state.screen !== 'game' && state.screen !== 'landing' && state.screen !== 'auth';

  return (
    <div className="app-root">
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
