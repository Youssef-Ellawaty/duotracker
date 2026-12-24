import React, { useState } from 'react';
import {
  Check,
  Plus,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  Sparkles,
  BookmarkPlus,
  History,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import {
  CompletedRotationLog,
  DailyTaskItem,
  RotationDayTemplate,
  RotationItemType,
} from '../../types';
import {
  calculateDayTotalMinutes,
  formatRotationDuration,
  getItemTypeColorClass,
  getItemTypeLabel,
  getSuggestedNextDay,
  getSubjectVisuals,
} from '../../data/rotationDefaults';

interface TodayChecklistPanelProps {
  template: RotationDayTemplate[];
  activeDayNumber: number;
  dailyTasks: DailyTaskItem[];
  lastCompletedDayNumber: number | null;
  lastCompletedDate: string | null;
  completionHistory: CompletedRotationLog[];
  onSelectDay: (dayNumber: number) => void;
  onToggleTask: (taskId: string) => void;
  onAddQuickOneOffTask: (title: string, type: RotationItemType) => void;
  onOpenAddSubjectToToday: () => void;
  onOpenEditTask: (task: DailyTaskItem) => void;
  onDeleteTask: (taskId: string) => void;
  onReorderTask: (taskId: string, direction: 'UP' | 'DOWN') => void;
  onPushTaskToTemplate: (task: DailyTaskItem) => void;
  onSyncFromTemplate: () => void;
  onFinishDay: () => void;
  onOpenBoardView: () => void;
}

const QUICK_TYPES: { id: RotationItemType; label: string }[] = [
  { id: 'CUSTOM', label: 'عام' },
  { id: 'LECTURE', label: 'شرح' },
  { id: 'PRACTICE', label: 'حل' },
];

export const TodayChecklistPanel: React.FC<TodayChecklistPanelProps> = ({
  template,
  activeDayNumber,
  dailyTasks,
  lastCompletedDayNumber,
  lastCompletedDate,
  completionHistory,
  onSelectDay,
  onToggleTask,
  onAddQuickOneOffTask,
  onOpenAddSubjectToToday,
  onOpenEditTask,
  onDeleteTask,
  onReorderTask,
  onPushTaskToTemplate,
  onSyncFromTemplate,
  onFinishDay,
  onOpenBoardView,
}) => {
  const [quickTitle, setQuickTitle] = useState('');
  const [quickType, setQuickType] = useState<RotationItemType>('CUSTOM');
  const [poppingTaskId, setPoppingTaskId] = useState<string | null>(null);
  const [pushedTaskId, setPushedTaskId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const [pendingSwitchDay, setPendingSwitchDay] = useState<number | null>(null);
  const [isFinishConfirmOpen, setIsFinishConfirmOpen] = useState(false);

  const suggestedDay = getSuggestedNextDay(lastCompletedDayNumber);
  const activeDayTemplate = template.find((d) => d.dayNumber === activeDayNumber);

  const totalCount = dailyTasks.length;
  const completedCount = dailyTasks.filter((t) => t.completed).length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const totalMinutes = calculateDayTotalMinutes(dailyTasks);
  const remainingMinutes = calculateDayTotalMinutes(dailyTasks.filter((t) => !t.completed));
  const hasAnyProgress = completedCount > 0 || dailyTasks.some((t) => t.source === 'ONE_OFF');
  const allCompleted = totalCount > 0 && completedCount === totalCount;

  const handleDayPillClick = (dayNumber: number) => {
    if (dayNumber === activeDayNumber) return;
    if (hasAnyProgress) {
      setPendingSwitchDay(dayNumber);
    } else {
      onSelectDay(dayNumber);
    }
  };

  const handleCheckClick = (taskId: string, wasCompleted: boolean) => {
    onToggleTask(taskId);
    if (!wasCompleted) {
      setPoppingTaskId(taskId);
      setTimeout(() => {
        setPoppingTaskId((prev) => (prev === taskId ? null : prev));
      }, 360);
    }
  };

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    onAddQuickOneOffTask(trimmed, quickType);
    setQuickTitle('');
  };

  const handleFinishClick = () => {
    if (totalCount > 0 && completedCount < totalCount) {
      setIsFinishConfirmOpen(true);
    } else {
      onFinishDay();
    }
  };

  const handlePushClick = (task: DailyTaskItem) => {
    onPushTaskToTemplate(task);
    setPushedTaskId(task.id);
    setTimeout(() => {
      setPushedTaskId((prev) => (prev === task.id ? null : prev));
    }, 1400);
  };

  return (
    <div className="space-y-4 max-w-4xl mx-auto" dir="rtl">
      {/* Day Selector Bar */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-white">
              اختار اليوم اللي هتمشي بيه النهارده
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {lastCompletedDayNumber ? (
                <>
                  <span>
                    آخر يوم مكتمل:{' '}
                    <strong className="text-slate-200 font-semibold" dir="ltr">
                      Day {lastCompletedDayNumber}
                    </strong>
                    {lastCompletedDate && (
                      <span className="text-slate-500 mr-1" dir="ltr">
                        ({lastCompletedDate})
                      </span>
                    )}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                </>
              ) : null}
              <span>
                المقترح النهارده:{' '}
                <strong className="text-emerald-400 font-bold" dir="ltr">
                  Day {suggestedDay}
                </strong>
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenBoardView}
            className="text-xs font-semibold text-slate-400 hover:text-emerald-300 transition-colors cursor-pointer self-start sm:self-auto"
          >
            تعديل جدول الـ 7 أيام ←
          </button>
        </div>

        {/* 7 Day Pills */}
        <div className="flex overflow-x-auto gap-2 pb-1 -mx-1 px-1 sm:grid sm:grid-cols-7 sm:overflow-visible">
          {template.map((day) => {
            const isActive = day.dayNumber === activeDayNumber;
            const isSuggested = day.dayNumber === suggestedDay;
            const isLastDone = day.dayNumber === lastCompletedDayNumber;

            return (
              <button
                key={day.dayNumber}
                type="button"
                onClick={() => handleDayPillClick(day.dayNumber)}
                className={`relative shrink-0 min-w-[78px] sm:min-w-0 py-2.5 px-2.5 rounded-xl border transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                  isActive
                    ? 'bg-emerald-500/18 border-emerald-400/60 text-white shadow-sm ring-1 ring-emerald-400/25'
                    : isSuggested
                      ? 'bg-slate-900/90 border-emerald-500/35 text-emerald-200 hover:bg-emerald-500/10'
                      : 'bg-slate-900/60 border-slate-800/80 text-slate-300 hover:border-slate-700 hover:text-white'
                }`}
              >
                <span
                  dir="ltr"
                  className="text-xs font-extrabold font-['Outfit'] tracking-tight"
                >
                  Day {day.dayNumber}
                </span>
                <span className="text-[10px] font-semibold leading-none h-3 flex items-center">
                  {isActive ? (
                    <span className="text-emerald-300">النهارده</span>
                  ) : isSuggested ? (
                    <span className="text-emerald-400/90">المقترح</span>
                  ) : isLastDone ? (
                    <span className="text-slate-500">اكتمل</span>
                  ) : day.nickname ? (
                    <span className="text-slate-500 truncate max-w-[66px]">{day.nickname}</span>
                  ) : (
                    <span className="text-slate-600 tabular-nums">{day.items.length} مهام</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Day Progress & Checklist Container */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        {/* Progress Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800/70 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg sm:text-xl font-extrabold text-white tracking-tight flex items-center gap-2">
                  <span dir="ltr" className="font-['Outfit']">
                    Day {activeDayNumber}
                  </span>
                  {activeDayTemplate?.nickname && (
                    <span className="text-sm font-semibold text-slate-400">
                      — {activeDayTemplate.nickname}
                    </span>
                  )}
                </h3>
                {allCompleted && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full">
                    <Sparkles className="w-3 h-3" />
                    عاش يا بطل!
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-400 tabular-nums">
                <span className="font-semibold text-slate-200">
                  {completedCount} / {totalCount} مهام مكتملة
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className={allCompleted ? 'text-emerald-400 font-bold' : 'text-slate-300 font-semibold'}>
                  {progressPct}%
                </span>
                {totalMinutes > 0 && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span>
                      المتبقي:{' '}
                      <strong dir="ltr" className="text-slate-200 font-semibold">
                        {remainingMinutes > 0 ? formatRotationDuration(remainingMinutes) : '0m'}
                      </strong>
                      <span className="text-slate-500">
                        {' '}/ <span dir="ltr">{formatRotationDuration(totalMinutes)}</span>
                      </span>
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onSyncFromTemplate}
                className="h-9 px-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer"
                title={`إعادة تحميل مهام Day ${activeDayNumber} من القالب المحفوظ`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">تحديث من القالب</span>
              </button>

              <button
                type="button"
                onClick={handleFinishClick}
                className={`h-9 px-4 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  allCompleted
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-sm shadow-emerald-500/25'
                    : 'bg-slate-800 hover:bg-emerald-500/20 text-slate-100 hover:text-emerald-200 border border-slate-700 hover:border-emerald-500/40'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>إنهاء اليوم</span>
              </button>
            </div>
          </div>

          {/* Crisp Progress Bar */}
          <div className="h-2 w-full rounded-full bg-slate-950/90 overflow-hidden border border-slate-800/80">
            <div
              className={`h-full rounded-full transition-all duration-300 ease-out ${
                allCompleted
                  ? 'bg-gradient-to-l from-emerald-300 via-emerald-400 to-teal-400'
                  : 'bg-gradient-to-l from-emerald-400 to-teal-500'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Google-Tasks-Style Checklist Rows */}
        <div className="divide-y divide-slate-800/60">
          {dailyTasks.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-300">
                مفيش مهام لليوم ده حالياً
              </p>
              <p className="text-xs text-slate-500">
                أضف مهمة سريعة بالأسفل أو اختار يوم تاني من الشريط اللي فوق.
              </p>
            </div>
          ) : (
            dailyTasks.map((task, idx) => {
              const visuals = getSubjectVisuals(task.subjectId);
              const isPopping = poppingTaskId === task.id;
              const isJustPushed = pushedTaskId === task.id;

              return (
                <div
                  key={task.id}
                  className={`group px-4 sm:px-5 py-3 flex items-center gap-3 transition-colors ${
                    task.completed
                      ? 'bg-slate-950/35'
                      : 'hover:bg-slate-800/25'
                  }`}
                >
                  {/* Circular Checkbox */}
                  <button
                    type="button"
                    onClick={() => handleCheckClick(task.id, task.completed)}
                    aria-label={task.completed ? `إلغاء إكمال ${task.title}` : `إكمال ${task.title}`}
                    className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                      isPopping ? 'scale-125' : 'scale-100'
                    } ${
                      task.completed
                        ? 'bg-emerald-500 border-emerald-400 text-slate-950 shadow-sm shadow-emerald-500/30'
                        : 'border-slate-600 hover:border-emerald-400 bg-slate-950/50 text-transparent hover:text-emerald-400/50'
                    }`}
                  >
                    <Check className={`w-3.5 h-3.5 stroke-[3] transition-transform ${task.completed ? 'scale-100' : 'scale-75'}`} />
                  </button>

                  {/* Task Body */}
                  <button
                    type="button"
                    onClick={() => handleCheckClick(task.id, task.completed)}
                    className="min-w-0 flex-1 text-right cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 transition-opacity ${visuals.dotClass} ${
                          task.completed ? 'opacity-35' : 'opacity-100'
                        }`}
                      />
                      <span
                        className={`text-sm font-semibold leading-snug transition-all break-words ${
                          task.completed
                            ? 'text-slate-500 line-through decoration-slate-600'
                            : 'text-slate-100'
                        }`}
                      >
                        {task.title}
                      </span>
                    </div>

                    <div className="mt-1 mr-4 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                      <span
                        className={`font-semibold ${
                          task.completed ? 'text-slate-600' : getItemTypeColorClass(task.type)
                        }`}
                      >
                        {getItemTypeLabel(task.type)}
                      </span>
                      {task.durationMinutes && task.durationMinutes > 0 && (
                        <>
                          <span aria-hidden="true" className="text-slate-700">·</span>
                          <span
                            dir="ltr"
                            className={`tabular-nums font-medium ${
                              task.completed ? 'text-slate-600' : 'text-slate-400'
                            }`}
                          >
                            {formatRotationDuration(task.durationMinutes)}
                          </span>
                        </>
                      )}
                      {task.source === 'ONE_OFF' && (
                        <>
                          <span aria-hidden="true" className="text-slate-700">·</span>
                          <span className="text-amber-400/80 font-medium">لليوم فقط</span>
                        </>
                      )}
                    </div>
                  </button>

                  {/* Task Actions */}
                  <div className="flex items-center gap-0.5 shrink-0 opacity-100 sm:opacity-45 sm:group-hover:opacity-100 transition-opacity">
                    {task.source === 'ONE_OFF' && (
                      <button
                        type="button"
                        onClick={() => handlePushClick(task)}
                        disabled={isJustPushed}
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                          isJustPushed
                            ? 'text-emerald-400 bg-emerald-500/15'
                            : 'text-slate-400 hover:text-emerald-300 hover:bg-slate-800/80'
                        }`}
                        title={`حفظ داخل قالب Day ${activeDayNumber}`}
                        aria-label={`حفظ داخل قالب Day ${activeDayNumber}`}
                      >
                        {isJustPushed ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <BookmarkPlus className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onReorderTask(task.id, 'UP')}
                      disabled={idx === 0}
                      className="p-1.5 rounded-lg hover:bg-slate-800/80 text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer disabled:cursor-default hidden sm:flex"
                      title="تحريك لأعلى"
                      aria-label="تحريك لأعلى"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onReorderTask(task.id, 'DOWN')}
                      disabled={idx === dailyTasks.length - 1}
                      className="p-1.5 rounded-lg hover:bg-slate-800/80 text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer disabled:cursor-default hidden sm:flex"
                      title="تحريك لأسفل"
                      aria-label="تحريك لأسفل"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenEditTask(task)}
                      className="p-1.5 rounded-lg hover:bg-slate-800/80 text-slate-400 hover:text-sky-300 cursor-pointer"
                      title="تعديل لليوم فقط"
                      aria-label="تعديل"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      className="p-1.5 rounded-lg hover:bg-slate-800/80 text-slate-400 hover:text-rose-300 cursor-pointer"
                      title="حذف من اليوم فقط"
                      aria-label="حذف"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Inline Quick-Add One-Off Task Footer */}
        <form
          onSubmit={handleQuickAddSubmit}
          className="p-3.5 sm:px-5 sm:py-4 border-t border-slate-800/80 bg-slate-950/45 space-y-2.5"
        >
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder="أضف مهمة سريعة لليوم فقط (مثال: مراجعة كويز، جيم)..."
                className="w-full h-10 px-3.5 rounded-xl bg-slate-900/90 border border-slate-800 focus:border-emerald-500/50 text-xs sm:text-sm text-white placeholder:text-slate-500"
              />
            </div>

            <div className="flex items-center gap-1.5 justify-between sm:justify-end">
              <div className="flex items-center bg-slate-900/80 border border-slate-800 rounded-lg p-0.5">
                {QUICK_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setQuickType(t.id)}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      quickType === t.id
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={!quickTitle.trim()}
                className="h-9 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-35 disabled:cursor-not-allowed text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة</span>
              </button>

              <button
                type="button"
                onClick={onOpenAddSubjectToToday}
                className="h-9 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-xs font-semibold cursor-pointer shrink-0"
                title="إضافة مادة بالقاعدة الذكية لليوم فقط"
              >
                + مادة
              </button>
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            أي تعديل أو إضافة هنا بتخص النهارده بس ومش بتأثر على قالب الـ 7 أيام (تقدر تحفظ أي مهمة مضافة للقالب من أيقونة الحفظ).
          </p>
        </form>
      </div>

      {/* Collapsible Recent Completion History */}
      {completionHistory.length > 0 && (
        <div className="glass-card rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="w-full px-4 sm:px-5 py-3 flex items-center justify-between text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <History className="w-3.5 h-3.5 text-emerald-400" />
              <span>سجل الأيام المنتهية ({completionHistory.length})</span>
            </span>
            {showHistory ? (
              <ChevronUp className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            )}
          </button>

          {showHistory && (
            <div className="border-t border-slate-800/70 divide-y divide-slate-800/50 max-h-56 overflow-y-auto">
              {completionHistory.slice(0, 12).map((entry) => (
                <div
                  key={entry.id}
                  className="px-4 sm:px-5 py-2.5 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span dir="ltr" className="font-bold text-emerald-300 font-['Outfit']">
                      Day {entry.dayNumber}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span dir="ltr" className="text-slate-400 tabular-nums">
                      {entry.date}
                    </span>
                  </div>
                  <span className="text-slate-300 font-semibold tabular-nums" dir="ltr">
                    {entry.completedCount} / {entry.totalCount}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Switch Day Confirmation Modal */}
      {pendingSwitchDay !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          dir="rtl"
          onClick={() => setPendingSwitchDay(null)}
        >
          <div
            className="w-full max-w-sm glass-panel rounded-2xl border border-slate-700/80 p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                <AlertTriangle className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">
                  تبديل إلى <span dir="ltr">Day {pendingSwitchDay}</span>؟
                </h4>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  عندك مهام متعلّمة أو مضافة النهارده في{' '}
                  <span dir="ltr">Day {activeDayNumber}</span>. لو بدّلت اليوم هتتحمل مهام اليوم الجديد غير مكتملة.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingSwitchDay(null)}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                رجوع
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectDay(pendingSwitchDay);
                  setPendingSwitchDay(null);
                }}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950 cursor-pointer"
              >
                تبديل اليوم
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Finish Day Confirmation Modal (when incomplete tasks remain) */}
      {isFinishConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          dir="rtl"
          onClick={() => setIsFinishConfirmOpen(false)}
        >
          <div
            className="w-full max-w-sm glass-panel rounded-2xl border border-slate-700/80 p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                <CheckCircle2 className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">
                  إنهاء <span dir="ltr">Day {activeDayNumber}</span>؟
                </h4>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  أكملت <strong className="text-white tabular-nums">{completedCount}</strong> من أصل{' '}
                  <strong className="text-white tabular-nums">{totalCount}</strong> مهام. هيتم تسجيل اليوم في السجل وتجهيز{' '}
                  <strong dir="ltr" className="text-emerald-300">
                    Day {getSuggestedNextDay(activeDayNumber)}
                  </strong>{' '}
                  كمهام جديدة.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsFinishConfirmOpen(false)}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                لسه شوية
              </button>
              <button
                type="button"
                onClick={() => {
                  onFinishDay();
                  setIsFinishConfirmOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950 cursor-pointer"
              >
                تأكيد الإنهاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
