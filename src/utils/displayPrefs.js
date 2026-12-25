export const DISPLAY_PREFS_STORAGE_KEY = 'pos_display_prefs';

export const DEFAULT_DISPLAY_PREFS = {
  fontScale: 100,
  density: 'ringkas',
  highContrast: false,
  boldPrices: false,
  showButtonLabels: false,
  confirmDelete: false,
  touchFeedback: false,
  simpleCashier: false,
};

export const FONT_SCALE_PRESETS = [
  { label: 'Kecil', value: 90 },
  { label: 'Normal', value: 100 },
  { label: 'Besar', value: 115 },
  { label: 'Ekstra Besar', value: 130 },
];

export function clampFontScale(value) {
  const num = Number(value);
  if (Number.isNaN(num)) return DEFAULT_DISPLAY_PREFS.fontScale;
  return Math.min(130, Math.max(85, Math.round(num / 5) * 5));
}

export function loadDisplayPrefs() {
  try {
    const raw = localStorage.getItem(DISPLAY_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DISPLAY_PREFS };
    const parsed = JSON.parse(raw);
    return {
      fontScale: clampFontScale(parsed.fontScale),
      density: parsed.density === 'lega' ? 'lega' : 'ringkas',
      highContrast: Boolean(parsed.highContrast),
      boldPrices: Boolean(parsed.boldPrices),
      showButtonLabels: Boolean(parsed.showButtonLabels),
      confirmDelete: Boolean(parsed.confirmDelete),
      touchFeedback: Boolean(parsed.touchFeedback),
      simpleCashier: Boolean(parsed.simpleCashier),
    };
  } catch {
    return { ...DEFAULT_DISPLAY_PREFS };
  }
}

export function saveDisplayPrefs(prefs) {
  try {
    localStorage.setItem(DISPLAY_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function applyDisplayPrefsToDocument(prefs) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const fontScale = clampFontScale(prefs?.fontScale);
  root.style.fontSize = `${fontScale}%`;

  if (prefs?.highContrast) {
    root.classList.add('high-contrast');
  } else {
    root.classList.remove('high-contrast');
  }

  if (prefs?.boldPrices) {
    root.classList.add('bold-prices');
  } else {
    root.classList.remove('bold-prices');
  }

  root.dataset.displayDensity = prefs?.density === 'lega' ? 'lega' : 'ringkas';
}

let sharedAudioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

export function playTouchFeedback(enabled) {
  if (!enabled) return;

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(25);
    }
  } catch {
    // Ignore vibration errors on unsupported devices
  }

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const triggerTone = () => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.065);
    };

    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().then(triggerTone).catch(() => {});
    } else {
      triggerTone();
    }
  } catch {
    // Ignore audio context errors
  }
}

export function playNewOrderNotificationSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const triggerChime = () => {
      const now = ctx.currentTime;
      const notes = [
        { freq: 659.25, start: 0, dur: 0.16 },
        { freq: 880, start: 0.14, dur: 0.24 },
      ];

      notes.forEach(({ freq, start, dur }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + start);

        gain.gain.setValueAtTime(0.001, now + start);
        gain.gain.linearRampToValueAtTime(0.16, now + start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur + 0.02);
      });
    };

    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().then(triggerChime).catch(() => {});
    } else {
      triggerChime();
    }
  } catch {
    // Ignore audio context errors
  }
}
