'use client';

import React, { useEffect, useRef, useState } from 'react';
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
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm sm:p-4"
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="verification-modal-title"
        className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-emerald-400/50 bg-slate-900 p-5 shadow-2xl shadow-emerald-950/50 sm:p-6"
      >
        <button
          type="button"
          onClick={onClose}
          autoFocus
          className="absolute right-4 top-4 rounded-xl border border-slate-700 bg-slate-950 p-2 text-slate-200 hover:bg-slate-800 hover:text-white"
          aria-label="Close verification record dialog"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="mb-4 flex items-center gap-3 pr-10">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-emerald-200">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Ownership Verified {score !== null && score !== undefined ? `• ${score}%` : ''}
            </span>
            <h2 id="verification-modal-title" className="mt-1 text-lg font-bold text-white">
              {match.foundTitle}
            </h2>
          </div>
        </div>

        {feedback && (
          <p className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-3.5 py-2.5 text-sm text-emerald-100">
            {feedback}
          </p>
        )}

        {/* Revealed 4-Digit Handover PIN & Pickup Point */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-emerald-400/40 bg-slate-950/90 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Private 4-Digit Handover PIN
            </p>
            <p className="mt-1.5 flex items-center gap-2 font-mono text-3xl font-bold tracking-[0.25em] text-emerald-300">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
              <span>{match.handover_pin || '----'}</span>
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-400/40 bg-slate-950/90 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Campus Locker Pickup Point
            </p>
            <p className="mt-1.5 flex items-start gap-1.5 text-sm font-semibold text-white">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>{match.pickup_point || 'Main Block Security Desk'}</span>
            </p>
          </div>
        </div>

        {/* Owner & Finder Dispatch Previews */}
        {match.notifications && (
          <div className="mt-4 rounded-2xl border border-slate-700 bg-slate-950/85 p-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                Agent 4 Dispatch Previews
              </h3>
              <div className="flex gap-1.5" role="group" aria-label="Notification recipient role">
                <button
                  type="button"
                  aria-pressed={notifRole === 'owner'}
                  onClick={() => setNotifRole('owner')}
                  className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-semibold ${
                    notifRole === 'owner'
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  Owner
                </button>
                <button
                  type="button"
                  aria-pressed={notifRole === 'finder'}
                  onClick={() => setNotifRole('finder')}
                  className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-semibold ${
                    notifRole === 'finder'
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  Finder
                </button>
              </div>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-start gap-2 rounded-lg bg-slate-900 p-2.5 text-slate-200">
                <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <span>{match.notifications[notifRole].smsPreview}</span>
              </div>
              <div className="flex items-start gap-2 rounded-lg bg-slate-900 p-2.5 text-slate-300">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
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
            <div className="flex items-center justify-center gap-2 rounded-xl border border-sky-400/40 bg-sky-950/60 py-3 text-sm font-bold text-sky-200">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Handover Completed — Item Marked RECOVERED</span>
            </div>
          ) : (
            <div className="space-y-3">
              <label
                htmlFor="modal-handover-pin"
                className="block text-xs font-semibold text-slate-200"
              >
                Confirm 4-Digit Handover PIN
              </label>
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <input
                  id="modal-handover-pin"
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="4-digit PIN"
                  className="w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-2.5 font-mono text-sm text-white placeholder-slate-400 focus:border-emerald-400 focus:outline-none sm:w-40"
                />
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleComplete}
                  className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-300 disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Completing Handover...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Complete Handover (Mark Recovered)
                    </>
                  )}
                </button>
              </div>
              {errorMsg && (
                <p role="alert" className="text-xs font-medium text-rose-300">
                  {errorMsg}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
