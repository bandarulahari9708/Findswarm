'use client';

import React from 'react';
import { AlertCircle, Loader2, RefreshCw, Search, X } from 'lucide-react';
import AuthPortal from '@/components/AuthPortal';
import DashboardHeader from '@/components/DashboardHeader';
import KpiSummaryGrid from '@/components/KpiSummaryGrid';
import AgentPipelineBar from '@/components/AgentPipelineBar';
import ReportForm from '@/components/ReportForm';
import ItemCard from '@/components/ItemCard';
import MatchVerificationPanel from '@/components/MatchVerificationPanel';
import AgentLogFeed from '@/components/AgentLogFeed';
import VerificationSuccessModal from '@/components/VerificationSuccessModal';
import { useFindSwarm, type ActiveTab, type FilterType } from '@/hooks/useFindSwarm';

const FEED_FILTERS: FilterType[] = [
  'ALL',
  'FOUND',
  'LOST',
  'MATCH_FOUND',
  'VERIFIED',
  'RECOVERED',
];

export default function FindSwarmDashboard() {
  const {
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
  } = useFindSwarm();

  const handleWorkspaceTabKeyDown = (e: React.KeyboardEvent, current: ActiveTab) => {
    const order: ActiveTab[] = ['feed', 'matches', 'report'];
    const idx = order.indexOf(current);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = order[(idx + 1) % order.length];
      setActiveTab(next);
      document.getElementById(`workspace-tab-${next}`)?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = order[(idx - 1 + order.length) % order.length];
      setActiveTab(prev);
      document.getElementById(`workspace-tab-${prev}`)?.focus();
    }
  };

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex items-center gap-2.5 rounded-2xl border border-slate-700 bg-slate-900/90 px-5 py-3 text-sm font-medium text-slate-200">
          <Loader2 className="h-4 w-4 animate-spin text-sky-400" aria-hidden="true" />
          <span>Initializing FindSwarm AI session...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthPortal onAuthenticated={handleAuthenticated} />;
  }

  const modalMatch = verifiedModalMatchId
    ? metrics.allMatches.find((m) => m.matchId === verifiedModalMatchId) || null
    : null;
  const modalChallenge = verifiedModalMatchId
    ? state?.challenges.find((c) => c.matchId === verifiedModalMatchId)
    : null;

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-4 sm:px-6 sm:py-5 lg:px-8">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-sky-400 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-slate-950"
      >
        Skip to main content
      </a>

      <DashboardHeader
        user={user}
        state={state}
        onSignOut={handleSignOut}
        onResetDemo={handleResetDemo}
      />

      {swarmError && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/50 bg-rose-950/60 px-4 py-3 text-xs text-rose-100"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
            <div>
              <p className="font-semibold text-rose-100">{swarmError.agentStep} failed</p>
              <p className="mt-0.5 text-rose-200">{swarmError.message}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {swarmError.onRetry && (
              <button
                type="button"
                onClick={swarmError.onRetry}
                className="flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rose-300/45 bg-rose-500/25 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-500/40"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{swarmError.retryLabel || 'Retry'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSwarmError(null)}
              className="rounded-lg p-1.5 text-rose-200 hover:bg-rose-500/30 hover:text-white"
              aria-label="Dismiss error alert"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <main id="main-content" tabIndex={-1}>
        <KpiSummaryGrid metrics={metrics} />

        <div className="mb-5">
          <AgentPipelineBar
            activeStage={pipelineStage}
            isProcessing={isSubmitting || matchingItemId !== null || isVerifying}
            hasError={Boolean(swarmError)}
            failedStage={swarmError?.stageIndex ?? null}
            errorLabel={swarmError?.agentStep ?? null}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            <nav
              aria-label="Dashboard sections"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700/80 bg-slate-900/80 p-2"
            >
              <div role="tablist" aria-label="Workspace views" className="flex flex-wrap gap-1.5">
                <button
                  id="workspace-tab-feed"
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'feed'}
                  aria-controls="workspace-tabpanel"
                  tabIndex={activeTab === 'feed' ? 0 : -1}
                  onKeyDown={(e) => handleWorkspaceTabKeyDown(e, 'feed')}
                  onClick={() => setActiveTab('feed')}
                  className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                    activeTab === 'feed'
                      ? 'bg-sky-400 text-slate-950 shadow'
                      : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  Campus Feed ({metrics.totalItems})
                </button>
                <button
                  id="workspace-tab-matches"
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'matches'}
                  aria-controls="workspace-tabpanel"
                  tabIndex={activeTab === 'matches' ? 0 : -1}
                  onKeyDown={(e) => handleWorkspaceTabKeyDown(e, 'matches')}
                  onClick={() => setActiveTab('matches')}
                  className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                    activeTab === 'matches'
                      ? 'bg-sky-400 text-slate-950 shadow'
                      : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <span>Matches &amp; Anti-Fraud Gate</span>
                  {metrics.matchesTabBadgeCount > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                        activeTab === 'matches'
                          ? 'bg-slate-950 text-sky-300'
                          : metrics.actionRequiredMatches.length > 0
                            ? 'bg-amber-400/20 text-amber-200'
                            : 'bg-slate-700 text-slate-100'
                      }`}
                    >
                      {metrics.matchesTabBadgeCount}
                    </span>
                  )}
                </button>
                <button
                  id="workspace-tab-report"
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'report'}
                  aria-controls="workspace-tabpanel"
                  tabIndex={activeTab === 'report' ? 0 : -1}
                  onKeyDown={(e) => handleWorkspaceTabKeyDown(e, 'report')}
                  onClick={() => setActiveTab('report')}
                  className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                    activeTab === 'report'
                      ? 'bg-sky-400 text-slate-950 shadow'
                      : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  + Report Lost / Found
                </button>
              </div>

              {activeTab === 'feed' && (
                <div
                  role="group"
                  aria-label="Filter items by status"
                  className="flex flex-wrap gap-1.5"
                >
                  {FEED_FILTERS.map((f) => (
                    <button
                      key={f}
                      type="button"
                      aria-pressed={filter === f}
                      onClick={() => setFilter(f)}
                      className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        filter === f
                          ? 'bg-slate-200 text-slate-950'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      {f.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              )}
            </nav>

            <div
              id="workspace-tabpanel"
              role="tabpanel"
              aria-labelledby={`workspace-tab-${activeTab}`}
            >
              {loading ? (
                <div className="rounded-2xl border border-slate-700 bg-slate-900/70 p-12 text-center text-sm text-slate-300">
                  Booting FindSwarm AI campus detective...
                </div>
              ) : activeTab === 'report' ? (
                <ReportForm
                  campusLocations={state?.campusLocations || []}
                  onSubmitReport={handleSubmitReport}
                  isSubmitting={isSubmitting}
                  defaultEmail={user.email}
                />
              ) : activeTab === 'matches' ? (
                <section aria-labelledby="matches-heading">
                  <h2 id="matches-heading" className="sr-only">
                    Matches and Anti-Fraud Verification Gates
                  </h2>
                  <MatchVerificationPanel
                    matches={metrics.allMatches}
                    challenges={state?.challenges || []}
                    onVerifyAnswers={handleVerifyAnswers}
                    onConfirmRecover={handleConfirmRecover}
                    onOpenVerifiedModal={(matchId) => setVerifiedModalMatchId(matchId)}
                    isVerifying={isVerifying}
                  />
                </section>
              ) : (
                <section aria-labelledby="campus-feed-heading" className="space-y-4">
                  <h2 id="campus-feed-heading" className="sr-only">
                    Campus Lost and Found Feed
                  </h2>
                  <div className="relative">
                    <label htmlFor="campus-feed-search" className="sr-only">
                      Search lost or found items by name, location, color, or category
                    </label>
                    <Search
                      className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="campus-feed-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search lost or found items by name, location, color, or category..."
                      className="w-full rounded-xl border border-slate-600 bg-slate-900/90 py-2.5 pl-10 pr-10 text-sm text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search query"
                        className="absolute right-2.5 top-2 rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <p role="status" aria-live="polite" className="sr-only">
                    Showing {filteredItems.length} of {allItems.length} campus items
                  </p>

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
                    <div className="rounded-2xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-300">
                      No campus items match your current filter or search query.
                    </div>
                  )}
                </section>
              )}
            </div>
          </div>

          <div className="lg:col-span-4">
            <AgentLogFeed logs={state?.agent_logs || []} />
          </div>
        </div>
      </main>

      {modalMatch && (
        <VerificationSuccessModal
          match={modalMatch}
          score={modalChallenge?.score}
          feedback={modalChallenge?.feedback}
          onClose={() => setVerifiedModalMatchId(null)}
          onConfirmRecover={handleConfirmRecover}
        />
      )}
    </div>
  );
}
