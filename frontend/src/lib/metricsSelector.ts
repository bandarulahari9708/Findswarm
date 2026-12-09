import type { MatchRecord, SwarmState } from '@/types/findswarm';

export interface DashboardMetrics {
  foundCount: number;
  lostCount: number;
  totalItems: number;
  allMatches: MatchRecord[];
  actionRequiredMatches: MatchRecord[];
  pendingQuizMatches: MatchRecord[];
  verifiedPendingHandoverMatches: MatchRecord[];
  recoveredMatches: MatchRecord[];
  candidateMatches: MatchRecord[];
  highConfidenceCount: number;
  challengesCount: number;
  verifiedOrRecoveredCasesCount: number;
  matchesTabBadgeCount: number;
}

/**
 * Single source of truth for all dashboard KPI counters and tab badges.
 * Prevents double-counting paired LOST + FOUND items against case/match counts.
 */
export function selectDashboardMetrics(state: SwarmState | null): DashboardMetrics {
  const foundItems = state?.foundItems || [];
  const lostItems = state?.lostItems || [];
  const rawMatches = state?.matches || [];
  const challenges = state?.challenges || [];

  // Deduplicate matches by matchId
  const matchMap = new Map<string, MatchRecord>();
  for (const m of rawMatches) {
    if (!matchMap.has(m.matchId)) {
      matchMap.set(m.matchId, m);
    }
  }
  const allMatches = Array.from(matchMap.values());

  const pendingQuizMatches = allMatches.filter((m) => m.status === 'VERIFICATION_REQUIRED');
  const verifiedPendingHandoverMatches = allMatches.filter((m) => m.status === 'VERIFIED');
  const recoveredMatches = allMatches.filter((m) => m.status === 'RECOVERED');
  const candidateMatches = allMatches.filter((m) => m.status === 'CANDIDATE');

  // Active verification gates (pending 2-clue quiz + verified passes awaiting pickup)
  const actionRequiredMatches = [...pendingQuizMatches, ...verifiedPendingHandoverMatches];

  const highConfidenceCount = allMatches.filter((m) => m.confidence_score > 65).length;

  // Count unique cases (by match) rather than double-counting both LOST and FOUND items
  const matchedFoundIds = new Set(
    allMatches
      .filter((m) => m.status === 'VERIFIED' || m.status === 'RECOVERED')
      .map((m) => m.foundItemId)
  );
  const standaloneVerifiedFound = foundItems.filter(
    (i) => (i.status === 'VERIFIED' || i.status === 'RECOVERED') && !matchedFoundIds.has(i.id)
  ).length;

  const verifiedOrRecoveredCasesCount =
    verifiedPendingHandoverMatches.length + recoveredMatches.length + standaloneVerifiedFound;

  return {
    foundCount: foundItems.length,
    lostCount: lostItems.length,
    totalItems: foundItems.length + lostItems.length,
    allMatches,
    actionRequiredMatches,
    pendingQuizMatches,
    verifiedPendingHandoverMatches,
    recoveredMatches,
    candidateMatches,
    highConfidenceCount,
    challengesCount: challenges.length,
    verifiedOrRecoveredCasesCount,
    matchesTabBadgeCount:
      actionRequiredMatches.length > 0 ? actionRequiredMatches.length : allMatches.length,
  };
}
