import { FocusDailyRecord, UserFocusData } from '../types';

export const DEFAULT_SESSION_MINUTES = 60;
export const DEFAULT_DAILY_GOAL_MINUTES = 360; // 6 hours
export const DAILY_RESET_HOUR = 5; // 5:00 AM local daily reset
export const SESSION_PRESET_MINUTES = [25, 45, 60, 90] as const;
export const DAILY_GOAL_PRESET_MINUTES = [180, 240, 300, 360, 480] as const;

/**
 * Returns local study-day date formatted as YYYY-MM-DD with a 5:00 AM reset cutoff.
 * Between 00:00 and 04:59:59 local time, sessions still count toward the previous calendar day.
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const shifted = new Date(date.getTime() - DAILY_RESET_HOUR * 60 * 60 * 1000);
  const year = shifted.getFullYear();
  const month = String(shifted.getMonth() + 1).padStart(2, '0');
  const day = String(shifted.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns the local study-day date key shifted by `offsetDays` (e.g., -1 for yesterday),
 * honoring the 5:00 AM daily reset boundary.
 */
export function getOffsetDateKey(offsetDays: number, baseDate: Date = new Date()): string {
  const shifted = new Date(baseDate.getTime() - DAILY_RESET_HOUR * 60 * 60 * 1000);
  const target = new Date(shifted.getFullYear(), shifted.getMonth(), shifted.getDate() + offsetDays);
  const year = target.getFullYear();
  const month = String(target.getMonth() + 1).padStart(2, '0');
  const day = String(target.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats minutes as compact human-readable duration, e.g. "2h 30m", "45m", "4h".
 */
export function formatMinutesHuman(totalMinutes: number): string {
  const safeMins = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safeMins / 60);
  const mins = safeMins % 60;

  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

/**
 * Formats milliseconds into crisp MM:SS or +MM:SS for timer displays.
 * Examples: 3600000ms -> "60:00", 5400000ms -> "90:00", overtime 330000ms -> "+05:30"
 */
export function formatTimerClock(ms: number, isOvertime: boolean): string {
  const safeMs = Math.max(0, ms);
  // For countdown, ceil so 59.9s shows 01:00 and hits 00:00 cleanly at 0ms.
  // For overtime, floor so 0.1s after 00:00 starts at +00:00 -> +00:01 after 1s.
  const totalSeconds = isOvertime
    ? Math.floor(safeMs / 1000)
    : Math.ceil(safeMs / 1000);

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return isOvertime ? `+${mm}:${ss}` : `${mm}:${ss}`;
}

/**
 * Formats live elapsed time for partner presence (e.g. "24m" or "1h 12m").
 */
export function formatLiveSessionDuration(startTimeMs: number | null, nowMs: number = Date.now()): string {
  if (!startTimeMs) return '0m';
  const elapsedSec = Math.max(0, Math.floor((nowMs - startTimeMs) / 1000));
  const mins = Math.floor(elapsedSec / 60);
  if (mins < 1) return `${elapsedSec}s`;
  return formatMinutesHuman(mins);
}

/**
 * Computes consecutive days where `totalMinutesToday >= dailyGoalMinutes`.
 * If today has not reached the goal yet, preserves the streak ending yesterday
 * so the user's streak does not vanish at 00:01 AM before studying today.
 */
export function computeCurrentStreak(
  days: Record<string, FocusDailyRecord>,
  fallbackGoalMinutes: number,
  todayDate: Date = new Date()
): number {
  const todayKey = getLocalDateKey(todayDate);
  const todayRecord = days[todayKey];
  const todayGoal = todayRecord?.dailyGoalMinutes || fallbackGoalMinutes || DEFAULT_DAILY_GOAL_MINUTES;
  const metToday = Boolean(todayRecord && todayRecord.totalMinutesToday >= todayGoal);

  let streak = 0;
  // Start checking from today if met, otherwise start from yesterday
  let offset = metToday ? 0 : -1;

  for (let i = 0; i < 365; i++) {
    const key = getOffsetDateKey(offset, todayDate);
    const rec = days[key];
    const goal = rec?.dailyGoalMinutes || fallbackGoalMinutes || DEFAULT_DAILY_GOAL_MINUTES;

    if (rec && rec.totalMinutesToday >= goal && goal > 0) {
      streak += 1;
      offset -= 1;
    } else {
      break;
    }
  }

  return streak;
}

/**
 * Normalizes a UserFocusData object against the current local calendar date.
 * Handles midnight date rollover cleanly without mutating historical days.
 */
export function normalizeFocusDataForToday(
  data: UserFocusData,
  now: Date = new Date()
): UserFocusData {
  const todayKey = getLocalDateKey(now);
  const days: Record<string, FocusDailyRecord> = { ...(data.days || {}) };
  const goal = Math.max(15, data.dailyGoalMinutes || DEFAULT_DAILY_GOAL_MINUTES);

  // Backfill if legacy/flat record had todayDate not yet stored in days map
  if (data.todayDate && !days[data.todayDate]) {
    days[data.todayDate] = {
      date: data.todayDate,
      totalMinutesToday: Math.max(0, data.totalMinutesToday || 0),
      dailyGoalMinutes: goal,
      completedSessionsCount: Math.max(0, data.completedSessionsCount || 0),
    };
  }

  const todayRecord: FocusDailyRecord = days[todayKey] || {
    date: todayKey,
    totalMinutesToday: 0,
    dailyGoalMinutes: goal,
    completedSessionsCount: 0,
  };

  days[todayKey] = {
    ...todayRecord,
    date: todayKey,
    dailyGoalMinutes: goal,
  };

  const currentStreak = computeCurrentStreak(days, goal, now);

  // Guard against stale presence if a tab crashed > 12 hours ago
  const isStalePresence =
    data.isFocusing &&
    data.sessionStartTime !== null &&
    now.getTime() - data.sessionStartTime > 12 * 60 * 60 * 1000;

  return {
    ...data,
    todayDate: todayKey,
    dailyGoalMinutes: goal,
    totalMinutesToday: todayRecord.totalMinutesToday,
    completedSessionsCount: todayRecord.completedSessionsCount,
    currentStreak,
    isFocusing: isStalePresence ? false : Boolean(data.isFocusing),
    isOvertime: isStalePresence ? false : Boolean(data.isOvertime),
    sessionStartTime: isStalePresence ? null : data.sessionStartTime ?? null,
    activeTimer: isStalePresence ? null : data.activeTimer ?? null,
    lastSettledSessionId: data.lastSettledSessionId ?? null,
    days,
  };
}

/**
 * Returns yesterday's total focused minutes for comparison.
 */
export function getYesterdayFocusMinutes(data: UserFocusData | null, now: Date = new Date()): number {
  if (!data?.days) return 0;
  const yesterdayKey = getOffsetDateKey(-1, now);
  return Math.max(0, data.days[yesterdayKey]?.totalMinutesToday || 0);
}

export interface FocusSessionSettleMeta {
  sessionId?: string | null;
  targetDurationMs?: number;
  deviceId?: string;
}

/**
 * Applies added focus minutes and optional full session completion to UserFocusData,
 * resetting activeTimer to IDLE so all connected devices stay synchronized.
 */
export function applyFocusProgress(
  current: UserFocusData,
  addedMinutes: number,
  incrementCompletedSessions: boolean,
  now: Date = new Date(),
  sessionMeta?: FocusSessionSettleMeta
): UserFocusData {
  const normalized = normalizeFocusDataForToday(current, now);
  const todayKey = getLocalDateKey(now);
  const safeAdded = Math.max(0, Math.round(addedMinutes));

  const existingToday = normalized.days[todayKey] || {
    date: todayKey,
    totalMinutesToday: 0,
    dailyGoalMinutes: normalized.dailyGoalMinutes,
    completedSessionsCount: 0,
  };

  const updatedToday: FocusDailyRecord = {
    ...existingToday,
    totalMinutesToday: existingToday.totalMinutesToday + safeAdded,
    completedSessionsCount:
      existingToday.completedSessionsCount + (incrementCompletedSessions ? 1 : 0),
    dailyGoalMinutes: normalized.dailyGoalMinutes,
  };

  const updatedDays = {
    ...normalized.days,
    [todayKey]: updatedToday,
  };

  const currentStreak = computeCurrentStreak(updatedDays, normalized.dailyGoalMinutes, now);
  const nowMs = now.getTime();
  const resolvedTargetMs =
    sessionMeta?.targetDurationMs ||
    normalized.activeTimer?.targetDurationMs ||
    DEFAULT_SESSION_MINUTES * 60_000;

  return {
    ...normalized,
    todayDate: todayKey,
    totalMinutesToday: updatedToday.totalMinutesToday,
    completedSessionsCount: updatedToday.completedSessionsCount,
    currentStreak,
    isFocusing: false,
    isOvertime: false,
    sessionStartTime: null,
    sessionTargetMinutes: null,
    lastSettledSessionId: sessionMeta?.sessionId ?? normalized.lastSettledSessionId ?? null,
    activeTimer: {
      sessionId: null,
      revision: (normalized.activeTimer?.revision || 0) + 1,
      status: 'IDLE',
      targetDurationMs: resolvedTargetMs,
      startedAt: null,
      accumulatedMs: 0,
      overtimeNotified: false,
      sessionStartTime: null,
      sessionDate: todayKey,
      updatedAt: nowMs,
      deviceId: sessionMeta?.deviceId || normalized.activeTimer?.deviceId || 'server',
    },
    days: updatedDays,
    lastUpdated: now.toISOString(),
  };
}

/**
 * Updates the user's daily goal minutes and immediately recalculates streak.
 */
export function applyDailyGoalChange(
  current: UserFocusData,
  newGoalMinutes: number,
  now: Date = new Date()
): UserFocusData {
  const safeGoal = Math.min(720, Math.max(15, Math.round(newGoalMinutes)));
  const normalized = normalizeFocusDataForToday(current, now);
  const todayKey = getLocalDateKey(now);

  const updatedDays = {
    ...normalized.days,
    [todayKey]: {
      ...(normalized.days[todayKey] || {
        date: todayKey,
        totalMinutesToday: normalized.totalMinutesToday,
        completedSessionsCount: normalized.completedSessionsCount,
      }),
      dailyGoalMinutes: safeGoal,
    },
  };

  const currentStreak = computeCurrentStreak(updatedDays, safeGoal, now);

  return {
    ...normalized,
    dailyGoalMinutes: safeGoal,
    currentStreak,
    days: updatedDays,
    lastUpdated: now.toISOString(),
  };
}

/**
 * Plays a gentle, pleasant Web Audio harmonic chime when the target countdown reaches 00:00.
 * Fails silently if AudioContext is unavailable or blocked.
 */
export function playCompletionChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Gentle ascending fifth + octave bell triad (C5 -> G5 -> C6)
    const notes = [
      { freq: 523.25, start: 0, duration: 0.75, peak: 0.12 },
      { freq: 783.99, start: 0.14, duration: 0.85, peak: 0.1 },
      { freq: 1046.5, start: 0.28, duration: 1.1, peak: 0.08 },
    ];

    notes.forEach(({ freq, start, duration, peak }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + start);

      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(peak, now + start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + start);
      osc.stop(now + start + duration + 0.05);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1800);
  } catch {
    // Ignore audio context restrictions gracefully
  }
}
