import React, { useState } from 'react';
import { Calendar, Clock, Plus, Trash2, Pencil, Check, X, ListChecks } from 'lucide-react';
import { UserProfile } from '../types';
import { CurrentWeekCalculation, WeekPeriod, WeekScheduleConfig } from '../utils/schedule';

interface WeekScheduleBannerProps {
  userProfile: UserProfile;
  scheduleConfig: WeekScheduleConfig;
  currentWeekInfo: CurrentWeekCalculation;
  onAddPeriod: (name: string, startDate: string, endDate: string) => void;
  onUpdatePeriod: (periodId: string, updates: { name?: string; startDate?: string; endDate?: string }) => void;
  onDeletePeriod: (periodId: string) => void;
}

export const WeekScheduleBanner: React.FC<WeekScheduleBannerProps> = ({
  userProfile,
  scheduleConfig,
  currentWeekInfo,
  onAddPeriod,
  onUpdatePeriod,
  onDeletePeriod,
}) => {
  const isYoussef = userProfile.name.toLowerCase().includes('youssef');
  const [showManager, setShowManager] = useState(false);
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<{ name: string; startDate: string; endDate: string }>({
    name: '',
    startDate: '',
    endDate: '',
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !startDate || !endDate) return;
    onAddPeriod(name.trim(), startDate, endDate);
    setName('');
  };

  const startEdit = (p: WeekPeriod) => {
    setEditingId(p.id);
    setEditValues({ name: p.name, startDate: p.startDate, endDate: p.endDate });
  };

  const saveEdit = (id: string) => {
    onUpdatePeriod(id, editValues);
    setEditingId(null);
  };

  const sortedPeriods = [...(scheduleConfig.periods || [])].sort((a, b) =>
    b.startDate.localeCompare(a.startDate)
  );

  return (
    <div className="space-y-3 mb-4">
      {/* Compact Schedule Status Strip */}
      <div className="glass-panel px-4 py-3 sm:px-5 sm:py-3.5 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 font-mono text-sm font-black tabular-nums ${
              currentWeekInfo.hasActivePeriod
                ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-400'
                : 'bg-amber-500/15 border border-amber-500/30 text-amber-400'
            }`}
          >
            {currentWeekInfo.ordinal || '—'}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <span className="font-bold text-white">{currentWeekInfo.weekTitle}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span
                className={`font-semibold ${
                  currentWeekInfo.hasActivePeriod ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {currentWeekInfo.hasActivePeriod ? 'نشط الآن' : 'بانتظار البدء'}
              </span>
            </div>

            {currentWeekInfo.startDateFormatted !== '--' && (
              <div className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 tabular-nums">
                <span>
                  من <strong className="text-slate-200 font-semibold">{currentWeekInfo.startDateFormatted}</strong>
                </span>
                <span aria-hidden="true" className="text-slate-600">→</span>
                <span>
                  إلى <strong className="text-slate-200 font-semibold">{currentWeekInfo.endDateFormatted}</strong>
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 self-end sm:self-auto shrink-0">
          {currentWeekInfo.timeRemainingStr && (
            <div className="text-right">
              <div className="text-[10px] font-medium text-slate-400">
                {currentWeekInfo.hasActivePeriod ? 'متبقي على النهاية' : 'متبقي على البدء'}
              </div>
              <div className="text-xs font-extrabold text-amber-300 font-mono tabular-nums mt-0.5">
                {currentWeekInfo.timeRemainingStr}
              </div>
            </div>
          )}

          {isYoussef && (
            <button
              type="button"
              onClick={() => setShowManager((s) => !s)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                showManager
                  ? 'bg-violet-500/20 text-violet-200 border border-violet-500/40'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800'
              }`}
              title="إدارة فترات الأسابيع"
            >
              <ListChecks className="w-3.5 h-3.5 text-violet-400" />
              <span className="hidden sm:inline">إدارة الفترات</span>
            </button>
          )}
        </div>
      </div>

      {/* Youssef's Period Manager Drawer */}
      {isYoussef && showManager && (
        <div className="glass-panel p-5 rounded-2xl border border-violet-500/30 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-white">إدارة فترات المذاكرة</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
                أضف أو عدّل فترات المذاكرة بحرية. القطع اليومي والأسبوعي يُحسب عند الساعة{' '}
                <strong className="text-slate-200">5:00 فجراً</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowManager(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-5">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1.5">اسم الفترة</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: الأسبوع الثالث..."
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-violet-500 transition-colors"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1.5 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-emerald-400" />
                <span>البداية</span>
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono focus:outline-none focus:border-violet-500 transition-colors"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1.5 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-rose-400" />
                <span>النهاية</span>
              </label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono focus:outline-none focus:border-violet-500 transition-colors"
              />
            </div>

            <div className="sm:col-span-1">
              <button
                type="submit"
                className="w-full h-9 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer"
                title="إضافة الفترة"
              >
                <Plus className="w-4 h-4" />
                <span className="sm:hidden">إضافة الفترة</span>
              </button>
            </div>
          </form>

          <div className="space-y-2 pt-3 border-t border-slate-800/80">
            <h4 className="text-xs font-semibold text-slate-400">كل الفترات المضافة ({sortedPeriods.length})</h4>
            {sortedPeriods.length === 0 ? (
              <p className="text-xs text-slate-500">لا توجد فترات بعد.</p>
            ) : (
              <div className="divide-y divide-slate-800/70 rounded-xl border border-slate-800/80 bg-slate-950/60 overflow-hidden">
                {sortedPeriods.map((p) => {
                  const isEditing = editingId === p.id;
                  const isActive = currentWeekInfo.activePeriod?.id === p.id;
                  return (
                    <div
                      key={p.id}
                      className={`px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                        isActive ? 'bg-emerald-500/8' : ''
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex flex-col sm:flex-row gap-2 flex-1">
                          <input
                            value={editValues.name}
                            onChange={(e) => setEditValues((v) => ({ ...v, name: e.target.value }))}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs flex-1"
                          />
                          <input
                            type="date"
                            value={editValues.startDate}
                            onChange={(e) => setEditValues((v) => ({ ...v, startDate: e.target.value }))}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs font-mono"
                          />
                          <input
                            type="date"
                            value={editValues.endDate}
                            onChange={(e) => setEditValues((v) => ({ ...v, endDate: e.target.value }))}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs font-mono"
                          />
                        </div>
                      ) : (
                        <div className="text-xs flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                          <span className="font-bold text-white">{p.name}</span>
                          {isActive && <span className="text-emerald-400 font-semibold">· نشطة</span>}
                          <span className="text-slate-400 font-mono tabular-nums text-[11px]">
                            {p.startDate} → {p.endDate}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              onClick={() => saveEdit(p.id)}
                              className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="p-1.5 rounded-lg bg-slate-800 text-slate-300 border border-slate-700 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEdit(p)}
                              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 cursor-pointer"
                              title="تعديل"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`حذف فترة "${p.name}"؟`)) onDeletePeriod(p.id);
                              }}
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 cursor-pointer"
                              title="حذف"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Emy waiting notice when no active period */}
      {!isYoussef && !currentWeekInfo.hasActivePeriod && (
        <div className="glass-card-amber px-4 py-4 rounded-2xl flex items-center justify-center gap-3 text-center">
          <Clock className="w-5 h-5 text-amber-400 shrink-0" />
          <span className="text-sm font-bold text-white">
            في انتظار تحديد فترة مذاكرة جديدة بواسطة يوسف اللواتي
          </span>
        </div>
      )}
    </div>
  );
};
