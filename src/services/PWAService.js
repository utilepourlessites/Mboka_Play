/**
 * PWAService — Gestion centralisée de l'installation PWA (Android, iOS, Desktop),
 * détection des mises à jour Service Worker et statut réseau.
 */
class PWAServiceImpl {
  constructor() {
    this.deferredPrompt = null;
    this.waitingWorker = null;
    this.registration = null;
    this.listeners = new Set();
    this.state = {
      canInstall: false,
      isStandalone: this._detectStandalone(),
      isIOS: this._detectIOS(),
      updateAvailable: false,
      online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    };
    this._initialized = false;
  }

  _detectStandalone() {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.navigator?.standalone === true
    );
  }

  _detectIOS() {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    const isAppleMobile = /iPhone|iPad|iPod/i.test(ua);
    const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    return isAppleMobile || isIPadOS;
  }

  init() {
    if (this._initialized || typeof window === 'undefined') return;
    this._initialized = true;

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredPrompt = e;
      this._setState({ canInstall: true });
    });

    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this._setState({ canInstall: false, isStandalone: true });
    });

    window.addEventListener('online', () => this._setState({ online: true }));
    window.addEventListener('offline', () => this._setState({ online: false }));

    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      this._registerServiceWorker();
    }
  }

  async _registerServiceWorker() {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      this.registration = reg;

      if (reg.waiting) {
        this.waitingWorker = reg.waiting;
        this._setState({ updateAvailable: true });
      }

      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            this.waitingWorker = newWorker;
            this._setState({ updateAvailable: true });
          }
        });
      });

      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });

      // Vérification discrète des mises à jour au retour au premier plan et toutes les 15 min
      window.addEventListener('focus', () => reg.update().catch(() => {}));
      setInterval(() => reg.update().catch(() => {}), 15 * 60 * 1000);
    } catch (_) {}
  }

  async promptInstall() {
    if (!this.deferredPrompt) return { outcome: 'unavailable' };
    try {
      this.deferredPrompt.prompt();
      const choice = await this.deferredPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        this.deferredPrompt = null;
        this._setState({ canInstall: false });
      }
      return choice || { outcome: 'dismissed' };
    } catch (_) {
      return { outcome: 'error' };
    }
  }

  applyUpdate() {
    if (this.waitingWorker) {
      this.waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    } else if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }

  getState() {
    return this.state;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    fn(this.state);
    return () => this.listeners.delete(fn);
  }

  _setState(patch) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((fn) => fn(this.state));
  }
}

export const PWAService = new PWAServiceImpl();
