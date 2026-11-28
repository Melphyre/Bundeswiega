import { supabase } from '../supabaseClient';

export interface PushStatus {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  subscribed: boolean;
  endpoint: string | null;
}

let cachedVapidPublicKey: string | null = null;
let lastSyncedKey: string | null = null;

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.access_token) {
      headers['Authorization'] = `Bearer ${session.access_token}`;
    }
  } catch {
    // Gastmodus ohne Session
  }
  return headers;
}

export async function getVapidPublicKey(): Promise<string> {
  const envKey = (import.meta as any)?.env?.VITE_VAPID_PUBLIC_KEY;
  if (envKey && typeof envKey === 'string' && envKey.trim()) {
    cachedVapidPublicKey = envKey.trim();
    return cachedVapidPublicKey;
  }

  if (cachedVapidPublicKey) {
    return cachedVapidPublicKey;
  }

  const res = await fetch('/api/push/vapid-public-key');
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.publicKey) {
    throw new Error(json?.error || 'VAPID Public Key ist auf dem Server nicht konfiguriert.');
  }
  cachedVapidPublicKey = String(json.publicKey).trim();
  return cachedVapidPublicKey;
}

async function getReadyRegistration(): Promise<ServiceWorkerRegistration> {
  let reg = await navigator.serviceWorker.getRegistration('/');
  if (!reg) {
    reg = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
  }
  return await navigator.serviceWorker.ready;
}

async function persistSubscriptionOnServer(
  subscription: PushSubscription,
  userId: string | null
): Promise<void> {
  const subJson = subscription.toJSON();
  const endpoint = subJson.endpoint;
  const p256dh = subJson.keys?.p256dh;
  const auth = subJson.keys?.auth;

  if (!endpoint || !p256dh || !auth) {
    throw new Error('Ungültige Push-Subscription vom Browser erhalten.');
  }

  const headers = await getAuthHeaders();
  const res = await fetch('/api/push/subscribe', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      userId: userId || null,
      endpoint,
      p256dh,
      auth
    })
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Push-Abo konnte nicht gespeichert werden.');
  }

  lastSyncedKey = `${userId || 'guest'}::${endpoint}`;
}

export async function getPushStatus(): Promise<PushStatus> {
  if (!isPushSupported()) {
    return {
      supported: false,
      permission: 'unsupported',
      subscribed: false,
      endpoint: null
    };
  }

  try {
    const permission = Notification.permission;
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    return {
      supported: true,
      permission,
      subscribed: !!sub,
      endpoint: sub?.endpoint || null
    };
  } catch {
    return {
      supported: true,
      permission: Notification.permission,
      subscribed: false,
      endpoint: null
    };
  }
}

export async function subscribeUserToPush(userId: string | null): Promise<PushSubscription | null> {
  if (!isPushSupported()) {
    throw new Error('Push-Benachrichtigungen werden von diesem Browser/Gerät nicht unterstützt.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return null;
  }

  const vapidPublicKey = await getVapidPublicKey();
  const registration = await getReadyRegistration();

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey)
    });
  }

  await persistSubscriptionOnServer(subscription, userId);
  return subscription;
}

export async function unsubscribeUserFromPush(): Promise<void> {
  if (!isPushSupported()) return;

  const registration = await getReadyRegistration();
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;

  const endpoint = subscription.endpoint;
  try {
    const headers = await getAuthHeaders();
    await fetch('/api/push/unsubscribe', {
      method: 'POST',
      headers,
      body: JSON.stringify({ endpoint })
    });
  } catch (err) {
    console.warn('Fehler beim Entfernen der Push-Subscription auf dem Server:', err);
  }

  await subscription.unsubscribe();
  lastSyncedKey = null;
}

/**
 * Verknüpft ein bereits auf dem Gerät aktives Push-Abo automatisch mit dem eingeloggten Account (oder Gast).
 */
export async function syncExistingPushSubscription(userId: string | null): Promise<void> {
  if (!isPushSupported()) return;
  if (Notification.permission !== 'granted') return;

  try {
    const registration = await getReadyRegistration();
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return;

    const syncKey = `${userId || 'guest'}::${subscription.endpoint}`;
    if (lastSyncedKey === syncKey) return;

    await persistSubscriptionOnServer(subscription, userId);
  } catch (err) {
    console.warn('Push-Sync Hinweis:', err);
  }
}

export async function sendTestPushNotification(userId: string | null): Promise<void> {
  const status = await getPushStatus();
  if (!status.subscribed || !status.endpoint) {
    throw new Error('Bitte aktiviere zuerst Push-Benachrichtigungen.');
  }

  const headers = await getAuthHeaders();
  const res = await fetch('/api/push/test', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      userId: userId || null,
      endpoint: status.endpoint
    })
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Test-Benachrichtigung konnte nicht gesendet werden.');
  }
}

/**
 * Benachrichtigt Freunde über ein neu gestartetes Spiel.
 */
export async function triggerGameStartPush(params: {
  hostUserId: string;
  gameMode: string;
  gameId?: string | null;
}): Promise<void> {
  if (!params.hostUserId) return;
  try {
    const headers = await getAuthHeaders();
    await fetch('/api/push/notify-game-start', {
      method: 'POST',
      headers,
      body: JSON.stringify(params)
    });
  } catch {
    // Non-blocking
  }
}

/**
 * Benachrichtigt den Empfänger über eine neue Freundschaftsanfrage.
 */
export async function triggerFriendRequestPush(params: {
  requesterId: string;
  receiverId: string;
}): Promise<void> {
  if (!params.requesterId || !params.receiverId) return;
  try {
    const headers = await getAuthHeaders();
    await fetch('/api/push/notify-friend-request', {
      method: 'POST',
      headers,
      body: JSON.stringify(params)
    });
  } catch {
    // Non-blocking
  }
}
