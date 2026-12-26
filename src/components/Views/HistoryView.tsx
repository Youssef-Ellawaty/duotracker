import React, { useState } from 'react';
import {
  Archive,
  Calendar,
  Crown,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { PastWeekRecord, UserProfile } from '../../types';
import { isExactTieRecord } from '../../utils/scoreCalculator';
import { SubjectIcon } from '../SubjectIcon';

interface HistoryViewProps {
  pastWeeks: PastWeekRecord[];
  userProfile: UserProfile;
}

export const HistoryView: React.FC<HistoryViewProps> = ({ pastWeeks, userProfile }) => {
  const [activeSubTab, setActiveSubTab] = useState<'MY_PAST' | 'PARTNER_PAST'>('MY_PAST');
  const [expandedWeekId, setExpandedWeekId] = useState<string | null>(null);

  const toggleWeekExpand = (id: string) => {
    setExpandedWeekId(expandedWeekId === id ? null : id);
  };

  return (
    <div className="space-y-5">
      {/* Header & Clean Segmented Switch */}
      <section className="glass-panel rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-sky-400">Weekly Archives</div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5 tracking-tight font-['Outfit'] flex items-center gap-2">
            <Archive className="w-5 h-5 text-sky-400 shrink-0" />
            <span>History &amp; Past Weeks</span>
          </h2>
        </div>

        <div className="flex items-center gap-1 bg-slate-950/90 p-1 rounded-xl border border-slate-800 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveSubTab('MY_PAST')}
            className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              activeSubTab === 'MY_PAST'
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {userProfile.name.split(' ')[0]}&apos;s Weeks
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('PARTNER_PAST')}
            className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              activeSubTab === 'PARTNER_PAST'
                ? 'bg-violet-500/20 text-violet-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {userProfile.partnerName.split(' ')[0]}&apos;s Weeks
          </button>
        </div>
      </section>

      {/* Archive List */}
      <div className="space-y-3.5">
        {pastWeeks.length === 0 ? (
          <div className="p-8 text-center glass-panel rounded-2xl text-slate-400 text-xs">
            لا توجد أسابيع مؤرشفة بعد. عند انتهاء الأسبوع الحالي سيتم حفظ نتائجه هنا تلقائياً.
          </div>
        ) : (
          pastWeeks.map((week) => {
            const isUser = activeSubTab === 'MY_PAST';
            const metrics = isUser ? week.userMetrics : week.partnerMetrics;
            const targetName = isUser ? week.userMetrics.userName : week.partnerMetrics.partnerName;
            const isExactTie = isExactTieRecord(week);
            const isWinner = isExactTie || week.winnerName === targetName;
            const isExpanded = expandedWeekId === week.weekId;

            return (
              <div
                key={week.weekId}
                className="glass-panel rounded-2xl overflow-hidden transition-colors hover:border-slate-700/80"
              >
                <div className="p-4 sm:px-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400 tabular-nums">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Calendar className="w-3 h-3 text-slate-500" />
                        {week.startDate} → {week.endDate}
                      </span>
                      {isWinner && (
                        <>
                          <span aria-hidden="true" className="text-slate-600">·</span>
                          <span className="text-amber-300 font-bold inline-flex items-center gap-1">
                            <Crown className="w-3 h-3 text-amber-400" />
                            {isExactTie ? 'Co-Winner (Tie)' : 'Week Winner'}
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="text-base font-extrabold text-white mt-0.5">{week.weekTitle}</h3>
                  </div>

                  <div className="flex items-center gap-5 w-full sm:w-auto justify-between sm:justify-end border-t sm:border-0 border-slate-800/80 pt-3 sm:pt-0">
                    <div className="flex items-center gap-5" dir="ltr">
                      <div className="text-right">
                        <div className="text-[10.5px] text-slate-400">Score</div>
                        <div className="text-lg font-black text-amber-300 font-mono tabular-nums">
                          {metrics.finalScore} <span className="text-[11px] font-semibold">pts</span>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-[10.5px] text-slate-400">Completion</div>
                        <div className="text-lg font-black text-emerald-400 font-mono tabular-nums">
                          {metrics.completionRate}%
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleWeekExpand(week.weekId)}
                      className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 transition-colors cursor-pointer"
                      title="عرض تفاصيل المواد"
                      aria-label="Toggle week details"
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Expanded Details */}
                {isExpanded && (
                  <div className="border-t border-slate-800/80 bg-slate-950/55">
                    {/* Hairline 4-Column Breakdown */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 divide-x divide-slate-800/80 border-b border-slate-800/80 text-xs" dir="ltr">
                      <div className="p-3.5 sm:px-5">
                        <span className="text-[11px] text-slate-400 block">Target</span>
                        <strong className="text-white text-base font-mono font-bold tabular-nums">
                          {metrics.totalTarget}
                        </strong>
                      </div>
                      <div className="p-3.5 sm:px-5">
                        <span className="text-[11px] text-slate-400 block">Completed</span>
                        <strong className="text-emerald-400 text-base font-mono font-bold tabular-nums">
                          {metrics.totalCompleted}
                        </strong>
                      </div>
                      <div className="p-3.5 sm:px-5">
                        <span className="text-[11px] text-slate-400 block">Bonus</span>
                        <strong className="text-amber-300 text-base font-mono font-bold tabular-nums">
                          +{metrics.bonusPoints}
                        </strong>
                      </div>
                      <div className="p-3.5 sm:px-5">
                        <span className="text-[11px] text-slate-400 block">Winner</span>
                        <strong className="text-amber-200 text-sm font-bold inline-flex items-center gap-1">
                          <Crown className="w-3.5 h-3.5 text-amber-400" />
                          {week.winnerName}
                        </strong>
                      </div>
                    </div>

                    {/* Subject Breakdown Grid */}
                    <div className="p-4 sm:p-5 space-y-4">
                      <div>
                        <h4 className="text-xs font-semibold text-slate-400 mb-2.5">تفاصيل المواد</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                          {metrics.subjectGoals.map((sub) => (
                            <div
                              key={sub.subjectId}
                              className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800/80 flex items-center justify-between text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <SubjectIcon name={sub.iconName} className="w-4 h-4 text-emerald-400 shrink-0" />
                                <span className="font-semibold text-slate-200 truncate">
                                  {sub.subjectNameEn || sub.subjectNameAr}
                                </span>
                              </div>
                              <span className="font-mono tabular-nums text-slate-300 shrink-0" dir="ltr">
                                {sub.completedSessions} / {sub.targetSessions === 0 ? 'Bonus' : sub.targetSessions}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {metrics.notes && (
                        <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/70 text-xs text-slate-300">
                          <span className="text-slate-400 font-semibold block mb-1">ملاحظات الأسبوع</span>
                          <p className="whitespace-pre-line leading-relaxed">{metrics.notes}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
