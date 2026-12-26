import { PastWeekRecord, SubjectGoal } from '../types';

export interface ScoreBreakdown {
  totalTarget: number;
  totalCompleted: number;
  plannedCompleted: number;
  completionRate: number; // 0 - 100%
  overachievementSessions: number; // extra sessions above target on planned
  unplannedSessions: number; // sessions on 0-target subjects
  bonusPoints: number; // Total bonus points (5 pts per extra planned + 10 pts per unplanned)
  finalScore: number; // completionRate + bonusPoints
}

export interface WinnerResult {
  winnerName: string;
  winnerScore: number;
  isTie: boolean;
  isExactTie: boolean;
}

export function calculateWeeklyScore(subjectGoals: SubjectGoal[]): ScoreBreakdown {
  let totalTarget = 0;
  let totalCompleted = 0;
  let plannedCompleted = 0;
  let overachievementSessions = 0;
  let unplannedSessions = 0;

  for (const item of subjectGoals) {
    totalCompleted += item.completedSessions;

    if (item.targetSessions > 0) {
      totalTarget += item.targetSessions;
      // Cap for base completion rate
      plannedCompleted += Math.min(item.completedSessions, item.targetSessions);
      // Overachievement on planned subject
      if (item.completedSessions > item.targetSessions) {
        overachievementSessions += (item.completedSessions - item.targetSessions);
      }
    } else {
      // 0-target (unplanned / extra) subject
      unplannedSessions += item.completedSessions;
    }
  }

  if (totalTarget === 0) {
    return {
      totalTarget: 0,
      totalCompleted,
      plannedCompleted: 0,
      completionRate: 0,
      overachievementSessions: 0,
      unplannedSessions,
      bonusPoints: 0,
      finalScore: 0,
    };
  }

  const completionRate = Math.round((plannedCompleted / totalTarget) * 100);
  
  // Bonus logic: 5 points per extra session on planned subjects + 10 points per session on unplanned subjects
  const bonusPoints = (overachievementSessions * 5) + (unplannedSessions * 10);
  const finalScore = completionRate + bonusPoints;

  return {
    totalTarget,
    totalCompleted,
    plannedCompleted,
    completionRate,
    overachievementSessions,
    unplannedSessions,
    bonusPoints,
    finalScore,
  };
}

/**
 * Checks if two partners have an exact tie across final score (base),
 * completion percentage, and bonus points.
 */
export function isExactWeeklyTie(
  a: Pick<ScoreBreakdown, 'finalScore' | 'completionRate' | 'bonusPoints'>,
  b: Pick<ScoreBreakdown, 'finalScore' | 'completionRate' | 'bonusPoints'>
): boolean {
  return (
    a.finalScore === b.finalScore &&
    a.completionRate === b.completionRate &&
    a.bonusPoints === b.bonusPoints
  );
}

/**
 * Checks whether an archived PastWeekRecord ended in an exact tie
 * (equal finalScore, completionRate, and bonusPoints) where both partners win.
 */
export function isExactTieRecord(
  record: Pick<PastWeekRecord, 'userMetrics' | 'partnerMetrics' | 'isTie'>
): boolean {
  return Boolean(record.isTie) && isExactWeeklyTie(record.userMetrics, record.partnerMetrics);
}

/**
 * Determines weekly winner. When finalScore, completionRate, and bonusPoints
 * are all equal, both partners are declared co-winners.
 */
export function determineWeeklyWinner(
  userName: string,
  userMetrics: Pick<ScoreBreakdown, 'finalScore' | 'completionRate' | 'bonusPoints'>,
  partnerName: string,
  partnerMetrics: Pick<ScoreBreakdown, 'finalScore' | 'completionRate' | 'bonusPoints'>
): WinnerResult {
  if (partnerMetrics.finalScore > userMetrics.finalScore) {
    return {
      winnerName: partnerName,
      winnerScore: partnerMetrics.finalScore,
      isTie: false,
      isExactTie: false,
    };
  }

  if (partnerMetrics.finalScore === userMetrics.finalScore) {
    if (isExactWeeklyTie(userMetrics, partnerMetrics)) {
      return {
        winnerName: `${userName} & ${partnerName}`,
        winnerScore: userMetrics.finalScore,
        isTie: true,
        isExactTie: true,
      };
    }

    return {
      winnerName: userName,
      winnerScore: userMetrics.finalScore,
      isTie: true,
      isExactTie: false,
    };
  }

  return {
    winnerName: userName,
    winnerScore: userMetrics.finalScore,
    isTie: false,
    isExactTie: false,
  };
}
