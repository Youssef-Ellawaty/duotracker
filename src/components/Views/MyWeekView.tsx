import React, { useState } from 'react';
import {
  Target,
  Plus,
  Edit3,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from 'lucide-react';
import { WeeklyData } from '../../types';
import { SubjectCard } from '../SubjectCard';
import { NotepadModule } from '../NotepadModule';
import { calculateWeeklyScore } from '../../utils/scoreCalculator';

interface MyWeekViewProps {
  weeklyData: WeeklyData;
  isBeforeStart?: boolean;
  onUpdateWeeklyData: (data: WeeklyData) => void;
  onOpenSetupModal: () => void;
}

export const MyWeekView: React.FC<MyWeekViewProps> = ({
  weeklyData,
  isBeforeStart = false,
  onUpdateWeeklyData,
  onOpenSetupModal,
}) => {
  const [showExtraSection, setShowExtraSection] = useState(true);

  const metrics = calculateWeeklyScore(weeklyData.subjectGoals);

  const plannedGoals = weeklyData.subjectGoals.filter((g) => g.targetSessions > 0);
  const extraGoals = weeklyData.subjectGoals.filter((g) => g.targetSessions === 0);

  const handleIncrement = (subjectId: string) => {
    const updatedGoals = weeklyData.subjectGoals.map((g) =>
      g.subjectId === subjectId ? { ...g, completedSessions: g.completedSessions + 1 } : g
    );
    onUpdateWeeklyData({ ...weeklyData, subjectGoals: updatedGoals });
  };

  const handleDecrement = (subjectId: string) => {
    const updatedGoals = weeklyData.subjectGoals.map((g) =>
      g.subjectId === subjectId && g.completedSessions > 0
        ? { ...g, completedSessions: g.completedSessions - 1 }
        : g
    );
    onUpdateWeeklyData({ ...weeklyData, subjectGoals: updatedGoals });
  };

  const handleNotesChange = (notes: string) => {
    onUpdateWeeklyData({ ...weeklyData, notes });
  };

  const hasSetGoals = metrics.totalTarget > 0;
  const clampedCompletion = Math.min(100, Math.max(0, metrics.completionRate));

  return (
    <div className="space-y-5">
      {/* Unified Weekly Header + 4-Column KPI Strip */}
      <section className="glass-panel rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800/80">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="font-bold text-emerald-400">Active Week</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>{weeklyData.weekTitle}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5 tracking-tight font-['Outfit']">
              My Weekly Goals
            </h2>
          </div>

          <button
            type="button"
            onClick={onOpenSetupModal}
            className={`w-full sm:w-auto px-4 py-2.5 rounded-xl transition-colors duration-150 flex items-center justify-center gap-2 text-xs sm:text-sm font-bold cursor-pointer active:scale-[0.98] shrink-0 whitespace-nowrap ${
              !hasSetGoals
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold'
                : 'bg-slate-900 hover:bg-slate-800 text-emerald-300 border border-emerald-500/35'
            }`}
          >
            {!hasSetGoals ? <Target className="w-4 h-4" /> : <Edit3 className="w-4 h-4 text-emerald-400" />}
            <span>{!hasSetGoals ? 'تحديد أهداف الأسبوع' : 'تعديل الأهداف'}</span>
          </button>
        </div>

        {/* Hairline-Divided 4-Column Telemetry Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-800/80" dir="ltr">
          <div className="p-4 sm:px-6 sm:py-4">
            <div className="text-[11px] font-medium text-slate-400">Planned Goal</div>
            <div className="mt-1 flex items-baseline gap-1.5 font-mono tabular-nums">
              <span className="text-2xl sm:text-3xl font-black text-white">{metrics.totalTarget}</span>
              <span className="text-xs text-slate-500">sessions</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">{plannedGoals.length} core subjects</div>
          </div>

          <div className="p-4 sm:px-6 sm:py-4">
            <div className="text-[11px] font-medium text-slate-400">Completed</div>
            <div className="mt-1 flex items-baseline gap-1.5 font-mono tabular-nums">
              <span className="text-2xl sm:text-3xl font-black text-emerald-400">{metrics.totalCompleted}</span>
              <span className="text-xs text-slate-500">logged</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {Math.max(0, metrics.totalTarget - metrics.totalCompleted)} remaining
            </div>
          </div>

          <div className="p-4 sm:px-6 sm:py-4">
            <div className="text-[11px] font-medium text-slate-400">Completion Rate</div>
            <div className="mt-1 flex items-baseline gap-1.5 font-mono tabular-nums">
              <span className="text-2xl sm:text-3xl font-black text-white">{metrics.completionRate}%</span>
            </div>
            <div className="mt-2 w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-400 transition-[width] duration-300"
                style={{ width: `${clampedCompletion}%` }}
              />
            </div>
          </div>

          <div className="p-4 sm:px-6 sm:py-4 bg-amber-500/[0.04]">
            <div className="text-[11px] font-semibold text-amber-300/90">Total Final Score</div>
            <div className="mt-1 flex items-baseline gap-1.5 font-mono tabular-nums">
              <span className="text-2xl sm:text-3xl font-black text-amber-300">{metrics.finalScore}</span>
              <span className="text-xs text-amber-400/70">pts</span>
            </div>
            <div className="text-[11px] text-amber-400/85 mt-0.5 font-semibold tabular-nums">
              +{metrics.bonusPoints} bonus pts
            </div>
          </div>
        </div>
      </section>

      {/* Empty Goal Prompt */}
      {!hasSetGoals && (
        <div className="glass-card-emerald p-4 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-emerald-100">
          <span>
            <strong className="text-emerald-300">أسبوع جديد متاح!</strong> حدد عدد الجلسات المستهدفة لكل مادة لبدء متابعة تقدمك.
          </span>
          <button
            type="button"
            onClick={onOpenSetupModal}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold hover:bg-emerald-400 transition-colors shrink-0 cursor-pointer"
          >
            حدد أهدافك الآن
          </button>
        </div>
      )}

      {/* Planned Core Subjects Grid */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h3 className="text-base sm:text-lg font-extrabold text-white">
            Planned Core Subjects
          </h3>
          <span className="text-xs text-slate-400 font-medium tabular-nums">
            {plannedGoals.length} subjects
          </span>
        </div>

        {plannedGoals.length === 0 ? (
          <div className="p-8 text-center glass-panel rounded-2xl border-dashed space-y-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-base font-bold text-white">لم يتم تحديد أهداف هذا الأسبوع بعد</h4>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                اضغط على زر تحديد أهداف الأسبوع لوضع خطة الجلسات لكل مادة.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenSetupModal}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Target className="w-4 h-4" />
              <span>تحديد أهداف الأسبوع الآن</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {plannedGoals.map((item) => (
              <SubjectCard
                key={item.subjectId}
                item={item}
                isBeforeStart={isBeforeStart}
                onIncrement={handleIncrement}
                onDecrement={handleDecrement}
              />
            ))}
          </div>
        )}
      </section>

      {/* Bonus / Extra Subjects Collapsible Section */}
      {extraGoals.length > 0 && (
        <section className="glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
          <button
            type="button"
            onClick={() => setShowExtraSection((prev) => !prev)}
            className="w-full flex items-center justify-between gap-3 text-right cursor-pointer group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-400 shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2">
                  <h4 className="text-sm sm:text-base font-extrabold text-white group-hover:text-violet-300 transition-colors">
                    Bonus &amp; Extra Subjects
                  </h4>
                  <span className="text-xs text-violet-300 font-semibold tabular-nums">
                    · {extraGoals.length} subjects
                  </span>
                </div>
                <p className="text-xs text-slate-400 truncate mt-0.5">
                  الجلسات في هذه المواد تمنح نقاط بونص إضافية لتعزيز رصيدك
                </p>
              </div>
            </div>

            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 group-hover:text-white transition-colors shrink-0">
              {showExtraSection ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </button>

          {showExtraSection && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
              {extraGoals.map((item) => (
                <SubjectCard
                  key={item.subjectId}
                  item={item}
                  isBeforeStart={isBeforeStart}
                  onIncrement={handleIncrement}
                  onDecrement={handleDecrement}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Weekly Notepad */}
      <NotepadModule initialNotes={weeklyData.notes} onSaveNotes={handleNotesChange} />
    </div>
  );
};
