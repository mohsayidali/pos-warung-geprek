import { formatIDR, isPickupOrder } from './formatters';

export const ORDER_ALERT_STORAGE_KEY = 'pos_order_alert_enabled';

export function loadOrderAlertEnabled() {
  try {
    return localStorage.getItem(ORDER_ALERT_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveOrderAlertEnabled(enabled) {
  try {
    localStorage.setItem(ORDER_ALERT_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

export function getNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

let alertAudioCtx = null;

function getOrCreateAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!alertAudioCtx) {
    alertAudioCtx = new Ctx();
  }
  return alertAudioCtx;
}

/**
 * Unlocks Web Audio API AudioContext during a user gesture so
 * incoming order ringtones can play automatically later.
 */
export function unlockOrderAlertAudio() {
  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  } catch {
    return null;
  }
}

function scheduleChimeNotes(ctx, notes, peakGain = 0.2) {
  const now = ctx.currentTime;
  notes.forEach(({ freq, start, dur, type = 'triangle', gain = peakGain }) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + start);

    g.gain.setValueAtTime(0.0001, now + start);
    g.gain.linearRampToValueAtTime(gain, now + start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);

    osc.connect(g);
    g.connect(ctx.destination);

    osc.start(now + start);
    osc.stop(now + start + dur + 0.03);
  });
}

/**
 * Cheerful, assertive 3-note ascending restaurant bell ringtone
 * synthesized purely with Web Audio API (no external audio files).
 */
export function playOrderAlertRingtone() {
  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;

    const trigger = () => {
      const notes = [
        // Ascending chime triad (C5 -> E5 -> G5 -> C6 bell shimmer)
        { freq: 523.25, start: 0.0, dur: 0.24, type: 'triangle', gain: 0.2 },
        { freq: 659.25, start: 0.14, dur: 0.26, type: 'triangle', gain: 0.22 },
        { freq: 783.99, start: 0.28, dur: 0.34, type: 'triangle', gain: 0.24 },
        { freq: 1046.5, start: 0.42, dur: 0.55, type: 'sine', gain: 0.18 },
        // Soft harmonic echo for clarity in noisy kitchens
        { freq: 1567.98, start: 0.42, dur: 0.35, type: 'sine', gain: 0.07 },
      ];
      scheduleChimeNotes(ctx, notes);
    };

    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().then(trigger).catch(() => {});
    } else {
      trigger();
    }
  } catch {
    // Ignore audio context errors
  }
}

/**
 * Short 2-note test chime played when the cashier enables notifications.
 */
export function playOrderAlertTestSound() {
  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;

    const trigger = () => {
      scheduleChimeNotes(ctx, [
        { freq: 659.25, start: 0.0, dur: 0.15, type: 'sine', gain: 0.16 },
        { freq: 987.77, start: 0.12, dur: 0.25, type: 'sine', gain: 0.18 },
      ]);
    };

    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().then(trigger).catch(() => {});
    } else {
      trigger();
    }
  } catch {
    // Ignore audio context errors
  }
}

/**
 * Unlocks AudioContext and requests Browser Notification API permission.
 */
export async function requestOrderAlertPermissions() {
  unlockOrderAlertAudio();

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }

  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }

  try {
    const result = await Notification.requestPermission();
    return result || Notification.permission;
  } catch {
    return getNotificationPermission();
  }
}

/**
 * Displays a native browser notification when the POS tab is not active/focused.
 */
export function showBrowserOrderNotification(order, { onClick } = {}) {
  try {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      Notification.permission !== 'granted' ||
      typeof document === 'undefined' ||
      !document.hidden ||
      !order
    ) {
      return null;
    }

    const isPickup = isPickupOrder(order);
    const typeLabel = isPickup ? 'Pickup' : 'Delivery';
    const customerName = order.customerName || 'Pelanggan';
    const title = `Pesanan Online Baru! (#${order.id})`;
    const body = `${customerName} • ${typeLabel} • ${formatIDR(order.total)}`;

    const notif = new Notification(title, {
      body,
      tag: `online-order-${order.id}`,
      renotify: true,
      requireInteraction: true,
      icon: '/pwa-192x192.png',
    });

    notif.onclick = () => {
      try {
        window.focus();
      } catch {
        // Ignore focus errors
      }
      if (typeof onClick === 'function') {
        onClick(order);
      }
      notif.close();
    };

    return notif;
  } catch {
    // Fallback gracefully on browsers that block direct Notification constructor
    return null;
  }
}
