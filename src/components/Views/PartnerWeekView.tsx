import React from 'react';
import { Users, ShieldCheck } from 'lucide-react';
import { UserProfile, WeeklyData } from '../../types';
import { SubjectCard } from '../SubjectCard';
import { NotepadModule } from '../NotepadModule';
import { calculateWeeklyScore, isExactWeeklyTie } from '../../utils/scoreCalculator';
import { getTrackForName } from '../../utils/storage';

interface PartnerWeekViewProps {
  partnerData: WeeklyData;
  userProfile: UserProfile;
  userWeeklyData: WeeklyData;
}

export const PartnerWeekView: React.FC<PartnerWeekViewProps> = ({
  partnerData,
  userProfile,
  userWeeklyData,
}) => {
  const partnerMetrics = calculateWeeklyScore(partnerData.subjectGoals);
  const userMetrics = calculateWeeklyScore(userWeeklyData.subjectGoals);
  const partnerTrack = getTrackForName(userProfile.partnerName, userProfile.partnerTrack);

  const scoreDiff = userMetrics.finalScore - partnerMetrics.finalScore;
  const isExactTie = isExactWeeklyTie(userMetrics, partnerMetrics);
  const totalCombined = userMetrics.finalScore + partnerMetrics.finalScore;
  const userSharePct =
    totalCombined > 0 ? Math.round((userMetrics.finalScore / totalCombined) * 100) : 50;

  return (
    <div className="space-y-6">
      {/* Unified Partner Live Dashboard Card */}
      <section className="rounded-2xl overflow-hidden bg-gradient-to-b from-[#131b2b]/95 to-[#0d131f]/98 border border-slate-800/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_10px_28px_-16px_rgba(0,0,0,0.75)]">
        {/* Header Row */}
        <div className="p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800/80">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="font-bold text-violet-400">Partner Live</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>{partnerData.weekTitle}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5 tracking-tight font-['Outfit']">
              {userProfile.partnerName}
            </h2>
          </div>

          <div className="text-xs font-semibold text-violet-300 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-violet-400 shrink-0" />
            <span>{partnerTrack === 'SCI_MATH' ? 'علمي رياضة' : 'علمي علوم'}</span>
          </div>
        </div>

        {/* Head-to-Head Arena Strip */}
        <div className="p-4 sm:p-6 space-y-4 bg-gradient-to-r from-emerald-500/[0.04] via-transparent to-violet-500/[0.05]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* You */}
            <div className="flex items-center justify-between p-4 rounded-xl bg-slate-950/65 border border-emerald-500/25">
              <div>
                <div className="text-xs font-bold text-emerald-400">
                  أنت · {userProfile.name.split(' ')[0]}
                </div>
                <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                  إكمال {userMetrics.completionRate}% · بونص +{userMetrics.bonusPoints}
                </div>
              </div>
              <div className="text-left font-mono tabular-nums" dir="ltr">
                <div className="text-2xl sm:text-3xl font-black text-white leading-none">
                  {userMetrics.finalScore}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 text-right">pts</div>
              </div>
            </div>

            {/* Partner */}
            <div className="flex items-center justify-between p-4 rounded-xl bg-slate-950/65 border border-violet-500/25">
              <div>
                <div className="text-xs font-bold text-violet-400">
                  الشريك · {userProfile.partnerName.split(' ')[0]}
                </div>
                <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                  إكمال {partnerMetrics.completionRate}% · بونص +{partnerMetrics.bonusPoints}
                </div>
              </div>
              <div className="text-left font-mono tabular-nums" dir="ltr">
                <div className="text-2xl sm:text-3xl font-black text-white leading-none">
                  {partnerMetrics.finalScore}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 text-right">pts</div>
              </div>
            </div>
          </div>

          {/* Visual Tug-of-War Bar */}
          <div className="space-y-2">
            <div className="h-2 w-full rounded-full bg-slate-950 overflow-hidden flex" dir="ltr">
              <div
                className="h-full bg-gradient-to-r from-teal-400 to-emerald-500 transition-[width] duration-300"
                style={{ width: `${userSharePct}%` }}
              />
              <div
                className="h-full bg-gradient-to-r from-violet-500 to-purple-400 transition-[width] duration-300"
                style={{ width: `${100 - userSharePct}%` }}
              />
            </div>

            <div className="text-center text-xs font-bold">
              {scoreDiff > 0 ? (
                <span className="text-emerald-400 tabular-nums">
                  أنت متقدم بفارق {scoreDiff} نقطة — حافظ على الصدارة!
                </span>
              ) : scoreDiff < 0 ? (
                <span className="text-violet-300 tabular-nums">
                  {userProfile.partnerName.split(' ')[0]} متقدم بـ {Math.abs(scoreDiff)} نقطة — سجل جلسات إضافية لتتفوق!
                </span>
              ) : isExactTie ? (
                <span className="text-amber-300 tabular-nums">
                  تعادل تام في النقاط والنسبة والبونص — نقطة وفوز لكليكما ({userMetrics.finalScore} نقطة)
                </span>
              ) : (
                <span className="text-amber-300 tabular-nums">
                  تعادل في النقاط برصيد {userMetrics.finalScore} نقطة لكل منكما
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Partner 4-Cell Hairline KPI Grid */}
        <div
          className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-800/80 border-t border-slate-800/80"
          dir="ltr"
        >
          <div className="p-3.5 sm:px-6">
            <div className="text-[11px] font-medium text-slate-400">Partner Target</div>
            <div className="text-xl sm:text-2xl font-black text-white font-mono tabular-nums mt-0.5">
              {partnerMetrics.totalTarget}
            </div>
          </div>

          <div className="p-3.5 sm:px-6">
            <div className="text-[11px] font-medium text-slate-400">Completed</div>
            <div className="text-xl sm:text-2xl font-black text-violet-400 font-mono tabular-nums mt-0.5">
              {partnerMetrics.totalCompleted}
            </div>
          </div>

          <div className="p-3.5 sm:px-6">
            <div className="text-[11px] font-medium text-slate-400">Completion</div>
            <div className="text-xl sm:text-2xl font-black text-white font-mono tabular-nums mt-0.5">
              {partnerMetrics.completionRate}%
            </div>
          </div>

          <div className="p-3.5 sm:px-6">
            <div className="text-[11px] font-medium text-slate-400">Bonus Points</div>
            <div className="text-xl sm:text-2xl font-black text-amber-300 font-mono tabular-nums mt-0.5">
              +{partnerMetrics.bonusPoints}
            </div>
          </div>
        </div>
      </section>

      {/* Partner Subject Cards */}
      <div className="space-y-4">
        <h3 className="text-lg font-extrabold text-white flex items-center gap-2">
          <Users className="w-5 h-5 text-violet-400" />
          <span>تفاصيل مواد الشريك</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {partnerData.subjectGoals.map((item) => (
            <SubjectCard
              key={item.subjectId}
              item={item}
              isPartnerView={true}
            />
          ))}
        </div>
      </div>

      {/* Partner Notes Readonly */}
      <NotepadModule
        initialNotes={partnerData.notes}
        onSaveNotes={() => {}}
        isReadOnly={true}
      />
    </div>
  );
};
