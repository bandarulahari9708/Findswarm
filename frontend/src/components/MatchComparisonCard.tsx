'use client';

import React, { useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  KeyRound,
  MapPin,
  Mail,
  MessageSquare,
  CheckCircle2,
  Loader2,
  Sparkles,
  FileText,
  Tag,
} from 'lucide-react';
import {
  buildEvidenceTags,
  getUserFacingMatchLabel,
  resolveSimulationAnswers,
} from '@/lib/matchEvidence';
import type { MatchRecord, VerificationChallenge } from '@/types/findswarm';

interface MatchComparisonCardProps {
  match: MatchRecord;
  challenge?: VerificationChallenge;
  isVerifying: boolean;
  onVerifyAnswers: (matchId: string, answers: string[]) => Promise<void>;
  onConfirmRecover: (matchId: string, pin: string) => Promise<{ recovered: boolean; error?: string }>;
  onOpenVerifiedModal?: (matchId: string) => void;
}

/**
 * Displays a single Lost <-> Found comparison card with evidence tags,
 * Agent 3's 2-clue anti-fraud challenge, and Agent 4's campus locker handover pass.
 */
export default function MatchComparisonCard({
  match,
  challenge,
  isVerifying,
  onVerifyAnswers,
  onConfirmRecover,
  onOpenVerifiedModal,
}: MatchComparisonCardProps) {
  const [answers, setAnswers] = useState<[string, string]>(['', '']);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [activeNotifRole, setActiveNotifRole] = useState<'owner' | 'finder'>('owner');

  const isHighConfidence = match.confidence_score > 65;
  const evidenceTags = buildEvidenceTags(match);

  const updateAnswer = (index: 0 | 1, val: string) => {
    setAnswers((prev) => {
      const next: [string, string] = [...prev] as [string, string];
      next[index] = val;
      return next;
    });
  };

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900/90 shadow-lg">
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
          {(match.status === 'VERIFIED' || match.status === 'RECOVERED') && onOpenVerifiedModal && (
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
                onClick={() => setAnswers(resolveSimulationAnswers(match, 'owner'))}
                className="min-h-[34px] rounded-md border border-emerald-400/40 bg-emerald-950/60 px-2.5 py-1 text-xs font-medium text-emerald-200 hover:bg-emerald-900/70"
              >
                Sample Owner Reply
              </button>
              <button
                type="button"
                onClick={() => setAnswers(resolveSimulationAnswers(match, 'impostor'))}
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
                    onChange={(e) => updateAnswer(idx as 0 | 1, e.target.value)}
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
                    onClick={() => setActiveNotifRole('owner')}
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
                    onClick={() => setActiveNotifRole('finder')}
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
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Enter 4-digit PIN"
                  className="w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-2.5 font-mono text-sm text-white placeholder-slate-400 focus:border-emerald-400 focus:outline-none sm:w-44"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const res = await onConfirmRecover(match.matchId, pinInput);
                    if (!res.recovered && res.error) {
                      setPinError(res.error);
                    } else {
                      setPinError('');
                    }
                  }}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-300"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Complete Handover (Mark Recovered)</span>
                </button>
              </div>
              {pinError && (
                <p role="alert" className="text-xs font-medium text-rose-300">
                  {pinError}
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
}
