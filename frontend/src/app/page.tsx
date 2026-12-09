'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Radar,
  RotateCcw,
  Cpu,
  Database,
  Layers,
  ShieldCheck,
  PackageCheck,
  AlertCircle,
  LogOut,
  UserCheck,
  Loader2,
  X,
  RefreshCw,
  Wrench,
  ChevronDown,
  ChevronUp,
  Search,
} from 'lucide-react';
import AuthPortal from '@/components/AuthPortal';
import AgentPipelineBar from '@/components/AgentPipelineBar';
import ReportForm from '@/components/ReportForm';
import ItemCard from '@/components/ItemCard';
import MatchVerificationPanel from '@/components/MatchVerificationPanel';
import AgentLogFeed from '@/components/AgentLogFeed';
import VerificationSuccessModal from '@/components/VerificationSuccessModal';
import { selectDashboardMetrics } from '@/lib/metricsSelector';
import type { AgentLogEntry, AuthUser, SwarmState } from '@/types/findswarm';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
const TOKEN_STORAGE_KEY = 'findswarm_auth_token';

type FilterType = 'ALL' | 'FOUND' | 'LOST' | 'MATCH_FOUND' | 'VERIFIED' | 'RECOVERED';
type ActiveTab = 'feed' | 'matches' | 'report';

interface SwarmErrorState {
  agentStep: string;
  stageIndex: number | null;
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}

export default function FindSwarmDashboard() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [state, setState] = useState<SwarmState | null>(null);
  const [loading, setLoading] = useState(true);
  const [swarmError, setSwarmError] = useState<SwarmErrorState | null>(null);
  const [showDevDrawer, setShowDevDrawer] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('feed');
  const [filter, setFilter] = useState<FilterType>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [pipelineStage, setPipelineStage] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [matchingItemId, setMatchingItemId] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifiedModalMatchId, setVerifiedModalMatchId] = useState<string | null>(null);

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
        // Keep user at auth screen if session verification fails
      })
      .finally(() => {
        setAuthChecking(false);
      });
  }, []);

  const handleAuthenticated = (authedUser: AuthUser, token: string) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    }
    setUser(authedUser);
  };

  const handleSignOut = () => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
    setUser(null);
  };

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

  const handleSubmitReport = async (formData: FormData): Promise<boolean> => {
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
  };

  const handleRunMatch = async (itemId: string) => {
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
  };

  const handleVerifyAnswers = async (matchId: string, answers: string[]) => {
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
          errBody.error || `Verification service failed (HTTP ${res.status}). Check your connection and retry.`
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
  };

  const handleConfirmRecover = async (matchId: string, pin: string) => {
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
  };

  const handleResetDemo = async () => {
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
    } catch {
      setSwarmError({
        agentStep: 'Demo Reset',
        stageIndex: null,
        message: 'Failed to reset the demo dataset.',
        retryLabel: 'Retry Reset',
        onRetry: () => void handleResetDemo(),
      });
    }
  };

  const metrics = useMemo(() => selectDashboardMetrics(state), [state]);

  const allItems = useMemo(() => {
    if (!state) return [];
    return [...state.foundItems, ...state.lostItems];
  }, [state]);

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

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex items-center gap-2.5 rounded-2xl border border-slate-800 bg-slate-900/80 px-5 py-3 text-xs font-medium text-slate-300">
          <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
          Initializing FindSwarm AI session...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthPortal onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8">
      {/* Top Bar */}
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800/80 bg-slate-900/80 px-5 py-4 backdrop-blur-md">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 shadow-lg shadow-sky-500/25">
            <Radar className="h-6 w-6 text-white" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                FindSwarm AI
              </h1>
              <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                BESTIU Campus Detective
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Autonomous 4-Agent Multimodal Lost & Found Matching, Anti-Fraud Verification & Locker Handover
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium ${
              state?.supabase?.synced
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-slate-700 bg-slate-800/70 text-slate-300'
            }`}
          >
            <Database className="h-3.5 w-3.5" />
            {state?.supabase?.synced ? 'Synced' : 'Connecting'}
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-sky-500/35 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-300">
            <Cpu className="h-3.5 w-3.5" />
            AI Detective Active
          </div>

          <button
            type="button"
            onClick={() => setShowDevDrawer((prev) => !prev)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-700 hover:text-white"
          >
            <Wrench className="h-3.5 w-3.5" />
            Developer
            {showDevDrawer ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          <div className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-950/70 px-3 py-1.5 text-xs text-slate-200">
            <UserCheck className="h-3.5 w-3.5 text-sky-400" />
            <span className="max-w-[160px] truncate">
              {user.fullName || user.email}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="ml-1 flex items-center gap-1 rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300 hover:bg-rose-500/20 hover:text-rose-300"
              title="Sign Out"
            >
              <LogOut className="h-3 w-3" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Collapsible Developer Drawer for Internal Metadata & Demo Reset */}
      {showDevDrawer && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-950/90 px-4 py-3 text-xs text-slate-300">
          <div className="flex flex-wrap items-center gap-4">
            <span>
              <strong className="text-slate-400">Database Ref:</strong>{' '}
              <code className="font-mono text-sky-300">
                {state?.supabase?.projectRef || 'local-memory'}
              </code>
            </span>
            <span>
              <strong className="text-slate-400">Sync State:</strong>{' '}
              <code className="font-mono text-emerald-300">
                {state?.supabase?.synced ? 'supabase-synced' : 'memory-only'}
              </code>
            </span>
            <span>
              <strong className="text-slate-400">AI Engine:</strong>{' '}
              <code className="font-mono text-amber-300">
                {state?.geminiEnabled ? 'gemini-2.5-flash' : 'hybrid-fallback'}
              </code>
            </span>
          </div>
          <button
            type="button"
            onClick={handleResetDemo}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Dataset
          </button>
        </div>
      )}

      {/* Actionable Agent Error Banner */}
      {swarmError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/45 bg-rose-950/40 px-4 py-3 text-xs text-rose-100">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div>
              <p className="font-semibold text-rose-200">
                {swarmError.agentStep} failed
              </p>
              <p className="mt-0.5 text-rose-200/85">{swarmError.message}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {swarmError.onRetry && (
              <button
                type="button"
                onClick={swarmError.onRetry}
                className="flex items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/30"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {swarmError.retryLabel || 'Retry'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setSwarmError(null)}
              className="rounded-lg p-1 text-rose-300 hover:bg-rose-500/20 hover:text-white"
              aria-label="Dismiss error"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* KPI Row — Driven by unified selectDashboardMetrics selector */}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Campus Items Indexed</span>
            <Layers className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-1 text-2xl font-bold text-white">{metrics.totalItems}</p>
          <p className="text-[11px] text-slate-500">
            {metrics.foundCount} Found • {metrics.lostCount} Lost
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Swarm Matches (&gt;65%)</span>
            <Radar className="h-4 w-4 text-violet-400" />
          </div>
          <p className="mt-1 text-2xl font-bold text-white">{metrics.highConfidenceCount}</p>
          <p className="text-[11px] text-slate-500">
            {metrics.actionRequiredMatches.length} awaiting action
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Anti-Fraud Challenges</span>
            <ShieldCheck className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-1 text-2xl font-bold text-white">{metrics.challengesCount}</p>
          <p className="text-[11px] text-slate-500">2-clue semantic ownership checks</p>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Verified / Recovered Cases</span>
            <PackageCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-1 text-2xl font-bold text-white">
            {metrics.verifiedOrRecoveredCasesCount}
          </p>
          <p className="text-[11px] text-slate-500">
            {metrics.recoveredMatches.length} completed •{' '}
            {metrics.verifiedPendingHandoverMatches.length} ready for pickup
          </p>
        </div>
      </div>

      {/* 4-Agent Pipeline Bar */}
      <div className="mb-5">
        <AgentPipelineBar
          activeStage={pipelineStage}
          isProcessing={isSubmitting || matchingItemId !== null || isVerifying}
          hasError={Boolean(swarmError)}
          failedStage={swarmError?.stageIndex ?? null}
          errorLabel={swarmError?.agentStep ?? null}
        />
      </div>

      {/* Main Layout: Workspace (8 cols) + Live Swarm Telemetry (4 cols) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          {/* Navigation Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/70 p-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('feed')}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  activeTab === 'feed'
                    ? 'bg-sky-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                Campus Feed ({metrics.totalItems})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('matches')}
                className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  activeTab === 'matches'
                    ? 'bg-sky-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                Matches &amp; Anti-Fraud Gate
                {metrics.matchesTabBadgeCount > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      activeTab === 'matches'
                        ? 'bg-slate-950 text-sky-300'
                        : metrics.actionRequiredMatches.length > 0
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-slate-700 text-slate-200'
                    }`}
                  >
                    {metrics.matchesTabBadgeCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('report')}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  activeTab === 'report'
                    ? 'bg-sky-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                + Report Lost / Found
              </button>
            </div>

            {activeTab === 'feed' && (
              <div className="flex flex-wrap gap-1">
                {(['ALL', 'FOUND', 'LOST', 'MATCH_FOUND', 'VERIFIED', 'RECOVERED'] as FilterType[]).map(
                  (f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFilter(f)}
                      className={`rounded-lg px-2.5 py-1 text-[10px] font-semibold transition ${
                        filter === f
                          ? 'bg-slate-700 text-white'
                          : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                      }`}
                    >
                      {f.replace('_', ' ')}
                    </button>
                  )
                )}
              </div>
            )}
          </div>

          {/* Tab Content */}
          {loading ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-12 text-center text-sm text-slate-400">
              Booting FindSwarm AI campus detective...
            </div>
          ) : activeTab === 'report' ? (
            <ReportForm
              campusLocations={state?.campusLocations || []}
              onSubmitReport={handleSubmitReport}
              isSubmitting={isSubmitting}
              defaultEmail={user?.email || ''}
            />
          ) : activeTab === 'matches' ? (
            <MatchVerificationPanel
              matches={metrics.allMatches}
              challenges={state?.challenges || []}
              onVerifyAnswers={handleVerifyAnswers}
              onConfirmRecover={handleConfirmRecover}
              onOpenVerifiedModal={(matchId) => setVerifiedModalMatchId(matchId)}
              isVerifying={isVerifying}
            />
          ) : (
            <div className="space-y-4">
              {/* Search Bar for Lost & Found Items */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search lost or found items by name, location, color, or category..."
                  aria-label="Search lost or found items"
                  className="w-full rounded-xl border border-slate-800 bg-slate-900/80 py-2 pl-10 pr-9 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-2 rounded-md p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filteredItems.map((item) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    onRunMatch={handleRunMatch}
                    onOpenVerifiedPass={(itemId) => {
                      const matched = metrics.allMatches.find(
                        (m) =>
                          (m.foundItemId === itemId || m.lostItemId === itemId) &&
                          (m.status === 'VERIFIED' || m.status === 'RECOVERED')
                      );
                      if (matched) {
                        setVerifiedModalMatchId(matched.matchId);
                      } else {
                        setActiveTab('matches');
                      }
                    }}
                    isMatching={matchingItemId === item.id}
                  />
                ))}
              </div>
              {filteredItems.length === 0 && (
                <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
                  No campus items match the selected filter.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar: Live Agent Logs */}
        <div className="lg:col-span-4">
          <AgentLogFeed logs={state?.agent_logs || []} />
        </div>
      </div>

      {/* Verification Success Modal revealing private 4-digit PIN & Complete Handover action */}
      {verifiedModalMatchId && (() => {
        const modalMatch = metrics.allMatches.find((m) => m.matchId === verifiedModalMatchId);
        if (!modalMatch) return null;
        const modalChallenge = state?.challenges.find((c) => c.matchId === verifiedModalMatchId);
        return (
          <VerificationSuccessModal
            match={modalMatch}
            score={modalChallenge?.score}
            feedback={modalChallenge?.feedback}
            onClose={() => setVerifiedModalMatchId(null)}
            onConfirmRecover={handleConfirmRecover}
          />
        );
      })()}
    </div>
  );
}
