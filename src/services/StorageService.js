const PROFILE_KEY = 'mboka_play_profile_v2';
const SETTINGS_KEY = 'malulo_digital_settings_v1';
const CUSTOM_BOARDS_KEY = 'kanga_custom_boards_v1';

// Nettoyage des anciens comptes/profils v1 lors de la réinitialisation
if (typeof window !== 'undefined' && window.localStorage) {
  try {
    window.localStorage.removeItem('malulo_digital_profile_v1');
    window.localStorage.removeItem('lamarelle_local_accounts_v1');
  } catch (_) {}
}

export const DEFAULT_SETTINGS = {
  variant: 'classic',
  boardType: 'B',
  rotation: 0,
  environment: 'traditional',
  wallpaper: 'mboka',
  wallpaperClarity: 'vivid',
  renderMode: '3d',
  graphicsQuality: 'high',
  pebbleShape: 'stone',
  pebbleColor: '#dcd0be',
  cellColor: '#fff9f0',
  xStyle: 'chalk',
  xRule: 'suweHome',
  winGoal: 'marks3',
  penalties: true,
  sound: true,
  music: false,
  ambience: true,
  sfxVolume: 0.85,
  musicVolume: 0.55,
  ambienceVolume: 0.4,
  haptics: true,
  blitzMode: false,
  coachGuide: false,
  colorblindMode: false,
  showFps: false,
  favorites: ['classic', 'poussePousse'],
};

export const DEFAULT_PRIVACY = {
  publicProfile: true,
  showOnlineStatus: true,
  allowInvites: true,
  allowFriendRequests: true,
  notifications: true,
};

export const DEFAULT_PROFILE = {
  pseudo: 'Joueur',
  displayName: '',
  city: 'Brazzaville',
  accountMode: 'local', // 'local' | 'online'
  isGuest: true,
  onboarded: false,
  hairStyle: 'afro',
  jerseyColor: '#1d64d8',
  outfit: 'school',
  barefoot: true,
  supportFoot: 'right',
  xp: 0,
  level: 1,
  missionStage: 1,
  missionTrophies: 0,
  gamesPlayed: 0,
  wins: 0,
  losses: 0,
  bestScore: 0,
  totalMarks: 0,
  bestStreak: 0,
  achievements: [],
  matchHistory: [],
  friends: [],
  privacy: { ...DEFAULT_PRIVACY },
};

export const StorageService = {
  loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch (_) {
      return { ...DEFAULT_SETTINGS };
    }
  },

  saveSettings(settings) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (_) {}
  },

  loadProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (!raw) return { ...DEFAULT_PROFILE };
      return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
    } catch (_) {
      return { ...DEFAULT_PROFILE };
    }
  },

  saveProfile(profile) {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch (_) {}
  },

  loadCustomBoards() {
    try {
      const raw = localStorage.getItem(CUSTOM_BOARDS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  },

  saveCustomBoards(boards) {
    try {
      localStorage.setItem(CUSTOM_BOARDS_KEY, JSON.stringify(boards));
    } catch (_) {}
  },
};
