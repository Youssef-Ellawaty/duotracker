import { useState, useEffect, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { FocusTimerPersistedState, FocusTimerStatus } from '../types';
import {
  DEFAULT_SESSION_MINUTES,
  formatTimerClock,
  getLocalDateKey,
  playCompletionChime,
} from '../utils/focusHelpers';

export interface FocusTimerFeedback {
  id: number;
  type: 'success' | 'info' | 'warning';
  message: string;
}

interface UseFocusTimerOptions {
  userId: string | null;
  onSaveProgress: (addedMinutes: number, incrementCompletedSessions: boolean) => Promise<void> | void;
  onPresenceChange: (
    isFocusing: boolean,
    sessionStartTime: number | null,
    targetMinutes: number | null,
    isOvertime?: boolean
  ) => Promise<void> | void;
}

export interface UseFocusTimerReturn {
  status: FocusTimerStatus;
  targetMinutes: number;
  elapsedMs: number;
  remainingMs: number;
  overtimeMs: number;
  isOvertime: boolean;
  isActive: boolean; // true when RUNNING, OVERTIME, or PAUSED with elapsed time
  isRunning: boolean; // true when actively ticking (RUNNING or OVERTIME)
  displayTime: string;
  progressRatio: number; // 0 to 1
  elapsedMinutes: number;
  todayDateKey: string;
  feedback: FocusTimerFeedback | null;
  setTargetMinutes: (minutes: number) => void;
  start: () => void;
  togglePauseResume: () => void;
  saveAndReset: () => Promise<void>;
  completeSession: () => Promise<void>;
  discardSession: () => void;
  clearFeedback: () => void;
}

const STORAGE_KEY_PREFIX = 'duotracker_focus_timer_v1_';

function storageKeyForUser(userId: string): string {
  return `${STORAGE_KEY_PREFIX}${userId}`;
}

function readPersistedState(userId: string): FocusTimerPersistedState | null {
  try {
    const raw = localStorage.getItem(storageKeyForUser(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FocusTimerPersistedState;
    if (!parsed || parsed.userId !== userId || !parsed.targetDurationMs) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writePersistedState(state: FocusTimerPersistedState): void {
  try {
    localStorage.setItem(storageKeyForUser(state.userId), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function clearPersistedState(userId: string): void {
  try {
    localStorage.removeItem(storageKeyForUser(userId));
  } catch {
    // Ignore
  }
}

export function useFocusTimer({
  userId,
  onSaveProgress,
  onPresenceChange,
}: UseFocusTimerOptions): UseFocusTimerReturn {
  const [targetMinutes, setTargetMinutesState] = useState<number>(DEFAULT_SESSION_MINUTES);
  const [status, setStatus] = useState<FocusTimerStatus>('IDLE');
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [todayDateKey, setTodayDateKey] = useState<string>(() => getLocalDateKey());
  const [feedback, setFeedback] = useState<FocusTimerFeedback | null>(null);

  // Authoritative timestamp refs for drift-free background timing
  const statusRef = useRef<FocusTimerStatus>('IDLE');
  const targetDurationMsRef = useRef<number>(DEFAULT_SESSION_MINUTES * 60_000);
  const startedAtRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef<number>(0);
  const overtimeNotifiedRef = useRef<boolean>(false);
  const sessionStartTimeRef = useRef<number | null>(null);
  const sessionDateRef = useRef<string>(getLocalDateKey());
  const feedbackTimerRef = useRef<number | null>(null);

  // Keep latest callbacks without resetting intervals
  const onSaveProgressRef = useRef(onSaveProgress);
  const onPresenceChangeRef = useRef(onPresenceChange);
  useEffect(() => {
    onSaveProgressRef.current = onSaveProgress;
  }, [onSaveProgress]);
  useEffect(() => {
    onPresenceChangeRef.current = onPresenceChange;
  }, [onPresenceChange]);

  const showFeedback = useCallback((type: FocusTimerFeedback['type'], message: string) => {
    if (feedbackTimerRef.current) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    setFeedback({ id: Date.now(), type, message });
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
    }, 4500);
  }, []);

  const clearFeedback = useCallback(() => {
    if (feedbackTimerRef.current) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    setFeedback(null);
  }, []);

  const persistCurrent = useCallback(
    (overrideUserId?: string | null) => {
      const uid = overrideUserId ?? userId;
      if (!uid) return;
      if (statusRef.current === 'IDLE') {
        clearPersistedState(uid);
        return;
      }
      writePersistedState({
        userId: uid,
        status: statusRef.current,
        targetDurationMs: targetDurationMsRef.current,
        startedAt: startedAtRef.current,
        accumulatedMs: accumulatedMsRef.current,
        overtimeNotified: overtimeNotifiedRef.current,
        sessionStartTime: sessionStartTimeRef.current,
        sessionDate: sessionDateRef.current,
      });
    },
    [userId]
  );

  const computeNowElapsedMs = useCallback((now: number = Date.now()): number => {
    if (
      (statusRef.current === 'RUNNING' || statusRef.current === 'OVERTIME') &&
      startedAtRef.current !== null
    ) {
      return Math.max(0, accumulatedMsRef.current + (now - startedAtRef.current));
    }
    return Math.max(0, accumulatedMsRef.current);
  }, []);

  // Recover active session from localStorage on mount / user switch
  useEffect(() => {
    if (!userId) {
      statusRef.current = 'IDLE';
      startedAtRef.current = null;
      accumulatedMsRef.current = 0;
      overtimeNotifiedRef.current = false;
      sessionStartTimeRef.current = null;
      setStatus('IDLE');
      setElapsedMs(0);
      return;
    }

    const saved = readPersistedState(userId);
    if (!saved) {
      statusRef.current = 'IDLE';
      startedAtRef.current = null;
      accumulatedMsRef.current = 0;
      overtimeNotifiedRef.current = false;
      sessionStartTimeRef.current = null;
      setStatus('IDLE');
      setElapsedMs(0);
      return;
    }

    const mins = Math.max(1, Math.round(saved.targetDurationMs / 60_000));
    targetDurationMsRef.current = saved.targetDurationMs;
    setTargetMinutesState(mins);
    accumulatedMsRef.current = saved.accumulatedMs;
    startedAtRef.current = saved.startedAt;
    overtimeNotifiedRef.current = saved.overtimeNotified;
    sessionStartTimeRef.current = saved.sessionStartTime;
    sessionDateRef.current = saved.sessionDate || getLocalDateKey();

    let restoredStatus = saved.status;
    const now = Date.now();
    const computedElapsed =
      (restoredStatus === 'RUNNING' || restoredStatus === 'OVERTIME') && saved.startedAt !== null
        ? Math.max(0, saved.accumulatedMs + (now - saved.startedAt))
        : Math.max(0, saved.accumulatedMs);

    if (restoredStatus === 'RUNNING' && computedElapsed >= saved.targetDurationMs) {
      restoredStatus = 'OVERTIME';
      overtimeNotifiedRef.current = true;
    }

    statusRef.current = restoredStatus;
    setStatus(restoredStatus);
    setElapsedMs(computedElapsed);

    // Re-sync live partner presence after page refresh
    if (restoredStatus === 'RUNNING' || restoredStatus === 'OVERTIME') {
      onPresenceChangeRef.current(
        true,
        saved.sessionStartTime || now,
        mins,
        restoredStatus === 'OVERTIME'
      );
    }
  }, [userId]);

  // High-precision timestamp tick loop (immune to background tab throttling)
  useEffect(() => {
    const tick = () => {
      // Check midnight calendar rollover
      const currentKey = getLocalDateKey();
      setTodayDateKey((prev) => (prev !== currentKey ? currentKey : prev));

      if (statusRef.current !== 'RUNNING' && statusRef.current !== 'OVERTIME') {
        return;
      }

      const now = Date.now();
      const currentElapsed = computeNowElapsedMs(now);
      setElapsedMs(currentElapsed);

      // Seamless transition into Overtime (+MM:SS) when countdown hits 00:00
      if (statusRef.current === 'RUNNING' && currentElapsed >= targetDurationMsRef.current) {
        statusRef.current = 'OVERTIME';
        setStatus('OVERTIME');

        if (!overtimeNotifiedRef.current) {
          overtimeNotifiedRef.current = true;
          playCompletionChime();
          showFeedback('info', 'Target reached! Overtime (+MM:SS) is now running until you complete.');
        }

        persistCurrent();
        onPresenceChangeRef.current(
          true,
          sessionStartTimeRef.current || now,
          Math.round(targetDurationMsRef.current / 60_000),
          true
        );
      }
    };

    const intervalId = window.setInterval(tick, 250);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', tick);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', tick);
    };
  }, [computeNowElapsedMs, persistCurrent, showFeedback]);

  const setTargetMinutes = useCallback(
    (minutes: number) => {
      const clamped = Math.min(240, Math.max(1, Math.round(minutes)));
      setTargetMinutesState(clamped);
      targetDurationMsRef.current = clamped * 60_000;

      // If idle, ensure clean reset display
      if (statusRef.current === 'IDLE') {
        accumulatedMsRef.current = 0;
        setElapsedMs(0);
      } else {
        // Re-evaluate overtime if user adjusted target mid-session
        const currentElapsed = computeNowElapsedMs();
        if (statusRef.current === 'RUNNING' && currentElapsed >= targetDurationMsRef.current) {
          statusRef.current = 'OVERTIME';
          setStatus('OVERTIME');
        } else if (statusRef.current === 'OVERTIME' && currentElapsed < targetDurationMsRef.current) {
          statusRef.current = 'RUNNING';
          setStatus('RUNNING');
          overtimeNotifiedRef.current = false;
        }
        persistCurrent();
      }
    },
    [computeNowElapsedMs, persistCurrent]
  );

  const start = useCallback(() => {
    const now = Date.now();
    statusRef.current = 'RUNNING';
    startedAtRef.current = now;
    accumulatedMsRef.current = 0;
    overtimeNotifiedRef.current = false;
    sessionStartTimeRef.current = now;
    sessionDateRef.current = getLocalDateKey();

    setStatus('RUNNING');
    setElapsedMs(0);
    clearFeedback();
    persistCurrent();

    const mins = Math.round(targetDurationMsRef.current / 60_000);
    onPresenceChangeRef.current(true, now, mins, false);
  }, [clearFeedback, persistCurrent]);

  const togglePauseResume = useCallback(() => {
    const now = Date.now();

    if (statusRef.current === 'IDLE') {
      start();
      return;
    }

    if (statusRef.current === 'RUNNING' || statusRef.current === 'OVERTIME') {
      // Pause: freeze exact elapsed ms
      const exactElapsed = computeNowElapsedMs(now);
      accumulatedMsRef.current = exactElapsed;
      startedAtRef.current = null;
      statusRef.current = 'PAUSED';

      setElapsedMs(exactElapsed);
      setStatus('PAUSED');
      persistCurrent();

      const mins = Math.round(targetDurationMsRef.current / 60_000);
      onPresenceChangeRef.current(false, null, mins, exactElapsed >= targetDurationMsRef.current);
      return;
    }

    if (statusRef.current === 'PAUSED') {
      // Resume: preserve whether we are in countdown or overtime
      const inOvertime = accumulatedMsRef.current >= targetDurationMsRef.current;
      const nextStatus: FocusTimerStatus = inOvertime ? 'OVERTIME' : 'RUNNING';

      startedAtRef.current = now;
      if (!sessionStartTimeRef.current) {
        sessionStartTimeRef.current = now - accumulatedMsRef.current;
      }
      statusRef.current = nextStatus;

      setStatus(nextStatus);
      persistCurrent();

      const mins = Math.round(targetDurationMsRef.current / 60_000);
      // Adjust synthetic presence start time so partner sees accurate live session elapsed time
      const effectiveStart = now - accumulatedMsRef.current;
      sessionStartTimeRef.current = effectiveStart;
      onPresenceChangeRef.current(true, effectiveStart, mins, inOvertime);
    }
  }, [computeNowElapsedMs, persistCurrent, start]);

  const resetInternal = useCallback(() => {
    statusRef.current = 'IDLE';
    startedAtRef.current = null;
    accumulatedMsRef.current = 0;
    overtimeNotifiedRef.current = false;
    sessionStartTimeRef.current = null;

    setStatus('IDLE');
    setElapsedMs(0);

    if (userId) {
      clearPersistedState(userId);
    }
  }, [userId]);

  /**
   * Save & Reset (Early Stop):
   * Immediately saves elapsed minutes to today's total WITHOUT incrementing completed sessions,
   * and resets timer back to full target duration.
   * Guards against accidental 0-minute clicks.
   */
  const saveAndReset = useCallback(async () => {
    if (statusRef.current === 'IDLE') return;

    const exactElapsed = computeNowElapsedMs();
    const elapsedMins = Math.floor(exactElapsed / 60_000);

    if (elapsedMins < 1) {
      showFeedback(
        'warning',
        'Less than 1 minute elapsed — keep focusing or click Discard to reset without saving.'
      );
      return;
    }

    resetInternal();
    await onSaveProgressRef.current(elapsedMins, false);
    showFeedback(
      'success',
      `Saved ${elapsedMins}m to today's total. Timer reset to ${Math.round(targetDurationMsRef.current / 60_000)}:00.`
    );
  }, [computeNowElapsedMs, resetInternal, showFeedback]);

  /**
   * Complete Session:
   * Saves total elapsed time (base duration + any overtime), increments daily completed sessions by +1,
   * triggers celebratory feedback, and resets timer for the next session.
   */
  const completeSession = useCallback(async () => {
    if (statusRef.current === 'IDLE') return;

    const exactElapsed = computeNowElapsedMs();
    const elapsedMins = Math.floor(exactElapsed / 60_000);

    if (elapsedMins < 1) {
      showFeedback(
        'warning',
        'Focus for at least 1 minute before completing a session.'
      );
      return;
    }

    const overtimeMins = Math.max(
      0,
      Math.floor((exactElapsed - targetDurationMsRef.current) / 60_000)
    );

    resetInternal();
    await onSaveProgressRef.current(elapsedMins, true);

    confetti({
      particleCount: 70,
      spread: 65,
      origin: { y: 0.65 },
      colors: ['#10b981', '#34d399', '#f59e0b', '#8b5cf6'],
    });

    const overtimeNote = overtimeMins > 0 ? ` (including +${overtimeMins}m overtime)` : '';
    showFeedback('success', `Session completed! +${elapsedMins}m logged${overtimeNote}.`);
  }, [computeNowElapsedMs, resetInternal, showFeedback]);

  /**
   * Explicit Discard for < 1 minute sessions when user intentionally wants to cancel.
   */
  const discardSession = useCallback(() => {
    resetInternal();
    onPresenceChangeRef.current(false, null, null, false);
    showFeedback('info', 'Timer reset.');
  }, [resetInternal, showFeedback]);

  const targetDurationMs = targetMinutes * 60_000;
  const isOvertime =
    status === 'OVERTIME' || (status === 'PAUSED' && elapsedMs >= targetDurationMs);
  const remainingMs = Math.max(0, targetDurationMs - elapsedMs);
  const overtimeMs = Math.max(0, elapsedMs - targetDurationMs);
  const displayTime = isOvertime
    ? formatTimerClock(overtimeMs, true)
    : formatTimerClock(status === 'IDLE' ? targetDurationMs : remainingMs, false);
  const progressRatio =
    targetDurationMs > 0 ? Math.min(1, elapsedMs / targetDurationMs) : 0;

  return {
    status,
    targetMinutes,
    elapsedMs,
    remainingMs,
    overtimeMs,
    isOvertime,
    isActive: status !== 'IDLE',
    isRunning: status === 'RUNNING' || status === 'OVERTIME',
    displayTime,
    progressRatio,
    elapsedMinutes: Math.floor(elapsedMs / 60_000),
    todayDateKey,
    feedback,
    setTargetMinutes,
    start,
    togglePauseResume,
    saveAndReset,
    completeSession,
    discardSession,
    clearFeedback,
  };
}
