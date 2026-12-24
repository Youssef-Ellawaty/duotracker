/**
 * DuoTracker - مزامنة لحظية سحابية كاملة عبر Google Firebase Firestore.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Navbar } from './components/Navbar';
import { ChampionBanner } from './components/ChampionBanner';
import { MyWeekView } from './components/Views/MyWeekView';
import { PartnerWeekView } from './components/Views/PartnerWeekView';
import { HistoryView } from './components/Views/HistoryView';
import { HallOfFameView } from './components/Views/HallOfFameView';
import { BacklogView } from './components/Views/BacklogView';
import { FocusSessionsView } from './components/Views/FocusSessionsView';
import { StudyRotationView } from './components/Views/StudyRotationView';
import { FocusPiPContent } from './components/Focus/FocusPiPContent';
import { DraggableMiniTimer } from './components/Focus/DraggableMiniTimer';
import { LoginModal } from './components/LoginModal';
import { WeeklyGoalSetupModal } from './components/WeeklyGoalSetupModal';
import { FirebaseConfigModal } from './components/FirebaseConfigModal';
import { PastWeekRecord, RemoteActiveTimerState, TabView, UserBacklogData, UserFocusData, UserProfile, UserRotationData, WeeklyData } from './types';
import {
  PRESET_USERS,
  createInitialWeeklyData,
  syncWeeklyDataWithTrack,
  createInitialBacklogData,
  syncBacklogWithTrack,
  createInitialFocusData,
  getTrackForName,
  weekKeyFor,
  backlogKeyFor,
  focusKeyFor,
  rotationKeyFor,
  fetchRemoteProfile,
  persistProfile,
  fetchRemoteWeek,
  persistWeek,
  fetchRemotePastWeeks,
  persistPastWeeks,
  fetchRemoteBacklog,
  persistBacklog,
  fetchRemoteFocus,
  persistFocus,
  fetchRemoteRotation,
  persistRotation,
  writeLocalRotationFallback,
  syncRemoteTimerState,
  saveFocusProgressAtomic,
  updateDailyFocusGoalAtomic,
} from './utils/storage';
import {
  createInitialRotationData,
  normalizeRotationData,
} from './data/rotationDefaults';
import {
  FocusSessionSettleMeta,
  applyDailyGoalChange,
  applyFocusProgress,
  normalizeFocusDataForToday,
} from './utils/focusHelpers';
import { useFocusTimer } from './hooks/useFocusTimer';
import { useDocumentPiP } from './hooks/useDocumentPiP';
import { calculateWeeklyScore } from './utils/scoreCalculator';
import confetti from 'canvas-confetti';

import { WeekScheduleBanner } from './components/WeekScheduleBanner';
import {
  WeekScheduleConfig,
  EMPTY_SCHEDULE_CONFIG,
  calculateCurrentWeekInfo,
  addPeriod,
  updatePeriod,
  removePeriod,
  createPeriod,
  saveScheduleConfig,
} from './utils/schedule';
import {
  getFirebaseConfig,
  fetchScheduleFromFirebase,
  subscribeToFirebaseDoc,
  calibrateServerClockOffset,
  getServerNowMs,
} from './utils/firebaseClient';

const safeSchedule = (s: any): WeekScheduleConfig =>
  s && Array.isArray(s.periods) ? s : EMPTY_SCHEDULE_CONFIG;

export default function App() {
  const [activeTab, setActiveTab] = useState<TabView>('MY_WEEK');

  const [firebaseReady, setFirebaseReady] = useState(true);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);

  const [scheduleConfig, setScheduleConfig] = useState<WeekScheduleConfig>(EMPTY_SCHEDULE_CONFIG);
  const [myWeeklyData, setMyWeeklyData] = useState<WeeklyData | null>(null);
  const [partnerWeeklyData, setPartnerWeeklyData] = useState<WeeklyData | null>(null);
  const [myBacklogData, setMyBacklogData] = useState<UserBacklogData | null>(null);
  const [partnerBacklogData, setPartnerBacklogData] = useState<UserBacklogData | null>(null);
  const [myFocusData, setMyFocusData] = useState<UserFocusData | null>(null);
  const [partnerFocusData, setPartnerFocusData] = useState<UserFocusData | null>(null);
  const [myRotationData, setMyRotationData] = useState<UserRotationData | null>(null);
  const [pastWeeks, setPastWeeks] = useState<PastWeekRecord[]>([]);

  const myFocusRef = useRef<UserFocusData | null>(null);
  const userProfileRef = useRef<UserProfile | null>(null);
  useEffect(() => {
    myFocusRef.current = myFocusData;
  }, [myFocusData]);
  useEffect(() => {
    userProfileRef.current = userProfile;
  }, [userProfile]);

  const [isLoginModalOpen, setIsLoginModalOpen] = useState(true);
  const [isSetupModalOpen, setIsSetupModalOpen] = useState(false);
  const [isFirebaseModalOpen, setIsFirebaseModalOpen] = useState(false);

  const currentWeekInfo = calculateCurrentWeekInfo(scheduleConfig);

  // Focus Sessions transactional save & multi-device timer sync callbacks
  const handleSaveFocusProgress = useCallback(
    async (
      addedMinutes: number,
      incrementCompletedSessions: boolean,
      sessionMeta: FocusSessionSettleMeta
    ) => {
      const profile = userProfileRef.current;
      if (!profile) return;

      const base = myFocusRef.current || createInitialFocusData(profile.name);
      const optimistic = applyFocusProgress(
        base,
        addedMinutes,
        incrementCompletedSessions,
        new Date(getServerNowMs()),
        sessionMeta
      );
      myFocusRef.current = optimistic;
      setMyFocusData(optimistic);

      const { focusData: saved, alreadySettled } = await saveFocusProgressAtomic(
        profile.name,
        addedMinutes,
        incrementCompletedSessions,
        sessionMeta
      );

      if (alreadySettled) {
        const latestRemote = await fetchRemoteFocus(profile.name);
        if (latestRemote) {
          myFocusRef.current = latestRemote;
          setMyFocusData(latestRemote);
        }
        return { focusData: latestRemote, alreadySettled: true };
      }

      if (saved) {
        myFocusRef.current = saved;
        setMyFocusData(saved);
      }
      return { focusData: saved, alreadySettled: false };
    },
    []
  );

  const handleSyncTimerState = useCallback(async (timerState: RemoteActiveTimerState) => {
    const profile = userProfileRef.current;
    if (!profile) return;

    const base = normalizeFocusDataForToday(
      myFocusRef.current || createInitialFocusData(profile.name)
    );
    const isRunning = timerState.status === 'RUNNING' || timerState.status === 'OVERTIME';
    const isOvertime =
      timerState.status === 'OVERTIME' ||
      (timerState.status === 'PAUSED' && timerState.accumulatedMs >= timerState.targetDurationMs);
    const targetMinutes = Math.max(1, Math.round(timerState.targetDurationMs / 60_000));
    const effectivePresenceStart = isRunning
      ? (timerState.startedAt ?? getServerNowMs()) - timerState.accumulatedMs
      : null;

    const optimistic: UserFocusData = {
      ...base,
      isFocusing: isRunning,
      isOvertime,
      sessionStartTime: effectivePresenceStart,
      sessionTargetMinutes: timerState.status === 'IDLE' ? null : targetMinutes,
      activeTimer: timerState,
      lastUpdated: new Date().toISOString(),
    };
    myFocusRef.current = optimistic;
    setMyFocusData(optimistic);

    const saved = await syncRemoteTimerState(profile.name, timerState);
    if (saved) {
      myFocusRef.current = saved;
      setMyFocusData(saved);
    }
  }, []);

  const handleUpdateDailyFocusGoal = useCallback(async (newGoalMinutes: number) => {
    const profile = userProfileRef.current;
    if (!profile) return;
    const base = myFocusRef.current || createInitialFocusData(profile.name);
    const updated = applyDailyGoalChange(base, newGoalMinutes);
    myFocusRef.current = updated;
    setMyFocusData(updated);
    const saved = await updateDailyFocusGoalAtomic(profile.name, newGoalMinutes);
    if (saved) {
      myFocusRef.current = saved;
      setMyFocusData(saved);
    }
  }, []);

  // Lifted Focus Timer & Document PiP hooks so sessions stay alive & synced across all tabs & devices
  const focusTimer = useFocusTimer({
    userId: userProfile?.id || null,
    remoteFocusData: myFocusData,
    onSaveProgress: handleSaveFocusProgress,
    onSyncTimerState: handleSyncTimerState,
  });

  const documentPiP = useDocumentPiP();

  // Re-normalize Focus daily totals & streaks automatically on midnight calendar rollover
  useEffect(() => {
    setMyFocusData((prev) => (prev ? normalizeFocusDataForToday(prev) : prev));
    setPartnerFocusData((prev) => (prev ? normalizeFocusDataForToday(prev) : prev));
  }, [focusTimer.todayDateKey]);

  // التحقق من إعداد Firebase عند فتح التطبيق ومعايرة فرق التوقيت مع السيرفر
  useEffect(() => {
    const cfg = getFirebaseConfig();
    setFirebaseReady(cfg.isConnected);
    if (cfg.isConnected) {
      calibrateServerClockOffset();
    }
  }, []);

  async function loadAllRemoteData(profile: UserProfile) {
    try {
      const myTrack = getTrackForName(profile.name, profile.track);
      const partnerTrack = getTrackForName(profile.partnerName, profile.partnerTrack);

      const [
        ,
        schedule,
        myWeek,
        partnerWeek,
        past,
        myBacklog,
        partnerBacklog,
        myFocus,
        partnerFocus,
        myRotation,
      ] = await Promise.all([
        calibrateServerClockOffset(true),
        fetchScheduleFromFirebase(),
        fetchRemoteWeek(weekKeyFor(profile.name)),
        fetchRemoteWeek(weekKeyFor(profile.partnerName)),
        fetchRemotePastWeeks(),
        fetchRemoteBacklog(profile.name),
        fetchRemoteBacklog(profile.partnerName),
        fetchRemoteFocus(profile.name),
        fetchRemoteFocus(profile.partnerName),
        fetchRemoteRotation(profile.name),
      ]);

      // مزامنة وتهيئة المتراكمات
      if (myBacklog) {
        const syncedMyBacklog = syncBacklogWithTrack(myBacklog, myTrack);
        setMyBacklogData(syncedMyBacklog);
        await persistBacklog(profile.name, syncedMyBacklog);
      } else {
        const initialMyBacklog = createInitialBacklogData(profile.name, myTrack);
        setMyBacklogData(initialMyBacklog);
        await persistBacklog(profile.name, initialMyBacklog);
      }

      if (partnerBacklog) {
        const syncedPartnerBacklog = syncBacklogWithTrack(partnerBacklog, partnerTrack);
        setPartnerBacklogData(syncedPartnerBacklog);
        await persistBacklog(profile.partnerName, syncedPartnerBacklog);
      } else {
        const initialPartnerBacklog = createInitialBacklogData(profile.partnerName, partnerTrack);
        setPartnerBacklogData(initialPartnerBacklog);
        await persistBacklog(profile.partnerName, initialPartnerBacklog);
      }

      // مزامنة وتهيئة بيانات Focus Sessions
      if (myFocus) {
        const normalizedMyFocus = normalizeFocusDataForToday(myFocus);
        myFocusRef.current = normalizedMyFocus;
        setMyFocusData(normalizedMyFocus);
      } else {
        const initialMyFocus = createInitialFocusData(profile.name);
        myFocusRef.current = initialMyFocus;
        setMyFocusData(initialMyFocus);
        await persistFocus(profile.name, initialMyFocus);
      }

      if (partnerFocus) {
        setPartnerFocusData(normalizeFocusDataForToday(partnerFocus));
      } else {
        const initialPartnerFocus = createInitialFocusData(profile.partnerName);
        setPartnerFocusData(initialPartnerFocus);
        await persistFocus(profile.partnerName, initialPartnerFocus);
      }

      // مزامنة وتهيئة جدول الـ 7 أيام المرن (معزول لكل مستخدم وحسب الشعبة)
      if (myRotation) {
        const normalizedRotation = normalizeRotationData(myRotation, profile.name, myTrack);
        setMyRotationData(normalizedRotation);
      } else {
        const initialRotation = createInitialRotationData(profile.name, myTrack);
        setMyRotationData(initialRotation);
        await persistRotation(profile.name, initialRotation);
      }

      const validSchedule = safeSchedule(schedule);
      if (schedule) {
        setScheduleConfig(validSchedule);
      }

      let cleanPast: PastWeekRecord[] = (past || []).filter(
        (rec) => rec.winnerName !== 'أحمد محمود' && rec.winnerName !== 'عمر خالد'
      );

      const calculatedWeek = calculateCurrentWeekInfo(validSchedule);

      if (calculatedWeek.hasActivePeriod && calculatedWeek.activePeriod) {
        const activePeriod = calculatedWeek.activePeriod;
        const activeOrdinal = calculatedWeek.ordinal;

        const isMyWeekOnActivePeriod =
          myWeek &&
          (myWeek.weekId === activePeriod.id ||
            (myWeek.weekTitle === activePeriod.name && myWeek.startDate === activePeriod.startDate));

        if (myWeek && !isMyWeekOnActivePeriod) {
          // الفترة السابقة (Week 1 مثلاً) انتهت وبدأت فترة جديدة (Week 2) — نقوم بأرشفة نتائج الأسبوع السابق أولاً دون مسحها
          const isAlreadyArchived = cleanPast.some(
            (rec) =>
              rec.weekId === myWeek.weekId ||
              (rec.startDate === myWeek.startDate && rec.endDate === myWeek.endDate) ||
              (myWeek.weekTitle && rec.weekTitle && rec.weekTitle.includes(myWeek.weekTitle))
          );

          if (!isAlreadyArchived) {
            const myMetrics = calculateWeeklyScore(myWeek.subjectGoals || []);
            const partnerMetrics = calculateWeeklyScore(partnerWeek?.subjectGoals || []);

            let winnerName = profile.name;
            let winnerScore = myMetrics.finalScore;
            let isTie = false;

            if (partnerMetrics.finalScore > myMetrics.finalScore) {
              winnerName = profile.partnerName;
              winnerScore = partnerMetrics.finalScore;
            } else if (partnerMetrics.finalScore === myMetrics.finalScore) {
              isTie = true;
            }

            const newArchiveRecord: PastWeekRecord = {
              weekId: myWeek.weekId || `week-archive-${myWeek.weekNumber || 1}-${Date.now()}`,
              weekTitle: myWeek.weekTitle ? `${myWeek.weekTitle} - Final Result` : `Week ${myWeek.weekNumber || 1} - Final Result`,
              startDate: myWeek.startDate || activePeriod.startDate,
              endDate: myWeek.endDate || activePeriod.endDate,
              userMetrics: {
                userName: profile.name,
                totalTarget: myMetrics.totalTarget,
                totalCompleted: myMetrics.totalCompleted,
                completionRate: myMetrics.completionRate,
                bonusPoints: myMetrics.bonusPoints,
                finalScore: myMetrics.finalScore,
                notes: myWeek.notes || '',
                subjectGoals: myWeek.subjectGoals || [],
              },
              partnerMetrics: {
                partnerName: profile.partnerName,
                totalTarget: partnerMetrics.totalTarget,
                totalCompleted: partnerMetrics.totalCompleted,
                completionRate: partnerMetrics.completionRate,
                bonusPoints: partnerMetrics.bonusPoints,
                finalScore: partnerMetrics.finalScore,
                notes: partnerWeek?.notes || '',
                subjectGoals: partnerWeek?.subjectGoals || [],
              },
              winnerName,
              winnerScore,
              isTie,
              completedAt: new Date().toISOString().split('T')[0],
            };

            cleanPast = [newArchiveRecord, ...cleanPast];
            await persistPastWeeks(cleanPast);
          }

          // بدء الأسبوع الجديد للفترة النشطة (Week 2) لكلا الشريكين
          const freshMyWeek: WeeklyData = {
            ...createInitialWeeklyData(activePeriod.name, activeOrdinal, myTrack, 0),
            weekId: activePeriod.id,
            weekNumber: activeOrdinal,
            weekTitle: activePeriod.name,
            startDate: activePeriod.startDate,
            endDate: activePeriod.endDate,
            status: 'ACTIVE',
          };

          const freshPartnerWeek: WeeklyData = {
            ...createInitialWeeklyData(activePeriod.name, activeOrdinal, partnerTrack, 0),
            weekId: activePeriod.id,
            weekNumber: activeOrdinal,
            weekTitle: activePeriod.name,
            startDate: activePeriod.startDate,
            endDate: activePeriod.endDate,
            status: 'ACTIVE',
          };

          setMyWeeklyData(freshMyWeek);
          setPartnerWeeklyData(freshPartnerWeek);
          await persistWeek(weekKeyFor(profile.name), freshMyWeek);
          await persistWeek(weekKeyFor(profile.partnerName), freshPartnerWeek);

          // فتح نافذة تحديد الأهداف فوراً للأسبوع الجديد
          setIsSetupModalOpen(true);
        } else if (myWeek && isMyWeekOnActivePeriod) {
          const syncedMy = syncWeeklyDataWithTrack(myWeek, myTrack);
          setMyWeeklyData(syncedMy);
          await persistWeek(weekKeyFor(profile.name), syncedMy);

          if (partnerWeek) {
            const syncedPartner = syncWeeklyDataWithTrack(partnerWeek, partnerTrack);
            setPartnerWeeklyData(syncedPartner);
            await persistWeek(weekKeyFor(profile.partnerName), syncedPartner);
          } else {
            const freshPartner = {
              ...createInitialWeeklyData(activePeriod.name, activeOrdinal, partnerTrack, 0),
              weekId: activePeriod.id,
              weekNumber: activeOrdinal,
              weekTitle: activePeriod.name,
              startDate: activePeriod.startDate,
              endDate: activePeriod.endDate,
            };
            setPartnerWeeklyData(freshPartner);
            await persistWeek(weekKeyFor(profile.partnerName), freshPartner);
          }

          if (syncedMy.totalTarget === 0 && syncedMy.totalCompleted === 0) {
            setIsSetupModalOpen(true);
          }
        } else {
          // لم تكن هناك بيانات، ننشئ أسبوع جديد مرتبط بالفترة النشطة
          const freshMyWeek: WeeklyData = {
            ...createInitialWeeklyData(activePeriod.name, activeOrdinal, myTrack, 0),
            weekId: activePeriod.id,
            weekNumber: activeOrdinal,
            weekTitle: activePeriod.name,
            startDate: activePeriod.startDate,
            endDate: activePeriod.endDate,
            status: 'ACTIVE',
          };

          const freshPartnerWeek: WeeklyData = {
            ...createInitialWeeklyData(activePeriod.name, activeOrdinal, partnerTrack, 0),
            weekId: activePeriod.id,
            weekNumber: activeOrdinal,
            weekTitle: activePeriod.name,
            startDate: activePeriod.startDate,
            endDate: activePeriod.endDate,
            status: 'ACTIVE',
          };

          setMyWeeklyData(freshMyWeek);
          setPartnerWeeklyData(freshPartnerWeek);
          await persistWeek(weekKeyFor(profile.name), freshMyWeek);
          await persistWeek(weekKeyFor(profile.partnerName), freshPartnerWeek);
          setIsSetupModalOpen(true);
        }
      } else {
        // لا توجد فترات نشطة مجدولة حالياً
        if (myWeek) {
          const synced = syncWeeklyDataWithTrack(myWeek, myTrack);
          setMyWeeklyData(synced);
          await persistWeek(weekKeyFor(profile.name), synced);
          if (synced.totalTarget === 0 && synced.totalCompleted === 0) {
            setIsSetupModalOpen(true);
          }
        } else {
          const initial = createInitialWeeklyData('Current Week (1)', 1, myTrack, 0);
          setMyWeeklyData(initial);
          await persistWeek(weekKeyFor(profile.name), initial);
          setIsSetupModalOpen(true);
        }

        if (partnerWeek) {
          const synced = syncWeeklyDataWithTrack(partnerWeek, partnerTrack);
          setPartnerWeeklyData(synced);
          await persistWeek(weekKeyFor(profile.partnerName), synced);
        } else {
          const initial = createInitialWeeklyData('Current Week (1)', 1, partnerTrack, 0);
          setPartnerWeeklyData(initial);
          await persistWeek(weekKeyFor(profile.partnerName), initial);
        }
      }

      setPastWeeks(cleanPast);
    } catch (e) {
      console.error('Error loading remote data:', e);
    }
  }

  // تسجيل الدخول: يجلب أحدث نسخة من البروفايل من السيرفر
  const handleLoginProfile = async (updated: UserProfile) => {
    setIsLoadingData(true);
    try {
      const myTrack = getTrackForName(updated.name, updated.track);
      const partnerTrack = getTrackForName(updated.partnerName, updated.partnerTrack);
      const finalProfile: UserProfile = {
        ...updated,
        track: myTrack,
        partnerTrack: partnerTrack,
        isLoggedIn: true,
      };
      setUserProfile(finalProfile);
      await persistProfile(finalProfile);
      await loadAllRemoteData(finalProfile);
    } catch (err) {
      console.error('فشل تحميل بيانات تسجيل الدخول:', err);
      // Fallback cleanly to entered profile so user is not blocked
      const myTrack = getTrackForName(updated.name, updated.track);
      const partnerTrack = getTrackForName(updated.partnerName, updated.partnerTrack);
      const fallback: UserProfile = {
        ...updated,
        track: myTrack,
        partnerTrack: partnerTrack,
        isLoggedIn: true,
      };
      setUserProfile(fallback);
      await loadAllRemoteData(fallback);
    } finally {
      setIsLoginModalOpen(false);
      setIsLoadingData(false);
    }
  };

  const handleLogout = () => {
    documentPiP.closeMiniTimer();
    setUserProfile(null);
    setMyWeeklyData(null);
    setPartnerWeeklyData(null);
    setMyBacklogData(null);
    setPartnerBacklogData(null);
    setMyFocusData(null);
    setPartnerFocusData(null);
    setMyRotationData(null);
    myFocusRef.current = null;
    setPastWeeks([]);
    setScheduleConfig(EMPTY_SCHEDULE_CONFIG);
    setIsLoginModalOpen(true);
  };

  // اشتراك المزامنة اللحظية الفورية مع Firestore (onSnapshot)
  useEffect(() => {
    if (!userProfile) return;

    const myKey = weekKeyFor(userProfile.name);
    const partnerKey = weekKeyFor(userProfile.partnerName);
    const myBacklogKey = backlogKeyFor(userProfile.name);
    const partnerBacklogKey = backlogKeyFor(userProfile.partnerName);
    const myFocusKey = focusKeyFor(userProfile.name);
    const partnerFocusKey = focusKeyFor(userProfile.partnerName);
    const myRotationKey = rotationKeyFor(userProfile.name);
    const myTrack = getTrackForName(userProfile.name, userProfile.track);
    const partnerTrack = getTrackForName(userProfile.partnerName, userProfile.partnerTrack);

    // 1. مزامنة أسبوعي لحظياً
    const unsubMyWeek = subscribeToFirebaseDoc('duotracker_weeks', myKey, (data) => {
      if (data?.week_data) {
        setMyWeeklyData(syncWeeklyDataWithTrack(data.week_data, myTrack));
      }
    });

    // 2. مزامنة أسبوع الشريك لحظياً
    const unsubPartnerWeek = subscribeToFirebaseDoc('duotracker_weeks', partnerKey, (data) => {
      if (data?.week_data) {
        setPartnerWeeklyData(syncWeeklyDataWithTrack(data.week_data, partnerTrack));
      }
    });

    // 3. مزامنة جدول الفترات لحظياً
    const unsubSchedule = subscribeToFirebaseDoc('duotracker_weeks', 'schedule_config_global', (data) => {
      if (data?.week_data) {
        setScheduleConfig(safeSchedule(data.week_data));
      }
    });

    // 4. مزامنة أرشيف الأسابيع والبطولات لحظياً
    const unsubHistory = subscribeToFirebaseDoc('duotracker_history', 'past_weeks_global', (data) => {
      if (data?.records) {
        const cleanPast = (data.records as PastWeekRecord[]).filter(
          (rec) => rec.winnerName !== 'أحمد محمود' && rec.winnerName !== 'عمر خالد'
        );
        setPastWeeks(cleanPast);
      }
    });

    // 5. مزامنة متراكماتي لحظياً
    const unsubMyBacklog = subscribeToFirebaseDoc('duotracker_backlog', myBacklogKey, (data) => {
      if (data?.backlog_data) {
        setMyBacklogData(syncBacklogWithTrack(data.backlog_data, myTrack));
      }
    });

    // 6. مزامنة متراكمات الشريك لحظياً
    const unsubPartnerBacklog = subscribeToFirebaseDoc('duotracker_backlog', partnerBacklogKey, (data) => {
      if (data?.backlog_data) {
        setPartnerBacklogData(syncBacklogWithTrack(data.backlog_data, partnerTrack));
      }
    });

    // 7. مزامنة Focus Sessions لحظياً
    const unsubMyFocus = subscribeToFirebaseDoc('duotracker_focus', myFocusKey, (data) => {
      if (data?.focus_data) {
        const normalized = normalizeFocusDataForToday(data.focus_data as UserFocusData);
        myFocusRef.current = normalized;
        setMyFocusData(normalized);
      }
    });

    // 8. مزامنة Focus Sessions للشريك لحظياً
    const unsubPartnerFocus = subscribeToFirebaseDoc('duotracker_focus', partnerFocusKey, (data) => {
      if (data?.focus_data) {
        setPartnerFocusData(normalizeFocusDataForToday(data.focus_data as UserFocusData));
      }
    });

    // 9. مزامنة جدول الـ 7 أيام ومهام النهارده لحظياً (معزول لكل مستخدم)
    const unsubMyRotation = subscribeToFirebaseDoc('duotracker_rotation', myRotationKey, (data) => {
      if (data?.rotation_data) {
        const normalized = normalizeRotationData(
          data.rotation_data as UserRotationData,
          userProfile.name,
          myTrack
        );
        writeLocalRotationFallback(userProfile.name, normalized);
        setMyRotationData(normalized);
      }
    });

    return () => {
      unsubMyWeek();
      unsubPartnerWeek();
      unsubSchedule();
      unsubHistory();
      unsubMyBacklog();
      unsubPartnerBacklog();
      unsubMyFocus();
      unsubPartnerFocus();
      unsubMyRotation();
    };
  }, [userProfile]);

  const latestWeek = pastWeeks.length > 0 ? pastWeeks[0] : null;

  const handleUpdateMyWeek = async (data: WeeklyData) => {
    if (!userProfile) return;
    setMyWeeklyData(data);
    const saved = await persistWeek(weekKeyFor(userProfile.name), data);
    setMyWeeklyData(saved);
  };

  const handleUpdateMyBacklog = async (data: UserBacklogData) => {
    if (!userProfile) return;
    setMyBacklogData(data);
    const saved = await persistBacklog(userProfile.name, data);
    setMyBacklogData(saved);
  };

  const handleUpdateMyRotation = async (data: UserRotationData) => {
    if (!userProfile) return;
    setMyRotationData(data);
    const saved = await persistRotation(userProfile.name, data);
    setMyRotationData(saved);
  };

  const handleSwitchProfile = async () => {
    if (!userProfile) return;
    const swapped: UserProfile = {
      ...userProfile,
      id: userProfile.id === 'user_emy' ? 'user_youssef' : 'user_emy',
      name: userProfile.partnerName,
      partnerName: userProfile.name,
      track: userProfile.partnerTrack,
      partnerTrack: userProfile.track,
      pin: userProfile.partnerPin,
      partnerPin: userProfile.pin,
    };

    setIsLoadingData(true);
    try {
      const remote = (await fetchRemoteProfile(swapped.id)) || swapped;
      const finalProfile: UserProfile = { ...remote, isLoggedIn: true };
      setUserProfile(finalProfile);
      await loadAllRemoteData(finalProfile);

      confetti({
        particleCount: 40,
        spread: 50,
        origin: { y: 0.1 },
        colors: ['#8b5cf6', '#10b981', '#3b82f6'],
      });
    } catch (err) {
      console.error('فشل تبديل الحساب:', err);
    } finally {
      setIsLoadingData(false);
    }
  };

  const handleResetNewWeek = async () => {
    if (!userProfile || !myWeeklyData || !partnerWeeklyData) return;

    if (
      !window.confirm(
        'هل أنت متأكد من إنهاء الفترة الحالية وأرشفة النتائج في حائط البطولات وبدء أسبوع جديد؟'
      )
    ) {
      return;
    }

    const myMetrics = calculateWeeklyScore(myWeeklyData.subjectGoals);
    const partnerMetrics = calculateWeeklyScore(partnerWeeklyData.subjectGoals);

    let winnerName = userProfile.name;
    let winnerScore = myMetrics.finalScore;
    let isTie = false;

    if (partnerMetrics.finalScore > myMetrics.finalScore) {
      winnerName = userProfile.partnerName;
      winnerScore = partnerMetrics.finalScore;
    } else if (partnerMetrics.finalScore === myMetrics.finalScore) {
      isTie = true;
    }

    const activePeriodName = currentWeekInfo.activePeriod?.name || myWeeklyData.weekTitle;
    const nextWeekNumber = myWeeklyData.weekNumber + 1;

    const newRecord: PastWeekRecord = {
      weekId: `week-archive-${Date.now()}`,
      weekTitle: `${activePeriodName} - Final Result`,
      startDate: currentWeekInfo.activePeriod?.startDate || new Date().toISOString().split('T')[0],
      endDate: currentWeekInfo.activePeriod?.endDate || new Date().toISOString().split('T')[0],
      userMetrics: {
        userName: userProfile.name,
        totalTarget: myMetrics.totalTarget,
        totalCompleted: myMetrics.totalCompleted,
        completionRate: myMetrics.completionRate,
        bonusPoints: myMetrics.bonusPoints,
        finalScore: myMetrics.finalScore,
        notes: myWeeklyData.notes,
        subjectGoals: myWeeklyData.subjectGoals,
      },
      partnerMetrics: {
        partnerName: userProfile.partnerName,
        totalTarget: partnerMetrics.totalTarget,
        totalCompleted: partnerMetrics.totalCompleted,
        completionRate: partnerMetrics.completionRate,
        bonusPoints: partnerMetrics.bonusPoints,
        finalScore: partnerMetrics.finalScore,
        notes: partnerWeeklyData.notes,
        subjectGoals: partnerWeeklyData.subjectGoals,
      },
      winnerName,
      winnerScore,
      isTie,
      completedAt: new Date().toISOString().split('T')[0],
    };

    const updatedPast = [newRecord, ...pastWeeks];
    setPastWeeks(updatedPast);
    await persistPastWeeks(updatedPast);

    const myTrack = getTrackForName(userProfile.name, userProfile.track);
    const partnerTrack = getTrackForName(userProfile.partnerName, userProfile.partnerTrack);

    const newMyWeek = createInitialWeeklyData(`Current Week (${nextWeekNumber})`, nextWeekNumber, myTrack, 0);
    const newPartnerWeek = createInitialWeeklyData(
      `Current Week (${nextWeekNumber})`,
      nextWeekNumber,
      partnerTrack,
      0
    );

    const savedMy = await persistWeek(weekKeyFor(userProfile.name), newMyWeek);
    setMyWeeklyData(savedMy);
    setPartnerWeeklyData(newPartnerWeek);
    await persistWeek(weekKeyFor(userProfile.partnerName), newPartnerWeek);

    confetti({
      particleCount: 120,
      spread: 90,
      origin: { y: 0.3 },
      colors: ['#f59e0b', '#10b981', '#8b5cf6', '#ec4899'],
    });

    setIsSetupModalOpen(true);
  };

  // ----- إدارة فترات الأسبوع (يوسف فقط) -----
  const handleAddPeriod = async (name: string, startDate: string, endDate: string) => {
    if (!userProfile) return;
    const period = createPeriod(name, startDate, endDate, userProfile.name);
    const newConfig = addPeriod(scheduleConfig, period);
    setScheduleConfig(newConfig);
    await saveScheduleConfig(newConfig);
  };

  const handleUpdatePeriod = async (periodId: string, updates: { name?: string; startDate?: string; endDate?: string }) => {
    const newConfig = updatePeriod(scheduleConfig, periodId, updates);
    setScheduleConfig(newConfig);
    await saveScheduleConfig(newConfig);
  };

  const handleDeletePeriod = async (periodId: string) => {
    const newConfig = removePeriod(scheduleConfig, periodId);
    setScheduleConfig(newConfig);
    await saveScheduleConfig(newConfig);
  };

  // ----- شاشات الحالة -----
  if (!userProfile || isLoadingData) {
    return (
      <div className="min-h-screen text-slate-100 flex flex-col items-center justify-center gap-4">
        {isLoadingData && (
          <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-slate-900/90 border border-slate-800 text-xs font-semibold text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>جاري مزامنة بياناتك سحابياً...</span>
          </div>
        )}
        <LoginModal
          isOpen={isLoginModalOpen}
          onClose={() => setIsLoginModalOpen(false)}
          userProfile={
            userProfile || {
              ...PRESET_USERS.EMY,
              isLoggedIn: false,
            }
          }
          onSaveProfile={handleLoginProfile}
        />
      </div>
    );
  }

  if (!myWeeklyData || !partnerWeeklyData) {
    return (
      <div className="min-h-screen text-slate-100 flex items-center justify-center">
        <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-slate-900/90 border border-slate-800 text-xs font-semibold text-slate-300">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>جاري تحميل بيانات الأسبوع...</span>
        </div>
      </div>
    );
  }

  const myBacklogPendingCount = (myBacklogData?.items || []).reduce(
    (acc, item) => acc + (item.pendingCount || 0),
    0
  );

  return (
    <div className="min-h-screen text-slate-100 flex flex-col font-['Cairo',sans-serif]">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        userProfile={userProfile}
        backlogCount={myBacklogPendingCount}
        isFocusRunning={focusTimer.isRunning}
        isFocusOvertime={focusTimer.isOvertime}
        focusDisplayTime={focusTimer.displayTime}
        isPartnerFocusing={Boolean(partnerFocusData?.isFocusing)}
        onOpenLoginModal={() => setIsLoginModalOpen(true)}
        onOpenFirebaseModal={() => setIsFirebaseModalOpen(true)}
        onSwitchProfile={handleSwitchProfile}
        onResetNewWeek={handleResetNewWeek}
        onLogout={handleLogout}
      />

      <main
        className={`flex-1 w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-4 sm:pb-6 ${
          activeTab === 'PLANNER' ? 'max-w-[1440px]' : 'max-w-7xl'
        }`}
      >
        {(activeTab === 'MY_WEEK' || activeTab === 'PARTNER_WEEK') && (
          <>
            <WeekScheduleBanner
              userProfile={userProfile}
              scheduleConfig={scheduleConfig}
              currentWeekInfo={currentWeekInfo}
              onAddPeriod={handleAddPeriod}
              onUpdatePeriod={handleUpdatePeriod}
              onDeletePeriod={handleDeletePeriod}
            />

            <ChampionBanner
              latestWeek={latestWeek}
              onOpenHallOfFame={() => setActiveTab('HALL_OF_FAME')}
            />
          </>
        )}

        {activeTab === 'MY_WEEK' && (
          <MyWeekView
            weeklyData={myWeeklyData}
            isBeforeStart={!currentWeekInfo.hasActivePeriod}
            onUpdateWeeklyData={handleUpdateMyWeek}
            onOpenSetupModal={() => setIsSetupModalOpen(true)}
          />
        )}

        {activeTab === 'PARTNER_WEEK' && (
          <PartnerWeekView
            partnerData={partnerWeeklyData}
            userProfile={userProfile}
            userWeeklyData={myWeeklyData}
          />
        )}

        {activeTab === 'FOCUS' && (
          <FocusSessionsView
            myFocus={myFocusData || createInitialFocusData(userProfile.name)}
            partnerFocus={partnerFocusData || createInitialFocusData(userProfile.partnerName)}
            userProfile={userProfile}
            timer={focusTimer}
            pip={documentPiP}
            onUpdateDailyGoal={handleUpdateDailyFocusGoal}
          />
        )}

        {activeTab === 'PLANNER' && (
          <StudyRotationView
            rotationData={
              myRotationData ||
              createInitialRotationData(
                userProfile.name,
                getTrackForName(userProfile.name, userProfile.track)
              )
            }
            track={getTrackForName(userProfile.name, userProfile.track)}
            onUpdateRotation={handleUpdateMyRotation}
          />
        )}

        {activeTab === 'HISTORY' && <HistoryView pastWeeks={pastWeeks} userProfile={userProfile} />}
        {activeTab === 'HALL_OF_FAME' && <HallOfFameView pastWeeks={pastWeeks} userProfile={userProfile} />}
        {activeTab === 'BACKLOG' && myBacklogData && partnerBacklogData && (
          <BacklogView
            myBacklog={myBacklogData}
            partnerBacklog={partnerBacklogData}
            userProfile={userProfile}
            onUpdateMyBacklog={handleUpdateMyBacklog}
          />
        )}
      </main>

      <footer className="mt-auto border-t border-slate-800/70 pb-20 lg:pb-6 pt-5 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs">
          <div className="font-bold text-slate-300 tracking-wide">
            طول ما احنا في ضهر بعض هنوصل مع بعض ❤️
          </div>
          <div className="flex items-center gap-2 text-slate-400 font-semibold">
            <span className="text-emerald-400">إيمي أحمد</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-violet-400">يوسف اللواتي</span>
          </div>
        </div>
      </footer>

      <WeeklyGoalSetupModal
        isOpen={isSetupModalOpen}
        onClose={() => setIsSetupModalOpen(false)}
        weeklyData={myWeeklyData}
        onSaveWeeklyGoals={handleUpdateMyWeek}
      />

      <FirebaseConfigModal
        isOpen={isFirebaseModalOpen}
        onClose={() => setIsFirebaseModalOpen(false)}
      />

      {/* True Always-on-Top Document Picture-in-Picture Portal */}
      {documentPiP.pipContainer &&
        createPortal(
          <FocusPiPContent
            timer={focusTimer}
            onClose={documentPiP.closeMiniTimer}
            isCompact={documentPiP.isCompact}
            onToggleCompact={documentPiP.toggleCompactSize}
          />,
          documentPiP.pipContainer
        )}

      {/* Graceful Fallback: In-App Draggable Floating Mini Timer */}
      {documentPiP.isFallbackOpen && (
        <DraggableMiniTimer
          timer={focusTimer}
          onClose={documentPiP.closeMiniTimer}
          isCompact={documentPiP.isCompact}
          onToggleCompact={documentPiP.toggleCompactSize}
        />
      )}
    </div>
  );
}
