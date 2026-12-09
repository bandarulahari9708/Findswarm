'use client';

import React from 'react';
import { Eye, GitCompare, ShieldCheck, KeyRound, ArrowRight, AlertTriangle } from 'lucide-react';

interface AgentPipelineBarProps {
  activeStage: number; // 0 = idle, 1..4 = active/completed agent
  isProcessing: boolean;
  hasError?: boolean;
  failedStage?: number | null;
  errorLabel?: string | null;
}

const AGENTS = [
  {
    id: 1,
    name: 'Agent 1: Vision & Metadata',
    subtitle: 'Visual Attribute Indexing',
    icon: Eye,
    accent: 'text-sky-300 border-sky-400/50 bg-sky-950/50',
  },
  {
    id: 2,
    name: 'Agent 2: Semantic Matcher',
    subtitle: 'Cross-Modal + Proximity (>65%)',
    icon: GitCompare,
    accent: 'text-violet-300 border-violet-400/50 bg-violet-950/50',
  },
  {
    id: 3,
    name: 'Agent 3: Anti-Fraud Verifier',
    subtitle: '2-Clue Hidden Quiz Gate',
    icon: ShieldCheck,
    accent: 'text-amber-300 border-amber-400/50 bg-amber-950/50',
  },
  {
    id: 4,
    name: 'Agent 4: Recovery Coordinator',
    subtitle: '4-Digit PIN & Locker Dispatch',
    icon: KeyRound,
    accent: 'text-emerald-300 border-emerald-400/50 bg-emerald-950/50',
  },
];

export default function AgentPipelineBar({
  activeStage,
  isProcessing,
  hasError = false,
  failedStage = null,
  errorLabel = null,
}: AgentPipelineBarProps) {
  return (
    <section
      aria-labelledby="pipeline-heading"
      className={`rounded-2xl border p-4 backdrop-blur-md transition ${
        hasError
          ? 'border-rose-500/50 bg-rose-950/30'
          : 'border-slate-700/80 bg-slate-900/80'
      }`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <h2
          id="pipeline-heading"
          className="font-semibold uppercase tracking-wider text-slate-200"
        >
          Autonomous 4-Agent Swarm Pipeline
        </h2>

        {hasError ? (
          <span
            role="status"
            className="flex items-center gap-1.5 rounded-full border border-rose-400/50 bg-rose-950/80 px-2.5 py-0.5 font-mono text-xs font-semibold text-rose-200"
          >
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            DEGRADED — {errorLabel || 'AGENT CALL FAILED'}
          </span>
        ) : (
          <span
            role="status"
            className="flex items-center gap-1.5 font-mono text-xs text-slate-200"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isProcessing ? 'animate-ping bg-sky-400' : 'bg-emerald-400'
              }`}
              aria-hidden="true"
            />
            {isProcessing ? 'SWARM EXECUTING...' : 'SWARM READY'}
          </span>
        )}
      </div>

      <ol className="grid grid-cols-1 gap-2.5 md:grid-cols-4">
        {AGENTS.map((agent, idx) => {
          const Icon = agent.icon;
          const isFailed = hasError && failedStage === agent.id;
          const isDoneOrActive = !isFailed && activeStage >= agent.id;
          const isCurrent = isProcessing && activeStage === agent.id;

          return (
            <li key={agent.id} className="flex items-center gap-2">
              <div
                className={`flex flex-1 items-center gap-2.5 rounded-xl border px-3 py-2.5 transition-all duration-300 ${
                  isFailed
                    ? 'border-rose-400/70 bg-rose-950/70 text-rose-100 ring-1 ring-rose-400/50'
                    : isDoneOrActive
                      ? `${agent.accent} shadow-sm`
                      : 'border-slate-700/80 bg-slate-950/75 text-slate-300'
                } ${isCurrent ? 'ring-1 ring-sky-400/70' : ''}`}
              >
                <div className="rounded-lg bg-slate-950/80 p-1.5">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">{agent.name}</p>
                  <p className="truncate text-xs text-slate-300">
                    {isFailed ? 'Step failed — see alert' : agent.subtitle}
                  </p>
                </div>
              </div>
              {idx < AGENTS.length - 1 && (
                <ArrowRight
                  className="hidden h-4 w-4 shrink-0 text-slate-400 md:block"
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
