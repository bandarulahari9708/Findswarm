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
} from 'lucide-react';
import AuthPortal from '@/components/AuthPortal';
import AgentPipelineBar from '@/components/AgentPipelineBar';
import ReportForm from '@/components/ReportForm';
import ItemCard from '@/components/ItemCard';
import MatchVerificationPanel from '@/components/MatchVerificationPanel';
import AgentLogFeed from '@/components/AgentLogFeed';
import VerificationSuccessModal from '@/components/VerificationSuccessModal';
import type { AgentLogEntry, AuthUser, SwarmState } from '@/types/findswarm';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
const TOKEN_STORAGE_KEY = 'findswarm_auth_token';

type FilterType = 'ALL' | 'FOUND' | 'LOST' | 'MATCH_FOUND' | 'VERIFIED' | 'RECOVERED';
type ActiveTab = 'feed' | 'matches' | 'report';

export default function FindSwarmDashboard() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [state, setState] = useState<SwarmState | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('feed');
  const [filter, setFilter] = useState<FilterType>('ALL');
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
      setApiError(null);
    } catch (err) {
      setApiError(
        'Cannot reach FindSwarm Backend on http://localhost:5000. Ensure backend server is running.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const handleSubmitReport = async (formData: FormData) => {
    setIsSubmitting(true);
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
        throw new Error(errBody.error || 'Failed to submit item');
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
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : 'Submission error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRunMatch = async (itemId: string) => {
    setMatchingItemId(itemId);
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
      if (!res.ok) throw new Error('Match execution failed');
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
      setApiError(err instanceof Error ? err.message : 'Match failed');
    } finally {
      setMatchingItemId(null);
    }
  };

  const handleVerifyAnswers = async (matchId: string, answers: string[]) => {
    setIsVerifying(true);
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
      if (!res.ok) throw new Error('Verification call failed');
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
      setApiError(err instanceof Error ? err.message : 'Verification error');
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
    try {
      const res = await fetch(`${API_BASE}/api/demo/reset`, { method: 'POST' });
      const data = await res.json();
      if (data.state) {
        setState(data.state);
      }
      setPipelineStage(0);
      setActiveTab('feed');
      setFilter('ALL');
    } catch {
      setApiError('Failed to reset demo state.');
    }
  };

  const allItems = useMemo(() => {
    if (!state) return [];
    return [...state.foundItems, ...state.lostItems];
  }, [state]);

  const filteredItems = useMemo(() => {
    if (filter === 'ALL') return allItems;
    if (filter === 'FOUND' || filter === 'LOST') {
      return allItems.filter((i) => i.type === filter);
    }
    return allItems.filter((i) => i.status === filter);
  }, [allItems, filter]);

  const highConfidenceMatches = useMemo(
    () => (state?.matches || []).filter((m) => m.confidence_score > 65).length,
    [state]
  );

  const verifiedCount = useMemo(
    () => allItems.filter((i) => i.status === 'VERIFIED' || i.status === 'RECOVERED').length,
    [allItems]
  );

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
            {state?.supabase?.configured
              ? `Supabase ${state.supabase.synced ? 'Synced' : 'Linked'} (${state.supabase.projectRef})`
              : 'In-Memory Store'}
          </div>

          <div
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium ${
              state?.geminiEnabled
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            {state?.geminiEnabled
              ? 'Gemini 2.5 Flash Live'
              : 'Hybrid Offline Resilience Mode'}
          </div>

          <button
            type="button"
            onClick={handleResetDemo}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo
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

      {apiError && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{apiError}</span>
        </div>
      )}

      {/* KPI Row */}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Campus Items Indexed</span>
            <Layers className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-1 text-2xl font-bold text-white">{allItems.length}</p>
          <p className="text-[11px] text-slate-500">
            {state?.foundItems.length || 0} Found • {state?.lostItems.length || 0} Lost
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Swarm Matches (&gt;65%)</span>
            <Radar className="h-4 w-4 text-violet-400" />
          </div>
          <p className="mt-1 text-2xl font-bold text-white">{highConfidenceMatches}</p>
          <p className="text-[11px] text-slate-500">Auto-escalated to Agent 3</p>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Anti-Fraud Challenges</span>
            <ShieldCheck className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-1 text-2xl font-bold text-white">
            {state?.challenges.length || 0}
          </p>
          <p className="text-[11px] text-slate-500">2-clue semantic ownership checks</p>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Verified / Recovered</span>
            <PackageCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-1 text-2xl font-bold text-white">{verifiedCount}</p>
          <p className="text-[11px] text-slate-500">4-digit PIN & locker secured</p>
        </div>
      </div>

      {/* 4-Agent Pipeline Bar */}
      <div className="mb-5">
        <AgentPipelineBar
          activeStage={pipelineStage}
          isProcessing={isSubmitting || matchingItemId !== null || isVerifying}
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
                Campus Feed ({allItems.length})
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
                {(state?.matches.length || 0) > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      activeTab === 'matches'
                        ? 'bg-slate-950 text-sky-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {state?.matches.length}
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
              matches={state?.matches || []}
              challenges={state?.challenges || []}
              onVerifyAnswers={handleVerifyAnswers}
              onConfirmRecover={handleConfirmRecover}
              onOpenVerifiedModal={(matchId) => setVerifiedModalMatchId(matchId)}
              isVerifying={isVerifying}
            />
          ) : (
            <div className="space-y-4">
              {/* Quick inline callout to jump to report */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filteredItems.map((item) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    onRunMatch={handleRunMatch}
                    onOpenVerifiedPass={(itemId) => {
                      const matched = state?.matches.find(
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
        const modalMatch = state?.matches.find((m) => m.matchId === verifiedModalMatchId);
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
