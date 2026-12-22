import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  PictureInPicture2,
  Flame,
  TrendingUp,
  TrendingDown,
  Minus,
  SlidersHorizontal,
  Check,
  X,
  Clock,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { UserFocusData, UserProfile } from '../../types';
import { UseFocusTimerReturn } from '../../hooks/useFocusTimer';
import { UseDocumentPiPReturn } from '../../hooks/useDocumentPiP';
import {
  DAILY_GOAL_PRESET_MINUTES,
  SESSION_PRESET_MINUTES,
  formatLiveSessionDuration,
  formatMinutesHuman,
  getYesterdayFocusMinutes,
} from '../../utils/focusHelpers';
import { getServerNowMs } from '../../utils/firebaseClient';
import { ProgressRing } from '../Focus/ProgressRing';

interface FocusSessionsViewProps {
  myFocus: UserFocusData;
  partnerFocus: UserFocusData;
  userProfile: UserProfile;
  timer: UseFocusTimerReturn;
  pip: UseDocumentPiPReturn;
  onUpdateDailyGoal: (newGoalMinutes: number) => Promise<void> | void;
}

export const FocusSessionsView: React.FC<FocusSessionsViewProps> = ({
  myFocus,
  partnerFocus,
  userProfile,
  timer,
  pip,
  onUpdateDailyGoal,
}) => {
  const [customSessionInput, setCustomSessionInput] = useState<string>(String(timer.targetMinutes));
  const [isEditingDuration, setIsEditingDuration] = useState<boolean>(false);

  const [isEditingGoal, setIsEditingGoal] = useState<boolean>(false);
  const [goalDraftMinutes, setGoalDraftMinutes] = useState<string>(String(myFocus.dailyGoalMinutes));

  // Lightweight 10s tick solely for rendering live elapsed minutes of partner's active session
  const [partnerNowMs, setPartnerNowMs] = useState<number>(() => getServerNowMs());
  useEffect(() => {
    if (!partnerFocus.isFocusing) return;
    setPartnerNowMs(getServerNowMs());
    const id = window.setInterval(() => setPartnerNowMs(getServerNowMs()), 10_000);
    return () => window.clearInterval(id);
  }, [partnerFocus.isFocusing, partnerFocus.sessionStartTime]);

  useEffect(() => {
    setGoalDraftMinutes(String(myFocus.dailyGoalMinutes));
  }, [myFocus.dailyGoalMinutes]);

  useEffect(() => {
    setCustomSessionInput(String(timer.targetMinutes));
  }, [timer.targetMinutes]);

  const myYesterdayMins = getYesterdayFocusMinutes(myFocus);
  const myDeltaVsYesterday = myFocus.totalMinutesToday - myYesterdayMins;

  const partnerYesterdayMins = getYesterdayFocusMinutes(partnerFocus);
  const partnerDeltaVsYesterday = partnerFocus.totalMinutesToday - partnerYesterdayMins;

  // Main Countdown / Overtime Dial geometry
  const dialSize = 248;
  const dialStroke = 10;
  const dialCenter = dialSize / 2;
  const dialRadius = dialCenter - dialStroke - 8;
  const dialCircumference = 2 * Math.PI * dialRadius;
  const dialOffset = dialCircumference * (1 - timer.progressRatio);

  const handleApplyCustomDuration = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(customSessionInput, 10);
    if (!isNaN(parsed) && parsed >= 1 && parsed <= 240) {
      timer.setTargetMinutes(parsed);
      setIsEditingDuration(false);
    }
  };

  const handleSaveDailyGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(goalDraftMinutes, 10);
    if (!isNaN(parsed) && parsed >= 15 && parsed <= 720) {
      await onUpdateDailyGoal(parsed);
      setIsEditingGoal(false);
    }
  };

  const myFirstName = userProfile.name.split(' ')[0];
  const partnerFirstName = userProfile.partnerName.split(' ')[0];

  // Duo head-to-head daily focus share
  const combinedTodayMins = myFocus.totalMinutesToday + partnerFocus.totalMinutesToday;
  const mySharePct =
    combinedTodayMins > 0
      ? Math.round((myFocus.totalMinutesToday / combinedTodayMins) * 100)
      : 50;

  return (
    <div className="space-y-5">
      {/* Top 2-Column Flagship Workspace: Timer Console + Daily Progress Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* LEFT COLUMN (7 cols): Precision Focus Timer Console */}
        <section
          className={`lg:col-span-7 glass-panel rounded-2xl p-5 sm:p-6 flex flex-col justify-between transition-all duration-300 ${
            timer.isOvertime
              ? 'border-amber-500/45 shadow-[0_0_48px_-14px_rgba(245,158,11,0.35)]'
              : timer.isRunning
                ? 'border-emerald-500/35 shadow-[0_0_40px_-16px_rgba(16,185,129,0.28)]'
                : 'border-slate-800/90'
          }`}
        >
          {/* Console Top Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">
                Focus Session
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
                <span>{timer.isOvertime ? 'Overtime active — counting up until completion' : `Target: ${timer.targetMinutes} min`}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{timer.todayDateKey}</span>
              </p>
            </div>

            {/* Pop-out Always-on-Top Mini Timer Button */}
            <button
              type="button"
              onClick={pip.toggleMiniTimer}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer active:scale-95 ${
                pip.isMiniTimerOpen
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700/80'
              }`}
              title={
                pip.isPiPSupported
                  ? 'Pop out an Always-on-Top mini timer window'
                  : 'Open floating draggable mini timer'
              }
            >
              <PictureInPicture2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{pip.isMiniTimerOpen ? 'Close Mini Timer' : 'Pop-out Mini Timer'}</span>
            </button>
          </div>

          {/* Center Interactive Timer Dial */}
          <div className="flex flex-col items-center justify-center py-6 sm:py-7">
            <div
              className="relative flex items-center justify-center select-none"
              style={{ width: dialSize, height: dialSize }}
            >
              {/* Soft Overtime / Active Ambient Halo */}
              <div
                className="pointer-events-none absolute inset-4 rounded-full transition-all duration-500"
                style={{
                  background: timer.isOvertime
                    ? 'radial-gradient(circle, rgba(245,158,11,0.28) 0%, transparent 72%)'
                    : timer.isRunning
                      ? 'radial-gradient(circle, rgba(16,185,129,0.18) 0%, transparent 72%)'
                      : 'radial-gradient(circle, rgba(148,163,184,0.06) 0%, transparent 72%)',
                }}
              />

              <svg
                width={dialSize}
                height={dialSize}
                viewBox={`0 0 ${dialSize} ${dialSize}`}
                className="overflow-visible"
              >
                <defs>
                  <linearGradient id="timerDialGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    {timer.isOvertime ? (
                      <>
                        <stop offset="0%" stopColor="#fde047" />
                        <stop offset="50%" stopColor="#f59e0b" />
                        <stop offset="100%" stopColor="#ea580c" />
                      </>
                    ) : (
                      <>
                        <stop offset="0%" stopColor="#2dd4bf" />
                        <stop offset="60%" stopColor="#10b981" />
                        <stop offset="100%" stopColor="#34d399" />
                      </>
                    )}
                  </linearGradient>
                  <filter id="timerDialGlow" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation={timer.isOvertime ? '6' : '3'} result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Base ring track */}
                <circle
                  cx={dialCenter}
                  cy={dialCenter}
                  r={dialRadius}
                  fill="none"
                  stroke="rgba(30, 41, 59, 0.85)"
                  strokeWidth={dialStroke}
                />

                {/* Active arc */}
                <circle
                  cx={dialCenter}
                  cy={dialCenter}
                  r={dialRadius}
                  fill="none"
                  stroke="url(#timerDialGrad)"
                  strokeWidth={dialStroke}
                  strokeLinecap="round"
                  strokeDasharray={dialCircumference}
                  strokeDashoffset={dialOffset}
                  transform={`rotate(-90 ${dialCenter} ${dialCenter})`}
                  filter={timer.isActive ? 'url(#timerDialGlow)' : undefined}
                  style={{
                    transition: 'stroke-dashoffset 280ms linear',
                  }}
                />
              </svg>

              {/* Center Clock Readout */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center" dir="ltr">
                <span
                  className={`text-xs font-bold tracking-wide mb-1.5 flex items-center gap-1.5 ${
                    timer.isOvertime
                      ? 'text-amber-300'
                      : timer.isRunning
                        ? 'text-emerald-400'
                        : timer.status === 'PAUSED'
                          ? 'text-sky-300'
                          : 'text-slate-400'
                  }`}
                >
                  {timer.isOvertime && <Flame className="w-3.5 h-3.5 text-amber-400" />}
                  <span>
                    {timer.isOvertime
                      ? timer.status === 'PAUSED'
                        ? 'Overtime Paused'
                        : 'Overtime Mode'
                      : timer.status === 'RUNNING'
                        ? 'Deep Focus'
                        : timer.status === 'PAUSED'
                          ? 'Session Paused'
                          : 'Ready to Focus'}
                  </span>
                </span>

                <div
                  className={`font-['Outfit'] text-5xl sm:text-6xl font-black tracking-tight tabular-nums leading-none transition-colors ${
                    timer.isOvertime
                      ? 'text-amber-300 drop-shadow-[0_0_22px_rgba(245,158,11,0.45)]'
                      : 'text-white'
                  }`}
                >
                  {timer.displayTime}
                </div>

                <div className="mt-2.5 text-xs text-slate-400 tabular-nums">
                  {timer.isActive ? (
                    <span>
                      Elapsed: <strong className="text-slate-200">{formatMinutesHuman(timer.elapsedMinutes)}</strong>
                      {timer.isOvertime && (
                        <>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className="text-amber-300 font-semibold">Base {timer.targetMinutes}m done</span>
                        </>
                      )}
                    </span>
                  ) : (
                    <span>{timer.targetMinutes} min session</span>
                  )}
                </div>
              </div>
            </div>

            {/* Duration Presets & Custom Input */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2" dir="ltr">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-950/80 border border-slate-800">
                {SESSION_PRESET_MINUTES.map((mins) => {
                  const isSelected = timer.targetMinutes === mins && !isEditingDuration;
                  return (
                    <button
                      key={mins}
                      type="button"
                      disabled={timer.isActive}
                      onClick={() => {
                        timer.setTargetMinutes(mins);
                        setIsEditingDuration(false);
                      }}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold tabular-nums transition-all cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${
                        isSelected
                          ? 'bg-emerald-500 text-slate-950 shadow-sm'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                      }`}
                    >
                      {mins}m
                    </button>
                  );
                })}

                {!isEditingDuration ? (
                  <button
                    type="button"
                    disabled={timer.isActive}
                    onClick={() => setIsEditingDuration(true)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${
                      !(SESSION_PRESET_MINUTES as readonly number[]).includes(timer.targetMinutes)
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>Custom</span>
                  </button>
                ) : (
                  <form onSubmit={handleApplyCustomDuration} className="flex items-center gap-1 px-1">
                    <input
                      type="number"
                      min={1}
                      max={240}
                      value={customSessionInput}
                      onChange={(e) => setCustomSessionInput(e.target.value)}
                      className="w-16 px-2 py-1 rounded-md bg-slate-900 border border-emerald-500/50 text-xs text-white text-center font-mono tabular-nums focus:outline-none"
                      autoFocus
                    />
                    <span className="text-[11px] text-slate-400">m</span>
                    <button
                      type="submit"
                      className="p-1 rounded-md bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer"
                      aria-label="Apply custom duration"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingDuration(false)}
                      className="p-1 rounded-md text-slate-400 hover:text-white cursor-pointer"
                      aria-label="Cancel custom duration"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>

          {/* Three Distinct Primary Controls + Feedback Banner */}
          <div className="space-y-3 pt-4 border-t border-slate-800/80">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {/* 1. Pause / Resume / Start */}
              <button
                type="button"
                onClick={timer.togglePauseResume}
                className={`py-3 px-4 rounded-2xl text-sm font-extrabold transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] whitespace-nowrap ${
                  timer.isRunning
                    ? 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'
                    : timer.isOvertime
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20'
                      : 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 shadow-lg shadow-emerald-500/20'
                }`}
              >
                {timer.isRunning ? (
                  <>
                    <Pause className="w-4 h-4 shrink-0" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 shrink-0 fill-current" />
                    <span>{timer.isActive ? 'Resume' : 'Start Focus'}</span>
                  </>
                )}
              </button>

              {/* 2. Save & Reset (Early Stop) */}
              <button
                type="button"
                onClick={timer.saveAndReset}
                disabled={!timer.isActive}
                className="py-3 px-4 rounded-2xl text-sm font-bold bg-slate-900 hover:bg-slate-800 text-slate-100 border border-slate-700/80 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] whitespace-nowrap"
                title="Save elapsed minutes to today's total without incrementing full sessions, and reset timer"
              >
                <RotateCcw className="w-4 h-4 text-sky-400 shrink-0" />
                <span>Save &amp; Reset</span>
              </button>

              {/* 3. Complete Session */}
              <button
                type="button"
                onClick={timer.completeSession}
                disabled={!timer.isActive}
                className={`py-3 px-4 rounded-2xl text-sm font-extrabold disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] whitespace-nowrap ${
                  timer.isOvertime
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 shadow-lg shadow-amber-500/25'
                    : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40'
                }`}
                title="Save total elapsed time (base + overtime) and increment daily completed sessions by +1"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Complete Session</span>
              </button>
            </div>

            {/* Subtle Discard Link when active < 1 minute so accidental 0-minute saves stay safe */}
            {timer.isActive && timer.elapsedMinutes < 1 && (
              <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                <span>Under 1 min elapsed — Save &amp; Reset activates at 1 min.</span>
                <button
                  type="button"
                  onClick={timer.discardSession}
                  className="inline-flex items-center gap-1 text-slate-400 hover:text-rose-400 font-semibold transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Discard</span>
                </button>
              </div>
            )}

            {/* Inline Feedback Toast */}
            <AnimatePresence>
              {timer.feedback && (
                <motion.div
                  key={timer.feedback.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 border ${
                    timer.feedback.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : timer.feedback.type === 'warning'
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                        : 'bg-sky-500/10 border-sky-500/30 text-sky-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{timer.feedback.message}</span>
                  </div>
                  <button
                    type="button"
                    onClick={timer.clearFeedback}
                    className="p-0.5 text-current opacity-70 hover:opacity-100 cursor-pointer"
                    aria-label="Dismiss message"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        {/* RIGHT COLUMN (5 cols): Windows Clock-Inspired "Daily Progress" Dashboard */}
        <section className="lg:col-span-5 glass-panel rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          {/* Header + Daily Goal Edit Trigger */}
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">
                Daily Progress
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {myFirstName}&apos;s focus goal &amp; consistency · Resets 5:00 AM
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsEditingGoal((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700/80 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-400" />
              <span>Edit Goal</span>
            </button>
          </div>

          {/* Inline Daily Goal Editor */}
          <AnimatePresence>
            {isEditingGoal && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={handleSaveDailyGoal}
                className="overflow-hidden border-b border-slate-800/80 py-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs text-slate-300 font-semibold">
                  <span>Daily Focus Goal (minutes)</span>
                  <span className="text-emerald-400 font-mono tabular-nums">
                    {formatMinutesHuman(parseInt(goalDraftMinutes, 10) || 0)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5" dir="ltr">
                  {DAILY_GOAL_PRESET_MINUTES.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setGoalDraftMinutes(String(preset))}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                        parseInt(goalDraftMinutes, 10) === preset
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                      }`}
                    >
                      {formatMinutesHuman(preset)}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2" dir="ltr">
                  <input
                    type="number"
                    min={15}
                    max={720}
                    step={15}
                    value={goalDraftMinutes}
                    onChange={(e) => setGoalDraftMinutes(e.target.value)}
                    className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white font-mono tabular-nums focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingGoal(false)}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Hero SVG Progress Ring */}
          <div className="flex flex-col items-center justify-center py-6">
            <ProgressRing
              completedMinutes={myFocus.totalMinutesToday}
              goalMinutes={myFocus.dailyGoalMinutes}
              size={220}
              strokeWidth={13}
              variant="emerald"
            />
          </div>

          {/* Key Metrics Strip (Hairline-divided 3-column layout, clean unboxed telemetry) */}
          <div className="grid grid-cols-3 divide-x divide-slate-800/90 border-t border-slate-800/80 pt-4" dir="ltr">
            {/* Streak Counter */}
            <div className="px-2 text-center flex flex-col items-center">
              <span className="text-[11px] font-medium text-slate-400">Streak</span>
              <div className="mt-1 flex items-center justify-center gap-1 text-base sm:text-lg font-extrabold text-white font-['Outfit'] tabular-nums">
                <Flame
                  className={`w-4 h-4 shrink-0 ${
                    myFocus.currentStreak > 0 ? 'text-amber-400 fill-amber-400/30' : 'text-slate-600'
                  }`}
                />
                <span>
                  {myFocus.currentStreak} {myFocus.currentStreak === 1 ? 'Day' : 'Days'}
                </span>
              </div>
              <span className="text-[10px] text-slate-500 mt-0.5">
                {myFocus.totalMinutesToday >= myFocus.dailyGoalMinutes
                  ? 'Goal met today'
                  : `${formatMinutesHuman(Math.max(0, myFocus.dailyGoalMinutes - myFocus.totalMinutesToday))} left`}
              </span>
            </div>

            {/* Yesterday Comparison */}
            <div className="px-2 text-center flex flex-col items-center">
              <span className="text-[11px] font-medium text-slate-400">Yesterday</span>
              <div className="mt-1 text-base sm:text-lg font-extrabold text-white font-['Outfit'] tabular-nums">
                {formatMinutesHuman(myYesterdayMins)}
              </div>
              <div
                className={`mt-0.5 inline-flex items-center gap-0.5 text-[10px] font-bold tabular-nums ${
                  myDeltaVsYesterday > 0
                    ? 'text-emerald-400'
                    : myDeltaVsYesterday < 0
                      ? 'text-rose-400'
                      : 'text-slate-400'
                }`}
              >
                {myDeltaVsYesterday > 0 ? (
                  <>
                    <TrendingUp className="w-3 h-3" />
                    <span>+{formatMinutesHuman(myDeltaVsYesterday)} ahead</span>
                  </>
                ) : myDeltaVsYesterday < 0 ? (
                  <>
                    <TrendingDown className="w-3 h-3" />
                    <span>{formatMinutesHuman(Math.abs(myDeltaVsYesterday))} behind</span>
                  </>
                ) : (
                  <>
                    <Minus className="w-3 h-3" />
                    <span>Even</span>
                  </>
                )}
              </div>
            </div>

            {/* Sessions Completed Today */}
            <div className="px-2 text-center flex flex-col items-center">
              <span className="text-[11px] font-medium text-slate-400">Sessions</span>
              <div className="mt-1 text-base sm:text-lg font-extrabold text-white font-['Outfit'] tabular-nums">
                {myFocus.completedSessionsCount}
              </div>
              <span className="text-[10px] text-emerald-400/90 mt-0.5 font-medium">
                {myFocus.completedSessionsCount === 1 ? 'Full session' : 'Full sessions'}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* DUO PARTNER LIVE FOCUS SECTION */}
      <section className="glass-panel rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          {/* Partner Ring + Identity & Live Presence */}
          <div className="flex flex-col sm:flex-row items-center gap-5 w-full md:w-auto">
            <ProgressRing
              completedMinutes={partnerFocus.totalMinutesToday}
              goalMinutes={partnerFocus.dailyGoalMinutes}
              size={148}
              strokeWidth={10}
              variant="violet"
              subtitle={partnerFirstName}
            />

            <div className="text-center sm:text-right space-y-2">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                <h3 className="text-lg font-extrabold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-violet-400" />
                  <span>{userProfile.partnerName}</span>
                </h3>

                {/* Real Live Presence Badge — strictly rendered ONLY when partner is actively focusing */}
                {partnerFocus.isFocusing && (
                  <span
                    dir="ltr"
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      partnerFocus.isOvertime
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                        partnerFocus.isOvertime ? 'bg-amber-400' : 'bg-emerald-400'
                      }`}
                    />
                    <span>
                      {partnerFocus.isOvertime ? 'In Overtime' : 'Focusing Now'} ·{' '}
                      {formatLiveSessionDuration(partnerFocus.sessionStartTime, partnerNowMs)}
                    </span>
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-400">
                {partnerFocus.isFocusing
                  ? `${partnerFirstName} is currently in a live focus session.`
                  : `Real-time synced daily focus progress for ${partnerFirstName}.`}
              </p>

              {/* Partner Key Metrics Inline Row */}
              <div
                className="flex flex-wrap items-center justify-center sm:justify-start gap-4 pt-1 text-xs"
                dir="ltr"
              >
                <div className="flex items-center gap-1.5 text-slate-200 font-bold tabular-nums">
                  <Flame
                    className={`w-3.5 h-3.5 ${
                      partnerFocus.currentStreak > 0 ? 'text-amber-400 fill-amber-400/25' : 'text-slate-600'
                    }`}
                  />
                  <span>
                    {partnerFocus.currentStreak} {partnerFocus.currentStreak === 1 ? 'Day' : 'Days'} streak
                  </span>
                </div>

                <span className="text-slate-700" aria-hidden="true">·</span>

                <div className="text-slate-300 tabular-nums">
                  Yesterday:{' '}
                  <strong className="text-white">{formatMinutesHuman(partnerYesterdayMins)}</strong>
                  {partnerDeltaVsYesterday !== 0 && (
                    <span
                      className={`ml-1.5 font-bold ${
                        partnerDeltaVsYesterday > 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      ({partnerDeltaVsYesterday > 0 ? '+' : '-'}
                      {formatMinutesHuman(Math.abs(partnerDeltaVsYesterday))})
                    </span>
                  )}
                </div>

                <span className="text-slate-700" aria-hidden="true">·</span>

                <div className="text-slate-300 tabular-nums">
                  <strong className="text-violet-300">{partnerFocus.completedSessionsCount}</strong>{' '}
                  {partnerFocus.completedSessionsCount === 1 ? 'session' : 'sessions'} today
                </div>
              </div>
            </div>
          </div>

          {/* Duo Daily Focus Momentum Bar */}
          <div className="w-full md:w-72 shrink-0 pt-4 md:pt-0 border-t md:border-t-0 md:border-r border-slate-800/80 md:pr-6 space-y-2.5" dir="ltr">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-emerald-400 tabular-nums">
                {myFirstName}: {formatMinutesHuman(myFocus.totalMinutesToday)}
              </span>
              <span className="text-violet-400 tabular-nums">
                {partnerFirstName}: {formatMinutesHuman(partnerFocus.totalMinutesToday)}
              </span>
            </div>

            <div className="h-2.5 w-full rounded-full bg-slate-900 border border-slate-800 overflow-hidden flex">
              <div
                className="h-full bg-gradient-to-r from-teal-400 to-emerald-500 transition-all duration-500"
                style={{ width: `${mySharePct}%` }}
              />
              <div
                className="h-full bg-gradient-to-r from-violet-500 to-purple-500 transition-all duration-500"
                style={{ width: `${100 - mySharePct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
              <span>Combined today</span>
              <strong className="text-slate-200">{formatMinutesHuman(combinedTodayMins)}</strong>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
