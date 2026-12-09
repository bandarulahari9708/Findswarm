'use client';

import React, { useMemo, useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  KeyRound,
  MapPin,
  Mail,
  MessageSquare,
  CheckCircle2,
  Loader2,
  GitCompare,
  Sparkles,
  FileText,
  Clock,
  Tag,
} from 'lucide-react';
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

function buildEvidenceTags(match: MatchRecord): { label: string; tone: string }[] {
  const tags: { label: string; tone: string }[] = [];
  const text = `${match.foundTitle} ${match.lostTitle} ${match.matching_attributes.join(' ')}`.toLowerCase();

  // Shared item category tag
  if (text.includes('headphone') || text.includes('sony')) {
    tags.push({ label: 'Shared Item: Headphones', tone: 'border-sky-500/30 bg-sky-500/10 text-sky-200' });
  } else if (text.includes('calculator') || text.includes('wildcraft') || text.includes('backpack')) {
    tags.push({ label: 'Shared Item: Calculator & Bag', tone: 'border-sky-500/30 bg-sky-500/10 text-sky-200' });
  } else if (text.includes('id') || text.includes('card') || text.includes('lanyard') || text.includes('wallet')) {
    tags.push({ label: 'Shared Item: Smart ID / Wallet', tone: 'border-sky-500/30 bg-sky-500/10 text-sky-200' });
  } else {
    tags.push({ label: 'Shared Item Category', tone: 'border-sky-500/30 bg-sky-500/10 text-sky-200' });
  }

  // Color tag
  const colorAttr = match.matching_attributes.find((a) => a.toLowerCase().includes('color'));
  if (colorAttr) {
    const cleanedColor = colorAttr.replace(/color match:\s*/i, '');
    tags.push({ label: `Color: ${cleanedColor}`, tone: 'border-violet-500/30 bg-violet-500/10 text-violet-200' });
  } else if (text.includes('blue')) {
    tags.push({ label: 'Color: Blue', tone: 'border-violet-500/30 bg-violet-500/10 text-violet-200' });
  } else if (text.includes('black')) {
    tags.push({ label: 'Color: Matte Black', tone: 'border-violet-500/30 bg-violet-500/10 text-violet-200' });
  }

  // Campus zone proximity tag
  if (match.lostLocation === match.foundLocation) {
    tags.push({ label: 'Exact Campus Zone', tone: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200' });
  } else if (match.location_proximity?.toLowerCase().includes('adjacent')) {
    tags.push({ label: 'Nearby Campus Zone', tone: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200' });
  } else {
    tags.push({ label: 'Campus-Wide Match', tone: 'border-slate-700 bg-slate-800/80 text-slate-300' });
  }

  // Time alignment tag
  if (match.time_alignment) {
    tags.push({ label: 'Time Window Aligned', tone: 'border-amber-500/30 bg-amber-500/10 text-amber-200' });
  }

  return tags;
}

function getUserFacingMatchLabel(match: MatchRecord): string {
  if (match.status === 'RECOVERED') return 'Verified Match • Returned';
  if (match.status === 'VERIFIED') return 'Verified Match • Locker Ready';
  if (match.confidence_score > 65) return 'High-Confidence Match';
  return 'Candidate Match';
}

export default function MatchVerificationPanel({
  matches,
  challenges,
  onVerifyAnswers,
  onConfirmRecover,
  onOpenVerifiedModal,
  isVerifying,
}: MatchVerificationPanelProps) {
  const [subFilter, setSubFilter] = useState<MatchSubFilter>('all');
  const [answerMap, setAnswerMap] = useState<Record<string, [string, string]>>({});
  const [pinInputs, setPinInputs] = useState<Record<string, string>>({});
  const [pinErrors, setPinErrors] = useState<Record<string, string>>({});
  const [notifTab, setNotifTab] = useState<Record<string, 'owner' | 'finder'>>({});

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
      <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center">
        <GitCompare className="mx-auto mb-3 h-8 w-8 text-slate-600" />
        <h3 className="text-sm font-semibold text-slate-200">
          No Active Swarm Matches Evaluated Yet
        </h3>
        <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
          Submit a new Lost/Found item or click{' '}
          <span className="font-semibold text-sky-400">Run 4-Agent Swarm Match</span> on any
          campus item card to trigger matching and the ownership quiz gate.
        </p>
      </div>
    );
  }

  const updateAnswer = (matchId: string, index: 0 | 1, val: string) => {
    setAnswerMap((prev) => {
      const current = prev[matchId] || ['', ''];
      const next: [string, string] = [...current] as [string, string];
      next[index] = val;
      return { ...prev, [matchId]: next };
    });
  };

  const fillSimulation = (match: MatchRecord, mode: 'owner' | 'impostor') => {
    const text = `${match.foundTitle} ${match.lostTitle}`.toLowerCase();
    if (mode === 'impostor') {
      setAnswerMap((prev) => ({
        ...prev,
        [match.matchId]: ['No marks, completely brand new', 'Nothing else inside, just plain'],
      }));
      return;
    }
    if (text.includes('headphone') || text.includes('sony')) {
      setAnswerMap((prev) => ({
        ...prev,
        [match.matchId]: [
          'Small silver diagonal scratch on the left earcup',
          'Dark grey soft zip pouch with a spare AUX cable inside',
        ],
      }));
    } else if (text.includes('wildcraft') || text.includes('calculator') || text.includes('backpack')) {
      setAnswerMap((prev) => ({
        ...prev,
        [match.matchId]: [
          'Orange circular CSE keychain tag on the side zipper',
          'Casio fx-991EX scientific calculator and yellow spiral OS & DBMS notebook',
        ],
      }));
    } else {
      setAnswerMap((prev) => ({
        ...prev,
        [match.matchId]: [
          'Navy blue BESTIU lanyard strap with transparent vertical PVC sleeve',
          'Red library barcode sticker on the back and CSE-AI department',
        ],
      }));
    }
  };

  const renderMatchCard = (match: MatchRecord) => {
    const challenge = challenges.find((c) => c.matchId === match.matchId);
    const answers = answerMap[match.matchId] || ['', ''];
    const activeNotifRole = notifTab[match.matchId] || 'owner';
    const isHighConfidence = match.confidence_score > 65;
    const evidenceTags = buildEvidenceTags(match);

    return (
      <div
        key={match.matchId}
        className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 shadow-lg"
      >
        {/* Header & Score */}
        <div className="border-b border-slate-800/80 bg-slate-950/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  match.status === 'RECOVERED'
                    ? 'bg-sky-500/20 text-sky-300'
                    : match.status === 'VERIFIED'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : isHighConfidence
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-slate-800 text-slate-400'
                }`}
              >
                {match.status.replace('_', ' ')}
              </span>
              <span className="text-[11px] font-medium text-slate-400">
                {getUserFacingMatchLabel(match)}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="text-xs text-slate-400">Match Confidence</span>
              <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-800 sm:w-28">
                <div
                  className={`h-full rounded-full ${
                    isHighConfidence
                      ? 'bg-gradient-to-r from-emerald-500 to-sky-400'
                      : 'bg-slate-500'
                  }`}
                  style={{ width: `${match.confidence_score}%` }}
                />
              </div>
              <span className="font-mono text-sm font-bold text-white">
                {match.confidence_score}%
              </span>
            </div>
          </div>

          {/* Paired items comparison */}
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="flex items-center gap-3 rounded-xl border border-rose-500/20 bg-rose-500/5 p-2.5">
              <img
                src={match.lostImageUrl}
                alt={match.lostTitle}
                className="h-12 w-14 shrink-0 rounded-lg object-contain bg-slate-950"
              />
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase text-rose-400">LOST REPORT</span>
                <p className="truncate text-xs font-semibold text-white">{match.lostTitle}</p>
                <p className="truncate text-[11px] text-slate-400">{match.lostLocation}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-2.5">
              <img
                src={match.foundImageUrl}
                alt={match.foundTitle}
                className="h-12 w-14 shrink-0 rounded-lg object-contain bg-slate-950"
              />
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase text-emerald-400">FOUND ITEM</span>
                <p className="truncate text-xs font-semibold text-white">{match.foundTitle}</p>
                <p className="truncate text-[11px] text-slate-400">{match.foundLocation}</p>
              </div>
            </div>
          </div>

          {/* Compact Evidence Tags */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <Tag className="h-3 w-3 text-sky-400" />
              Evidence:
            </span>
            {evidenceTags.map((tag) => (
              <span
                key={tag.label}
                className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${tag.tone}`}
              >
                {tag.label}
              </span>
            ))}
          </div>

          {/* Concise AI Reasoning & View Handover Record action for verified/recovered */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <p className="flex-1 text-xs leading-relaxed text-slate-300">{match.reasoning}</p>
            {(match.status === 'VERIFIED' || match.status === 'RECOVERED') &&
              onOpenVerifiedModal && (
                <button
                  type="button"
                  onClick={() => onOpenVerifiedModal(match.matchId)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-sky-500/35 bg-sky-500/15 px-3 py-1.5 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/25"
                >
                  <FileText className="h-3.5 w-3.5" />
                  View Handover Record
                </button>
              )}
          </div>
        </div>

        {/* Agent 3 Anti-Fraud Verification Gate */}
        {challenge && match.status !== 'VERIFIED' && match.status !== 'RECOVERED' && (
          <div className="p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-amber-400" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Ownership Verification Quiz (Action Required)
                </h4>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fillSimulation(match, 'owner')}
                  className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[10px] font-medium text-emerald-300 hover:bg-emerald-500/20"
                >
                  Sample Owner Reply
                </button>
                <button
                  type="button"
                  onClick={() => fillSimulation(match, 'impostor')}
                  className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-[10px] font-medium text-rose-300 hover:bg-rose-500/20"
                >
                  Sample Wrong Reply
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {challenge.questions.map((q, idx) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/60 p-3"
                >
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-200">
                      Q{idx + 1}: {q.prompt}
                    </span>
                    <span className="ml-2 shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                      {q.hint_topic}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={answers[idx as 0 | 1]}
                    onChange={(e) => updateAnswer(match.matchId, idx as 0 | 1, e.target.value)}
                    placeholder="Enter specific visual detail only the true owner knows..."
                    className="w-full rounded-lg border border-slate-700/80 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
              ))}
            </div>

            {challenge.feedback && (
              <div
                className={`mt-3 rounded-xl border px-3 py-2 text-xs ${
                  challenge.status === 'FAILED'
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                    : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                }`}
              >
                <span className="font-semibold">Score: {challenge.score}% — </span>
                {challenge.feedback}
              </div>
            )}

            <button
              type="button"
              disabled={isVerifying}
              onClick={() => onVerifyAnswers(match.matchId, answers)}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-2.5 text-xs font-bold text-slate-950 transition hover:from-amber-400 hover:to-orange-400 disabled:opacity-50"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying Ownership...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Verify Ownership &amp; Unlock Locker Pass
                </>
              )}
            </button>
          </div>
        )}

        {/* Agent 4 Recovery & Handover Panel */}
        {(match.status === 'VERIFIED' || match.status === 'RECOVERED') && match.handover_pin && (
          <div className="border-t border-emerald-500/20 bg-emerald-950/20 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-300">
                <Sparkles className="h-4 w-4" />
                <h4 className="text-xs font-bold uppercase tracking-wider">
                  Locker Handover Details
                </h4>
              </div>
              {challenge?.score !== null && challenge?.score !== undefined && (
                <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  Quiz Passed ({challenge.score}%)
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-emerald-500/30 bg-slate-950/70 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  4-Digit Handover PIN
                </p>
                <p className="mt-1 flex items-center gap-2 font-mono text-2xl font-bold tracking-[0.25em] text-emerald-300">
                  <KeyRound className="h-5 w-5" />
                  {match.handover_pin}
                </p>
              </div>

              <div className="rounded-xl border border-emerald-500/30 bg-slate-950/70 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Assigned Campus Pickup Point
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-white">
                  <MapPin className="h-4 w-4 shrink-0 text-emerald-400" />
                  {match.pickup_point}
                </p>
              </div>
            </div>

            {match.notifications && (
              <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-300">
                    Notification Dispatch Record
                  </span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setNotifTab((p) => ({ ...p, [match.matchId]: 'owner' }))}
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        activeNotifRole === 'owner'
                          ? 'bg-sky-500/20 text-sky-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Owner Notice
                    </button>
                    <button
                      type="button"
                      onClick={() => setNotifTab((p) => ({ ...p, [match.matchId]: 'finder' }))}
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        activeNotifRole === 'finder'
                          ? 'bg-sky-500/20 text-sky-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Finder Notice
                    </button>
                  </div>
                </div>

                <div className="space-y-2 text-[11px]">
                  <div className="flex items-start gap-2 rounded-lg bg-slate-900/90 p-2 text-slate-300">
                    <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>
                      <strong className="text-emerald-300">SMS:</strong>{' '}
                      {match.notifications[activeNotifRole].smsPreview}
                    </span>
                  </div>
                  <div className="flex items-start gap-2 rounded-lg bg-slate-900/90 p-2 text-slate-300">
                    <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                    <div className="min-w-0">
                      <p className="font-semibold text-sky-300">
                        To: {match.notifications[activeNotifRole].to} —{' '}
                        {match.notifications[activeNotifRole].subject}
                      </p>
                      <p className="mt-1 whitespace-pre-line text-slate-400">
                        {match.notifications[activeNotifRole].emailBody}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {match.status === 'VERIFIED' ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  maxLength={4}
                  value={pinInputs[match.matchId] || ''}
                  onChange={(e) =>
                    setPinInputs((p) => ({ ...p, [match.matchId]: e.target.value }))
                  }
                  placeholder="Enter 4-digit PIN at desk"
                  className="w-48 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const res = await onConfirmRecover(
                      match.matchId,
                      pinInputs[match.matchId] || ''
                    );
                    if (!res.recovered && res.error) {
                      setPinErrors((p) => ({ ...p, [match.matchId]: res.error! }));
                    } else {
                      setPinErrors((p) => ({ ...p, [match.matchId]: '' }));
                    }
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Complete Handover (Mark Recovered)
                </button>
                {pinErrors[match.matchId] && (
                  <span className="text-xs text-rose-400">{pinErrors[match.matchId]}</span>
                )}
              </div>
            ) : (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-300">
                <CheckCircle2 className="h-4 w-4" />
                Handover Completed — Item Safely Returned &amp; Archived
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Sub-filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800/80 bg-slate-900/60 px-3.5 py-2.5">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSubFilter('all')}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
              subFilter === 'all'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            All ({matches.length})
          </button>
          <button
            type="button"
            onClick={() => setSubFilter('action_required')}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
              subFilter === 'action_required'
                ? 'bg-amber-400 text-slate-950'
                : 'text-amber-300 hover:bg-amber-500/10'
            }`}
          >
            Action Required ({grouped.actionRequired.length})
          </button>
          <button
            type="button"
            onClick={() => setSubFilter('recovered')}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
              subFilter === 'recovered'
                ? 'bg-sky-400 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            Recovered History ({grouped.recovered.length})
          </button>
          {grouped.candidates.length > 0 && (
            <button
              type="button"
              onClick={() => setSubFilter('candidates')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                subFilter === 'candidates'
                  ? 'bg-slate-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800'
              }`}
            >
              Low-Confidence ({grouped.candidates.length})
            </button>
          )}
        </div>
      </div>

      {/* Grouped View: Action Required ALWAYS above Recovered History */}
      {(subFilter === 'all' || subFilter === 'action_required') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <ShieldAlert className="h-4 w-4" />
              Active Verification Gates ({grouped.actionRequired.length})
            </h3>
          </div>
          {grouped.actionRequired.length > 0 ? (
            <div className="space-y-4">{grouped.actionRequired.map(renderMatchCard)}</div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/40 p-5 text-center text-xs text-slate-400">
              No pending verification gates right now.
            </div>
          )}
        </section>
      )}

      {(subFilter === 'all' || subFilter === 'candidates') &&
        grouped.candidates.length > 0 && (
          <section className="space-y-3">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              <GitCompare className="h-4 w-4" />
              Lower-Confidence Candidates ({grouped.candidates.length})
            </h3>
            <div className="space-y-4">{grouped.candidates.map(renderMatchCard)}</div>
          </section>
        )}

      {(subFilter === 'all' || subFilter === 'recovered') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between border-t border-slate-800/80 pt-4">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-300">
              <Clock className="h-4 w-4" />
              Recovered History ({grouped.recovered.length})
            </h3>
          </div>
          {grouped.recovered.length > 0 ? (
            <div className="space-y-4">{grouped.recovered.map(renderMatchCard)}</div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/40 p-5 text-center text-xs text-slate-400">
              No completed handovers yet.
            </div>
          )}
        </section>
      )}
    </div>
  );
}
