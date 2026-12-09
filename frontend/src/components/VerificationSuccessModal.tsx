'use client';

import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  KeyRound,
  MapPin,
  Mail,
  MessageSquare,
  CheckCircle2,
  Loader2,
  Sparkles,
} from 'lucide-react';
import type { MatchRecord } from '@/types/findswarm';

interface VerificationSuccessModalProps {
  match: MatchRecord;
  score?: number | null;
  feedback?: string | null;
  onClose: () => void;
  onConfirmRecover: (
    matchId: string,
    pin: string
  ) => Promise<{ recovered: boolean; error?: string }>;
}

export default function VerificationSuccessModal({
  match,
  score,
  feedback,
  onClose,
  onConfirmRecover,
}: VerificationSuccessModalProps) {
  const [pinInput, setPinInput] = useState(match.handover_pin || '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notifRole, setNotifRole] = useState<'owner' | 'finder'>('owner');

  const handleComplete = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await onConfirmRecover(match.matchId, pinInput);
      if (!res.recovered) {
        setErrorMsg(res.error || 'Invalid 4-digit Handover PIN.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-emerald-500/40 bg-slate-900 p-6 shadow-2xl shadow-emerald-950/50">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-xl border border-slate-800 bg-slate-950/80 p-1.5 text-slate-400 hover:text-white"
          aria-label="Close modal"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              <Sparkles className="h-3 w-3" />
              Ownership Verified {score !== null && score !== undefined ? `• ${score}%` : ''}
            </span>
            <h3 className="mt-1 text-base font-bold text-white">{match.foundTitle}</h3>
          </div>
        </div>

        {feedback && (
          <p className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
            {feedback}
          </p>
        )}

        {/* Revealed 4-Digit Handover PIN & Pickup Point */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-emerald-500/35 bg-slate-950/80 p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Private 4-Digit Handover PIN
            </p>
            <p className="mt-1.5 flex items-center gap-2 font-mono text-3xl font-bold tracking-[0.25em] text-emerald-300">
              <KeyRound className="h-5 w-5" />
              {match.handover_pin || '----'}
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-500/35 bg-slate-950/80 p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Campus Locker Pickup Point
            </p>
            <p className="mt-1.5 flex items-start gap-1.5 text-xs font-semibold text-white">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{match.pickup_point || 'Main Block Security Desk'}</span>
            </p>
          </div>
        </div>

        {/* Owner & Finder Dispatch Previews */}
        {match.notifications && (
          <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-950/70 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-300">
                Agent 4 Dispatch Previews
              </span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setNotifRole('owner')}
                  className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                    notifRole === 'owner'
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Owner
                </button>
                <button
                  type="button"
                  onClick={() => setNotifRole('finder')}
                  className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                    notifRole === 'finder'
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Finder
                </button>
              </div>
            </div>
            <div className="space-y-2 text-[11px]">
              <div className="flex items-start gap-2 rounded-lg bg-slate-900 p-2 text-slate-300">
                <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{match.notifications[notifRole].smsPreview}</span>
              </div>
              <div className="flex items-start gap-2 rounded-lg bg-slate-900 p-2 text-slate-400">
                <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                <span className="whitespace-pre-line">
                  {match.notifications[notifRole].emailBody}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Complete Handover Action */}
        <div className="mt-5 border-t border-slate-800 pt-4">
          {match.status === 'RECOVERED' ? (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-sky-500/35 bg-sky-500/10 py-3 text-xs font-bold text-sky-300">
              <CheckCircle2 className="h-4 w-4" />
              Handover Completed — Item Marked RECOVERED
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  maxLength={4}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Enter 4-digit PIN"
                  className="w-40 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 font-mono text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleComplete}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Completing Handover...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Complete Handover (Mark Recovered)
                    </>
                  )}
                </button>
              </div>
              {errorMsg && <p className="text-xs text-rose-400">{errorMsg}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
