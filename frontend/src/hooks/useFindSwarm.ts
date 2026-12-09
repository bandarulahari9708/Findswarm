'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { selectDashboardMetrics } from '@/lib/metricsSelector';
import type { AgentLogEntry, AuthUser, SwarmState } from '@/types/findswarm';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
const TOKEN_STORAGE_KEY = 'findswarm_auth_token';

export interface SwarmErrorState {
  agentStep: string;
  stageIndex: number | null;
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}

export type ActiveTab = 'feed' | 'matches' | 'report';
export type FilterType = 'ALL' | 'FOUND' | 'LOST' | 'MATCH_FOUND' | 'VERIFIED' | 'RECOVERED';

/**
 * Coordinates authentication session, FindSwarm API calls, live telemetry logs,
 * unified KPI metrics, and actionable agent error recovery.
 */
export function useFindSwarm() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [state, setState] = useState<SwarmState | null>(null);
  const [loading, setLoading] = useState(true);
  const [swarmError, setSwarmError] = useState<SwarmErrorState | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('feed');
  const [filter, setFilter] = useState<FilterType>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [pipelineStage, setPipelineStage] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [matchingItemId, setMatchingItemId] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifiedModalMatchId, setVerifiedModalMatchId] = useState<string | null>(null);

  useEffect(() => {
    const token =
      typeof window !== 'undefined' ? window.localStorage.getItem(TOKEN_STORAGE_KEY) : null;
    if (!token) {
      setAuthChecking(false);
      return;
    }

    fetch(`${API_BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          setUser(data.user);
        } else {
          window.localStorage.removeItem(TOKEN_STORAGE_KEY);
        }
      })
      .catch(() => {
        // Keep unauthenticated until verified
      })
      .finally(() => {
        setAuthChecking(false);
      });
  }, []);

  const handleAuthenticated = useCallback((authedUser: AuthUser, token: string) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    }
    setUser(authedUser);
  }, []);

  const handleSignOut = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
    setUser(null);
  }, []);

  const prependLiveLogs = useCallback((entries: Omit<AgentLogEntry, 'id' | 'timestamp'>[]) => {
    setState((prev) => {
      if (!prev) return prev;
      const now = Date.now();
      const created: AgentLogEntry[] = entries.map((e, idx) => ({
        ...e,
        id: `live-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date(now + idx).toISOString(),
      }));
      return {
        ...prev,
        agent_logs: [...created, ...prev.agent_logs].slice(0, 120),
      };
    });
  }, []);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/state`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: SwarmState = await res.json();
      setState(data);
      setSwarmError(null);
    } catch {
      setSwarmError({
        agentStep: 'Swarm State Sync',
        stageIndex: null,
        message: 'Unable to reach the FindSwarm API service to refresh campus items.',
        retryLabel: 'Retry Sync',
        onRetry: () => void fetchState(),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const allItems = useMemo(() => {
    if (!state) return [];
    return [...state.foundItems, ...state.lostItems];
  }, [state]);

  const metrics = useMemo(() => selectDashboardMetrics(state), [state]);

  const filteredItems = useMemo(() => {
    const byStatusOrType =
      filter === 'ALL'
        ? allItems
        : filter === 'FOUND' || filter === 'LOST'
          ? allItems.filter((i) => i.type === filter)
          : allItems.filter((i) => i.status === filter);

    const q = searchQuery.trim().toLowerCase();
    if (!q) return byStatusOrType;

    return byStatusOrType.filter((item) => {
      const haystack = [
        item.title,
        item.description,
        item.location,
        item.extracted_attributes?.category || '',
        item.extracted_attributes?.brand_or_model || '',
        ...(item.extracted_attributes?.primary_colors || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allItems, filter, searchQuery]);

  const handleSubmitReport = useCallback(
    async (formData: FormData): Promise<boolean> => {
      setIsSubmitting(true);
      setSwarmError(null);
      setPipelineStage(1);
      try {
        const stageTimer1 = setTimeout(() => setPipelineStage(2), 350);
        const stageTimer2 = setTimeout(() => setPipelineStage(3), 750);

        const res = await fetch(`${API_BASE}/api/items/submit`, {
          method: 'POST',
          body: formData,
        });

        clearTimeout(stageTimer1);
        clearTimeout(stageTimer2);

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(errBody.error || 'Failed to submit item report.');
        }

        const data = await res.json();
        await fetchState();

        if (data.verificationChallenge) {
          setPipelineStage(3);
          setActiveTab('matches');
        } else {
          setPipelineStage(2);
          setActiveTab('feed');
        }
        return true;
      } catch (err: unknown) {
        setSwarmError({
          agentStep: 'Agent 1 — Vision & Metadata',
          stageIndex: 1,
          message: err instanceof Error ? err.message : 'Report submission failed.',
          retryLabel: 'Retry Submit',
          onRetry: () => void handleSubmitReport(formData),
        });
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [fetchState]
  );

  const handleRunMatch = useCallback(
    async (itemId: string) => {
      setMatchingItemId(itemId);
      setSwarmError(null);
      setPipelineStage(1);
      const targetItem = allItems.find((i) => i.id === itemId);
      prependLiveLogs([
        {
          agent: 'Agent 2 — Cross-Modal Matcher',
          stage: 'SCANNING',
          level: 'info',
          itemId,
          message: `Running 4-agent swarm match on "${targetItem?.title || itemId}" at ${targetItem?.location || 'campus'}...`,
        },
      ]);
      try {
        setTimeout(() => setPipelineStage(2), 250);
        const res = await fetch(`${API_BASE}/api/items/match/${itemId}`, {
          method: 'POST',
        });
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(errBody.error || `Matcher service returned HTTP ${res.status}.`);
        }
        const data = await res.json();
        if (data.state) {
          setState(data.state);
        } else {
          await fetchState();
        }
        setPipelineStage(data.verificationChallenge ? 3 : 2);
        if (data.matches && data.matches.length > 0) {
          setActiveTab('matches');
        }
      } catch (err: unknown) {
        setSwarmError({
          agentStep: 'Agent 2 — Cross-Modal Matcher',
          stageIndex: 2,
          message: err instanceof Error ? err.message : 'Failed to run swarm matcher.',
          retryLabel: 'Retry Match Scan',
          onRetry: () => void handleRunMatch(itemId),
        });
      } finally {
        setMatchingItemId(null);
      }
    },
    [allItems, fetchState, prependLiveLogs]
  );

  const handleVerifyAnswers = useCallback(
    async (matchId: string, answers: string[]) => {
      setIsVerifying(true);
      setSwarmError(null);
      setPipelineStage(3);
      prependLiveLogs([
        {
          agent: 'Agent 3 — Ownership Verifier',
          stage: 'GRADING',
          level: 'info',
          matchId,
          message: `Evaluating claimant's hidden-clue responses for match ${matchId}...`,
        },
      ]);
      try {
        const res = await fetch(`${API_BASE}/api/items/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ matchId, answers }),
        });
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(
            errBody.error ||
              `Verification service failed (HTTP ${res.status}). Check your connection and retry.`
          );
        }
        const data = await res.json();
        if (data.state) {
          setState(data.state);
        } else {
          await fetchState();
        }
        if (data.verified) {
          setPipelineStage(4);
          setVerifiedModalMatchId(matchId);
        }
      } catch (err: unknown) {
        setSwarmError({
          agentStep: 'Agent 3 — Ownership Verifier',
          stageIndex: 3,
          message:
            err instanceof Error
              ? err.message
              : 'Agent 3 could not grade your verification answers right now.',
          retryLabel: 'Retry Verification',
          onRetry: () => void handleVerifyAnswers(matchId, answers),
        });
      } finally {
        setIsVerifying(false);
      }
    },
    [fetchState, prependLiveLogs]
  );

  const handleConfirmRecover = useCallback(async (matchId: string, pin: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/items/recover`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matchId, pin }),
      });
      const data = await res.json();
      if (data.state) {
        setState(data.state);
      }
      if (data.recovered) {
        setPipelineStage(4);
      }
      return { recovered: Boolean(data.recovered), error: data.error };
    } catch {
      return { recovered: false, error: 'Network error confirming handover.' };
    }
  }, []);

  const handleResetDemo = useCallback(async () => {
    setSwarmError(null);
    try {
      const res = await fetch(`${API_BASE}/api/demo/reset`, { method: 'POST' });
      if (!res.ok) throw new Error(`Reset failed (HTTP ${res.status}).`);
      const data = await res.json();
      if (data.state) {
        setState(data.state);
      }
      setPipelineStage(0);
      setActiveTab('feed');
      setFilter('ALL');
      setSearchQuery('');
    } catch {
      setSwarmError({
        agentStep: 'Demo Reset',
        stageIndex: null,
        message: 'Failed to reset the demo dataset.',
        retryLabel: 'Retry Reset',
        onRetry: () => void handleResetDemo(),
      });
    }
  }, []);

  return {
    user,
    authChecking,
    state,
    loading,
    swarmError,
    setSwarmError,
    activeTab,
    setActiveTab,
    filter,
    setFilter,
    searchQuery,
    setSearchQuery,
    pipelineStage,
    isSubmitting,
    matchingItemId,
    isVerifying,
    verifiedModalMatchId,
    setVerifiedModalMatchId,
    allItems,
    metrics,
    filteredItems,
    handleAuthenticated,
    handleSignOut,
    handleSubmitReport,
    handleRunMatch,
    handleVerifyAnswers,
    handleConfirmRecover,
    handleResetDemo,
  };
}
