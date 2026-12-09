'use client';

import React, { useMemo, useState } from 'react';
import { ShieldAlert, GitCompare, Clock } from 'lucide-react';
import MatchComparisonCard from '@/components/MatchComparisonCard';
import type { MatchRecord, VerificationChallenge } from '@/types/findswarm';

interface MatchVerificationPanelProps {
  matches: MatchRecord[];
  challenges: VerificationChallenge[];
  onVerifyAnswers: (matchId: string, answers: string[]) => Promise<void>;
  onConfirmRecover: (matchId: string, pin: string) => Promise<{ recovered: boolean; error?: string }>;
  onOpenVerifiedModal?: (matchId: string) => void;
  isVerifying: boolean;
}

type MatchSubFilter = 'all' | 'action_required' | 'recovered' | 'candidates';

/**
 * Coordinates the Matches & Anti-Fraud Gate tab, filtering and grouping
 * active verification challenges ahead of recovered history.
 */
export default function MatchVerificationPanel({
  matches,
  challenges,
  onVerifyAnswers,
  onConfirmRecover,
  onOpenVerifiedModal,
  isVerifying,
}: MatchVerificationPanelProps) {
  const [subFilter, setSubFilter] = useState<MatchSubFilter>('all');

  const grouped = useMemo(() => {
    const actionRequired = matches.filter(
      (m) => m.status === 'VERIFICATION_REQUIRED' || m.status === 'VERIFIED'
    );
    const recovered = matches.filter((m) => m.status === 'RECOVERED');
    const candidates = matches.filter((m) => m.status === 'CANDIDATE');
    return { actionRequired, recovered, candidates };
  }, [matches]);

  if (matches.length === 0) {
    return (
      <section
        aria-label="Matches and verification empty state"
        className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/60 p-8 text-center"
      >
        <GitCompare className="mx-auto mb-3 h-8 w-8 text-slate-400" aria-hidden="true" />
        <h3 className="text-base font-semibold text-white">
          No Active Swarm Matches Evaluated Yet
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-300">
          Submit a new Lost/Found item or select{' '}
          <span className="font-semibold text-sky-300">Run 4-Agent Swarm Match</span> on any
          campus item card to trigger matching and the ownership quiz gate.
        </p>
      </section>
    );
  }

  const renderCard = (match: MatchRecord) => (
    <MatchComparisonCard
      key={match.matchId}
      match={match}
      challenge={challenges.find((c) => c.matchId === match.matchId)}
      isVerifying={isVerifying}
      onVerifyAnswers={onVerifyAnswers}
      onConfirmRecover={onConfirmRecover}
      onOpenVerifiedModal={onOpenVerifiedModal}
    />
  );

  return (
    <div className="space-y-5">
      {/* Sub-filter Pills */}
      <div
        role="group"
        aria-label="Filter matches by verification status"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-700/80 bg-slate-900/75 px-3.5 py-2.5"
      >
        <button
          type="button"
          aria-pressed={subFilter === 'all'}
          onClick={() => setSubFilter('all')}
          className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            subFilter === 'all'
              ? 'bg-sky-400 text-slate-950'
              : 'text-slate-200 hover:bg-slate-800'
          }`}
        >
          All ({matches.length})
        </button>
        <button
          type="button"
          aria-pressed={subFilter === 'action_required'}
          onClick={() => setSubFilter('action_required')}
          className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            subFilter === 'action_required'
              ? 'bg-amber-400 text-slate-950'
              : 'text-amber-200 hover:bg-amber-500/15'
          }`}
        >
          Action Required ({grouped.actionRequired.length})
        </button>
        <button
          type="button"
          aria-pressed={subFilter === 'recovered'}
          onClick={() => setSubFilter('recovered')}
          className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            subFilter === 'recovered'
              ? 'bg-sky-400 text-slate-950'
              : 'text-slate-200 hover:bg-slate-800'
          }`}
        >
          Recovered History ({grouped.recovered.length})
        </button>
        {grouped.candidates.length > 0 && (
          <button
            type="button"
            aria-pressed={subFilter === 'candidates'}
            onClick={() => setSubFilter('candidates')}
            className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              subFilter === 'candidates'
                ? 'bg-slate-200 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            Low-Confidence ({grouped.candidates.length})
          </button>
        )}
      </div>

      {/* Grouped View: Action Required ALWAYS above Recovered History */}
      {(subFilter === 'all' || subFilter === 'action_required') && (
        <section aria-labelledby="active-gates-heading" className="space-y-3">
          <h3
            id="active-gates-heading"
            className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-200"
          >
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            <span>Active Verification Gates ({grouped.actionRequired.length})</span>
          </h3>
          {grouped.actionRequired.length > 0 ? (
            <div className="space-y-4">{grouped.actionRequired.map(renderCard)}</div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/50 p-5 text-center text-xs text-slate-300">
              No pending verification gates right now.
            </div>
          )}
        </section>
      )}

      {(subFilter === 'all' || subFilter === 'candidates') && grouped.candidates.length > 0 && (
        <section aria-labelledby="candidates-heading" className="space-y-3">
          <h3
            id="candidates-heading"
            className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300"
          >
            <GitCompare className="h-4 w-4" aria-hidden="true" />
            <span>Lower-Confidence Candidates ({grouped.candidates.length})</span>
          </h3>
          <div className="space-y-4">{grouped.candidates.map(renderCard)}</div>
        </section>
      )}

      {(subFilter === 'all' || subFilter === 'recovered') && (
        <section aria-labelledby="recovered-history-heading" className="space-y-3">
          <div className="border-t border-slate-800 pt-4">
            <h3
              id="recovered-history-heading"
              className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-200"
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
              <span>Recovered History ({grouped.recovered.length})</span>
            </h3>
          </div>
          {grouped.recovered.length > 0 ? (
            <div className="space-y-4">{grouped.recovered.map(renderCard)}</div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/50 p-5 text-center text-xs text-slate-300">
              No completed handovers yet.
            </div>
          )}
        </section>
      )}
    </div>
  );
}
