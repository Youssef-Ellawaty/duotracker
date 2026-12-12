import React, { useId } from 'react';
import { formatMinutesHuman } from '../../utils/focusHelpers';

interface ProgressRingProps {
  completedMinutes: number;
  goalMinutes: number;
  size?: number;
  strokeWidth?: number;
  variant?: 'emerald' | 'violet';
  subtitle?: string;
}

export const ProgressRing: React.FC<ProgressRingProps> = ({
  completedMinutes,
  goalMinutes,
  size = 216,
  strokeWidth = 13,
  variant = 'emerald',
  subtitle,
}) => {
  const uid = useId().replace(/:/g, '');
  const safeGoal = Math.max(1, goalMinutes);
  const rawPct = Math.round((completedMinutes / safeGoal) * 100);
  const clampedRatio = Math.min(1, Math.max(0, completedMinutes / safeGoal));
  const isGoalExceeded = completedMinutes >= safeGoal && safeGoal > 0;

  const center = size / 2;
  const radius = center - strokeWidth - 10;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - clampedRatio);

  // Subtle precision clock ticks along outer perimeter (Windows Clock inspired)
  const tickCount = 36;
  const ticks = Array.from({ length: tickCount }, (_, i) => {
    const angle = (i * 360) / tickCount;
    const isMajor = i % 3 === 0;
    const outerR = center - 1;
    const innerR = outerR - (isMajor ? 5 : 2.5);
    const rad = ((angle - 90) * Math.PI) / 180;
    return {
      x1: center + innerR * Math.cos(rad),
      y1: center + innerR * Math.sin(rad),
      x2: center + outerR * Math.cos(rad),
      y2: center + outerR * Math.sin(rad),
      isMajor,
    };
  });

  const gradId = `focus-ring-grad-${uid}`;
  const glowId = `focus-ring-glow-${uid}`;

  // Color stops: when goal is exceeded, shift to luminous emerald-gold / violet-amber celebratory glow
  const stops =
    isGoalExceeded
      ? variant === 'emerald'
        ? ['#34d399', '#10b981', '#fbbf24']
        : ['#a78bfa', '#c084fc', '#fbbf24']
      : variant === 'emerald'
        ? ['#2dd4bf', '#10b981', '#059669']
        : ['#818cf8', '#8b5cf6', '#a855f7'];

  const glowColor = isGoalExceeded
    ? 'rgba(251, 191, 36, 0.32)'
    : variant === 'emerald'
      ? 'rgba(16, 185, 129, 0.22)'
      : 'rgba(139, 92, 246, 0.22)';

  return (
    <div
      className="relative inline-flex items-center justify-center select-none"
      style={{ width: size, height: size }}
    >
      {/* Ambient glow when daily goal is exceeded */}
      <div
        className="pointer-events-none absolute inset-4 rounded-full transition-opacity duration-500"
        style={{
          background: `radial-gradient(circle, ${glowColor} 0%, transparent 70%)`,
          opacity: isGoalExceeded ? 1 : 0.45,
        }}
      />

      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="overflow-visible"
        role="img"
        aria-label={`Daily focus progress: ${formatMinutesHuman(completedMinutes)} of ${formatMinutesHuman(safeGoal)} goal (${rawPct}%)`}
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={stops[0]} />
            <stop offset="55%" stopColor={stops[1]} />
            <stop offset="100%" stopColor={stops[2]} />
          </linearGradient>
          <filter id={glowId} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation={isGoalExceeded ? '5' : '2.5'} result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Precision perimeter ticks */}
        <g>
          {ticks.map((t, idx) => (
            <line
              key={idx}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={
                t.isMajor
                  ? isGoalExceeded
                    ? 'rgba(251, 191, 36, 0.35)'
                    : 'rgba(148, 163, 184, 0.28)'
                  : 'rgba(148, 163, 184, 0.12)'
              }
              strokeWidth={t.isMajor ? 1.5 : 1}
              strokeLinecap="round"
            />
          ))}
        </g>

        {/* Track circle */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="rgba(30, 41, 59, 0.9)"
          strokeWidth={strokeWidth}
        />

        {/* Animated progress arc */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          transform={`rotate(-90 ${center} ${center})`}
          filter={completedMinutes > 0 ? `url(#${glowId})` : undefined}
          style={{
            transition: 'stroke-dashoffset 650ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        />
      </svg>

      {/* Center readout */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-5" dir="ltr">
        <span className="text-[11px] font-semibold tracking-wide text-slate-400">
          {subtitle || (isGoalExceeded ? 'Goal Exceeded' : 'Daily Focus')}
        </span>
        <span
          className={`mt-0.5 font-['Outfit'] font-extrabold tracking-tight tabular-nums leading-none ${
            size >= 200 ? 'text-3xl' : 'text-2xl'
          } ${isGoalExceeded ? 'text-amber-300' : 'text-white'}`}
        >
          {formatMinutesHuman(completedMinutes)}
        </span>
        <span className="mt-1.5 text-xs text-slate-400 tabular-nums">
          / {formatMinutesHuman(safeGoal)} goal
        </span>
        <span
          className={`mt-1 text-xs font-bold tabular-nums ${
            isGoalExceeded
              ? 'text-amber-400'
              : variant === 'emerald'
                ? 'text-emerald-400'
                : 'text-violet-400'
          }`}
        >
          {rawPct}%
        </span>
      </div>
    </div>
  );
};
