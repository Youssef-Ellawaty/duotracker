import React from 'react';
import { Crown, ChevronLeft } from 'lucide-react';
import { PastWeekRecord } from '../types';
import { isExactTieRecord } from '../utils/scoreCalculator';
import confetti from 'canvas-confetti';

interface ChampionBannerProps {
  latestWeek: PastWeekRecord | null;
  onOpenHallOfFame: () => void;
}

export const ChampionBanner: React.FC<ChampionBannerProps> = ({ latestWeek, onOpenHallOfFame }) => {
  if (!latestWeek) return null;

  const triggerConfetti = () => {
    confetti({
      particleCount: 70,
      spread: 65,
      origin: { y: 0.2 },
      colors: ['#f59e0b', '#10b981', '#8b5cf6'],
    });
  };

  const isExactTie = isExactTieRecord(latestWeek);
  const isUserWinner = isExactTie || latestWeek.winnerName === latestWeek.userMetrics.userName;

  return (
    <div className="mb-5 rounded-2xl glass-card-amber px-4 py-3.5 sm:px-5 sm:py-4 transition-colors duration-150">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5">
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={triggerConfetti}
            className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 flex items-center justify-center text-slate-950 shadow-md shadow-amber-500/20 hover:scale-105 active:scale-95 transition-transform shrink-0 cursor-pointer"
            title="Click to celebrate"
            aria-label="Celebrate champion"
          >
            <Crown className="w-5 h-5 fill-slate-950" />
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-amber-300/90">
              <span>{isExactTie ? 'Previous Champions' : 'Previous Champion'}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-400 truncate">{latestWeek.weekTitle}</span>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 mt-0.5">
              <h2 className="text-base sm:text-lg font-extrabold text-white tracking-tight">
                {latestWeek.winnerName}
              </h2>
              <span className="text-xs font-mono font-bold text-amber-300 tabular-nums">
                {latestWeek.winnerScore} pts
              </span>
              {isExactTie ? (
                <span className="text-[11px] font-bold text-emerald-400">· Both Won (+1)</span>
              ) : (
                isUserWinner && (
                  <span className="text-[11px] font-bold text-emerald-400">· You Won</span>
                )
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenHallOfFame}
          className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 text-amber-200 border border-amber-500/30 transition-colors flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>Hall of Fame</span>
          <ChevronLeft className="w-3.5 h-3.5 rotate-180" />
        </button>
      </div>
    </div>
  );
};
