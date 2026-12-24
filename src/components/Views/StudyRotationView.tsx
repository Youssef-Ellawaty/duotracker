import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import { ListChecks, LayoutGrid } from 'lucide-react';
import {
  CompletedRotationLog,
  DailyTaskItem,
  RotationItem,
  RotationItemType,
  UserRotationData,
} from '../../types';
import {
  cloneTemplateToDailyTasks,
  createDefaultRotationTemplate,
  createRotationItemId,
  getSuggestedNextDay,
} from '../../data/rotationDefaults';
import { getLocalDateKey } from '../../utils/focusHelpers';
import { TodayChecklistPanel } from '../Rotation/TodayChecklistPanel';
import { RotationBoardPanel } from '../Rotation/RotationBoardPanel';
import { RotationItemModal } from '../Rotation/RotationItemModal';

interface StudyRotationViewProps {
  rotationData: UserRotationData;
  onUpdateRotation: (next: UserRotationData) => void;
}

type ModalState =
  | { open: false }
  | { open: true; mode: 'ADD'; target: 'BOARD'; dayNumber: number }
  | { open: true; mode: 'EDIT'; target: 'BOARD'; dayNumber: number; item: RotationItem }
  | { open: true; mode: 'ADD'; target: 'TODAY' }
  | { open: true; mode: 'EDIT'; target: 'TODAY'; item: DailyTaskItem };

export const StudyRotationView: React.FC<StudyRotationViewProps> = ({
  rotationData,
  onUpdateRotation,
}) => {
  const [subView, setSubView] = useState<'TODAY' | 'BOARD'>('TODAY');
  const [modal, setModal] = useState<ModalState>({ open: false });

  const commit = (patch: Partial<UserRotationData>) => {
    onUpdateRotation({
      ...rotationData,
      ...patch,
      lastUpdated: new Date().toISOString(),
    });
  };

  const fireMicroConfetti = (intensity: 'TASK' | 'DAY') => {
    try {
      confetti({
        particleCount: intensity === 'DAY' ? 85 : 38,
        spread: intensity === 'DAY' ? 75 : 55,
        origin: { y: 0.65 },
        colors: ['#10b981', '#34d399', '#38bdf8', '#a78bfa'],
        disableForReducedMotion: true,
      });
    } catch {
      // Safe fallback
    }
  };

  // ---------- Template Board Handlers ----------

  const handleUpdateDayNickname = (dayNumber: number, nickname: string) => {
    const template = rotationData.template.map((d) =>
      d.dayNumber === dayNumber ? { ...d, nickname } : d
    );
    commit({ template });
  };

  const handleAddTemplateItems = (dayNumber: number, newItems: RotationItem[]) => {
    const template = rotationData.template.map((d) =>
      d.dayNumber === dayNumber ? { ...d, items: [...d.items, ...newItems] } : d
    );
    commit({ template });
  };

  const handleEditTemplateItem = (dayNumber: number, updatedItem: RotationItem) => {
    const template = rotationData.template.map((d) =>
      d.dayNumber === dayNumber
        ? { ...d, items: d.items.map((it) => (it.id === updatedItem.id ? updatedItem : it)) }
        : d
    );
    commit({ template });
  };

  const handleDeleteTemplateItem = (dayNumber: number, itemId: string) => {
    const template = rotationData.template.map((d) =>
      d.dayNumber === dayNumber
        ? { ...d, items: d.items.filter((it) => it.id !== itemId) }
        : d
    );
    commit({ template });
  };

  const handleReorderTemplateItem = (
    dayNumber: number,
    itemId: string,
    direction: 'UP' | 'DOWN'
  ) => {
    const template = rotationData.template.map((d) => {
      if (d.dayNumber !== dayNumber) return d;
      const idx = d.items.findIndex((it) => it.id === itemId);
      if (idx === -1) return d;
      const targetIdx = direction === 'UP' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= d.items.length) return d;
      const copy = [...d.items];
      const [moved] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, moved);
      return { ...d, items: copy };
    });
    commit({ template });
  };

  const handleMoveItemToDay = (
    fromDay: number,
    toDay: number,
    itemId: string,
    targetItemId?: string
  ) => {
    if (fromDay === toDay && !targetItemId) return;
    const sourceDayObj = rotationData.template.find((d) => d.dayNumber === fromDay);
    const movingItem = sourceDayObj?.items.find((it) => it.id === itemId);
    if (!movingItem) return;

    const template = rotationData.template.map((d) => {
      if (fromDay === toDay && d.dayNumber === fromDay) {
        const filtered = d.items.filter((it) => it.id !== itemId);
        const targetIdx = targetItemId
          ? filtered.findIndex((it) => it.id === targetItemId)
          : filtered.length;
        const insertAt = targetIdx >= 0 ? targetIdx : filtered.length;
        filtered.splice(insertAt, 0, movingItem);
        return { ...d, items: filtered };
      }
      if (d.dayNumber === fromDay) {
        return { ...d, items: d.items.filter((it) => it.id !== itemId) };
      }
      if (d.dayNumber === toDay) {
        const nextItems = [...d.items];
        if (targetItemId) {
          const targetIdx = nextItems.findIndex((it) => it.id === targetItemId);
          if (targetIdx >= 0) {
            nextItems.splice(targetIdx, 0, movingItem);
            return { ...d, items: nextItems };
          }
        }
        nextItems.push(movingItem);
        return { ...d, items: nextItems };
      }
      return d;
    });

    commit({ template });
  };

  const handleResetToDefault = () => {
    const freshTemplate = createDefaultRotationTemplate();
    const activeDayObj =
      freshTemplate.find((d) => d.dayNumber === rotationData.activeDayNumber) || freshTemplate[0];
    commit({
      template: freshTemplate,
      dailyTasks: cloneTemplateToDailyTasks(activeDayObj),
      activeDateKey: getLocalDateKey(),
    });
  };

  // ---------- Today Checklist Handlers ----------

  const handleSelectActiveDay = (dayNumber: number, switchToToday = false) => {
    const targetDay = rotationData.template.find((d) => d.dayNumber === dayNumber);
    commit({
      activeDayNumber: dayNumber,
      activeDateKey: getLocalDateKey(),
      dailyTasks: cloneTemplateToDailyTasks(targetDay),
    });
    if (switchToToday) {
      setSubView('TODAY');
    }
  };

  const handleSyncFromTemplate = () => {
    const targetDay = rotationData.template.find(
      (d) => d.dayNumber === rotationData.activeDayNumber
    );
    commit({
      activeDateKey: getLocalDateKey(),
      dailyTasks: cloneTemplateToDailyTasks(targetDay),
    });
  };

  const handleToggleDailyTask = (taskId: string) => {
    let becameAllDone = false;
    const prevAllDone =
      rotationData.dailyTasks.length > 0 &&
      rotationData.dailyTasks.every((t) => t.completed);

    const dailyTasks = rotationData.dailyTasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            completed: !t.completed,
            completedAt: !t.completed ? new Date().toISOString() : null,
          }
        : t
    );

    if (!prevAllDone && dailyTasks.length > 0 && dailyTasks.every((t) => t.completed)) {
      becameAllDone = true;
    }

    commit({ dailyTasks });
    if (becameAllDone) {
      fireMicroConfetti('TASK');
    }
  };

  const handleAddQuickOneOffTask = (title: string, type: RotationItemType) => {
    const newTask: DailyTaskItem = {
      id: createRotationItemId('oneoff'),
      subjectId: 'custom',
      subjectLabel: title,
      title,
      type,
      completed: false,
      source: 'ONE_OFF',
      completedAt: null,
    };
    commit({ dailyTasks: [...rotationData.dailyTasks, newTask] });
  };

  const handleAddTodayModalItems = (items: RotationItem[]) => {
    const newTasks: DailyTaskItem[] = items.map((item) => ({
      ...item,
      id: createRotationItemId('oneoff'),
      completed: false,
      source: 'ONE_OFF',
      completedAt: null,
    }));
    commit({ dailyTasks: [...rotationData.dailyTasks, ...newTasks] });
  };

  const handleEditDailyTask = (updatedItem: RotationItem) => {
    const dailyTasks = rotationData.dailyTasks.map((t) =>
      t.id === updatedItem.id ? { ...t, ...updatedItem } : t
    );
    commit({ dailyTasks });
  };

  const handleDeleteDailyTask = (taskId: string) => {
    const dailyTasks = rotationData.dailyTasks.filter((t) => t.id !== taskId);
    commit({ dailyTasks });
  };

  const handleReorderDailyTask = (taskId: string, direction: 'UP' | 'DOWN') => {
    const idx = rotationData.dailyTasks.findIndex((t) => t.id === taskId);
    if (idx === -1) return;
    const targetIdx = direction === 'UP' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= rotationData.dailyTasks.length) return;
    const copy = [...rotationData.dailyTasks];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    commit({ dailyTasks: copy });
  };

  const handlePushTaskToTemplate = (task: DailyTaskItem) => {
    const templateItem: RotationItem = {
      id: createRotationItemId('tpl'),
      subjectId: task.subjectId,
      subjectLabel: task.subjectLabel,
      title: task.title,
      type: task.type,
      ...(task.durationMinutes ? { durationMinutes: task.durationMinutes } : {}),
    };
    const template = rotationData.template.map((d) =>
      d.dayNumber === rotationData.activeDayNumber
        ? { ...d, items: [...d.items, templateItem] }
        : d
    );
    const dailyTasks = rotationData.dailyTasks.map((t) =>
      t.id === task.id ? { ...t, source: 'TEMPLATE' as const } : t
    );
    commit({ template, dailyTasks });
  };

  const handleFinishDay = () => {
    const completedDay = rotationData.activeDayNumber;
    const nextDay = getSuggestedNextDay(completedDay);
    const nextDayTemplate = rotationData.template.find((d) => d.dayNumber === nextDay);
    const todayKey = getLocalDateKey();

    const logEntry: CompletedRotationLog = {
      id: createRotationItemId('done'),
      date: todayKey,
      dayNumber: completedDay,
      completedCount: rotationData.dailyTasks.filter((t) => t.completed).length,
      totalCount: rotationData.dailyTasks.length,
      finishedAt: new Date().toISOString(),
    };

    commit({
      lastCompletedDayNumber: completedDay,
      lastCompletedDate: todayKey,
      completionHistory: [logEntry, ...(rotationData.completionHistory || [])].slice(0, 30),
      activeDayNumber: nextDay,
      activeDateKey: todayKey,
      dailyTasks: cloneTemplateToDailyTasks(nextDayTemplate),
    });

    fireMicroConfetti('DAY');
  };

  // ---------- Modal Submit Routing ----------

  const handleModalSubmit = (items: RotationItem[]) => {
    if (!modal.open || items.length === 0) return;

    if (modal.target === 'BOARD') {
      if (modal.mode === 'ADD') {
        handleAddTemplateItems(modal.dayNumber, items);
      } else {
        handleEditTemplateItem(modal.dayNumber, items[0]);
      }
    } else {
      if (modal.mode === 'ADD') {
        handleAddTodayModalItems(items);
      } else {
        handleEditDailyTask(items[0]);
      }
    }
  };

  const suggestedDay = getSuggestedNextDay(rotationData.lastCompletedDayNumber);

  return (
    <div className="space-y-5" dir="rtl">
      {/* Module Header & Segmented Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            جدول الـ 7 أيام ومهام النهارده
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>دوران مرن غير مرتبط بأيام الأسبوع</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>
              المقترح:{' '}
              <strong dir="ltr" className="text-emerald-400 font-bold">
                Day {suggestedDay}
              </strong>
            </span>
          </p>
        </div>

        {/* Sleek Segmented Switch */}
        <div className="grid grid-cols-2 sm:inline-flex p-1 rounded-xl bg-slate-950/85 border border-slate-800/80 gap-1 self-stretch sm:self-auto">
          <button
            type="button"
            onClick={() => setSubView('TODAY')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subView === 'TODAY'
                ? 'bg-emerald-500/18 text-emerald-200 ring-1 ring-emerald-500/35 shadow-sm'
                : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/60'
            }`}
          >
            <ListChecks className={`w-3.5 h-3.5 ${subView === 'TODAY' ? 'text-emerald-400' : 'text-slate-500'}`} />
            <span>مهام النهارده</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('BOARD')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subView === 'BOARD'
                ? 'bg-emerald-500/18 text-emerald-200 ring-1 ring-emerald-500/35 shadow-sm'
                : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/60'
            }`}
          >
            <LayoutGrid className={`w-3.5 h-3.5 ${subView === 'BOARD' ? 'text-emerald-400' : 'text-slate-500'}`} />
            <span>جدول الـ 7 أيام</span>
          </button>
        </div>
      </div>

      {/* Active Sub-View */}
      {subView === 'TODAY' ? (
        <TodayChecklistPanel
          template={rotationData.template}
          activeDayNumber={rotationData.activeDayNumber}
          dailyTasks={rotationData.dailyTasks}
          lastCompletedDayNumber={rotationData.lastCompletedDayNumber}
          lastCompletedDate={rotationData.lastCompletedDate}
          completionHistory={rotationData.completionHistory || []}
          onSelectDay={(dayNumber) => handleSelectActiveDay(dayNumber, false)}
          onToggleTask={handleToggleDailyTask}
          onAddQuickOneOffTask={handleAddQuickOneOffTask}
          onOpenAddSubjectToToday={() =>
            setModal({ open: true, mode: 'ADD', target: 'TODAY' })
          }
          onOpenEditTask={(task) =>
            setModal({ open: true, mode: 'EDIT', target: 'TODAY', item: task })
          }
          onDeleteTask={handleDeleteDailyTask}
          onReorderTask={handleReorderDailyTask}
          onPushTaskToTemplate={handlePushTaskToTemplate}
          onSyncFromTemplate={handleSyncFromTemplate}
          onFinishDay={handleFinishDay}
          onOpenBoardView={() => setSubView('BOARD')}
        />
      ) : (
        <RotationBoardPanel
          template={rotationData.template}
          activeDayNumber={rotationData.activeDayNumber}
          onSetActiveDay={(dayNumber) => handleSelectActiveDay(dayNumber, true)}
          onUpdateDayNickname={handleUpdateDayNickname}
          onOpenAddModal={(dayNumber) =>
            setModal({ open: true, mode: 'ADD', target: 'BOARD', dayNumber })
          }
          onOpenEditModal={(dayNumber, item) =>
            setModal({ open: true, mode: 'EDIT', target: 'BOARD', dayNumber, item })
          }
          onDeleteItem={handleDeleteTemplateItem}
          onReorderItem={handleReorderTemplateItem}
          onMoveItemToDay={handleMoveItemToDay}
          onResetToDefault={handleResetToDefault}
        />
      )}

      {/* Add / Edit Item Modal */}
      <RotationItemModal
        isOpen={modal.open}
        mode={modal.open ? modal.mode : 'ADD'}
        contextLabel={
          modal.open
            ? modal.target === 'BOARD'
              ? `Day ${modal.dayNumber}`
              : `مهام النهارده (Day ${rotationData.activeDayNumber})`
            : ''
        }
        editingItem={modal.open && modal.mode === 'EDIT' ? modal.item : null}
        onClose={() => setModal({ open: false })}
        onSubmitItems={handleModalSubmit}
      />
    </div>
  );
};
