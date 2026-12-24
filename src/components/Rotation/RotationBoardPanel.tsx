import React, { useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  ArrowRightLeft,
  Check,
  RotateCcw,
  GripVertical,
  LayoutGrid,
  Columns,
  Play,
  AlertTriangle,
} from 'lucide-react';
import { RotationDayTemplate, RotationItem } from '../../types';
import {
  calculateDayTotalMinutes,
  formatRotationDuration,
  getItemTypeColorClass,
  getItemTypeLabel,
  getSubjectVisuals,
} from '../../data/rotationDefaults';

interface RotationBoardPanelProps {
  template: RotationDayTemplate[];
  activeDayNumber: number;
  onSetActiveDay: (dayNumber: number) => void;
  onUpdateDayNickname: (dayNumber: number, nickname: string) => void;
  onOpenAddModal: (dayNumber: number) => void;
  onOpenEditModal: (dayNumber: number, item: RotationItem) => void;
  onDeleteItem: (dayNumber: number, itemId: string) => void;
  onReorderItem: (dayNumber: number, itemId: string, direction: 'UP' | 'DOWN') => void;
  onMoveItemToDay: (fromDay: number, toDay: number, itemId: string, targetItemId?: string) => void;
  onResetToDefault: () => void;
}

interface DragPayload {
  fromDay: number;
  itemId: string;
}

export const RotationBoardPanel: React.FC<RotationBoardPanelProps> = ({
  template,
  activeDayNumber,
  onSetActiveDay,
  onUpdateDayNickname,
  onOpenAddModal,
  onOpenEditModal,
  onDeleteItem,
  onReorderItem,
  onMoveItemToDay,
  onResetToDefault,
}) => {
  const [layoutMode, setLayoutMode] = useState<'GRID' | 'STRIP'>('GRID');
  const [editingNicknameDay, setEditingNicknameDay] = useState<number | null>(null);
  const [nicknameDraft, setNicknameDraft] = useState<string>('');
  const [moveMenuItemKey, setMoveMenuItemKey] = useState<string | null>(null);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [dropTargetDay, setDropTargetDay] = useState<number | null>(null);
  const [dropTargetItemId, setDropTargetItemId] = useState<string | null>(null);

  const startNicknameEdit = (day: RotationDayTemplate) => {
    setEditingNicknameDay(day.dayNumber);
    setNicknameDraft(day.nickname || '');
  };

  const commitNicknameEdit = (dayNumber: number) => {
    onUpdateDayNickname(dayNumber, nicknameDraft.trim());
    setEditingNicknameDay(null);
  };

  const handleDragStart = (e: React.DragEvent, fromDay: number, itemId: string) => {
    const payload: DragPayload = { fromDay, itemId };
    setDragPayload(payload);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', JSON.stringify(payload));
  };

  const handleDragEnd = () => {
    setDragPayload(null);
    setDropTargetDay(null);
    setDropTargetItemId(null);
  };

  const readPayload = (e: React.DragEvent): DragPayload | null => {
    if (dragPayload) return dragPayload;
    try {
      const parsed = JSON.parse(e.dataTransfer.getData('text/plain')) as DragPayload;
      if (parsed && typeof parsed.fromDay === 'number' && typeof parsed.itemId === 'string') {
        return parsed;
      }
    } catch {
      return null;
    }
    return null;
  };

  const handleColumnDrop = (e: React.DragEvent, toDay: number) => {
    e.preventDefault();
    const payload = readPayload(e);
    if (payload) {
      onMoveItemToDay(payload.fromDay, toDay, payload.itemId);
    }
    handleDragEnd();
  };

  const handleCardDrop = (e: React.DragEvent, toDay: number, targetItemId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const payload = readPayload(e);
    if (payload && !(payload.fromDay === toDay && payload.itemId === targetItemId)) {
      onMoveItemToDay(payload.fromDay, toDay, payload.itemId, targetItemId);
    }
    handleDragEnd();
  };

  const totalWeeklyMinutes = template.reduce((sum, d) => sum + calculateDayTotalMinutes(d.items), 0);
  const totalWeeklyItems = template.reduce((sum, d) => sum + d.items.length, 0);

  return (
    <div className="space-y-4" dir="rtl" onClick={() => moveMenuItemKey && setMoveMenuItemKey(null)}>
      {/* Board Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400">
          <span className="font-semibold text-slate-200">جدول الدوران المرن (7 أيام)</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="tabular-nums">{totalWeeklyItems} عنصر</span>
          {totalWeeklyMinutes > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="tabular-nums" dir="ltr">{formatRotationDuration(totalWeeklyMinutes)}</span>
            </>
          )}
          <span aria-hidden="true" className="hidden md:inline text-slate-600">·</span>
          <span className="hidden md:inline text-slate-500">اسحب الكروت بين الأيام أو عدّل كل يوم بحرية</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Desktop Layout Toggle */}
          <div className="hidden lg:flex items-center bg-slate-950/80 border border-slate-800/80 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setLayoutMode('GRID')}
              className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                layoutMode === 'GRID'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="عرض شبكة مرنة"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>شبكة</span>
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('STRIP')}
              className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                layoutMode === 'STRIP'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="عرض 7 أعمدة جنباً إلى جنب"
            >
              <Columns className="w-3.5 h-3.5" />
              <span>7 أعمدة</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsResetConfirmOpen(true)}
            className="h-8 px-3 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-amber-500/40 text-xs font-semibold text-slate-300 hover:text-amber-300 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>إعادة للافتراضي</span>
          </button>
        </div>
      </div>

      {/* 7-Day Columns */}
      <div
        className={
          layoutMode === 'STRIP'
            ? 'flex overflow-x-auto snap-x snap-mandatory gap-3 pb-3 -mx-3 px-3 sm:mx-0 sm:px-0'
            : 'flex overflow-x-auto snap-x snap-mandatory gap-3 pb-3 -mx-3 px-3 lg:mx-0 lg:px-0 lg:pb-0 lg:grid lg:grid-cols-3 xl:grid-cols-4 lg:gap-3.5'
        }
      >
        {template.map((day) => {
          const isTodayActive = day.dayNumber === activeDayNumber;
          const totalMins = calculateDayTotalMinutes(day.items);
          const isDropZone = dropTargetDay === day.dayNumber && dragPayload?.fromDay !== day.dayNumber;

          return (
            <section
              key={day.dayNumber}
              onDragOver={(e) => {
                e.preventDefault();
                if (dropTargetDay !== day.dayNumber) {
                  setDropTargetDay(day.dayNumber);
                }
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setDropTargetDay((prev) => (prev === day.dayNumber ? null : prev));
                }
              }}
              onDrop={(e) => handleColumnDrop(e, day.dayNumber)}
              className={`flex flex-col rounded-2xl border transition-colors ${
                layoutMode === 'STRIP'
                  ? 'w-[84vw] max-w-[300px] lg:w-[260px] shrink-0 snap-start'
                  : 'w-[84vw] max-w-[310px] shrink-0 snap-start lg:w-auto lg:max-w-none'
              } ${
                isDropZone
                  ? 'bg-emerald-500/[0.08] border-emerald-400/60 ring-1 ring-emerald-400/30'
                  : isTodayActive
                    ? 'glass-card-emerald'
                    : 'glass-card'
              }`}
            >
              {/* Column Header */}
              <div className="p-3.5 pb-3 border-b border-slate-800/70 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3
                        dir="ltr"
                        className="text-sm font-extrabold text-white tracking-tight font-['Outfit']"
                      >
                        Day {day.dayNumber}
                      </h3>
                      {isTodayActive && (
                        <span className="text-[10px] font-bold text-emerald-300 bg-emerald-500/15 px-1.5 py-0.5 rounded-md">
                          مفعّل
                        </span>
                      )}
                    </div>

                    {/* Editable Nickname */}
                    {editingNicknameDay === day.dayNumber ? (
                      <div className="flex items-center gap-1 mt-1.5">
                        <input
                          type="text"
                          value={nicknameDraft}
                          onChange={(e) => setNicknameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitNicknameEdit(day.dayNumber);
                            if (e.key === 'Escape') setEditingNicknameDay(null);
                          }}
                          onBlur={() => commitNicknameEdit(day.dayNumber)}
                          placeholder="اسم اختياري لليوم..."
                          autoFocus
                          maxLength={28}
                          className="w-full px-2 py-1 rounded-lg bg-slate-950/90 border border-emerald-500/50 text-[11px] text-white placeholder:text-slate-500"
                        />
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            commitNicknameEdit(day.dayNumber);
                          }}
                          className="p-1 rounded-md bg-emerald-500/20 text-emerald-300 cursor-pointer shrink-0"
                          aria-label="حفظ الاسم"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startNicknameEdit(day)}
                        className="group/nick mt-1 flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 transition-colors cursor-pointer max-w-full"
                        title="اضغط لإضافة أو تعديل اسم اليوم"
                      >
                        <span className="truncate">
                          {day.nickname || 'أضف اسماً اختيارياً'}
                        </span>
                        <Pencil className="w-2.5 h-2.5 opacity-0 group-hover/nick:opacity-70 shrink-0" />
                      </button>
                    )}
                  </div>

                  {/* Activate Today Button */}
                  <button
                    type="button"
                    onClick={() => onSetActiveDay(day.dayNumber)}
                    className={`h-7 px-2.5 rounded-lg text-[10.5px] font-bold transition-colors flex items-center gap-1 shrink-0 cursor-pointer ${
                      isTodayActive
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/35 hover:bg-emerald-500/30'
                        : 'bg-slate-900/90 hover:bg-emerald-500/15 text-slate-300 hover:text-emerald-200 border border-slate-800 hover:border-emerald-500/35'
                    }`}
                    title={`تفعيل Day ${day.dayNumber} في مهام النهارده`}
                  >
                    <Play className="w-2.5 h-2.5 fill-current" />
                    <span>{isTodayActive ? 'افتح' : 'تفعيل لليوم'}</span>
                  </button>
                </div>

                {/* Unboxed stats */}
                <div className="flex items-center gap-2 text-[11px] text-slate-400 tabular-nums">
                  <span>{day.items.length} عناصر</span>
                  {totalMins > 0 && (
                    <>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span dir="ltr" className="text-slate-300 font-semibold">
                        {formatRotationDuration(totalMins)}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Column Cards */}
              <div className="p-2.5 space-y-2 flex-1 min-h-[120px]">
                {day.items.length === 0 ? (
                  <div className="h-full min-h-[96px] rounded-xl border border-dashed border-slate-800/90 flex items-center justify-center text-xs text-slate-500">
                    يوم فاضي — أضف مواد أو اسحبها هنا
                  </div>
                ) : (
                  day.items.map((item, idx) => {
                    const visuals = getSubjectVisuals(item.subjectId);
                    const moveKey = `${day.dayNumber}:${item.id}`;
                    const isMoveOpen = moveMenuItemKey === moveKey;
                    const isDragging =
                      dragPayload?.fromDay === day.dayNumber && dragPayload?.itemId === item.id;
                    const isCardDropTarget =
                      dropTargetDay === day.dayNumber &&
                      dropTargetItemId === item.id &&
                      !isDragging;

                    return (
                      <div
                        key={item.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, day.dayNumber, item.id)}
                        onDragEnd={handleDragEnd}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setDropTargetDay(day.dayNumber);
                          setDropTargetItemId(item.id);
                        }}
                        onDrop={(e) => handleCardDrop(e, day.dayNumber, item.id)}
                        className={`relative group rounded-xl border px-2.5 py-2 transition-all ${
                          visuals.cardTintClass
                        } ${visuals.borderClass} ${
                          isDragging ? 'opacity-40 scale-[0.98]' : ''
                        } ${isCardDropTarget ? 'ring-2 ring-emerald-400/70' : ''}`}
                      >
                        <div className="flex items-start gap-2">
                          <GripVertical className="w-3.5 h-3.5 mt-0.5 text-slate-600 group-hover:text-slate-400 shrink-0 cursor-grab active:cursor-grabbing hidden sm:block" />
                          <span
                            className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${visuals.dotClass}`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs font-bold text-slate-100 leading-snug break-words">
                                {item.title}
                              </span>
                              {item.durationMinutes && item.durationMinutes > 0 && (
                                <span
                                  dir="ltr"
                                  className="text-[11px] font-semibold text-slate-300 tabular-nums shrink-0"
                                >
                                  {formatRotationDuration(item.durationMinutes)}
                                </span>
                              )}
                            </div>

                            <div className="mt-1.5 flex items-center justify-between gap-2">
                              <span
                                className={`text-[10.5px] font-semibold ${getItemTypeColorClass(item.type)}`}
                              >
                                {getItemTypeLabel(item.type)}
                              </span>

                              {/* Compact Controls */}
                              <div className="flex items-center gap-0.5 opacity-100 sm:opacity-60 sm:group-hover:opacity-100 transition-opacity">
                                <button
                                  type="button"
                                  onClick={() => onReorderItem(day.dayNumber, item.id, 'UP')}
                                  disabled={idx === 0}
                                  className="p-1 rounded hover:bg-slate-900/70 text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer disabled:cursor-default"
                                  title="تحريك لأعلى"
                                  aria-label="تحريك لأعلى"
                                >
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onReorderItem(day.dayNumber, item.id, 'DOWN')}
                                  disabled={idx === day.items.length - 1}
                                  className="p-1 rounded hover:bg-slate-900/70 text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer disabled:cursor-default"
                                  title="تحريك لأسفل"
                                  aria-label="تحريك لأسفل"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setMoveMenuItemKey(isMoveOpen ? null : moveKey);
                                  }}
                                  className={`p-1 rounded hover:bg-slate-900/70 transition-colors cursor-pointer ${
                                    isMoveOpen ? 'text-emerald-300 bg-slate-900/80' : 'text-slate-400 hover:text-emerald-300'
                                  }`}
                                  title="نقل إلى يوم آخر"
                                  aria-label="نقل إلى يوم آخر"
                                >
                                  <ArrowRightLeft className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenEditModal(day.dayNumber, item)}
                                  className="p-1 rounded hover:bg-slate-900/70 text-slate-400 hover:text-sky-300 cursor-pointer"
                                  title="تعديل"
                                  aria-label="تعديل"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteItem(day.dayNumber, item.id)}
                                  className="p-1 rounded hover:bg-slate-900/70 text-slate-400 hover:text-rose-300 cursor-pointer"
                                  title="حذف"
                                  aria-label="حذف"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Move to Day Popover */}
                        {isMoveOpen && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="mt-2 pt-2 border-t border-slate-700/60"
                          >
                            <div className="text-[10px] font-semibold text-slate-400 mb-1.5">
                              نقل إلى:
                            </div>
                            <div className="grid grid-cols-4 gap-1" dir="ltr">
                              {template.map((target) => {
                                const isSame = target.dayNumber === day.dayNumber;
                                return (
                                  <button
                                    key={target.dayNumber}
                                    type="button"
                                    disabled={isSame}
                                    onClick={() => {
                                      onMoveItemToDay(day.dayNumber, target.dayNumber, item.id);
                                      setMoveMenuItemKey(null);
                                    }}
                                    className={`py-1 px-1.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                                      isSame
                                        ? 'bg-slate-900/40 text-slate-600 cursor-default'
                                        : 'bg-slate-900/90 hover:bg-emerald-500/20 text-slate-200 hover:text-emerald-200 border border-slate-700/70'
                                    }`}
                                  >
                                    D{target.dayNumber}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Column Footer */}
              <div className="p-2.5 pt-0">
                <button
                  type="button"
                  onClick={() => onOpenAddModal(day.dayNumber)}
                  className="w-full py-2 px-3 rounded-xl border border-dashed border-slate-700/80 hover:border-emerald-500/45 bg-slate-950/35 hover:bg-emerald-500/[0.06] text-xs font-semibold text-slate-400 hover:text-emerald-300 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة مادة / عنصر</span>
                </button>
              </div>
            </section>
          );
        })}
      </div>

      {/* Reset Confirmation Modal */}
      {isResetConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          dir="rtl"
          onClick={() => setIsResetConfirmOpen(false)}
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
                <h4 className="text-sm font-bold text-white">إعادة ضبط الجدول الافتراضي؟</h4>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  هيتم استرجاع جدول الـ 7 أيام الأساسي (Day 1 → Day 7) واستبدال أي تعديلات عملتها في القالب.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsResetConfirmOpen(false)}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetToDefault();
                  setIsResetConfirmOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950 cursor-pointer"
              >
                تأكيد الاسترجاع
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
