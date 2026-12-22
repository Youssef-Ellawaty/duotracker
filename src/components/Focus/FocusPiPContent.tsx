import React from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  X,
  GripHorizontal,
  Flame,
  Minimize2,
  Maximize2,
} from 'lucide-react';
import { UseFocusTimerReturn } from '../../hooks/useFocusTimer';

interface FocusPiPContentProps {
  timer: UseFocusTimerReturn;
  onClose: () => void;
  isCompact?: boolean;
  onToggleCompact?: () => void;
  isFallbackDraggable?: boolean;
  onDragPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
}

export const FocusPiPContent: React.FC<FocusPiPContentProps> = ({
  timer,
  onClose,
  isCompact = false,
  onToggleCompact,
  isFallbackDraggable = false,
  onDragPointerDown,
}) => {
  const {
    status,
    isOvertime,
    isActive,
    isRunning,
    displayTime,
    progressRatio,
    elapsedMinutes,
    targetMinutes,
    togglePauseResume,
    saveAndReset,
    completeSession,
  } = timer;

  const statusLabel = isOvertime
    ? status === 'PAUSED'
      ? 'Overtime · Paused'
      : 'Overtime'
    : status === 'RUNNING'
      ? 'Focusing'
      : status === 'PAUSED'
        ? 'Paused'
        : `Ready · ${targetMinutes}m`;

  return (
    <div
      dir="ltr"
      className={`relative flex flex-col justify-between w-full h-full bg-[#0b0f19] text-slate-100 select-none overflow-hidden transition-colors duration-300 ${
        isCompact ? 'min-h-[72px]' : 'min-h-[112px]'
      } ${
        isOvertime
          ? 'border border-amber-400/50 shadow-[inset_0_0_24px_rgba(245,158,11,0.16)]'
          : 'border border-slate-700/80'
      }`}
    >
      {/* Top Progress Hairline */}
      <div className="w-full h-0.5 bg-slate-800/90 overflow-hidden shrink-0">
        <div
          className={`h-full transition-all duration-300 ${
            isOvertime
              ? 'bg-gradient-to-r from-amber-400 via-orange-400 to-amber-300'
              : 'bg-gradient-to-r from-teal-400 to-emerald-400'
          }`}
          style={{ width: `${Math.round(progressRatio * 100)}%` }}
        />
      </div>

      {/* Header Row (Drag Handle in Fallback Mode + Size Toggle + Close) */}
      <div
        onPointerDown={isFallbackDraggable ? onDragPointerDown : undefined}
        className={`flex items-center justify-between ${
          isCompact ? 'px-2 pt-1 pb-0' : 'px-2.5 pt-1.5 pb-0.5'
        } ${isFallbackDraggable ? 'cursor-grab active:cursor-grabbing' : ''}`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {isFallbackDraggable && (
            <GripHorizontal className="w-3 h-3 text-slate-500 shrink-0" />
          )}
          <span
            className={`inline-flex items-center gap-1 text-[10px] font-bold tracking-wide truncate ${
              isOvertime
                ? 'text-amber-300'
                : isRunning
                  ? 'text-emerald-400'
                  : 'text-slate-400'
            }`}
          >
            {isOvertime ? (
              <Flame className="w-3 h-3 text-amber-400 shrink-0" />
            ) : (
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isRunning ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                }`}
              />
            )}
            <span>{statusLabel}</span>
          </span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {onToggleCompact && (
            <button
              type="button"
              onClick={onToggleCompact}
              className="p-0.5 rounded-md text-slate-400 hover:text-emerald-300 hover:bg-slate-800/80 transition-colors cursor-pointer"
              title={isCompact ? 'Expand mini timer' : 'Shrink mini timer'}
              aria-label={isCompact ? 'Expand mini timer' : 'Shrink mini timer'}
            >
              {isCompact ? (
                <Maximize2 className="w-3 h-3" />
              ) : (
                <Minimize2 className="w-3 h-3" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="p-0.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
            title="Close mini timer"
            aria-label="Close mini timer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {isCompact ? (
        /* Ultra-Compact Single Bar: Clock + Icon Controls Side-by-Side */
        <div className="flex items-center justify-between gap-2 px-2.5 pb-2 pt-0.5">
          <div
            className={`font-['Outfit'] text-[22px] font-extrabold tracking-tight tabular-nums leading-none transition-colors ${
              isOvertime
                ? 'text-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.45)]'
                : 'text-white'
            }`}
          >
            {displayTime}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={togglePauseResume}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                isRunning
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700'
                  : isOvertime
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
              title={isRunning ? 'Pause timer' : isActive ? 'Resume timer' : 'Start focus session'}
              aria-label={isRunning ? 'Pause timer' : isActive ? 'Resume timer' : 'Start focus session'}
            >
              {isRunning ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
            </button>

            <button
              type="button"
              onClick={saveAndReset}
              disabled={!isActive}
              className="w-7 h-7 rounded-lg flex items-center justify-center bg-slate-900 hover:bg-slate-800 text-sky-400 border border-slate-700/80 disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-95 cursor-pointer"
              title={
                elapsedMinutes >= 1
                  ? `Save ${elapsedMinutes}m & reset timer`
                  : 'Save elapsed minutes & reset'
              }
              aria-label="Save & reset timer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={completeSession}
              disabled={!isActive}
              className={`w-7 h-7 rounded-lg flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-95 cursor-pointer ${
                isOvertime
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950'
                  : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40'
              }`}
              title="Complete session & increment daily count"
              aria-label="Complete session"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        /* Standard Compact View: Clock + Full Labeled 3-Button Row */
        <>
          <div className="flex flex-col items-center justify-center px-2 py-0.5">
            <div
              className={`font-['Outfit'] text-[26px] font-extrabold tracking-tight tabular-nums leading-none transition-colors ${
                isOvertime
                  ? 'text-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.45)]'
                  : 'text-white'
              }`}
            >
              {displayTime}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1 px-2 pb-2 pt-1">
            {/* Pause / Resume / Start */}
            <button
              type="button"
              onClick={togglePauseResume}
              className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg text-[10px] font-bold transition-all active:scale-95 cursor-pointer whitespace-nowrap ${
                isRunning
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700'
                  : isOvertime
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
              title={isRunning ? 'Pause timer' : isActive ? 'Resume timer' : 'Start focus session'}
            >
              {isRunning ? (
                <>
                  <Pause className="w-3 h-3 shrink-0" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 shrink-0 fill-current" />
                  <span>{isActive ? 'Resume' : 'Start'}</span>
                </>
              )}
            </button>

            {/* Save & Reset (Early Stop) */}
            <button
              type="button"
              onClick={saveAndReset}
              disabled={!isActive}
              className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg text-[10px] font-bold bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700/80 disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-95 cursor-pointer whitespace-nowrap"
              title={
                elapsedMinutes >= 1
                  ? `Save ${elapsedMinutes}m & reset timer`
                  : 'Save elapsed minutes & reset'
              }
            >
              <RotateCcw className="w-3 h-3 shrink-0 text-sky-400" />
              <span>Save</span>
            </button>

            {/* Complete Session */}
            <button
              type="button"
              onClick={completeSession}
              disabled={!isActive}
              className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg text-[10px] font-bold disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-95 cursor-pointer whitespace-nowrap ${
                isOvertime
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 shadow-sm shadow-amber-500/20'
                  : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40'
              }`}
              title="Complete session & increment daily count"
            >
              <CheckCircle2 className="w-3 h-3 shrink-0" />
              <span>Done</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};
