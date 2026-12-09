'use client';

import React, { useState } from 'react';
import {
  Radar,
  Database,
  Cpu,
  Wrench,
  ChevronUp,
  ChevronDown,
  UserCheck,
  LogOut,
  RotateCcw,
} from 'lucide-react';
import type { AuthUser, SwarmState } from '@/types/findswarm';

interface DashboardHeaderProps {
  user: AuthUser;
  state: SwarmState | null;
  onSignOut: () => void;
  onResetDemo: () => void;
}

/**
 * Top navigation header displaying user-facing connection badges and a collapsible Developer drawer.
 */
export default function DashboardHeader({
  user,
  state,
  onSignOut,
  onResetDemo,
}: DashboardHeaderProps) {
  const [showDevDrawer, setShowDevDrawer] = useState(false);

  return (
    <>
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-700/80 bg-slate-900/85 px-4 py-4 backdrop-blur-md sm:px-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 shadow-lg shadow-sky-500/25">
            <Radar className="h-6 w-6 text-white" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                FindSwarm AI
              </h1>
              <span className="rounded-full border border-sky-400/40 bg-sky-950/70 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-sky-200">
                BESTIU Campus Detective
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-300">
              Autonomous 4-Agent Multimodal Lost &amp; Found Matching, Anti-Fraud Verification &amp;
              Locker Handover
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium ${
              state?.supabase?.synced
                ? 'border-emerald-400/45 bg-emerald-950/60 text-emerald-200'
                : 'border-slate-600 bg-slate-800/80 text-slate-200'
            }`}
          >
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{state?.supabase?.synced ? 'Synced' : 'Connecting'}</span>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-950/60 px-3 py-1.5 text-xs font-medium text-sky-200">
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            <span>AI Detective Active</span>
          </div>

          <button
            type="button"
            aria-expanded={showDevDrawer}
            aria-controls="developer-drawer"
            onClick={() => setShowDevDrawer((prev) => !prev)}
            className="flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800/85 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-slate-700"
          >
            <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Developer</span>
            {showDevDrawer ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          <div className="flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-950/85 px-3 py-1.5 text-xs text-slate-100">
            <UserCheck className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            <span className="max-w-[160px] truncate">{user.fullName || user.email}</span>
            <button
              type="button"
              onClick={onSignOut}
              className="ml-1 flex min-h-[28px] items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-100 hover:bg-rose-600 hover:text-white"
            >
              <LogOut className="h-3 w-3" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {showDevDrawer && (
        <section
          id="developer-drawer"
          aria-label="Developer tools and system metadata"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700 bg-slate-950/95 px-4 py-3 text-xs text-slate-200"
        >
          <div className="flex flex-wrap items-center gap-4">
            <span>
              <strong className="text-slate-300">Database Ref:</strong>{' '}
              <code className="font-mono text-sky-300">
                {state?.supabase?.projectRef || 'local-memory'}
              </code>
            </span>
            <span>
              <strong className="text-slate-300">Sync State:</strong>{' '}
              <code className="font-mono text-emerald-300">
                {state?.supabase?.synced ? 'supabase-synced' : 'memory-only'}
              </code>
            </span>
            <span>
              <strong className="text-slate-300">AI Engine:</strong>{' '}
              <code className="font-mono text-amber-300">
                {state?.geminiEnabled ? 'gemini-2.5-flash' : 'hybrid-fallback'}
              </code>
            </span>
          </div>
          <button
            type="button"
            onClick={onResetDemo}
            className="flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 transition hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Demo Dataset</span>
          </button>
        </section>
      )}
    </>
  );
}
