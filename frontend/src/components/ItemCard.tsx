'use client';

import React from 'react';
import {
  MapPin,
  Clock,
  Sparkles,
  Lock,
  ShieldCheck,
  CheckCircle2,
  ScanSearch,
} from 'lucide-react';
import type { CampusItem } from '@/types/findswarm';

interface ItemCardProps {
  item: CampusItem;
  onRunMatch: (itemId: string) => void;
  onOpenVerifiedPass?: (itemId: string) => void;
  isMatching: boolean;
}

const STATUS_BADGE: Record<string, string> = {
  OPEN: 'border-slate-500/70 bg-slate-800/95 text-slate-100',
  MATCH_FOUND: 'border-amber-400/50 bg-amber-950/90 text-amber-200',
  VERIFIED: 'border-emerald-400/50 bg-emerald-950/90 text-emerald-200',
  RECOVERED: 'border-sky-400/50 bg-sky-950/90 text-sky-200',
};

export default function ItemCard({
  item,
  onRunMatch,
  onOpenVerifiedPass,
  isMatching,
}: ItemCardProps) {
  const formattedTime = new Date(item.timestamp).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const isUnlocked = item.status === 'VERIFIED' || item.status === 'RECOVERED';
  const revealedClues = isUnlocked
    ? [
        ...(item.extracted_attributes?.distinctive_marks || []),
        ...(item.extracted_attributes?.hidden_quiz_clues || []),
      ].slice(0, 3)
    : [];

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900/85 transition hover:border-sky-400/50">
      {/* Thumbnail Box with pb-8 so bottom Anti-Fraud Clues pill never clips artwork text */}
      <div className="relative h-48 w-full overflow-hidden bg-slate-950 pb-8">
        <img
          src={item.imageUrl}
          alt={`${item.type} item thumbnail: ${item.title} near ${item.location}`}
          className="h-full w-full object-contain transition duration-300 group-hover:scale-[1.03]"
        />

        {/* Single flex items-center gap-2 top-left container for type & status badges */}
        <div className="absolute left-2.5 top-2.5 flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide shadow ${
              item.type === 'FOUND'
                ? 'bg-emerald-600 text-white'
                : 'bg-rose-600 text-white'
            }`}
          >
            {item.type}
          </span>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold backdrop-blur-sm ${
              STATUS_BADGE[item.status] || STATUS_BADGE.OPEN
            }`}
          >
            {item.status.replace('_', ' ')}
          </span>
        </div>

        {item.hidden_clues_count > 0 && (
          <div className="absolute bottom-2 right-2.5 flex items-center gap-1 rounded-full border border-slate-600 bg-slate-900/95 px-2.5 py-0.5 text-xs font-medium text-amber-200 shadow">
            <Lock className="h-3 w-3" aria-hidden="true" />
            <span>{item.hidden_clues_count} Anti-Fraud Clues</span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <h3 className="line-clamp-1 text-base font-semibold text-white">{item.title}</h3>
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-300">
            {item.description}
          </p>

          {/* Single consistent location from item.location + timestamp */}
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-300">
            <span className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
              <span>{item.location}</span>
            </span>
            <span className="flex items-center gap-1 text-slate-300">
              <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <time dateTime={item.timestamp}>{formattedTime}</time>
            </span>
          </div>

          {item.extracted_attributes && (
            <div className="mt-3 rounded-xl border border-slate-700/80 bg-slate-950/75 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-1 text-xs font-semibold">
                <h4 className="flex items-center gap-1 uppercase tracking-wider text-sky-300">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Agent 1 Extracted
                </h4>
                <span className="text-slate-300">{item.extracted_attributes.category}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {item.extracted_attributes.primary_colors?.slice(0, 3).map((c) => (
                  <span
                    key={c}
                    className="rounded-md bg-slate-800 px-2 py-0.5 text-xs text-slate-200"
                  >
                    {c}
                  </span>
                ))}

                {isUnlocked ? (
                  revealedClues.map((clue) => (
                    <span
                      key={clue}
                      className="max-w-full truncate rounded-md border border-emerald-400/35 bg-emerald-950/60 px-2 py-0.5 text-xs text-emerald-200"
                    >
                      {clue}
                    </span>
                  ))
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-950/50 px-2 py-0.5 text-xs font-medium text-amber-200">
                    <span aria-hidden="true">🔒</span>
                    Hidden until ownership quiz passed
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 border-t border-slate-800 pt-3">
          {item.status === 'RECOVERED' ? (
            <div className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-950/60 py-2 text-xs font-semibold text-sky-200">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Handover Completed</span>
            </div>
          ) : item.status === 'VERIFIED' ? (
            <button
              type="button"
              onClick={() => onOpenVerifiedPass?.(item.id)}
              className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-950/60 px-3 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-900/70"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Verified • Locker Pass Issued</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isMatching}
              onClick={() => onRunMatch(item.id)}
              className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-sky-400/45 bg-sky-950/60 py-2 text-xs font-semibold text-sky-200 transition hover:bg-sky-900/70 disabled:opacity-50"
            >
              <ScanSearch className="h-4 w-4" aria-hidden="true" />
              <span>{isMatching ? 'Scanning Swarm...' : 'Run 4-Agent Swarm Match'}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
