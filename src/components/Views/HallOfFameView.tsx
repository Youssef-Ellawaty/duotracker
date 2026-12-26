import React from 'react';
import { Trophy, Crown, Medal, Sparkles } from 'lucide-react';
import { PastWeekRecord, UserProfile } from '../../types';
import { isExactTieRecord } from '../../utils/scoreCalculator';
import confetti from 'canvas-confetti';

interface HallOfFameViewProps {
  pastWeeks: PastWeekRecord[];
  userProfile: UserProfile;
}

export const HallOfFameView: React.FC<HallOfFameViewProps> = ({ pastWeeks, userProfile }) => {
  let userWins = 0;
  let partnerWins = 0;

  pastWeeks.forEach((w) => {
    if (isExactTieRecord(w)) {
      userWins++;
      partnerWins++;
    } else if (w.winnerName === userProfile.name) {
      userWins++;
    } else if (w.winnerName === userProfile.partnerName) {
      partnerWins++;
    }
  });

  const totalTitles = userWins + partnerWins;
  const userRatioPct = totalTitles > 0 ? Math.round((userWins / totalTitles) * 100) : 50;

  const triggerCelebration = () => {
    confetti({
      particleCount: 85,
      spread: 75,
      origin: { y: 0.3 },
      colors: ['#f59e0b', '#fbbf24', '#10b981', '#8b5cf6'],
    });
  };

  return (
    <div className="space-y-5">
      {/* Unified Championship Header + Head-to-Head Trophy Standings */}
      <section className="glass-panel rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800/80 bg-gradient-to-r from-amber-500/[0.06] via-transparent to-transparent">
          <div>
            <div className="text-xs font-bold text-amber-400">Championship Honors</div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5 tracking-tight font-['Outfit'] flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
              <span>Weekly Hall of Fame</span>
            </h2>
          </div>

          <button
            type="button"
            onClick={triggerCelebration}
            className="px-4 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-500/35 transition-colors font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Celebrate</span>
          </button>
        </div>

        {/* Side-by-Side Titles Counter + Ratio Bar */}
        <div className="grid grid-cols-2 divide-x divide-slate-800/80" dir="ltr">
          <div className="p-5 sm:p-6 text-center">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto mb-2.5">
              <Crown className="w-5 h-5" />
            </div>
            <div className="text-xs font-bold text-emerald-400">{userProfile.name}</div>
            <div className="text-3xl sm:text-4xl font-black text-white font-mono tabular-nums mt-1">
              {userWins}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {userWins === 1 ? 'Weekly Title' : 'Weekly Titles'}
            </div>
          </div>

          <div className="p-5 sm:p-6 text-center">
            <div className="w-10 h-10 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-400 mx-auto mb-2.5">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="text-xs font-bold text-violet-400">{userProfile.partnerName}</div>
            <div className="text-3xl sm:text-4xl font-black text-white font-mono tabular-nums mt-1">
              {partnerWins}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {partnerWins === 1 ? 'Weekly Title' : 'Weekly Titles'}
            </div>
          </div>
        </div>

        {/* Win Share Hairline Bar */}
        <div className="px-5 sm:px-6 pb-4 pt-1" dir="ltr">
          <div className="h-1.5 w-full rounded-full bg-slate-950 overflow-hidden flex">
            <div
              className="h-full bg-gradient-to-r from-teal-400 to-emerald-500 transition-[width] duration-300"
              style={{ width: `${userRatioPct}%` }}
            />
            <div
              className="h-full bg-gradient-to-r from-violet-500 to-purple-400 transition-[width] duration-300"
              style={{ width: `${100 - userRatioPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Past Champions Roll of Honor */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
            <Medal className="w-4.5 h-4.5 text-amber-400" />
            <span>Roll of Honor</span>
          </h3>
          <span className="text-xs text-slate-400 tabular-nums">{pastWeeks.length} weeks</span>
        </div>

        {pastWeeks.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-xs text-slate-400">
            لا توجد بطولات مؤرشفة بعد. فور انتهاء أول أسبوع سيظهر البطل هنا تلقائياً.
          </div>
        ) : (
          <div className="glass-panel rounded-2xl divide-y divide-slate-800/80 overflow-hidden">
            {pastWeeks.map((week) => {
              const isExactTie = isExactTieRecord(week);
              const isUserWinner = !isExactTie && week.winnerName === userProfile.name;

              return (
                <div
                  key={week.weekId}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300 to-amber-600 flex items-center justify-center text-slate-950 shrink-0">
                      <Crown className="w-5 h-5 fill-slate-950" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-400 tabular-nums">
                        <span className="font-mono">{week.startDate}</span>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="text-amber-300/90 font-semibold truncate">{week.weekTitle}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 mt-0.5">
                        <h4 className="text-sm sm:text-base font-extrabold text-white">
                          {week.winnerName}
                        </h4>
                        {isExactTie ? (
                          <span className="text-[11px] font-bold text-emerald-400">· Both (+1)</span>
                        ) : (
                          isUserWinner && (
                            <span className="text-[11px] font-bold text-emerald-400">· You</span>
                          )
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-left sm:text-right shrink-0 self-end sm:self-center" dir="ltr">
                    <div className="text-[10.5px] text-slate-400">Winning Score</div>
                    <div className="text-lg font-black text-amber-300 font-mono tabular-nums">
                      {week.winnerScore} pts
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
