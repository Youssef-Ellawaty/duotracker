import {
  DailyTaskItem,
  RotationDayTemplate,
  RotationItem,
  RotationItemType,
  UserRotationData,
} from '../types';
import { getLocalDateKey } from '../utils/focusHelpers';

export interface RotationSubjectPreset {
  id: string;
  labelAr: string;
  labelEn: string;
  rule: 'SPLIT_TWO' | 'COMBINED_ONE' | 'PRACTICE_ONE';
  defaultLectureMinutes?: number;
  defaultPracticeMinutes?: number;
  defaultCombinedMinutes?: number;
  accentHex: string;
  dotClass: string;
  cardTintClass: string;
  textClass: string;
  borderClass: string;
}

export const ROTATION_SUBJECT_PRESETS: RotationSubjectPreset[] = [
  {
    id: 'chemistry',
    labelAr: 'كيمستري',
    labelEn: 'Chemistry',
    rule: 'SPLIT_TWO',
    defaultLectureMinutes: 150, // 2.5h
    defaultPracticeMinutes: 90, // 1.5h
    accentHex: '#10b981',
    dotClass: 'bg-emerald-400',
    cardTintClass: 'bg-emerald-500/[0.06]',
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-500/20 hover:border-emerald-500/40',
  },
  {
    id: 'physics',
    labelAr: 'فيزكس',
    labelEn: 'Physics',
    rule: 'SPLIT_TWO',
    defaultLectureMinutes: 90, // 1.5h
    defaultPracticeMinutes: 90, // 1.5h
    accentHex: '#f59e0b',
    dotClass: 'bg-amber-400',
    cardTintClass: 'bg-amber-500/[0.06]',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-500/20 hover:border-amber-500/40',
  },
  {
    id: 'math',
    labelAr: 'ماث',
    labelEn: 'Math',
    rule: 'SPLIT_TWO',
    defaultLectureMinutes: 120, // 2h
    defaultPracticeMinutes: 90, // 1.5h
    accentHex: '#06b6d4',
    dotClass: 'bg-cyan-400',
    cardTintClass: 'bg-cyan-500/[0.06]',
    textClass: 'text-cyan-300',
    borderClass: 'border-cyan-500/20 hover:border-cyan-500/40',
  },
  {
    id: 'mechanics',
    labelAr: 'ميكا',
    labelEn: 'Mechanics',
    rule: 'SPLIT_TWO',
    defaultLectureMinutes: 120, // 2h
    defaultPracticeMinutes: 90, // 1.5h
    accentHex: '#818cf8',
    dotClass: 'bg-indigo-400',
    cardTintClass: 'bg-indigo-500/[0.07]',
    textClass: 'text-indigo-300',
    borderClass: 'border-indigo-500/25 hover:border-indigo-500/45',
  },
  {
    id: 'arabic',
    labelAr: 'عربي',
    labelEn: 'Arabic',
    rule: 'SPLIT_TWO',
    defaultLectureMinutes: 60, // 1h
    defaultPracticeMinutes: 90, // 1.5h
    accentHex: '#fb7185',
    dotClass: 'bg-rose-400',
    cardTintClass: 'bg-rose-500/[0.06]',
    textClass: 'text-rose-300',
    borderClass: 'border-rose-500/20 hover:border-rose-500/40',
  },
  {
    id: 'french',
    labelAr: 'فرنش',
    labelEn: 'French',
    rule: 'SPLIT_TWO',
    defaultLectureMinutes: 45, // 45m
    defaultPracticeMinutes: 90, // 1.5h
    accentHex: '#a78bfa',
    dotClass: 'bg-violet-400',
    cardTintClass: 'bg-violet-500/[0.06]',
    textClass: 'text-violet-300',
    borderClass: 'border-violet-500/20 hover:border-violet-500/40',
  },
  {
    id: 'english',
    labelAr: 'إنجلش',
    labelEn: 'English',
    rule: 'COMBINED_ONE',
    defaultCombinedMinutes: 90, // 1.5h
    accentHex: '#38bdf8',
    dotClass: 'bg-sky-400',
    cardTintClass: 'bg-sky-500/[0.06]',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-500/20 hover:border-sky-500/40',
  },
  {
    id: 'urt',
    labelAr: 'URT',
    labelEn: 'URT',
    rule: 'PRACTICE_ONE',
    defaultPracticeMinutes: 60, // 1h
    accentHex: '#e879f9',
    dotClass: 'bg-fuchsia-400',
    cardTintClass: 'bg-fuchsia-500/[0.06]',
    textClass: 'text-fuchsia-300',
    borderClass: 'border-fuchsia-500/20 hover:border-fuchsia-500/40',
  },
  {
    id: 'biology',
    labelAr: 'بايو',
    labelEn: 'Biology',
    rule: 'SPLIT_TWO',
    defaultLectureMinutes: 120,
    defaultPracticeMinutes: 90,
    accentHex: '#4ade80',
    dotClass: 'bg-green-400',
    cardTintClass: 'bg-green-500/[0.06]',
    textClass: 'text-green-300',
    borderClass: 'border-green-500/20 hover:border-green-500/40',
  },
  {
    id: 'geology',
    labelAr: 'جيو',
    labelEn: 'Geology',
    rule: 'SPLIT_TWO',
    defaultLectureMinutes: 90,
    defaultPracticeMinutes: 60,
    accentHex: '#fb923c',
    dotClass: 'bg-orange-400',
    cardTintClass: 'bg-orange-500/[0.06]',
    textClass: 'text-orange-300',
    borderClass: 'border-orange-500/20 hover:border-orange-500/40',
  },
];

export const CUSTOM_SUBJECT_STYLE = {
  id: 'custom',
  labelAr: 'عنصر مخصص',
  labelEn: 'Custom',
  accentHex: '#94a3b8',
  dotClass: 'bg-slate-400',
  cardTintClass: 'bg-slate-800/40',
  textClass: 'text-slate-300',
  borderClass: 'border-slate-700/70 hover:border-slate-600',
};

export function getSubjectPreset(subjectId: string): RotationSubjectPreset | undefined {
  return ROTATION_SUBJECT_PRESETS.find((s) => s.id === subjectId);
}

export function getSubjectVisuals(subjectId: string) {
  return getSubjectPreset(subjectId) || CUSTOM_SUBJECT_STYLE;
}

export function getItemTypeLabel(type: RotationItemType): string {
  switch (type) {
    case 'LECTURE':
      return 'شرح';
    case 'PRACTICE':
      return 'حل';
    case 'COMBINED':
      return 'شرح + حل';
    case 'CUSTOM':
    default:
      return 'عام';
  }
}

export function getItemTypeColorClass(type: RotationItemType): string {
  switch (type) {
    case 'LECTURE':
      return 'text-violet-300';
    case 'PRACTICE':
      return 'text-emerald-300';
    case 'COMBINED':
      return 'text-sky-300';
    case 'CUSTOM':
    default:
      return 'text-slate-300';
  }
}

export function formatRotationDuration(minutes?: number): string {
  if (!minutes || minutes <= 0) return '';
  if (minutes < 60) return `${minutes}m`;
  const hours = minutes / 60;
  if (Number.isInteger(hours)) return `${hours}h`;
  if (minutes % 15 === 0) {
    return `${parseFloat(hours.toFixed(2))}h`;
  }
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m}m`;
}

export function calculateDayTotalMinutes(items: RotationItem[]): number {
  return items.reduce((sum, item) => sum + (item.durationMinutes && item.durationMinutes > 0 ? item.durationMinutes : 0), 0);
}

export function createRotationItemId(prefix = 'rot'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Generates items following the exact smart rules:
 * - Standard subjects -> 2 separate items: شرح + حل
 * - English -> 1 combined item: إنجلش — شرح + حل
 * - URT -> 1 practice-only item: URT — حل
 * User may also override mode ('LECTURE' | 'PRACTICE' | 'COMBINED') when adding manually.
 */
export function generateItemsForSubject(
  subjectId: string,
  mode: 'AUTO' | 'LECTURE' | 'PRACTICE' | 'COMBINED' = 'AUTO',
  overrideMinutes?: { lecture?: number; practice?: number; combined?: number }
): RotationItem[] {
  const preset = getSubjectPreset(subjectId);
  if (!preset) return [];

  const makeLecture = (mins?: number): RotationItem => ({
    id: createRotationItemId('lec'),
    subjectId: preset.id,
    subjectLabel: preset.labelAr,
    title: `${preset.labelAr} — شرح`,
    type: 'LECTURE',
    durationMinutes: mins ?? preset.defaultLectureMinutes,
  });

  const makePractice = (mins?: number): RotationItem => ({
    id: createRotationItemId('prc'),
    subjectId: preset.id,
    subjectLabel: preset.labelAr,
    title: `${preset.labelAr} — حل`,
    type: 'PRACTICE',
    durationMinutes: mins ?? preset.defaultPracticeMinutes,
  });

  const makeCombined = (mins?: number): RotationItem => ({
    id: createRotationItemId('cmb'),
    subjectId: preset.id,
    subjectLabel: preset.labelAr,
    title: `${preset.labelAr} — شرح + حل`,
    type: 'COMBINED',
    durationMinutes: mins ?? preset.defaultCombinedMinutes ?? 90,
  });

  if (mode === 'LECTURE') return [makeLecture(overrideMinutes?.lecture)];
  if (mode === 'PRACTICE') return [makePractice(overrideMinutes?.practice)];
  if (mode === 'COMBINED') return [makeCombined(overrideMinutes?.combined)];

  // AUTO rule enforcement
  if (preset.rule === 'COMBINED_ONE') return [makeCombined(overrideMinutes?.combined)];
  if (preset.rule === 'PRACTICE_ONE') return [makePractice(overrideMinutes?.practice)];
  return [makeLecture(overrideMinutes?.lecture), makePractice(overrideMinutes?.practice)];
}

/**
 * Exact pre-populated default 7-Day Rotation Template specified by the user.
 */
export function createDefaultRotationTemplate(): RotationDayTemplate[] {
  const build = (dayNumber: number, nickname: string, items: RotationItem[]): RotationDayTemplate => ({
    dayNumber,
    nickname,
    items,
  });

  return [
    build(1, '', [
      ...generateItemsForSubject('chemistry'),
      ...generateItemsForSubject('french'),
      ...generateItemsForSubject('urt'),
    ]),
    build(2, '', [
      ...generateItemsForSubject('physics'),
      ...generateItemsForSubject('mechanics'),
      ...generateItemsForSubject('english'),
    ]),
    build(3, '', [
      ...generateItemsForSubject('chemistry'),
      ...generateItemsForSubject('arabic'),
    ]),
    build(4, '', [
      ...generateItemsForSubject('math'),
      ...generateItemsForSubject('french'),
      ...generateItemsForSubject('urt'),
    ]),
    build(5, '', [
      ...generateItemsForSubject('mechanics'),
      ...generateItemsForSubject('physics'),
      ...generateItemsForSubject('english'),
    ]),
    build(6, '', [
      ...generateItemsForSubject('chemistry'),
      ...generateItemsForSubject('french'),
    ]),
    build(7, '', [
      ...generateItemsForSubject('math'),
      ...generateItemsForSubject('arabic'),
    ]),
  ];
}

export function cloneTemplateToDailyTasks(day: RotationDayTemplate | undefined): DailyTaskItem[] {
  if (!day) return [];
  return day.items.map((item) => ({
    ...item,
    id: `task_${item.id}_${Math.random().toString(36).slice(2, 5)}`,
    completed: false,
    source: 'TEMPLATE' as const,
    completedAt: null,
  }));
}

export function getSuggestedNextDay(lastCompletedDayNumber: number | null): number {
  if (!lastCompletedDayNumber || lastCompletedDayNumber < 1 || lastCompletedDayNumber > 7) {
    return 1;
  }
  return lastCompletedDayNumber >= 7 ? 1 : lastCompletedDayNumber + 1;
}

export function createInitialRotationData(userName: string): UserRotationData {
  const template = createDefaultRotationTemplate();
  const todayKey = getLocalDateKey();
  return {
    userId: userName.toLowerCase().includes('emy') ? 'user_emy' : 'user_youssef',
    userName,
    template,
    activeDayNumber: 1,
    activeDateKey: todayKey,
    dailyTasks: cloneTemplateToDailyTasks(template[0]),
    lastCompletedDayNumber: null,
    lastCompletedDate: null,
    completionHistory: [],
    lastUpdated: new Date().toISOString(),
  };
}

/**
 * Ensures the loaded rotation object always has 7 valid Day columns (1..7)
 * and safely handles legacy/partial records.
 */
export function normalizeRotationData(raw: UserRotationData | null, userName: string): UserRotationData {
  if (!raw || !Array.isArray(raw.template) || raw.template.length === 0) {
    return createInitialRotationData(userName);
  }

  const byDay = new Map<number, RotationDayTemplate>();
  raw.template.forEach((d) => {
    if (d && d.dayNumber >= 1 && d.dayNumber <= 7) {
      byDay.set(d.dayNumber, {
        dayNumber: d.dayNumber,
        nickname: typeof d.nickname === 'string' ? d.nickname : '',
        items: Array.isArray(d.items) ? d.items : [],
      });
    }
  });

  const normalizedTemplate: RotationDayTemplate[] = [];
  for (let i = 1; i <= 7; i++) {
    normalizedTemplate.push(byDay.get(i) || { dayNumber: i, nickname: '', items: [] });
  }

  const safeActiveDay =
    raw.activeDayNumber >= 1 && raw.activeDayNumber <= 7 ? raw.activeDayNumber : 1;

  const dailyTasks = Array.isArray(raw.dailyTasks) ? raw.dailyTasks : [];
  const completionHistory = Array.isArray(raw.completionHistory)
    ? raw.completionHistory.slice(0, 30)
    : [];

  return {
    userId: raw.userId || (userName.toLowerCase().includes('emy') ? 'user_emy' : 'user_youssef'),
    userName: raw.userName || userName,
    template: normalizedTemplate,
    activeDayNumber: safeActiveDay,
    activeDateKey: raw.activeDateKey || getLocalDateKey(),
    dailyTasks,
    lastCompletedDayNumber:
      raw.lastCompletedDayNumber && raw.lastCompletedDayNumber >= 1 && raw.lastCompletedDayNumber <= 7
        ? raw.lastCompletedDayNumber
        : null,
    lastCompletedDate: raw.lastCompletedDate || null,
    completionHistory,
    lastUpdated: raw.lastUpdated || new Date().toISOString(),
  };
}
