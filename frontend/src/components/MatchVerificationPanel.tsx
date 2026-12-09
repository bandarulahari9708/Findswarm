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

  if (text.includes('headphone') || text.includes('sony')) {
    tags.push({
      label: 'Shared Item: Headphones',
      tone: 'border-sky-400/40 bg-sky-950/60 text-sky-200',
    });
  } else if (text.includes('calculator') || text.includes('wildcraft') || text.includes('backpack')) {
    tags.push({
      label: 'Shared Item: Calculator & Bag',
      tone: 'border-sky-400/40 bg-sky-950/60 text-sky-200',
    });
  } else if (
    text.includes('id') ||
    text.includes('card') ||
    text.includes('lanyard') ||
    text.includes('wallet')
  ) {
    tags.push({
      label: 'Shared Item: Smart ID / Wallet',
      tone: 'border-sky-400/40 bg-sky-950/60 text-sky-200',
    });
  } else {
    tags.push({
      label: 'Shared Item Category',
      tone: 'border-sky-400/40 bg-sky-950/60 text-sky-200',
    });
  }

  const colorAttr = match.matching_attributes.find((a) => a.toLowerCase().includes('color'));
  if (colorAttr) {
    const cleanedColor = colorAttr.replace(/color match:\s*/i, '');
    tags.push({
      label: `Color: ${cleanedColor}`,
      tone: 'border-violet-400/40 bg-violet-950/60 text-violet-200',
    });
  } else if (text.includes('blue')) {
    tags.push({
      label: 'Color: Blue',
      tone: 'border-violet-400/40 bg-violet-950/60 text-violet-200',
    });
  } else if (text.includes('black')) {
    tags.push({
      label: 'Color: Matte Black',
      tone: 'border-violet-400/40 bg-violet-950/60 text-violet-200',
    });
  }

  if (match.lostLocation === match.foundLocation) {
    tags.push({
      label: 'Exact Campus Zone',
      tone: 'border-emerald-400/40 bg-emerald-950/60 text-emerald-200',
    });
  } else if (match.location_proximity?.toLowerCase().includes('adjacent')) {
    tags.push({
      label: 'Nearby Campus Zone',
      tone: 'border-emerald-400/40 bg-emerald-950/60 text-emerald-200',
    });
  } else {
    tags.push({
      label: 'Campus-Wide Match',
      tone: 'border-slate-600 bg-slate-800 text-slate-200',
    });
  }

  if (match.time_alignment) {
    tags.push({
      label: 'Time Window Aligned',
      tone: 'border-amber-400/40 bg-amber-950/60 text-amber-200',
    });
  }

  return tags;
}

function getUserFacingMatchLabel(match: MatchRecord): string {
  if (match.status === 'RECOVERED') return 'Verified Match • Returned';
  if (match.status === 'VERIFIED') return 'Verified Match • Locker Ready';
  if (match.confidence_score > 65) return 'High-Confidence Match';
  return 'Candidate Match';
}

const SIMULATION_PRESETS: { keywords: string[]; ownerAnswers: [string, string] }[] = [
  {
    keywords: ['headphone', 'sony'],
    ownerAnswers: [
      'Small silver diagonal scratch on the left earcup',
      'Dark grey soft zip pouch with a spare AUX cable inside',
    ],
  },
  {
    keywords: ['wildcraft', 'calculator', 'backpack'],
    ownerAnswers: [
      'Orange circular CSE keychain tag on the side zipper',
      'Casio fx-991EX scientific calculator and yellow spiral OS & DBMS notebook',
    ],
  },
];

const DEFAULT_OWNER_ANSWERS: [string, string] = [
  'Navy blue BESTIU lanyard strap with transparent vertical PVC sleeve',
  'Red library barcode sticker on the back and CSE-AI department',
];

const IMPOSTOR_ANSWERS: [string, string] = [
  'No marks, completely brand new',
  'Nothing else inside, just plain',
];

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

  const updateAnswer = (matchId: string, index: 0 | 1, val: string) => {
    setAnswerMap((prev) => {
      const current = prev[matchId] || ['', ''];
      const next: [string, string] = [...current] as [string, string];
      next[index] = val;
      return { ...prev, [matchId]: next };
    });
  };

  const fillSimulation = (match: MatchRecord, mode: 'owner' | 'impostor') => {
    if (mode === 'impostor') {
      setAnswerMap((prev) => ({ ...prev, [match.matchId]: IMPOSTOR_ANSWERS }));
      return;
    }
    const text = `${match.foundTitle} ${match.lostTitle}`.toLowerCase();
    const matched = SIMULATION_PRESETS.find((preset) =>
      preset.keywords.some((kw) => text.includes(kw))
    );
    setAnswerMap((prev) => ({
      ...prev,
      [match.matchId]: matched ? matched.ownerAnswers : DEFAULT_OWNER_ANSWERS,
    }));
  };

  const renderMatchCard = (match: MatchRecord) => {
    const challenge = challenges.find((c) => c.matchId === match.matchId);
    const answers = answerMap[match.matchId] || ['', ''];
    const activeNotifRole = notifTab[match.matchId] || 'owner';
    const isHighConfidence = match.confidence_score > 65;
    const evidenceTags = buildEvidenceTags(match);

    return (
      <article
        key={match.matchId}
        className="overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900/90 shadow-lg"
      >
        {/* Header & Score */}
        <div className="border-b border-slate-800 bg-slate-950/75 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  match.status === 'RECOVERED'
                    ? 'bg-sky-500/25 text-sky-200'
                    : match.status === 'VERIFIED'
                      ? 'bg-emerald-500/25 text-emerald-200'
                      : isHighConfidence
                        ? 'bg-amber-500/25 text-amber-200'
                        : 'bg-slate-800 text-slate-200'
                }`}
              >
                {match.status.replace('_', ' ')}
              </span>
              <span className="text-xs font-medium text-slate-300">
                {getUserFacingMatchLabel(match)}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="text-xs text-slate-300">Match Confidence</span>
              <div
                className="h-2 w-24 overflow-hidden rounded-full bg-slate-800 sm:w-28"
                role="progressbar"
                aria-valuenow={match.confidence_score}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Match confidence ${match.confidence_score}%`}
              >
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
            <div className="flex items-center gap-3 rounded-xl border border-rose-400/30 bg-rose-950/30 p-3">
              <img
                src={match.lostImageUrl}
                alt={`Lost item report photo: ${match.lostTitle}`}
                className="h-12 w-14 shrink-0 rounded-lg bg-slate-950 object-contain"
              />
              <div className="min-w-0">
                <span className="text-xs font-bold uppercase text-rose-300">LOST REPORT</span>
                <p className="truncate text-sm font-semibold text-white">{match.lostTitle}</p>
                <p className="truncate text-xs text-slate-300">{match.lostLocation}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-emerald-400/30 bg-emerald-950/30 p-3">
              <img
                src={match.foundImageUrl}
                alt={`Found item report photo: ${match.foundTitle}`}
                className="h-12 w-14 shrink-0 rounded-lg bg-slate-950 object-contain"
              />
              <div className="min-w-0">
                <span className="text-xs font-bold uppercase text-emerald-300">FOUND ITEM</span>
                <p className="truncate text-sm font-semibold text-white">{match.foundTitle}</p>
                <p className="truncate text-xs text-slate-300">{match.foundLocation}</p>
              </div>
            </div>
          </div>

          {/* Compact Evidence Tags */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <Tag className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              Evidence:
            </span>
            {evidenceTags.map((tag) => (
              <span
                key={tag.label}
                className={`rounded-md border px-2 py-0.5 text-xs font-medium ${tag.tone}`}
              >
                {tag.label}
              </span>
            ))}
          </div>

          {/* Concise AI Reasoning & View Handover Record action */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
            <p className="flex-1 text-xs leading-relaxed text-slate-200">{match.reasoning}</p>
            {(match.status === 'VERIFIED' || match.status === 'RECOVERED') &&
              onOpenVerifiedModal && (
                <button
                  type="button"
                  onClick={() => onOpenVerifiedModal(match.matchId)}
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-sky-400/45 bg-sky-950/70 px-3.5 py-2 text-xs font-semibold text-sky-100 transition hover:bg-sky-900/80"
                >
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  <span>View Handover Record</span>
                </button>
              )}
          </div>
        </div>

        {/* Agent 3 Anti-Fraud Verification Gate */}
        {challenge && match.status !== 'VERIFIED' && match.status !== 'RECOVERED' && (
          <div className="p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-200">
                <ShieldAlert className="h-4 w-4 text-amber-300" aria-hidden="true" />
                Ownership Verification Quiz (Action Required)
              </h4>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fillSimulation(match, 'owner')}
                  className="min-h-[34px] rounded-md border border-emerald-400/40 bg-emerald-950/60 px-2.5 py-1 text-xs font-medium text-emerald-200 hover:bg-emerald-900/70"
                >
                  Sample Owner Reply
                </button>
                <button
                  type="button"
                  onClick={() => fillSimulation(match, 'impostor')}
                  className="min-h-[34px] rounded-md border border-rose-400/40 bg-rose-950/60 px-2.5 py-1 text-xs font-medium text-rose-200 hover:bg-rose-900/70"
                >
                  Sample Wrong Reply
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {challenge.questions.map((q, idx) => {
                const inputId = `quiz-${match.matchId}-${q.id}`;
                return (
                  <div
                    key={q.id}
                    className="rounded-xl border border-slate-700/80 bg-slate-950/75 p-3"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <label htmlFor={inputId} className="font-semibold text-slate-100">
                        Q{idx + 1}: {q.prompt}
                      </label>
                      <span className="shrink-0 rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-200">
                        {q.hint_topic}
                      </span>
                    </div>
                    <input
                      id={inputId}
                      type="text"
                      value={answers[idx as 0 | 1]}
                      onChange={(e) => updateAnswer(match.matchId, idx as 0 | 1, e.target.value)}
                      placeholder="Enter specific visual detail only the true owner knows..."
                      className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2.5 text-sm text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>

            {challenge.feedback && (
              <div
                role="status"
                className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                  challenge.status === 'FAILED'
                    ? 'border-rose-400/50 bg-rose-950/60 text-rose-100'
                    : 'border-emerald-400/50 bg-emerald-950/60 text-emerald-100'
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
              className="mt-3 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 py-2.5 text-sm font-bold text-slate-950 transition hover:from-amber-300 hover:to-orange-300 disabled:opacity-50"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Verifying Ownership...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Verify Ownership &amp; Unlock Locker Pass</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Agent 4 Recovery & Handover Panel */}
        {(match.status === 'VERIFIED' || match.status === 'RECOVERED') && match.handover_pin && (
          <div className="border-t border-emerald-500/30 bg-emerald-950/25 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-200">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Locker Handover Details
              </h4>
              {challenge?.score !== null && challenge?.score !== undefined && (
                <span className="rounded-full bg-emerald-500/25 px-2.5 py-0.5 text-xs font-semibold text-emerald-200">
                  Quiz Passed ({challenge.score}%)
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-emerald-400/35 bg-slate-950/85 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  4-Digit Handover PIN
                </p>
                <p className="mt-1 flex items-center gap-2 font-mono text-2xl font-bold tracking-[0.25em] text-emerald-300">
                  <KeyRound className="h-5 w-5" aria-hidden="true" />
                  <span>{match.handover_pin}</span>
                </p>
              </div>

              <div className="rounded-xl border border-emerald-400/35 bg-slate-950/85 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Assigned Campus Pickup Point
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-white">
                  <MapPin className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                  <span>{match.pickup_point}</span>
                </p>
              </div>
            </div>

            {match.notifications && (
              <div className="mt-3 rounded-xl border border-slate-700 bg-slate-950/85 p-3.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">
                    Notification Dispatch Record
                  </span>
                  <div className="flex gap-1.5" role="group" aria-label="Notification recipient">
                    <button
                      type="button"
                      aria-pressed={activeNotifRole === 'owner'}
                      onClick={() => setNotifTab((p) => ({ ...p, [match.matchId]: 'owner' }))}
                      className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-semibold ${
                        activeNotifRole === 'owner'
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      Owner Notice
                    </button>
                    <button
                      type="button"
                      aria-pressed={activeNotifRole === 'finder'}
                      onClick={() => setNotifTab((p) => ({ ...p, [match.matchId]: 'finder' }))}
                      className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-semibold ${
                        activeNotifRole === 'finder'
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      Finder Notice
                    </button>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-start gap-2 rounded-lg bg-slate-900 p-2.5 text-slate-200">
                    <MessageSquare
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="text-emerald-300">SMS:</strong>{' '}
                      {match.notifications[activeNotifRole].smsPreview}
                    </span>
                  </div>
                  <div className="flex items-start gap-2 rounded-lg bg-slate-900 p-2.5 text-slate-200">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="font-semibold text-sky-300">
                        To: {match.notifications[activeNotifRole].to} —{' '}
                        {match.notifications[activeNotifRole].subject}
                      </p>
                      <p className="mt-1 whitespace-pre-line text-slate-300">
                        {match.notifications[activeNotifRole].emailBody}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {match.status === 'VERIFIED' ? (
              <div className="mt-3 space-y-2">
                <label
                  htmlFor={`desk-pin-${match.matchId}`}
                  className="block text-xs font-semibold text-slate-200"
                >
                  Confirm 4-Digit Handover PIN at Campus Desk
                </label>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    id={`desk-pin-${match.matchId}`}
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={pinInputs[match.matchId] || ''}
                    onChange={(e) =>
                      setPinInputs((p) => ({ ...p, [match.matchId]: e.target.value }))
                    }
                    placeholder="Enter 4-digit PIN"
                    className="w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-2.5 font-mono text-sm text-white placeholder-slate-400 focus:border-emerald-400 focus:outline-none sm:w-44"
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
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-300"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Complete Handover (Mark Recovered)</span>
                  </button>
                </div>
                {pinErrors[match.matchId] && (
                  <p role="alert" className="text-xs font-medium text-rose-300">
                    {pinErrors[match.matchId]}
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-sky-400/40 bg-sky-950/60 px-3.5 py-2.5 text-xs font-semibold text-sky-200">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Handover Completed — Item Safely Returned &amp; Archived</span>
              </div>
            )}
          </div>
        )}
      </article>
    );
  };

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
            <div className="space-y-4">{grouped.actionRequired.map(renderMatchCard)}</div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/50 p-5 text-center text-xs text-slate-300">
              No pending verification gates right now.
            </div>
          )}
        </section>
      )}

      {(subFilter === 'all' || subFilter === 'candidates') &&
        grouped.candidates.length > 0 && (
          <section aria-labelledby="candidates-heading" className="space-y-3">
            <h3
              id="candidates-heading"
              className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300"
            >
              <GitCompare className="h-4 w-4" aria-hidden="true" />
              <span>Lower-Confidence Candidates ({grouped.candidates.length})</span>
            </h3>
            <div className="space-y-4">{grouped.candidates.map(renderMatchCard)}</div>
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
            <div className="space-y-4">{grouped.recovered.map(renderMatchCard)}</div>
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
