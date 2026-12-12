import React, { useState } from 'react';
import {
  Layers,
  Plus,
  Minus,
  CheckCircle2,
  FileText,
  Users,
  Check,
} from 'lucide-react';
import { SubjectBacklogItem, UserBacklogData, UserProfile } from '../../types';
import { SubjectIcon } from '../SubjectIcon';
import confetti from 'canvas-confetti';

interface BacklogViewProps {
  myBacklog: UserBacklogData;
  partnerBacklog: UserBacklogData;
  userProfile: UserProfile;
  onUpdateMyBacklog: (updated: UserBacklogData) => void;
}

export const BacklogView: React.FC<BacklogViewProps> = ({
  myBacklog,
  partnerBacklog,
  userProfile,
  onUpdateMyBacklog,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'MY_BACKLOG' | 'PARTNER_BACKLOG'>('MY_BACKLOG');
  const [editingNotesSubjectId, setEditingNotesSubjectId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState<string>('');

  const currentData = activeSubTab === 'MY_BACKLOG' ? myBacklog : partnerBacklog;
  const isReadOnly = activeSubTab === 'PARTNER_BACKLOG';

  const totalPending = (currentData.items || []).reduce((acc, item) => acc + (item.pendingCount || 0), 0);
  const totalCleared = (currentData.items || []).reduce((acc, item) => acc + (item.clearedCount || 0), 0);

  const handleIncrement = (subjectId: string, delta: number = 1) => {
    if (isReadOnly) return;
    const updatedItems = myBacklog.items.map((item) =>
      item.subjectId === subjectId
        ? { ...item, pendingCount: Math.max(0, (item.pendingCount || 0) + delta) }
        : item
    );
    onUpdateMyBacklog({ ...myBacklog, items: updatedItems });
  };

  const handleDecrement = (subjectId: string) => {
    if (isReadOnly) return;
    let didCelebrate = false;

    const updatedItems = myBacklog.items.map((item) => {
      if (item.subjectId === subjectId) {
        const currentPending = item.pendingCount || 0;
        if (currentPending <= 0) return item;
        didCelebrate = true;
        return {
          ...item,
          pendingCount: currentPending - 1,
          clearedCount: (item.clearedCount || 0) + 1,
        };
      }
      return item;
    });

    if (didCelebrate) {
      confetti({
        particleCount: 40,
        spread: 50,
        origin: { y: 0.7 },
        colors: ['#10b981', '#34d399', '#f59e0b'],
      });
    }

    onUpdateMyBacklog({ ...myBacklog, items: updatedItems });
  };

  const handleClearSubject = (subjectId: string) => {
    if (isReadOnly) return;
    const item = myBacklog.items.find((i) => i.subjectId === subjectId);
    if (!item || item.pendingCount === 0) return;

    const clearedNow = item.pendingCount;
    const updatedItems = myBacklog.items.map((i) =>
      i.subjectId === subjectId
        ? { ...i, pendingCount: 0, clearedCount: (i.clearedCount || 0) + clearedNow }
        : i
    );

    confetti({
      particleCount: 55,
      spread: 65,
      origin: { y: 0.6 },
      colors: ['#10b981', '#6ee7b7', '#fcd34d'],
    });

    onUpdateMyBacklog({ ...myBacklog, items: updatedItems });
  };

  const handleOpenNotes = (item: SubjectBacklogItem) => {
    setEditingNotesSubjectId(item.subjectId);
    setNotesDraft(item.notes || '');
  };

  const handleSaveNotes = (subjectId: string) => {
    if (isReadOnly) return;
    const updatedItems = myBacklog.items.map((item) =>
      item.subjectId === subjectId ? { ...item, notes: notesDraft.trim() } : item
    );
    onUpdateMyBacklog({ ...myBacklog, items: updatedItems });
    setEditingNotesSubjectId(null);
  };

  return (
    <div className="space-y-5">
      {/* Unified Header + 3-Column Hairline Metrics Strip */}
      <section className="glass-panel rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800/80">
          <div>
            <div className="flex items-center gap-2 text-xs">
              <span className={totalPending > 0 ? 'font-bold text-amber-400' : 'font-bold text-emerald-400'}>
                {totalPending > 0 ? `${totalPending} متبقية` : 'بدون متراكمات'}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-400">
                {currentData.track === 'SCI_MATH' ? 'علمي رياضة' : 'علمي علوم'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5 tracking-tight">
              السيشنز المتراكمة
            </h2>
          </div>

          {/* Clean Segmented Switcher */}
          <div className="flex items-center gap-1 bg-slate-950/90 p-1 rounded-xl border border-slate-800 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setActiveSubTab('MY_BACKLOG')}
              className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeSubTab === 'MY_BACKLOG'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>متراكماتي ({userProfile.name.split(' ')[0]})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('PARTNER_BACKLOG')}
              className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeSubTab === 'PARTNER_BACKLOG'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>{userProfile.partnerName.split(' ')[0]}</span>
            </button>
          </div>
        </div>

        {/* Hairline 3-Column Summary */}
        <div className="grid grid-cols-3 divide-x divide-slate-800/80" dir="ltr">
          <div className="p-4 sm:px-6">
            <div className="text-[11px] font-medium text-slate-400">Pending</div>
            <div className="mt-1 flex items-baseline gap-1 font-mono tabular-nums">
              <span className={`text-2xl sm:text-3xl font-black ${totalPending > 0 ? 'text-amber-400' : 'text-white'}`}>
                {totalPending}
              </span>
              <span className="text-xs text-slate-500">left</span>
            </div>
          </div>

          <div className="p-4 sm:px-6">
            <div className="text-[11px] font-medium text-slate-400">Cleared</div>
            <div className="mt-1 flex items-baseline gap-1 font-mono tabular-nums">
              <span className="text-2xl sm:text-3xl font-black text-emerald-400">{totalCleared}</span>
              <span className="text-xs text-slate-500">done</span>
            </div>
          </div>

          <div className="p-4 sm:px-6">
            <div className="text-[11px] font-medium text-slate-400">Subjects</div>
            <div className="mt-1 flex items-baseline gap-1 font-mono tabular-nums">
              <span className="text-2xl sm:text-3xl font-black text-white">{currentData.items.length}</span>
              <span className="text-xs text-slate-500">tracked</span>
            </div>
          </div>
        </div>
      </section>

      {/* Subject Backlog Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {currentData.items.map((item) => {
          const isZero = (item.pendingCount || 0) === 0;
          const isEditingNotes = editingNotesSubjectId === item.subjectId;

          return (
            <div
              key={item.subjectId}
              className={`rounded-2xl p-4 transition-colors duration-150 flex flex-col justify-between ${
                isZero
                  ? 'glass-card hover:border-slate-700/90'
                  : 'glass-card-amber hover:border-amber-400/50'
              }`}
            >
              <div>
                {/* Header */}
                <div className="flex items-start justify-between gap-2 mb-3.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl bg-gradient-to-br ${item.color} flex items-center justify-center text-white shrink-0`}
                    >
                      <SubjectIcon name={item.iconName} className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-white text-sm leading-tight truncate">
                        {item.subjectNameAr}
                      </h3>
                      <p className="text-[11px] text-slate-400 truncate">{item.subjectNameEn}</p>
                    </div>
                  </div>

                  <span
                    className={`text-[11px] font-bold shrink-0 flex items-center gap-1 tabular-nums ${
                      isZero ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {isZero ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>خالص</span>
                      </>
                    ) : (
                      <span>{item.pendingCount} متبقي</span>
                    )}
                  </span>
                </div>

                {/* Counter & Action Row */}
                <div className="bg-slate-950/75 px-3.5 py-2.5 rounded-xl border border-slate-800/80 flex items-center justify-between gap-2 mb-3">
                  <div className="font-mono tabular-nums flex items-baseline gap-1.5" dir="ltr">
                    <span className={`text-2xl font-black ${isZero ? 'text-slate-500' : 'text-amber-400'}`}>
                      {item.pendingCount || 0}
                    </span>
                    <span className="text-[11px] text-slate-500 font-sans">سيشن</span>
                  </div>

                  {!isReadOnly ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDecrement(item.subjectId)}
                        disabled={isZero}
                        className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                          isZero
                            ? 'bg-slate-900 text-slate-600 border border-slate-800 cursor-not-allowed'
                            : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 active:scale-95 cursor-pointer'
                        }`}
                        title="تصفية جلسة"
                        aria-label="Mark 1 solved"
                      >
                        <Minus className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleIncrement(item.subjectId, 1)}
                        className="w-9 h-9 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/35 flex items-center justify-center active:scale-95 cursor-pointer transition-colors"
                        title="إضافة جلسة متراكمة"
                        aria-label="Add 1 backlog session"
                      >
                        <Plus className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleIncrement(item.subjectId, 5)}
                        className="px-2 h-9 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 flex items-center justify-center text-xs font-mono font-bold active:scale-95 cursor-pointer transition-colors"
                        title="إضافة 5 جلسات"
                      >
                        +5
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400 font-medium">
                      {isZero ? 'منجز بالكامل' : `${item.pendingCount} قيد التصفية`}
                    </span>
                  )}
                </div>

                {/* Notes Display & Inline Editor */}
                {item.notes && !isEditingNotes && (
                  <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/70 text-[11px] text-slate-300 flex items-start gap-2 mb-2">
                    <FileText className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <div className="flex-1 break-words leading-relaxed">{item.notes}</div>
                  </div>
                )}

                {isEditingNotes && !isReadOnly && (
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-amber-500/35 space-y-2 mb-2">
                    <input
                      type="text"
                      value={notesDraft}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      placeholder="مثال: الفصل الثاني الدرس 3 و 4..."
                      className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-400"
                      autoFocus
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingNotesSubjectId(null)}
                        className="px-2.5 py-1 rounded-md text-[11px] text-slate-400 hover:text-white bg-slate-800 cursor-pointer"
                      >
                        إلغاء
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveNotes(item.subjectId)}
                        className="px-3 py-1 rounded-md text-[11px] font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 cursor-pointer"
                      >
                        حفظ
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              {!isReadOnly && !isEditingNotes && (
                <div className="flex items-center justify-between gap-2 pt-2.5 mt-1 border-t border-slate-800/70 text-[11px]">
                  <button
                    type="button"
                    onClick={() => handleOpenNotes(item)}
                    className="text-slate-400 hover:text-amber-300 transition-colors flex items-center gap-1 cursor-pointer font-medium"
                  >
                    <FileText className="w-3 h-3" />
                    <span>{item.notes ? 'تعديل التفاصيل' : '+ تفاصيل الدروس'}</span>
                  </button>

                  {!isZero && (
                    <button
                      type="button"
                      onClick={() => handleClearSubject(item.subjectId)}
                      className="text-emerald-400 hover:text-emerald-300 transition-colors flex items-center gap-1 cursor-pointer font-semibold"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>تصفية الكل</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
