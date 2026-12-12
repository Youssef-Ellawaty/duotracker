import React, { useState } from 'react';
import { Plus, Minus, Flame, CheckCircle2, Zap } from 'lucide-react';
import { SubjectGoal } from '../types';
import { SubjectIcon } from './SubjectIcon';
import confetti from 'canvas-confetti';

interface SubjectCardProps {
  item: SubjectGoal;
  isPartnerView?: boolean;
  isBeforeStart?: boolean;
  onIncrement?: (subjectId: string) => void;
  onDecrement?: (subjectId: string) => void;
}

export const SubjectCard: React.FC<SubjectCardProps> = ({
  item,
  isPartnerView = false,
  isBeforeStart = false,
  onIncrement,
  onDecrement,
}) => {
  const [lockedNotice, setLockedNotice] = useState(false);

  const isZeroTarget = item.targetSessions === 0;
  const isCompleted = item.targetSessions > 0 && item.completedSessions >= item.targetSessions;
  const isOverachieved = item.targetSessions > 0 && item.completedSessions > item.targetSessions;

  const progressPercent = isZeroTarget
    ? item.completedSessions > 0
      ? 100
      : 0
    : Math.min(100, Math.round((item.completedSessions / item.targetSessions) * 100));

  const showLockedHint = () => {
    setLockedNotice(true);
    window.setTimeout(() => setLockedNotice(false), 2600);
  };

  const handleIncrementClick = () => {
    if (isBeforeStart) {
      showLockedHint();
      return;
    }
    if (!onIncrement) return;

    if (item.targetSessions > 0 && item.completedSessions + 1 === item.targetSessions) {
      confetti({
        particleCount: 45,
        spread: 55,
        origin: { y: 0.7 },
        colors: ['#10b981', '#34d399', '#f59e0b'],
      });
    } else if (isZeroTarget && item.completedSessions === 0) {
      confetti({
        particleCount: 28,
        spread: 48,
        origin: { y: 0.7 },
        colors: ['#8b5cf6', '#a78bfa', '#10b981'],
      });
    }

    onIncrement(item.subjectId);
  };

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl p-4 sm:p-5 transition-colors duration-150 ${
        isPartnerView
          ? 'glass-card-violet hover:border-violet-400/45'
          : isOverachieved
            ? 'glass-card-amber hover:border-amber-400/50'
            : isCompleted
              ? 'glass-card-emerald hover:border-emerald-400/50'
              : 'glass-card hover:border-slate-700/90'
      }`}
    >
      {/* Top Row: Subject Identity & Numeric Counter */}
      <div className="flex items-start justify-between gap-3 mb-3.5">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className={`w-10 h-10 rounded-xl bg-gradient-to-br ${item.color} flex items-center justify-center text-white shadow-sm shrink-0`}
          >
            <SubjectIcon name={item.iconName} className="w-5 h-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h3 className="text-sm sm:text-base font-extrabold text-white truncate leading-tight">
                {item.subjectNameEn || item.subjectNameAr}
              </h3>
              {isOverachieved && (
                <span className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-amber-300 tabular-nums shrink-0">
                  <Flame className="w-3 h-3 text-amber-400" />
                  +{item.completedSessions - item.targetSessions}
                </span>
              )}
              {isZeroTarget && item.completedSessions > 0 && (
                <span className="text-[11px] font-bold text-violet-300 shrink-0">· Bonus</span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 truncate mt-0.5">
              {isZeroTarget
                ? 'مادة بونص إضافية (+100%)'
                : `المستهدف: ${item.targetSessions} جلسة`}
            </p>
          </div>
        </div>

        {/* Tabular Counter */}
        <div className="text-left shrink-0" dir="ltr">
          <div className="flex items-baseline justify-end gap-1 font-mono tabular-nums leading-none">
            <span
              className={`text-xl sm:text-2xl font-black ${
                isPartnerView
                  ? 'text-violet-300'
                  : isOverachieved
                    ? 'text-amber-300'
                    : isCompleted
                      ? 'text-emerald-400'
                      : 'text-white'
              }`}
            >
              {item.completedSessions}
            </span>
            <span className="text-xs text-slate-500 font-bold">
              / {isZeroTarget ? '∞' : item.targetSessions}
            </span>
          </div>

          <div className="text-[10.5px] font-semibold text-slate-400 text-right mt-1 tabular-nums">
            {isZeroTarget ? `${item.completedSessions} bonus` : `${progressPercent}%`}
          </div>
        </div>
      </div>

      {/* Crisp CSS Progress Track */}
      <div className="w-full h-1.5 bg-slate-950/90 rounded-full overflow-hidden mb-3.5">
        <div
          className={`h-full rounded-full transition-[width] duration-300 ease-out ${
            isPartnerView
              ? 'bg-gradient-to-r from-violet-500 to-purple-400'
              : isOverachieved
                ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
                : isCompleted
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-300'
                  : 'bg-gradient-to-r from-emerald-600 to-teal-400'
          }`}
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Inline Lock Notice (Non-blocking replacement for alert) */}
      {lockedNotice && (
        <p className="text-[11px] text-amber-300 font-semibold mb-2.5">
          يبدأ تسجيل الإنجاز تلقائياً عند انطلاق الفترة الرسمية.
        </p>
      )}

      {/* Action Controls for Personal View */}
      {!isPartnerView && (
        <div className="flex items-center gap-2 pt-2.5 border-t border-slate-800/70">
          <button
            type="button"
            onClick={() => {
              if (isBeforeStart) {
                showLockedHint();
                return;
              }
              onDecrement && onDecrement(item.subjectId);
            }}
            disabled={item.completedSessions <= 0}
            className="w-10 h-10 rounded-xl bg-slate-900/90 hover:bg-slate-800 disabled:opacity-25 disabled:cursor-not-allowed text-slate-300 border border-slate-800 transition-colors flex items-center justify-center shrink-0 cursor-pointer active:scale-95"
            title={isBeforeStart ? 'يبدأ الأسبوع قريباً' : 'إنقاص جلسة'}
            aria-label="Decrease session count"
          >
            <Minus className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleIncrementClick}
            className={`flex-1 h-10 px-4 rounded-xl font-bold text-xs sm:text-sm transition-colors duration-150 flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] ${
              isBeforeStart
                ? 'bg-slate-900 text-slate-400 border border-slate-800'
                : isZeroTarget
                  ? 'bg-violet-600 hover:bg-violet-500 text-white'
                  : isCompleted
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35'
            }`}
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {isBeforeStart
                ? 'يبدأ التسجيل قريباً'
                : isZeroTarget
                  ? '+1 جلسة بونص'
                  : '+1 جلسة مكتملة'}
            </span>
          </button>
        </div>
      )}

      {/* Partner View Read-Only Status */}
      {isPartnerView && (
        <div className="flex items-center justify-between pt-2.5 border-t border-slate-800/70 text-xs">
          <span className="text-slate-400">الحالة</span>
          {isCompleted ? (
            <span className="text-emerald-400 font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>أنجز الهدف</span>
            </span>
          ) : item.completedSessions > 0 ? (
            <span className="text-violet-300 font-bold flex items-center gap-1.5 tabular-nums">
              <Zap className="w-3.5 h-3.5 text-violet-400" />
              <span>{item.completedSessions} جلسات مكتملة</span>
            </span>
          ) : (
            <span className="text-slate-500 font-medium">لم يبدأ بعد</span>
          )}
        </div>
      )}
    </div>
  );
};
