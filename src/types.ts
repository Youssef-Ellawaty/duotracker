export type TrackType = 'SCI_MATH' | 'SCI_BIO';

export interface SubjectGoal {
  subjectId: string;
  subjectNameAr: string;
  subjectNameEn: string;
  targetSessions: number; // 0 to 10
  completedSessions: number;
  iconName: string;
  color: string;
}

export interface UserProfile {
  id: string; // e.g. 'user_main' or 'user_partner'
  name: string;
  pin: string;
  track: TrackType;
  partnerName: string;
  partnerPin: string;
  partnerTrack: TrackType;
  isLoggedIn: boolean;
}

export interface WeeklyData {
  weekId: string;
  weekNumber: number;
  weekTitle: string;
  startDate: string;
  endDate: string;
  status: 'ACTIVE' | 'ARCHIVED';
  subjectGoals: SubjectGoal[];
  notes: string;
  lastUpdated: string;
  // Computed metrics cached for archive cards
  totalTarget: number;
  totalCompleted: number;
  completionRate: number; // Percentage 0-100%
  bonusPoints: number; // Bonus points count
  finalScore: number; // completionRate + bonusPoints
}

export interface PastWeekRecord {
  weekId: string;
  weekTitle: string;
  startDate: string;
  endDate: string;
  userMetrics: {
    userName: string;
    totalTarget: number;
    totalCompleted: number;
    completionRate: number;
    bonusPoints: number;
    finalScore: number;
    notes: string;
    subjectGoals: SubjectGoal[];
  };
  partnerMetrics: {
    partnerName: string;
    totalTarget: number;
    totalCompleted: number;
    completionRate: number;
    bonusPoints: number;
    finalScore: number;
    notes: string;
    subjectGoals: SubjectGoal[];
  };
  winnerName: string;
  winnerScore: number;
  isTie: boolean;
  completedAt: string;
}

export type TabView = 'MY_WEEK' | 'PARTNER_WEEK' | 'FOCUS' | 'PLANNER' | 'HISTORY' | 'HALL_OF_FAME' | 'BACKLOG';

export interface FocusDailyRecord {
  date: string; // YYYY-MM-DD (local date)
  totalMinutesToday: number;
  dailyGoalMinutes: number;
  completedSessionsCount: number;
}

export interface RemoteActiveTimerState {
  sessionId: string | null; // Unique ID per session instance to prevent double-saving across devices
  revision?: number; // Monotonic transaction revision counter (immune to device clock skew)
  status: FocusTimerStatus;
  targetDurationMs: number;
  startedAt: number | null; // Epoch ms when current active interval began
  accumulatedMs: number; // ms accumulated prior to current interval
  overtimeNotified: boolean;
  sessionStartTime: number | null; // Original session start timestamp
  sessionDate: string; // YYYY-MM-DD
  updatedAt: number; // Epoch ms of last timer action
  deviceId: string; // Browser/tab ID that authored the latest transition
}

export interface UserFocusData {
  userId: string;
  userName: string;
  todayDate: string; // YYYY-MM-DD
  totalMinutesToday: number;
  dailyGoalMinutes: number; // editable per user, default 360 mins (6 hours)
  completedSessionsCount: number;
  currentStreak: number; // consecutive days where totalMinutesToday >= dailyGoalMinutes
  isFocusing: boolean;
  isOvertime?: boolean;
  sessionStartTime: number | null; // Unix ms timestamp for live partner presence
  sessionTargetMinutes?: number | null;
  activeTimer?: RemoteActiveTimerState | null; // Real-time multi-device synced timer state
  lastSettledSessionId?: string | null; // Prevents duplicate credit when completing/resetting from multiple devices
  days: Record<string, FocusDailyRecord>; // Historical daily records keyed by YYYY-MM-DD
  lastUpdated: string;
}

export type FocusTimerStatus = 'IDLE' | 'RUNNING' | 'PAUSED' | 'OVERTIME';

export interface FocusTimerPersistedState {
  userId: string;
  sessionId?: string | null;
  status: FocusTimerStatus;
  targetDurationMs: number;
  startedAt: number | null; // Date.now() when current active interval began
  accumulatedMs: number; // ms accumulated prior to current interval
  overtimeNotified: boolean;
  sessionStartTime: number | null; // Original session start timestamp
  sessionDate: string; // YYYY-MM-DD when session started
  updatedAt?: number;
}

export interface SubjectBacklogItem {
  subjectId: string;
  subjectNameAr: string;
  subjectNameEn: string;
  pendingCount: number; // عدد السيشنات المتراكمة
  clearedCount: number; // عدد السيشنات التي تمت تصفيتها
  notes: string; // أسماء الدروس أو الفصول المتراكمة
  iconName: string;
  color: string;
}

export interface UserBacklogData {
  userId: string;
  userName: string;
  track: TrackType;
  lastUpdated: string;
  items: SubjectBacklogItem[];
}

export interface SubjectDef {
  id: string;
  nameAr: string;
  nameEn: string;
  tracks: TrackType[];
  iconName: string;
  color: string;
}

export type RotationItemType = 'LECTURE' | 'PRACTICE' | 'COMBINED' | 'CUSTOM';

export interface RotationItem {
  id: string;
  subjectId: string;
  subjectLabel: string;
  title: string;
  type: RotationItemType;
  durationMinutes?: number; // Optional estimated duration in minutes (e.g., 150 -> 2.5h, 45 -> 45m)
}

export interface RotationDayTemplate {
  dayNumber: number; // 1 to 7
  nickname: string; // Optional editable nickname
  items: RotationItem[];
}

export interface DailyTaskItem extends RotationItem {
  completed: boolean;
  source: 'TEMPLATE' | 'ONE_OFF';
  completedAt?: string | null;
}

export interface CompletedRotationLog {
  id: string;
  date: string; // YYYY-MM-DD
  dayNumber: number;
  completedCount: number;
  totalCount: number;
  finishedAt: string;
}

export interface UserRotationData {
  userId: string;
  userName: string;
  template: RotationDayTemplate[];
  activeDayNumber: number; // 1..7 currently selected for today
  activeDateKey: string; // YYYY-MM-DD (5 AM study-day cutoff)
  dailyTasks: DailyTaskItem[];
  lastCompletedDayNumber: number | null; // 1..7
  lastCompletedDate: string | null;
  completionHistory: CompletedRotationLog[];
  lastUpdated: string;
}

