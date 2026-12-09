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
  GitCompare,
  Sparkles,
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

export default function MatchVerificationPanel({
  matches,
  challenges,
  onVerifyAnswers,
  onConfirmRecover,
  onOpenVerifiedModal,
  isVerifying,
}: MatchVerificationPanelProps) {
  const [answerMap, setAnswerMap] = useState<Record<string, [string, string]>>({});
  const [pinInputs, setPinInputs] = useState<Record<string, string>>({});
  const [pinErrors, setPinErrors] = useState<Record<string, string>>({});
  const [notifTab, setNotifTab] = useState<Record<string, 'owner' | 'finder'>>({});

  if (matches.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center">
        <GitCompare className="mx-auto mb-3 h-8 w-8 text-slate-600" />
        <h3 className="text-sm font-semibold text-slate-200">
          No Active Swarm Matches Evaluated Yet
        </h3>
        <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
          Submit a new Lost/Found item above or click{' '}
          <span className="font-semibold text-sky-400">Run 4-Agent Swarm Match</span> on any
          seeded BESTIU campus card to trigger cross-modal matching and the Agent 3 Anti-Fraud Gate.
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

  return (
    <div className="space-y-4">
      {matches.map((match) => {
        const challenge = challenges.find((c) => c.matchId === match.matchId);
        const answers = answerMap[match.matchId] || ['', ''];
        const activeNotifRole = notifTab[match.matchId] || 'owner';
        const isHighConfidence = match.confidence_score > 65;

        return (
          <div
            key={match.matchId}
            className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 shadow-lg"
          >
            {/* Header & Score */}
            <div className="border-b border-slate-800/80 bg-slate-950/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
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
                  <span className="font-mono text-[11px] text-slate-500">
                    {match.ai_mode}
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="text-xs text-slate-400">Agent 2 Confidence</span>
                  <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-800">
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
                    className="h-12 w-14 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase text-rose-400">
                      LOST REPORT
                    </span>
                    <p className="truncate text-xs font-semibold text-white">{match.lostTitle}</p>
                    <p className="truncate text-[11px] text-slate-400">{match.lostLocation}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-2.5">
                  <img
                    src={match.foundImageUrl}
                    alt={match.foundTitle}
                    className="h-12 w-14 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase text-emerald-400">
                      FOUND ITEM
                    </span>
                    <p className="truncate text-xs font-semibold text-white">{match.foundTitle}</p>
                    <p className="truncate text-[11px] text-slate-400">{match.foundLocation}</p>
                  </div>
                </div>
              </div>

              {/* Reasoning + matching attributes */}
              <p className="mt-3 text-xs leading-relaxed text-slate-300">{match.reasoning}</p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {match.matching_attributes.map((attr) => (
                  <span
                    key={attr}
                    className="rounded-md border border-violet-500/25 bg-violet-500/10 px-2 py-0.5 text-[11px] text-violet-200"
                  >
                    {attr}
                  </span>
                ))}
              </div>
            </div>

            {/* Agent 3 Anti-Fraud Verification Gate */}
            {challenge && match.status !== 'VERIFIED' && match.status !== 'RECOVERED' && (
              <div className="p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-amber-400" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                      Agent 3 — Anti-Fraud Ownership Verification Gate
                    </h4>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => fillSimulation(match, 'owner')}
                      className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[10px] font-medium text-emerald-300 hover:bg-emerald-500/20"
                    >
                      Simulate True Owner
                    </button>
                    <button
                      type="button"
                      onClick={() => fillSimulation(match, 'impostor')}
                      className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-[10px] font-medium text-rose-300 hover:bg-rose-500/20"
                    >
                      Simulate Impostor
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
                    <span className="font-semibold">
                      Score: {challenge.score}% —{' '}
                    </span>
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
                      Agent 3 Grading Semantics...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-4 w-4" />
                      Submit Answers to Agent 3 Verifier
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
                      Agent 4 — Recovery & Handover Coordinator
                    </h4>
                  </div>
                  <div className="flex items-center gap-2">
                    {challenge?.score !== null && challenge?.score !== undefined && (
                      <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                        Verified ({challenge.score}%)
                      </span>
                    )}
                    {onOpenVerifiedModal && (
                      <button
                        type="button"
                        onClick={() => onOpenVerifiedModal(match.matchId)}
                        className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
                      >
                        Open Handover Pass
                      </button>
                    )}
                  </div>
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

                {/* Email & SMS previews */}
                {match.notifications && (
                  <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-300">
                        Automated Dispatch Previews
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setNotifTab((p) => ({ ...p, [match.matchId]: 'owner' }))
                          }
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
                          onClick={() =>
                            setNotifTab((p) => ({ ...p, [match.matchId]: 'finder' }))
                          }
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

                {/* Physical handover PIN confirmation */}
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
                    Physical Handover Confirmed — Case Closed & Marked RECOVERED!
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
