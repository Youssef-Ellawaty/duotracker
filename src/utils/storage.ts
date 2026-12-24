import { PastWeekRecord, RemoteActiveTimerState, UserBacklogData, UserFocusData, UserProfile, UserRotationData, WeeklyData } from '../types';
import { getSubjectsForTrack } from '../data/tracks';
import { normalizeRotationData } from '../data/rotationDefaults';
import { calculateWeeklyScore } from './scoreCalculator';
import {
  DEFAULT_DAILY_GOAL_MINUTES,
  FocusSessionSettleMeta,
  applyDailyGoalChange,
  applyFocusProgress,
  getLocalDateKey,
  normalizeFocusDataForToday,
} from './focusHelpers';
import {
  syncPastWeeksToFirebase,
  syncProfileToFirebase,
  syncWeekToFirebase,
  syncBacklogToFirebase,
  syncFocusToFirebase,
  syncRotationToFirebase,
  mutateFocusInFirebaseTransaction,
  getServerNowMs,
  fetchPastWeeksFromFirebase,
  fetchWeekFromFirebase,
  fetchProfileFromFirebase,
  fetchBacklogFromFirebase,
  fetchFocusFromFirebase,
  fetchRotationFromFirebase,
} from './firebaseClient';

// حسابان فقط مسموح بهما في التطبيق بالكامل
export const PRESET_USERS = {
  EMY: {
    id: 'user_emy',
    name: 'Emy Ahmed',
    pin: '132026',
    track: 'SCI_BIO' as const,
    partnerName: 'Youssef Ellawaty',
    partnerPin: '132026',
    partnerTrack: 'SCI_MATH' as const,
    isLoggedIn: true,
  },
  YOUSSEF: {
    id: 'user_youssef',
    name: 'Youssef Ellawaty',
    pin: '132026',
    track: 'SCI_MATH' as const,
    partnerName: 'Emy Ahmed',
    partnerPin: '132026',
    partnerTrack: 'SCI_BIO' as const,
    isLoggedIn: true,
  },
};

export function getTrackForName(name?: string, fallbackTrack?: 'SCI_MATH' | 'SCI_BIO'): 'SCI_MATH' | 'SCI_BIO' {
  if (!name) return fallbackTrack || 'SCI_MATH';
  const lower = name.toLowerCase();
  if (lower.includes('emy') || lower.includes('إيمي') || lower.includes('ahmed') || lower.includes('bio')) {
    return 'SCI_BIO';
  }
  if (lower.includes('youssef') || lower.includes('يوسف') || lower.includes('ellawaty') || lower.includes('math')) {
    return 'SCI_MATH';
  }
  return fallbackTrack || 'SCI_MATH';
}

export function weekKeyFor(name: string): string {
  return `week_${name.replace(/\s+/g, '_')}`;
}

export function backlogKeyFor(name: string): string {
  return `backlog_${name.replace(/\s+/g, '_')}`;
}

export function createInitialBacklogData(
  userName: string,
  track: 'SCI_MATH' | 'SCI_BIO'
): UserBacklogData {
  const subjects = getSubjectsForTrack(track);
  return {
    userId: userName.toLowerCase().includes('emy') ? 'user_emy' : 'user_youssef',
    userName,
    track,
    lastUpdated: new Date().toISOString(),
    items: subjects.map((sub) => ({
      subjectId: sub.id,
      subjectNameAr: sub.nameAr,
      subjectNameEn: sub.nameEn,
      pendingCount: 0,
      clearedCount: 0,
      notes: '',
      iconName: sub.iconName,
      color: sub.color,
    })),
  };
}

export function syncBacklogWithTrack(
  backlog: UserBacklogData,
  track: 'SCI_MATH' | 'SCI_BIO'
): UserBacklogData {
  const allowedSubjects = getSubjectsForTrack(track);
  const existingMap = new Map((backlog.items || []).map((i) => [i.subjectId, i]));

  const updatedItems = allowedSubjects.map((sub) => {
    const existing = existingMap.get(sub.id);
    if (existing) {
      return {
        ...existing,
        subjectNameAr: sub.nameAr,
        subjectNameEn: sub.nameEn,
        iconName: sub.iconName,
        color: sub.color,
        pendingCount: Math.max(0, existing.pendingCount || 0),
        clearedCount: Math.max(0, existing.clearedCount || 0),
        notes: existing.notes || '',
      };
    }
    return {
      subjectId: sub.id,
      subjectNameAr: sub.nameAr,
      subjectNameEn: sub.nameEn,
      pendingCount: 0,
      clearedCount: 0,
      notes: '',
      iconName: sub.iconName,
      color: sub.color,
    };
  });

  return {
    ...backlog,
    track,
    lastUpdated: new Date().toISOString(),
    items: updatedItems,
  };
}

export function syncWeeklyDataWithTrack(
  weeklyData: WeeklyData,
  track: 'SCI_MATH' | 'SCI_BIO'
): WeeklyData {
  const allowedSubjects = getSubjectsForTrack(track);
  const existingGoalMap = new Map(
    weeklyData.subjectGoals.map((g) => [g.subjectId, g])
  );

  const updatedSubjectGoals = allowedSubjects.map((sub) => {
    const existing = existingGoalMap.get(sub.id);
    if (existing) {
      return {
        ...existing,
        subjectNameAr: sub.nameAr,
        subjectNameEn: sub.nameEn,
        iconName: sub.iconName,
        color: sub.color,
      };
    }
    return {
      subjectId: sub.id,
      subjectNameAr: sub.nameAr,
      subjectNameEn: sub.nameEn,
      targetSessions: 0,
      completedSessions: 0,
      iconName: sub.iconName,
      color: sub.color,
    };
  });

  const metrics = calculateWeeklyScore(updatedSubjectGoals);

  return {
    ...weeklyData,
    subjectGoals: updatedSubjectGoals,
    totalTarget: metrics.totalTarget,
    totalCompleted: metrics.totalCompleted,
    completionRate: metrics.completionRate,
    bonusPoints: metrics.bonusPoints,
    finalScore: metrics.finalScore,
  };
}

export function createInitialWeeklyData(
  weekTitle: string,
  weekNumber: number,
  track: 'SCI_MATH' | 'SCI_BIO',
  customTargetDefault: number = 0
): WeeklyData {
  const subjects = getSubjectsForTrack(track);
  const subjectGoals = subjects.map((sub) => ({
    subjectId: sub.id,
    subjectNameAr: sub.nameAr,
    subjectNameEn: sub.nameEn,
    targetSessions: customTargetDefault,
    completedSessions: 0,
    iconName: sub.iconName,
    color: sub.color,
  }));

  const metrics = calculateWeeklyScore(subjectGoals);

  return {
    weekId: `week-${weekNumber}-${Date.now()}`,
    weekNumber,
    weekTitle: weekTitle || `Week ${weekNumber}`,
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    status: 'ACTIVE',
    subjectGoals,
    notes: '',
    lastUpdated: new Date().toISOString(),
    totalTarget: metrics.totalTarget,
    totalCompleted: metrics.totalCompleted,
    completionRate: metrics.completionRate,
    bonusPoints: metrics.bonusPoints,
    finalScore: metrics.finalScore,
  };
}

export const SEED_PAST_WEEKS: PastWeekRecord[] = [];

/* ============ كل التخزين التالي يذهب مباشرة إلى Firebase Firestore — لا يوجد أي تخزين محلي ============ */

export async function fetchRemoteProfile(profileIdOrName: string): Promise<UserProfile | null> {
  return fetchProfileFromFirebase(profileIdOrName);
}

export async function persistProfile(profile: UserProfile): Promise<void> {
  await syncProfileToFirebase(profile);
}

export async function fetchRemoteWeek(weekKey: string): Promise<WeeklyData | null> {
  return fetchWeekFromFirebase(weekKey);
}

export async function persistWeek(weekKey: string, data: WeeklyData): Promise<WeeklyData> {
  const metrics = calculateWeeklyScore(data.subjectGoals);
  const updated: WeeklyData = {
    ...data,
    totalTarget: metrics.totalTarget,
    totalCompleted: metrics.totalCompleted,
    completionRate: metrics.completionRate,
    bonusPoints: metrics.bonusPoints,
    finalScore: metrics.finalScore,
    lastUpdated: new Date().toISOString(),
  };
  await syncWeekToFirebase(weekKey, updated);
  return updated;
}

export async function fetchRemotePastWeeks(): Promise<PastWeekRecord[] | null> {
  return fetchPastWeeksFromFirebase();
}

export async function persistPastWeeks(pastWeeks: PastWeekRecord[]): Promise<void> {
  await syncPastWeeksToFirebase(pastWeeks);
}

export async function fetchRemoteBacklog(name: string): Promise<UserBacklogData | null> {
  const key = backlogKeyFor(name);
  return fetchBacklogFromFirebase(key);
}

export async function persistBacklog(name: string, data: UserBacklogData): Promise<UserBacklogData> {
  const key = backlogKeyFor(name);
  const updated: UserBacklogData = {
    ...data,
    lastUpdated: new Date().toISOString(),
  };
  await syncBacklogToFirebase(key, updated);
  return updated;
}

export function focusKeyFor(name: string): string {
  return `focus_${name.replace(/\s+/g, '_')}`;
}

export function createInitialFocusData(userName: string): UserFocusData {
  const todayKey = getLocalDateKey();
  return {
    userId: userName.toLowerCase().includes('emy') ? 'user_emy' : 'user_youssef',
    userName,
    todayDate: todayKey,
    totalMinutesToday: 0,
    dailyGoalMinutes: DEFAULT_DAILY_GOAL_MINUTES,
    completedSessionsCount: 0,
    currentStreak: 0,
    isFocusing: false,
    isOvertime: false,
    sessionStartTime: null,
    sessionTargetMinutes: null,
    days: {
      [todayKey]: {
        date: todayKey,
        totalMinutesToday: 0,
        dailyGoalMinutes: DEFAULT_DAILY_GOAL_MINUTES,
        completedSessionsCount: 0,
      },
    },
    lastUpdated: new Date().toISOString(),
  };
}

export async function fetchRemoteFocus(name: string): Promise<UserFocusData | null> {
  const key = focusKeyFor(name);
  const remote = await fetchFocusFromFirebase(key);
  if (!remote) return null;
  return normalizeFocusDataForToday(remote as UserFocusData);
}

export async function persistFocus(name: string, data: UserFocusData): Promise<UserFocusData> {
  const key = focusKeyFor(name);
  const normalized = normalizeFocusDataForToday(data);
  const updated: UserFocusData = {
    ...normalized,
    lastUpdated: new Date().toISOString(),
  };
  await syncFocusToFirebase(key, updated);
  return updated;
}

/**
 * Syncs only the active timer state & partner presence inside a Firestore transaction,
 * preserving authoritative server daily totals and rejecting older stale transitions.
 */
export async function syncRemoteTimerState(
  name: string,
  timerState: RemoteActiveTimerState
): Promise<UserFocusData | null> {
  const key = focusKeyFor(name);
  const res = await mutateFocusInFirebaseTransaction<UserFocusData>(key, (existing) => {
    const base = normalizeFocusDataForToday(
      (existing as UserFocusData | null) || createInitialFocusData(name)
    );

    // Never resurrect a session that was already saved/completed on another device
    if (
      timerState.sessionId &&
      base.lastSettledSessionId === timerState.sessionId &&
      timerState.status !== 'IDLE'
    ) {
      return null;
    }

    // Prevent stale automatic Overtime ping from overwriting a different active session or IDLE state
    if (
      timerState.status === 'OVERTIME' &&
      base.activeTimer &&
      base.activeTimer.status === 'IDLE' &&
      base.activeTimer.updatedAt > timerState.updatedAt - 10_000
    ) {
      return null;
    }

    const nextRevision = (base.activeTimer?.revision || 0) + 1;
    const isRunning = timerState.status === 'RUNNING' || timerState.status === 'OVERTIME';
    const isOvertime =
      timerState.status === 'OVERTIME' ||
      (timerState.status === 'PAUSED' && timerState.accumulatedMs >= timerState.targetDurationMs);
    const targetMinutes = Math.max(1, Math.round(timerState.targetDurationMs / 60_000));

    // For partner live presence elapsed badge, compute effective uninterrupted start time
    const effectivePresenceStart = isRunning
      ? (timerState.startedAt ?? getServerNowMs()) - timerState.accumulatedMs
      : null;

    const nextFocusData: UserFocusData = {
      ...base,
      isFocusing: isRunning,
      isOvertime,
      sessionStartTime: effectivePresenceStart,
      sessionTargetMinutes: timerState.status === 'IDLE' ? null : targetMinutes,
      activeTimer: {
        ...timerState,
        revision: nextRevision,
      },
      lastUpdated: new Date().toISOString(),
    };

    return { nextFocusData, result: nextFocusData };
  });

  return res.result ?? null;
}

/**
 * Atomically credits focus progress & increments sessions inside a Firestore transaction
 * with sessionId idempotency so two synced devices can never double-save the same session
 * or overwrite each other's daily totals.
 */
export async function saveFocusProgressAtomic(
  name: string,
  addedMinutes: number,
  incrementCompletedSessions: boolean,
  sessionMeta?: FocusSessionSettleMeta
): Promise<{ focusData: UserFocusData | null; alreadySettled: boolean }> {
  const key = focusKeyFor(name);
  let alreadySettled = false;

  const res = await mutateFocusInFirebaseTransaction<UserFocusData>(key, (existing) => {
    const base = normalizeFocusDataForToday(
      (existing as UserFocusData | null) || createInitialFocusData(name)
    );

    if (sessionMeta?.sessionId && base.lastSettledSessionId === sessionMeta.sessionId) {
      alreadySettled = true;
      return null;
    }

    const nextFocusData = applyFocusProgress(
      base,
      addedMinutes,
      incrementCompletedSessions,
      new Date(getServerNowMs()),
      sessionMeta
    );

    return { nextFocusData, result: nextFocusData };
  });

  return {
    focusData: res.result ?? null,
    alreadySettled,
  };
}

/**
 * Atomically updates daily focus goal minutes inside a Firestore transaction.
 */
export async function updateDailyFocusGoalAtomic(
  name: string,
  newGoalMinutes: number
): Promise<UserFocusData | null> {
  const key = focusKeyFor(name);
  const res = await mutateFocusInFirebaseTransaction<UserFocusData>(key, (existing) => {
    const base = normalizeFocusDataForToday(
      (existing as UserFocusData | null) || createInitialFocusData(name)
    );
    const nextFocusData = applyDailyGoalChange(base, newGoalMinutes);
    return { nextFocusData, result: nextFocusData };
  });

  return res.result ?? null;
}

// ---------- Flexible 7-Day Study Rotation & Daily Tasks ----------

export const rotationKeyFor = (name: string) => `rotation_${name.replace(/\s+/g, '_')}`;

const rotationLocalStorageKey = (key: string) => `duotracker_rotation_v1_${key}`;

export function readLocalRotationFallback(name: string): UserRotationData | null {
  try {
    const raw = localStorage.getItem(rotationLocalStorageKey(rotationKeyFor(name)));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserRotationData;
    return normalizeRotationData(parsed, name);
  } catch {
    return null;
  }
}

export function writeLocalRotationFallback(name: string, data: UserRotationData): void {
  try {
    localStorage.setItem(rotationLocalStorageKey(rotationKeyFor(name)), JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export async function fetchRemoteRotation(name: string): Promise<UserRotationData | null> {
  const key = rotationKeyFor(name);
  const remote = await fetchRotationFromFirebase(key);
  if (remote) {
    const normalized = normalizeRotationData(remote as UserRotationData, name);
    writeLocalRotationFallback(name, normalized);
    return normalized;
  }
  return readLocalRotationFallback(name);
}

export async function persistRotation(name: string, data: UserRotationData): Promise<UserRotationData> {
  const key = rotationKeyFor(name);
  const updated: UserRotationData = {
    ...data,
    completionHistory: (data.completionHistory || []).slice(0, 30),
    lastUpdated: new Date().toISOString(),
  };
  writeLocalRotationFallback(name, updated);
  await syncRotationToFirebase(key, updated);
  return updated;
}

