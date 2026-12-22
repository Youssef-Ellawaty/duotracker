import { useState, useEffect, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  FocusTimerPersistedState,
  FocusTimerStatus,
  RemoteActiveTimerState,
  UserFocusData,
} from '../types';
import {
  DEFAULT_SESSION_MINUTES,
  FocusSessionSettleMeta,
  formatTimerClock,
  getLocalDateKey,
  playCompletionChime,
} from '../utils/focusHelpers';
import {
  calibrateServerClockOffset,
  getServerNowMs,
} from '../utils/firebaseClient';

export interface FocusTimerFeedback {
  id: number;
  type: 'success' | 'info' | 'warning';
  message: string;
}

interface UseFocusTimerOptions {
  userId: string | null;
  remoteFocusData: UserFocusData | null;
  onSaveProgress: (
    addedMinutes: number,
    incrementCompletedSessions: boolean,
    sessionMeta: FocusSessionSettleMeta
  ) => Promise<{ focusData: UserFocusData | null; alreadySettled?: boolean } | void>;
  onSyncTimerState: (timerState: RemoteActiveTimerState) => Promise<void> | void;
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

function createDeviceId(): string {
  return `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function createSessionId(): string {
  return `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function useFocusTimer({
  userId,
  remoteFocusData,
  onSaveProgress,
  onSyncTimerState,
}: UseFocusTimerOptions): UseFocusTimerReturn {
  const [targetMinutes, setTargetMinutesState] = useState<number>(DEFAULT_SESSION_MINUTES);
  const [status, setStatus] = useState<FocusTimerStatus>('IDLE');
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [todayDateKey, setTodayDateKey] = useState<string>(() => getLocalDateKey());
  const [feedback, setFeedback] = useState<FocusTimerFeedback | null>(null);

  // Unique per browser tab/instance so echoes from own writes are ignored without suppressing other devices
  const deviceIdRef = useRef<string>(createDeviceId());

  // Authoritative timestamp refs for drift-free background timing
  const sessionIdRef = useRef<string | null>(null);
  const statusRef = useRef<FocusTimerStatus>('IDLE');
  const targetDurationMsRef = useRef<number>(DEFAULT_SESSION_MINUTES * 60_000);
  const startedAtRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef<number>(0);
  const overtimeNotifiedRef = useRef<boolean>(false);
  const sessionStartTimeRef = useRef<number | null>(null);
  const sessionDateRef = useRef<string>(getLocalDateKey());
  const feedbackTimerRef = useRef<number | null>(null);

  // Multi-device conflict resolution & echo-suppression refs
  const lastLocalActionAtRef = useRef<number>(0);
  const lastAppliedRemoteRevRef = useRef<number>(0);
  const lastAppliedRemoteAtRef = useRef<number>(0);
  const hasSyncedRemoteRef = useRef<boolean>(false);
  const prehydratedUserRef = useRef<string | null>(null);
  const remoteFocusDataRef = useRef<UserFocusData | null>(remoteFocusData);
  remoteFocusDataRef.current = remoteFocusData;

  // Keep latest callbacks without resetting intervals
  const onSaveProgressRef = useRef(onSaveProgress);
  const onSyncTimerStateRef = useRef(onSyncTimerState);
  useEffect(() => {
    onSaveProgressRef.current = onSaveProgress;
  }, [onSaveProgress]);
  useEffect(() => {
    onSyncTimerStateRef.current = onSyncTimerState;
  }, [onSyncTimerState]);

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

  const persistLocalCache = useCallback(
    (updatedAt: number, overrideUserId?: string | null) => {
      const uid = overrideUserId ?? userId;
      if (!uid) return;
      if (statusRef.current === 'IDLE') {
        clearPersistedState(uid);
        return;
      }
      writePersistedState({
        userId: uid,
        sessionId: sessionIdRef.current,
        status: statusRef.current,
        targetDurationMs: targetDurationMsRef.current,
        startedAt: startedAtRef.current,
        accumulatedMs: accumulatedMsRef.current,
        overtimeNotified: overtimeNotifiedRef.current,
        sessionStartTime: sessionStartTimeRef.current,
        sessionDate: sessionDateRef.current,
        updatedAt,
      });
    },
    [userId]
  );

  const buildRemoteStatePayload = useCallback((updatedAt: number): RemoteActiveTimerState => {
    return {
      sessionId: sessionIdRef.current,
      status: statusRef.current,
      targetDurationMs: targetDurationMsRef.current,
      startedAt: startedAtRef.current,
      accumulatedMs: accumulatedMsRef.current,
      overtimeNotified: overtimeNotifiedRef.current,
      sessionStartTime: sessionStartTimeRef.current,
      sessionDate: sessionDateRef.current,
      updatedAt,
      deviceId: deviceIdRef.current,
    };
  }, []);

  const computeNowElapsedMs = useCallback((now: number = getServerNowMs()): number => {
    if (
      (statusRef.current === 'RUNNING' || statusRef.current === 'OVERTIME') &&
      startedAtRef.current !== null
    ) {
      return Math.max(0, accumulatedMsRef.current + (now - startedAtRef.current));
    }
    return Math.max(0, accumulatedMsRef.current);
  }, []);

  const applyTimerSnapshot = useCallback(
    (
      snap: {
        sessionId: string | null;
        status: FocusTimerStatus;
        targetDurationMs: number;
        startedAt: number | null;
        accumulatedMs: number;
        overtimeNotified: boolean;
        sessionStartTime: number | null;
        sessionDate: string;
        updatedAt: number;
      },
      uid: string
    ) => {
      const mins = Math.max(1, Math.round(snap.targetDurationMs / 60_000));
      targetDurationMsRef.current = mins * 60_000;
      setTargetMinutesState(mins);

      sessionIdRef.current = snap.sessionId;
      accumulatedMsRef.current = Math.max(0, snap.accumulatedMs || 0);
      startedAtRef.current = snap.startedAt;
      overtimeNotifiedRef.current = Boolean(snap.overtimeNotified);
      sessionStartTimeRef.current = snap.sessionStartTime;
      sessionDateRef.current = snap.sessionDate || getLocalDateKey();

      let nextStatus = snap.status;
      const now = getServerNowMs();
      const computedElapsed =
        (nextStatus === 'RUNNING' || nextStatus === 'OVERTIME') && snap.startedAt !== null
          ? Math.max(0, accumulatedMsRef.current + (now - snap.startedAt))
          : accumulatedMsRef.current;

      if (nextStatus === 'RUNNING' && computedElapsed >= targetDurationMsRef.current) {
        nextStatus = 'OVERTIME';
        overtimeNotifiedRef.current = true;
      }

      statusRef.current = nextStatus;
      setStatus(nextStatus);
      setElapsedMs(nextStatus === 'IDLE' ? 0 : computedElapsed);
      persistLocalCache(snap.updatedAt, uid);
    },
    [persistLocalCache]
  );

  // Reset local refs cleanly when switching/logging out users; optionally pre-hydrate before server response
  useEffect(() => {
    hasSyncedRemoteRef.current = false;
    lastAppliedRemoteRevRef.current = 0;
    lastAppliedRemoteAtRef.current = 0;
    lastLocalActionAtRef.current = 0;

    if (!userId) {
      prehydratedUserRef.current = null;
      sessionIdRef.current = null;
      statusRef.current = 'IDLE';
      startedAtRef.current = null;
      accumulatedMsRef.current = 0;
      overtimeNotifiedRef.current = false;
      sessionStartTimeRef.current = null;
      targetDurationMsRef.current = DEFAULT_SESSION_MINUTES * 60_000;
      setTargetMinutesState(DEFAULT_SESSION_MINUTES);
      setStatus('IDLE');
      setElapsedMs(0);
      return;
    }

    if (prehydratedUserRef.current !== userId && !remoteFocusDataRef.current) {
      prehydratedUserRef.current = userId;
      const saved = readPersistedState(userId);
      if (saved && saved.status !== 'IDLE') {
        applyTimerSnapshot(
          {
            sessionId: saved.sessionId ?? null,
            status: saved.status,
            targetDurationMs: saved.targetDurationMs,
            startedAt: saved.startedAt,
            accumulatedMs: saved.accumulatedMs,
            overtimeNotified: saved.overtimeNotified,
            sessionStartTime: saved.sessionStartTime,
            sessionDate: saved.sessionDate,
            updatedAt: saved.updatedAt || 0,
          },
          userId
        );
      }
    }
  }, [userId, applyTimerSnapshot]);

  // Synchronize live timer state from Firestore (both initial fetch and real-time onSnapshot across phone/laptop)
  useEffect(() => {
    if (!userId || !remoteFocusData) return;

    const remoteTimer = remoteFocusData.activeTimer;

    if (remoteTimer) {
      // Ignore our own write echoing back over onSnapshot
      if (
        remoteTimer.deviceId === deviceIdRef.current &&
        remoteTimer.updatedAt <= lastLocalActionAtRef.current
      ) {
        lastAppliedRemoteRevRef.current = Math.max(
          lastAppliedRemoteRevRef.current,
          remoteTimer.revision ?? 0
        );
        lastAppliedRemoteAtRef.current = Math.max(
          lastAppliedRemoteAtRef.current,
          remoteTimer.updatedAt
        );
        hasSyncedRemoteRef.current = true;
        return;
      }

      if (!hasSyncedRemoteRef.current) {
        hasSyncedRemoteRef.current = true;
        const localSaved = readPersistedState(userId);
        const localUpdatedAt = localSaved?.updatedAt || 0;
        const isRecentOfflineLocal =
          Boolean(localSaved) &&
          localSaved!.status !== 'IDLE' &&
          localUpdatedAt > remoteTimer.updatedAt &&
          getServerNowMs() - localUpdatedAt < 60_000;

        if (isRecentOfflineLocal && localSaved) {
          // Device started offline seconds ago before connecting; push it cleanly
          const payload: RemoteActiveTimerState = {
            sessionId: localSaved.sessionId ?? createSessionId(),
            status: localSaved.status,
            targetDurationMs: localSaved.targetDurationMs,
            startedAt: localSaved.startedAt,
            accumulatedMs: localSaved.accumulatedMs,
            overtimeNotified: localSaved.overtimeNotified,
            sessionStartTime: localSaved.sessionStartTime,
            sessionDate: localSaved.sessionDate || getLocalDateKey(),
            updatedAt: localUpdatedAt,
            deviceId: deviceIdRef.current,
          };
          lastLocalActionAtRef.current = localUpdatedAt;
          applyTimerSnapshot(payload, userId);
          onSyncTimerStateRef.current(payload);
          return;
        }

        lastAppliedRemoteRevRef.current = remoteTimer.revision ?? 0;
        lastAppliedRemoteAtRef.current = remoteTimer.updatedAt;
        applyTimerSnapshot(remoteTimer, userId);
        return;
      }

      // Live update from another device (or newer server state)
      const remoteRev = remoteTimer.revision ?? 0;
      const isNewerRevision =
        remoteRev > 0
          ? remoteRev > lastAppliedRemoteRevRef.current
          : remoteTimer.updatedAt > lastAppliedRemoteAtRef.current;

      if (isNewerRevision) {
        const wasActiveHere = statusRef.current !== 'IDLE';
        const isNowIdleRemotely = remoteTimer.status === 'IDLE';

        lastAppliedRemoteRevRef.current = Math.max(lastAppliedRemoteRevRef.current, remoteRev);
        lastAppliedRemoteAtRef.current = Math.max(
          lastAppliedRemoteAtRef.current,
          remoteTimer.updatedAt
        );
        applyTimerSnapshot(remoteTimer, userId);

        if (wasActiveHere && isNowIdleRemotely) {
          showFeedback('info', 'تمت مزامنة المؤقت مع جهازك الآخر.');
        }
      }
      return;
    }

    // Legacy document without activeTimer field yet
    if (!hasSyncedRemoteRef.current) {
      hasSyncedRemoteRef.current = true;
      if (remoteFocusData.isFocusing && remoteFocusData.sessionStartTime) {
        const targetMs =
          Math.max(1, remoteFocusData.sessionTargetMinutes || DEFAULT_SESSION_MINUTES) * 60_000;
        const now = getServerNowMs();
        const elapsed = Math.max(0, now - remoteFocusData.sessionStartTime);
        applyTimerSnapshot(
          {
            sessionId: createSessionId(),
            status: elapsed >= targetMs ? 'OVERTIME' : 'RUNNING',
            targetDurationMs: targetMs,
            startedAt: remoteFocusData.sessionStartTime,
            accumulatedMs: 0,
            overtimeNotified: elapsed >= targetMs,
            sessionStartTime: remoteFocusData.sessionStartTime,
            sessionDate: getLocalDateKey(),
            updatedAt: now,
          },
          userId
        );
      } else {
        // Ensure stale pre-sync localStorage never hijacks server state
        sessionIdRef.current = null;
        statusRef.current = 'IDLE';
        startedAtRef.current = null;
        accumulatedMsRef.current = 0;
        overtimeNotifiedRef.current = false;
        sessionStartTimeRef.current = null;
        setStatus('IDLE');
        setElapsedMs(0);
        clearPersistedState(userId);
      }
    }
  }, [userId, remoteFocusData, applyTimerSnapshot, showFeedback]);

  // High-precision server-calibrated timestamp tick loop (immune to clock skew & tab throttling)
  useEffect(() => {
    const tick = () => {
      // Check daily rollover (5:00 AM cutoff)
      const currentKey = getLocalDateKey();
      setTodayDateKey((prev) => (prev !== currentKey ? currentKey : prev));

      if (statusRef.current !== 'RUNNING' && statusRef.current !== 'OVERTIME') {
        return;
      }

      const now = getServerNowMs();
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

        lastLocalActionAtRef.current = now;
        persistLocalCache(now);

        const remoteTimer = remoteFocusDataRef.current?.activeTimer;
        const alreadyOvertimeOnServer =
          remoteTimer?.sessionId === sessionIdRef.current && remoteTimer?.status === 'OVERTIME';
        if (!alreadyOvertimeOnServer) {
          onSyncTimerStateRef.current(buildRemoteStatePayload(now));
        }
      }
    };

    const intervalId = window.setInterval(tick, 250);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        calibrateServerClockOffset().then(() => tick());
      }
    };

    calibrateServerClockOffset().then(() => tick());
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', tick);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', tick);
    };
  }, [computeNowElapsedMs, persistLocalCache, buildRemoteStatePayload, showFeedback]);

  const setTargetMinutes = useCallback(
    (minutes: number) => {
      const now = getServerNowMs();
      const clamped = Math.min(240, Math.max(1, Math.round(minutes)));
      setTargetMinutesState(clamped);
      targetDurationMsRef.current = clamped * 60_000;

      if (statusRef.current === 'IDLE') {
        accumulatedMsRef.current = 0;
        setElapsedMs(0);
      } else {
        // Re-evaluate overtime if user adjusted target mid-session
        const currentElapsed = computeNowElapsedMs(now);
        if (statusRef.current === 'RUNNING' && currentElapsed >= targetDurationMsRef.current) {
          statusRef.current = 'OVERTIME';
          setStatus('OVERTIME');
        } else if (statusRef.current === 'OVERTIME' && currentElapsed < targetDurationMsRef.current) {
          statusRef.current = 'RUNNING';
          setStatus('RUNNING');
          overtimeNotifiedRef.current = false;
        }
      }

      lastLocalActionAtRef.current = now;
      persistLocalCache(now);
      onSyncTimerStateRef.current(buildRemoteStatePayload(now));
    },
    [computeNowElapsedMs, persistLocalCache, buildRemoteStatePayload]
  );

  const start = useCallback(() => {
    const now = getServerNowMs();
    sessionIdRef.current = createSessionId();
    statusRef.current = 'RUNNING';
    startedAtRef.current = now;
    accumulatedMsRef.current = 0;
    overtimeNotifiedRef.current = false;
    sessionStartTimeRef.current = now;
    sessionDateRef.current = getLocalDateKey();

    setStatus('RUNNING');
    setElapsedMs(0);
    clearFeedback();

    lastLocalActionAtRef.current = now;
    persistLocalCache(now);
    onSyncTimerStateRef.current(buildRemoteStatePayload(now));
  }, [clearFeedback, persistLocalCache, buildRemoteStatePayload]);

  const togglePauseResume = useCallback(() => {
    const now = getServerNowMs();

    if (statusRef.current === 'IDLE') {
      start();
      return;
    }

    if (statusRef.current === 'RUNNING' || statusRef.current === 'OVERTIME') {
      // Pause: freeze exact elapsed ms across all synced devices
      const exactElapsed = computeNowElapsedMs(now);
      accumulatedMsRef.current = exactElapsed;
      startedAtRef.current = null;
      statusRef.current = 'PAUSED';

      setElapsedMs(exactElapsed);
      setStatus('PAUSED');

      lastLocalActionAtRef.current = now;
      persistLocalCache(now);
      onSyncTimerStateRef.current(buildRemoteStatePayload(now));
      return;
    }

    if (statusRef.current === 'PAUSED') {
      // Resume: preserve whether we are in countdown or overtime
      const inOvertime = accumulatedMsRef.current >= targetDurationMsRef.current;
      const nextStatus: FocusTimerStatus = inOvertime ? 'OVERTIME' : 'RUNNING';

      if (!sessionIdRef.current) {
        sessionIdRef.current = createSessionId();
      }
      startedAtRef.current = now;
      sessionStartTimeRef.current = now - accumulatedMsRef.current;
      statusRef.current = nextStatus;

      setStatus(nextStatus);

      lastLocalActionAtRef.current = now;
      persistLocalCache(now);
      onSyncTimerStateRef.current(buildRemoteStatePayload(now));
    }
  }, [computeNowElapsedMs, persistLocalCache, buildRemoteStatePayload, start]);

  const resetInternal = useCallback(
    (now: number = getServerNowMs()) => {
      sessionIdRef.current = null;
      statusRef.current = 'IDLE';
      startedAtRef.current = null;
      accumulatedMsRef.current = 0;
      overtimeNotifiedRef.current = false;
      sessionStartTimeRef.current = null;

      lastLocalActionAtRef.current = now;
      setStatus('IDLE');
      setElapsedMs(0);

      if (userId) {
        clearPersistedState(userId);
      }
    },
    [userId]
  );

  /**
   * Save & Reset (Early Stop):
   * Atomically saves elapsed minutes to today's total WITHOUT incrementing completed sessions,
   * resets timer back to full target duration across all connected devices,
   * and prevents double-credit if triggered nearly simultaneously on two devices.
   */
  const saveAndReset = useCallback(async () => {
    if (statusRef.current === 'IDLE') return;

    const now = getServerNowMs();
    const exactElapsed = computeNowElapsedMs(now);
    const elapsedMins = Math.floor(exactElapsed / 60_000);

    if (elapsedMins < 1) {
      showFeedback(
        'warning',
        'Less than 1 minute elapsed — keep focusing or click Discard to reset without saving.'
      );
      return;
    }

    const activeSessionId = sessionIdRef.current;
    const activeTargetMs = targetDurationMsRef.current;

    resetInternal(now);
    const result = await onSaveProgressRef.current(elapsedMins, false, {
      sessionId: activeSessionId,
      targetDurationMs: activeTargetMs,
      deviceId: deviceIdRef.current,
    });

    if (result && 'alreadySettled' in result && result.alreadySettled) {
      showFeedback('info', 'Session was already saved from another device.');
      return;
    }

    showFeedback(
      'success',
      `Saved ${elapsedMins}m to today's total. Timer reset to ${Math.round(activeTargetMs / 60_000)}:00.`
    );
  }, [computeNowElapsedMs, resetInternal, showFeedback]);

  /**
   * Complete Session:
   * Atomically saves total elapsed time (base + overtime) and increments daily completed sessions by +1,
   * syncing IDLE reset cleanly to all devices on the same account.
   */
  const completeSession = useCallback(async () => {
    if (statusRef.current === 'IDLE') return;

    const now = getServerNowMs();
    const exactElapsed = computeNowElapsedMs(now);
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
    const activeSessionId = sessionIdRef.current;
    const activeTargetMs = targetDurationMsRef.current;

    resetInternal(now);
    const result = await onSaveProgressRef.current(elapsedMins, true, {
      sessionId: activeSessionId,
      targetDurationMs: activeTargetMs,
      deviceId: deviceIdRef.current,
    });

    if (result && 'alreadySettled' in result && result.alreadySettled) {
      showFeedback('info', 'Session was already completed from another device.');
      return;
    }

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
    const now = getServerNowMs();
    resetInternal(now);
    onSyncTimerStateRef.current(buildRemoteStatePayload(now));
    showFeedback('info', 'Timer reset.');
  }, [resetInternal, buildRemoteStatePayload, showFeedback]);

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
