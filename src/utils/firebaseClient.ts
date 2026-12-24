/**
 * Firebase Client Integration for DuoTracker.
 * Provides real-time synchronization, cloud storage, and robust error handling
 * using Google Cloud Firestore and Firebase.
 */

import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  Firestore,
  Unsubscribe,
} from 'firebase/firestore';
import { PastWeekRecord, UserProfile, WeeklyData } from '../types';
import { WeekScheduleConfig } from './schedule';

// Load default config from firebase-applet-config.json or fallback
let defaultFirebaseConfig: any = null;
try {
  // @ts-ignore
  import('../../firebase-applet-config.json').then((module) => {
    defaultFirebaseConfig = module.default || module;
  });
} catch (e) {
  console.warn('Could not statically import firebase-applet-config.json', e);
}

export interface FirebaseConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  isConnected: boolean;
}

const FIREBASE_CONFIG_KEY = 'duotracker_firebase_config_v1';

// Default provisioned configuration for the app
export const PROVISIONED_FIREBASE_CONFIG = {
  projectId: "micro-affinity-0zp2g",
  appId: "1:403489024649:web:39bc457166b914d2827458",
  apiKey: "AIzaSyBC5FO1fkx9zaUJFCeMQsQDsJzRwuTov5g",
  authDomain: "micro-affinity-0zp2g.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-duotracker-4f1331a8-0adb-4acf-a1f7-ddb3dc98ef3a",
  storageBucket: "micro-affinity-0zp2g.firebasestorage.app",
  messagingSenderId: "403489024649",
};

export function getFirebaseConfig(): FirebaseConfig {
  // Check local override first
  try {
    const saved = localStorage.getItem(FIREBASE_CONFIG_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.projectId && parsed.apiKey && parsed.appId) {
        return {
          ...parsed,
          isConnected: true,
        };
      }
    }
  } catch (e) {
    console.error('Failed to load Firebase config from localStorage', e);
  }

  // Fallback to provisioned config
  return {
    ...PROVISIONED_FIREBASE_CONFIG,
    isConnected: true,
  };
}

export function saveFirebaseConfig(config: Partial<FirebaseConfig>): void {
  try {
    const current = getFirebaseConfig();
    const updated = {
      ...current,
      ...config,
      isConnected: Boolean(config.projectId && config.apiKey && config.appId),
    };
    localStorage.setItem(FIREBASE_CONFIG_KEY, JSON.stringify(updated));
    cachedApp = null;
    cachedDb = null;
  } catch (e) {
    console.error('Failed to save Firebase config', e);
  }
}

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;

export function getFirebaseApp(): FirebaseApp | null {
  if (cachedApp) return cachedApp;

  const config = getFirebaseConfig();
  if (!config.apiKey || !config.projectId || !config.appId) {
    return null;
  }

  try {
    if (getApps().length > 0) {
      cachedApp = getApp();
    } else {
      cachedApp = initializeApp({
        apiKey: config.apiKey,
        authDomain: config.authDomain || `${config.projectId}.firebaseapp.com`,
        projectId: config.projectId,
        storageBucket: config.storageBucket || `${config.projectId}.appspot.com`,
        messagingSenderId: config.messagingSenderId,
        appId: config.appId,
      });
    }
    return cachedApp;
  } catch (e) {
    console.error('Failed to initialize Firebase App:', e);
    return null;
  }
}

export function getFirebaseDb(): Firestore | null {
  if (cachedDb) return cachedDb;

  const app = getFirebaseApp();
  if (!app) return null;

  try {
    const config = getFirebaseConfig();
    if (config.firestoreDatabaseId && config.firestoreDatabaseId !== '(default)') {
      cachedDb = getFirestore(app, config.firestoreDatabaseId);
    } else {
      cachedDb = getFirestore(app);
    }
    return cachedDb;
  } catch (e) {
    console.error('Failed to initialize Firestore DB:', e);
    return null;
  }
}

// ----------------------------------------------------
// Firestore Sync & Query Operations
// ----------------------------------------------------

/**
 * Syncs weekly goals and progress for a user to Firestore
 */
export async function syncWeekToFirebase(
  weekKey: string,
  weekData: WeeklyData
): Promise<{ success: boolean; error?: string }> {
  const db = getFirebaseDb();
  if (!db) return { success: false, error: 'Firebase Firestore not initialized' };

  try {
    const weekDocRef = doc(db, 'duotracker_weeks', weekKey);
    await setDoc(weekDocRef, {
      id: weekKey,
      week_data: weekData,
      updated_at: new Date().toISOString(),
    }, { merge: true });

    return { success: true };
  } catch (err: any) {
    console.error('Firebase auto-sync week error:', err);
    return { success: false, error: err?.message || 'Firestore write error' };
  }
}

/**
 * Fetches weekly data for a user from Firestore
 */
export async function fetchWeekFromFirebase(weekKey: string): Promise<WeeklyData | null> {
  const db = getFirebaseDb();
  if (!db) return null;

  try {
    const weekDocRef = doc(db, 'duotracker_weeks', weekKey);
    const snap = await getDoc(weekDocRef);
    if (!snap.exists()) return null;

    const data = snap.data();
    return (data?.week_data as WeeklyData) || null;
  } catch (err) {
    console.warn('Firebase fetch week failed:', err);
    return null;
  }
}

/**
 * Saves and syncs the schedule configuration (periods) to Firestore
 */
export async function syncScheduleToFirebase(schedule: WeekScheduleConfig): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  try {
    const scheduleDocRef = doc(db, 'duotracker_weeks', 'schedule_config_global');
    await setDoc(scheduleDocRef, {
      id: 'schedule_config_global',
      week_data: schedule,
      updated_at: new Date().toISOString(),
    }, { merge: true });
  } catch (err) {
    console.error('Firebase sync schedule failed:', err);
  }
}

/**
 * Fetches the global schedule configuration from Firestore
 */
export async function fetchScheduleFromFirebase(): Promise<WeekScheduleConfig | null> {
  const db = getFirebaseDb();
  if (!db) return null;

  try {
    const scheduleDocRef = doc(db, 'duotracker_weeks', 'schedule_config_global');
    const snap = await getDoc(scheduleDocRef);
    if (!snap.exists()) return null;

    const data = snap.data();
    const weekData = data?.week_data as WeekScheduleConfig;
    if (!weekData || !Array.isArray(weekData.periods)) {
      return { periods: [] };
    }
    return weekData;
  } catch (err) {
    console.warn('Firebase fetch schedule failed:', err);
    return null;
  }
}

/**
 * Syncs the past weeks history & Hall of Fame to Firestore
 */
export async function syncPastWeeksToFirebase(pastWeeks: PastWeekRecord[]): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  try {
    const historyDocRef = doc(db, 'duotracker_history', 'past_weeks_global');
    await setDoc(historyDocRef, {
      id: 'past_weeks_global',
      records: pastWeeks,
      updated_at: new Date().toISOString(),
    }, { merge: true });
  } catch (err) {
    console.error('Firebase sync history failed:', err);
  }
}

/**
 * Fetches the past weeks history from Firestore
 */
export async function fetchPastWeeksFromFirebase(): Promise<PastWeekRecord[] | null> {
  const db = getFirebaseDb();
  if (!db) return null;

  try {
    const historyDocRef = doc(db, 'duotracker_history', 'past_weeks_global');
    const snap = await getDoc(historyDocRef);
    if (!snap.exists()) return null;

    const data = snap.data();
    return (data?.records as PastWeekRecord[]) || [];
  } catch (err) {
    console.warn('Firebase fetch past weeks failed:', err);
    return null;
  }
}

/**
 * Syncs a user profile (track, partner, pin) to Firestore
 */
export async function syncProfileToFirebase(profile: UserProfile): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  try {
    const profileId = profile.id || `profile_${profile.name.replace(/\s+/g, '_')}`;
    const profileDocRef = doc(db, 'duotracker_profiles', profileId);
    await setDoc(profileDocRef, {
      id: profileId,
      name: profile.name,
      pin: profile.pin,
      track: profile.track,
      partner_name: profile.partnerName,
      partner_pin: profile.partnerPin,
      partner_track: profile.partnerTrack,
      updated_at: new Date().toISOString(),
    }, { merge: true });
  } catch (err) {
    console.error('Firebase sync profile failed:', err);
  }
}

/**
 * Fetches a user profile from Firestore
 */
export async function fetchProfileFromFirebase(profileIdOrName: string): Promise<UserProfile | null> {
  const db = getFirebaseDb();
  if (!db) return null;

  try {
    const profileId = profileIdOrName.startsWith('user_')
      ? profileIdOrName
      : `profile_${profileIdOrName.replace(/\s+/g, '_')}`;

    const profileDocRef = doc(db, 'duotracker_profiles', profileId);
    const snap = await getDoc(profileDocRef);
    if (!snap.exists()) return null;

    const data = snap.data();
    return {
      id: data.id,
      name: data.name,
      pin: data.pin,
      track: data.track,
      partnerName: data.partner_name,
      partnerPin: data.partner_pin,
      partnerTrack: data.partner_track,
      isLoggedIn: true,
    };
  } catch (err) {
    console.warn('Firebase fetch profile failed:', err);
    return null;
  }
}

/**
 * Syncs backlog sessions data to Firestore
 */
export async function syncBacklogToFirebase(backlogKey: string, backlogData: any): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  try {
    const docRef = doc(db, 'duotracker_backlog', backlogKey);
    await setDoc(docRef, {
      id: backlogKey,
      backlog_data: backlogData,
      updated_at: new Date().toISOString(),
    }, { merge: true });
  } catch (err) {
    console.error(`Firebase sync backlog (${backlogKey}) failed:`, err);
  }
}

/**
 * Fetches backlog sessions data from Firestore
 */
export async function fetchBacklogFromFirebase(backlogKey: string): Promise<any | null> {
  const db = getFirebaseDb();
  if (!db) return null;

  try {
    const docRef = doc(db, 'duotracker_backlog', backlogKey);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;

    const data = snap.data();
    return data?.backlog_data || null;
  } catch (err) {
    console.warn(`Firebase fetch backlog (${backlogKey}) failed:`, err);
    return null;
  }
}

/**
 * Syncs Focus Sessions daily progress & live partner presence to Firestore
 */
export async function syncFocusToFirebase(focusKey: string, focusData: any): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  try {
    const docRef = doc(db, 'duotracker_focus', focusKey);
    await setDoc(docRef, {
      id: focusKey,
      focus_data: focusData,
      updated_at: new Date().toISOString(),
    }, { merge: true });
  } catch (err) {
    console.error(`Firebase sync focus (${focusKey}) failed:`, JSON.stringify({
      error: err instanceof Error ? err.message : String(err),
      operationType: 'write',
      path: `duotracker_focus/${focusKey}`,
    }));
  }
}

/**
 * Atomically reads the latest focus_data from Firestore, applies `mutator`,
 * and writes back inside a transaction so concurrent devices (phone + laptop)
 * never overwrite each other's daily totals or active timer state.
 */
export async function mutateFocusInFirebaseTransaction<T>(
  focusKey: string,
  mutator: (existingFocusData: any | null) => { nextFocusData: any; result: T } | null
): Promise<{ success: boolean; result?: T; error?: string }> {
  const db = getFirebaseDb();
  if (!db) return { success: false, error: 'Firebase Firestore not initialized' };

  try {
    const docRef = doc(db, 'duotracker_focus', focusKey);
    const txResult = await runTransaction(db, async (tx) => {
      const snap = await tx.get(docRef);
      const existing = snap.exists() ? snap.data()?.focus_data ?? null : null;
      const outcome = mutator(existing);
      if (!outcome) {
        return { skipped: true as const };
      }

      tx.set(
        docRef,
        {
          id: focusKey,
          focus_data: outcome.nextFocusData,
          updated_at: new Date().toISOString(),
        },
        { merge: true }
      );

      return { skipped: false as const, result: outcome.result };
    });

    if (txResult.skipped) {
      return { success: true };
    }
    return { success: true, result: txResult.result };
  } catch (err) {
    console.error(
      `Firebase focus transaction (${focusKey}) failed:`,
      JSON.stringify({
        error: err instanceof Error ? err.message : String(err),
        operationType: 'write',
        path: `duotracker_focus/${focusKey}`,
      })
    );
    return {
      success: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Fetches Focus Sessions data from Firestore
 */
export async function fetchFocusFromFirebase(focusKey: string): Promise<any | null> {
  const db = getFirebaseDb();
  if (!db) return null;

  try {
    const docRef = doc(db, 'duotracker_focus', focusKey);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;

    const data = snap.data();
    return data?.focus_data || null;
  } catch (err) {
    console.warn(`Firebase fetch focus (${focusKey}) failed:`, JSON.stringify({
      error: err instanceof Error ? err.message : String(err),
      operationType: 'get',
      path: `duotracker_focus/${focusKey}`,
    }));
    return null;
  }
}

/**
 * Syncs Flexible 7-Day Study Rotation & Daily Tasks to Firestore
 */
export async function syncRotationToFirebase(rotationKey: string, rotationData: any): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;

  try {
    const docRef = doc(db, 'duotracker_rotation', rotationKey);
    await setDoc(docRef, {
      id: rotationKey,
      rotation_data: rotationData,
      updated_at: new Date().toISOString(),
    }, { merge: true });
    return true;
  } catch (err) {
    console.error(`Firebase sync rotation (${rotationKey}) failed:`, JSON.stringify({
      error: err instanceof Error ? err.message : String(err),
      operationType: 'write',
      path: `duotracker_rotation/${rotationKey}`,
    }));
    return false;
  }
}

/**
 * Fetches Flexible 7-Day Study Rotation & Daily Tasks from Firestore
 */
export async function fetchRotationFromFirebase(rotationKey: string): Promise<any | null> {
  const db = getFirebaseDb();
  if (!db) return null;

  try {
    const docRef = doc(db, 'duotracker_rotation', rotationKey);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;

    const data = snap.data();
    return data?.rotation_data || null;
  } catch (err) {
    console.warn(`Firebase fetch rotation (${rotationKey}) failed:`, JSON.stringify({
      error: err instanceof Error ? err.message : String(err),
      operationType: 'get',
      path: `duotracker_rotation/${rotationKey}`,
    }));
    return null;
  }
}

/**
 * Real-time Document Listener via Firestore onSnapshot
 */
export function subscribeToFirebaseDoc(
  collectionName: 'duotracker_weeks' | 'duotracker_history' | 'duotracker_profiles' | 'duotracker_backlog' | 'duotracker_focus' | 'duotracker_rotation',
  docId: string,
  onData: (data: any) => void
): Unsubscribe {
  const db = getFirebaseDb();
  if (!db) return () => {};

  try {
    const docRef = doc(db, collectionName, docId);
    return onSnapshot(
      docRef,
      (snapshot) => {
        if (snapshot.exists()) {
          onData(snapshot.data());
        }
      },
      (error) => {
        console.warn(`Firestore snapshot error for ${collectionName}/${docId}:`, error);
      }
    );
  } catch (e) {
    console.error('Failed to subscribe to Firestore document:', e);
    return () => {};
  }
}

/**
 * Tests the connection to Firebase Firestore by writing and reading a lightweight handshake test document.
 */
export async function testFirebaseConnection(): Promise<{ success: boolean; message: string }> {
  const db = getFirebaseDb();
  if (!db) {
    return { success: false, message: 'تعذر تهيئة اتصال Firebase. تأكد من صحة إعدادات المشروع.' };
  }

  try {
    const testDocRef = doc(db, 'duotracker_system', 'connection_test');
    await setDoc(testDocRef, {
      test: true,
      timestamp: new Date().toISOString(),
      agent: 'DuoTracker Realtime Client',
    });

    const snap = await getDoc(testDocRef);
    if (snap.exists()) {
      return {
        success: true,
        message: '✅ تم الاتصال بنجاح بقاعدة بيانات Firebase Firestore والمزامنة جاهزة!',
      };
    }
    return { success: false, message: '❌ تعذر التحقق من قراءة سجل الاختبار من Firebase.' };
  } catch (err: any) {
    console.error('Firebase test connection error:', err);
    return {
      success: false,
      message: `❌ خطأ أثناء الاتصال بـ Firebase: ${err?.message || 'تعذر الوصول لقاعدة البيانات'}`,
    };
  }
}

// ----------------------------------------------------
// Authoritative Server Clock Offset Calibration
// Eliminates clock skew between phone, laptop, and partner devices
// ----------------------------------------------------

let serverClockOffsetMs = 0;
let lastClockCalibrationLocalMs = 0;
let inflightCalibration: Promise<number> | null = null;

/**
 * Returns authoritative UTC epoch milliseconds adjusted by the measured offset
 * between this device's local clock and Google Cloud Firestore's server clock.
 */
export function getServerNowMs(): number {
  return Date.now() + serverClockOffsetMs;
}

/**
 * Measures (serverTimestamp - localDateNow) via a single server round-trip
 * so running timers count identically across devices even if their system clocks differ.
 */
export async function calibrateServerClockOffset(force: boolean = false): Promise<number> {
  const nowLocal = Date.now();
  if (!force && lastClockCalibrationLocalMs > 0 && nowLocal - lastClockCalibrationLocalMs < 120_000) {
    return serverClockOffsetMs;
  }

  if (inflightCalibration) {
    return inflightCalibration;
  }

  const db = getFirebaseDb();
  if (!db) return serverClockOffsetMs;

  inflightCalibration = (async () => {
    try {
      const clockDocRef = doc(db, 'duotracker_system', 'clock_sync');
      const t0 = Date.now();
      await setDoc(clockDocRef, { ts: serverTimestamp() }, { merge: true });
      const snap = await getDocFromServer(clockDocRef);
      const t1 = Date.now();

      const ts = snap.data()?.ts;
      if (ts && typeof ts.toMillis === 'function' && !snap.metadata.fromCache) {
        const serverMs = ts.toMillis();
        const rtt = Math.max(0, t1 - t0);
        const estimatedLocalAtServerWrite = t0 + rtt / 2;
        serverClockOffsetMs = Math.round(serverMs - estimatedLocalAtServerWrite);
        lastClockCalibrationLocalMs = t1;
      }
    } catch {
      // Keep prior offset gracefully if offline
    } finally {
      inflightCalibration = null;
    }
    return serverClockOffsetMs;
  })();

  return inflightCalibration;
}
