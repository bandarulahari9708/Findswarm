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
  OPEN: 'border-slate-600/60 bg-slate-800/85 text-slate-300',
  MATCH_FOUND: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  VERIFIED: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  RECOVERED: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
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
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/75 transition hover:border-sky-500/40">
      {/* Thumbnail Box with pb-8 so bottom Anti-Fraud Clues pill never clips artwork text */}
      <div className="relative h-48 w-full overflow-hidden bg-slate-950 pb-8">
        <img
          src={item.imageUrl}
          alt={item.title}
          className="h-full w-full object-contain transition duration-300 group-hover:scale-[1.03]"
        />

        {/* Single flex items-center gap-2 top-left container for type & status badges */}
        <div className="absolute left-2.5 top-2.5 flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide shadow ${
              item.type === 'FOUND'
                ? 'bg-emerald-600/95 text-white'
                : 'bg-rose-600/95 text-white'
            }`}
          >
            {item.type}
          </span>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-sm ${
              STATUS_BADGE[item.status] || STATUS_BADGE.OPEN
            }`}
          >
            {item.status.replace('_', ' ')}
          </span>
        </div>

        {item.hidden_clues_count > 0 && (
          <div className="absolute bottom-2 right-2.5 flex items-center gap-1 rounded-full border border-slate-700/80 bg-slate-900/95 px-2.5 py-0.5 text-[10px] font-medium text-amber-300 shadow">
            <Lock className="h-3 w-3" />
            {item.hidden_clues_count} Anti-Fraud Clues
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <h3 className="line-clamp-1 text-sm font-semibold text-white">{item.title}</h3>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400">
            {item.description}
          </p>

          {/* Single consistent location from item.location + timestamp */}
          <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
            <span className="flex items-center gap-1">
              <MapPin className="h-3 w-3 shrink-0 text-sky-400" />
              <span>{item.location}</span>
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3 shrink-0 text-slate-500" />
              <span>{formattedTime}</span>
            </span>
          </div>

          {item.extracted_attributes && (
            <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5">
              <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                <span className="flex items-center gap-1">
                  <Sparkles className="h-3 w-3" />
                  Agent 1 Extracted
                </span>
                <span className="text-slate-400">{item.extracted_attributes.category}</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {item.extracted_attributes.primary_colors?.slice(0, 3).map((c) => (
                  <span
                    key={c}
                    className="rounded-md bg-slate-800/90 px-1.5 py-0.5 text-[10px] text-slate-300"
                  >
                    {c}
                  </span>
                ))}

                {isUnlocked ? (
                  revealedClues.map((clue) => (
                    <span
                      key={clue}
                      className="max-w-full truncate rounded-md border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-300"
                    >
                      {clue}
                    </span>
                  ))
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                    🔒 Hidden until ownership quiz passed
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="mt-3.5 border-t border-slate-800/80 pt-3">
          {item.status === 'RECOVERED' ? (
            <div className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 py-2 text-xs font-semibold text-sky-300">
              <CheckCircle2 className="h-4 w-4" />
              Handover Completed
            </div>
          ) : item.status === 'VERIFIED' ? (
            <button
              type="button"
              onClick={() => onOpenVerifiedPass?.(item.id)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Verified • Locker Pass Issued
            </button>
          ) : (
            <button
              type="button"
              disabled={isMatching}
              onClick={() => onRunMatch(item.id)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 py-2 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/20 disabled:opacity-50"
            >
              <ScanSearch className="h-3.5 w-3.5" />
              {isMatching ? 'Scanning Swarm...' : 'Run 4-Agent Swarm Match'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
