import { ref, onValue, set, onDisconnect, serverTimestamp, off } from 'firebase/database';
import { realtimeDb, auth } from '../firebase';

export interface UserPresenceData {
  state: 'online' | 'offline';
  lastChanged?: number | string;
}

let currentTenantId: string | null = null;
let currentAuthUid: string | null = null;
let connectedUnsubscribe: (() => void) | null = null;

/**
 * Initializes and manages presence monitoring for a given tenant and authenticated user UID.
 * Canonical path: presence/{tenantId}/{authUid}
 */
export function initPresence(tenantId?: string | null, authUid?: string | null) {
  // If tenantId or authUid is missing/unresolved, do NOT register presence
  const resolvedUid = authUid || auth?.currentUser?.uid;
  if (!tenantId || !resolvedUid) {
    cleanupPresence();
    return;
  }

  // Avoid duplicate initialization for the exact same session
  if (currentTenantId === tenantId && currentAuthUid === resolvedUid && connectedUnsubscribe) {
    return;
  }

  // Cleanup any existing presence listeners/subscriptions before re-registering
  cleanupPresence();

  currentTenantId = tenantId;
  currentAuthUid = resolvedUid;

  // Realtime Database presence path
  const canonicalPath = `presence/${tenantId}/${resolvedUid}`;
  const userPresenceRef = ref(realtimeDb, canonicalPath);
  const connectedRef = ref(realtimeDb, '.info/connected');

  // Monitor connectivity state via .info/connected
  connectedUnsubscribe = onValue(connectedRef, async (snapshot) => {
    if (snapshot.val() === true) {
      try {
        // ORDEM SEGURA DO onDisconnect (FASE 10F):
        // 1. Registrar PRIMEIRO o onDisconnect
        const presenceOnDisconnect = onDisconnect(userPresenceRef);
        await presenceOnDisconnect.set({
          state: 'offline',
          lastChanged: serverTimestamp()
        });

        // 2. SOMENTE DEPOIS marcar o estado online
        await set(userPresenceRef, {
          state: 'online',
          lastChanged: serverTimestamp()
        });
      } catch (err) {
        console.warn('[PresenceService] Error setting online presence:', err);
      }
    }
  });
}

/**
 * Marks presence as offline explicitly (e.g. during user logout).
 */
export async function markOffline(tenantId?: string | null, authUid?: string | null) {
  const targetTenant = tenantId || currentTenantId;
  const targetUid = authUid || currentAuthUid || auth?.currentUser?.uid;

  if (!targetTenant || !targetUid) return;

  try {
    const userPresenceRef = ref(realtimeDb, `presence/${targetTenant}/${targetUid}`);
    await set(userPresenceRef, {
      state: 'offline',
      lastChanged: serverTimestamp()
    });
  } catch (err) {
    console.warn('[PresenceService] Error marking offline:', err);
  } finally {
    cleanupPresence();
  }
}

/**
 * Cleans up connectivity listeners.
 */
export function cleanupPresence() {
  if (connectedUnsubscribe) {
    try {
      connectedUnsubscribe();
    } catch (e) {}
    connectedUnsubscribe = null;
  }
  currentTenantId = null;
  currentAuthUid = null;
}

/**
 * Subscribes to real-time presence changes for all users in a specific tenant.
 * Path: presence/{tenantId}
 */
export function subscribeToTenantPresence(
  tenantId: string,
  callback: (presenceMap: Record<string, UserPresenceData>) => void
): () => void {
  if (!tenantId) {
    callback({});
    return () => {};
  }

  const tenantPresenceRef = ref(realtimeDb, `presence/${tenantId}`);

  const unsubscribe = onValue(tenantPresenceRef, (snapshot) => {
    if (!snapshot.exists()) {
      callback({});
      return;
    }

    const data = snapshot.val();
    const map: Record<string, UserPresenceData> = {};

    if (data && typeof data === 'object') {
      Object.keys(data).forEach((uid) => {
        const item = data[uid];
        if (item && typeof item === 'object') {
          map[uid] = {
            state: item.state === 'online' ? 'online' : 'offline',
            lastChanged: item.lastChanged
          };
        }
      });
    }

    callback(map);
  }, (error) => {
    console.warn('[PresenceService] Error subscribing to tenant presence:', error);
    callback({});
  });

  return () => {
    try {
      unsubscribe();
    } catch (e) {}
  };
}
