'use client';

import React from 'react';
import { Terminal, Bot, Sparkles } from 'lucide-react';
import type { AgentLogEntry } from '@/types/findswarm';

interface AgentLogFeedProps {
  logs: AgentLogEntry[];
}

const LEVEL_STYLES: Record<string, string> = {
  info: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  success: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  warning: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  error: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
};

export default function AgentLogFeed({ logs }: AgentLogFeedProps) {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-800/80 bg-slate-900/75 backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-sky-400" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
            Live Swarm Telemetry
          </h2>
        </div>
        <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-400">
          {logs.length} events
        </span>
      </div>

      <div className="max-h-[720px] flex-1 space-y-2.5 overflow-y-auto p-3.5">
        {logs.map((log, index) => {
          const isNewest = index === 0;
          const timeStr = new Date(log.timestamp).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          });

          return (
            <div
              key={log.id}
              className={`rounded-xl border p-2.5 transition ${
                isNewest
                  ? 'border-sky-400/60 bg-sky-950/35 ring-1 ring-sky-400/30 shadow-md shadow-sky-950/30'
                  : 'border-slate-800/80 bg-slate-950/70 hover:border-slate-700'
              }`}
            >
              <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5">
                <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-slate-200">
                  <Bot className={`h-3 w-3 shrink-0 ${isNewest ? 'text-emerald-400' : 'text-sky-400'}`} />
                  <span className="truncate">{log.agent}</span>
                  {isNewest && (
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sky-300">
                      <Sparkles className="h-2.5 w-2.5" />
                      LATEST
                    </span>
                  )}
                </span>
                <span
                  className={`rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                    LEVEL_STYLES[log.level] || LEVEL_STYLES.info
                  }`}
                >
                  {log.stage}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-300">{log.message}</p>
              <p className="mt-1 font-mono text-[10px] text-slate-500">{timeStr}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
