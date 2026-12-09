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
    accent: 'text-sky-400 border-sky-500/40 bg-sky-500/10',
  },
  {
    id: 2,
    name: 'Agent 2: Semantic Matcher',
    subtitle: 'Cross-Modal + Proximity (>65%)',
    icon: GitCompare,
    accent: 'text-violet-400 border-violet-500/40 bg-violet-500/10',
  },
  {
    id: 3,
    name: 'Agent 3: Anti-Fraud Verifier',
    subtitle: '2-Clue Hidden Quiz Gate',
    icon: ShieldCheck,
    accent: 'text-amber-400 border-amber-500/40 bg-amber-500/10',
  },
  {
    id: 4,
    name: 'Agent 4: Recovery Coordinator',
    subtitle: '4-Digit PIN & Locker Dispatch',
    icon: KeyRound,
    accent: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10',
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
    <div
      className={`rounded-2xl border p-3.5 backdrop-blur-md transition ${
        hasError
          ? 'border-rose-500/40 bg-rose-950/20'
          : 'border-slate-800/80 bg-slate-900/70'
      }`}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold uppercase tracking-wider text-slate-400">
          Autonomous 4-Agent Swarm Pipeline
        </span>

        {hasError ? (
          <span className="flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-rose-300">
            <AlertTriangle className="h-3 w-3" />
            DEGRADED — {errorLabel || 'AGENT CALL FAILED'}
          </span>
        ) : (
          <span className="flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
            <span
              className={`h-2 w-2 rounded-full ${
                isProcessing ? 'animate-ping bg-sky-400' : 'bg-emerald-400'
              }`}
            />
            {isProcessing ? 'SWARM EXECUTING...' : 'SWARM READY'}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        {AGENTS.map((agent, idx) => {
          const Icon = agent.icon;
          const isFailed = hasError && failedStage === agent.id;
          const isDoneOrActive = !isFailed && activeStage >= agent.id;
          const isCurrent = isProcessing && activeStage === agent.id;

          return (
            <div key={agent.id} className="flex items-center gap-2">
              <div
                className={`flex flex-1 items-center gap-2.5 rounded-xl border px-3 py-2 transition-all duration-300 ${
                  isFailed
                    ? 'border-rose-500/60 bg-rose-500/15 text-rose-200 ring-1 ring-rose-500/40'
                    : isDoneOrActive
                      ? `${agent.accent} shadow-sm`
                      : 'border-slate-800 bg-slate-950/60 text-slate-500'
                } ${isCurrent ? 'ring-1 ring-sky-400/60' : ''}`}
              >
                <div className="rounded-lg bg-slate-950/60 p-1.5">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-100">{agent.name}</p>
                  <p className="truncate text-[11px] text-slate-400">
                    {isFailed ? 'Step failed — see alert' : agent.subtitle}
                  </p>
                </div>
              </div>
              {idx < AGENTS.length - 1 && (
                <ArrowRight className="hidden h-4 w-4 shrink-0 text-slate-600 md:block" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
