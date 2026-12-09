'use client';

import React from 'react';
import { Terminal, Bot, Sparkles } from 'lucide-react';
import type { AgentLogEntry } from '@/types/findswarm';

interface AgentLogFeedProps {
  logs: AgentLogEntry[];
}

const LEVEL_STYLES: Record<string, string> = {
  info: 'border-sky-400/40 bg-sky-950/70 text-sky-200',
  success: 'border-emerald-400/40 bg-emerald-950/70 text-emerald-200',
  warning: 'border-amber-400/40 bg-amber-950/70 text-amber-200',
  error: 'border-rose-400/40 bg-rose-950/70 text-rose-200',
};

export default function AgentLogFeed({ logs }: AgentLogFeedProps) {
  return (
    <aside
      aria-labelledby="telemetry-heading"
      className="flex h-full flex-col rounded-2xl border border-slate-700/80 bg-slate-900/85 backdrop-blur-md"
    >
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-sky-400" aria-hidden="true" />
          <h2
            id="telemetry-heading"
            className="text-xs font-bold uppercase tracking-wider text-slate-100"
          >
            Live Swarm Telemetry
          </h2>
        </div>
        <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-mono text-xs text-slate-200">
          {logs.length} events
        </span>
      </div>

      <ol
        aria-live="polite"
        className="max-h-[720px] flex-1 space-y-2.5 overflow-y-auto p-3.5"
      >
        {logs.map((log, index) => {
          const isNewest = index === 0;
          const timeStr = new Date(log.timestamp).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          });

          return (
            <li
              key={log.id}
              className={`rounded-xl border p-3 transition ${
                isNewest
                  ? 'border-sky-400/70 bg-sky-950/45 ring-1 ring-sky-400/40 shadow-md shadow-sky-950/30'
                  : 'border-slate-800 bg-slate-950/80 hover:border-slate-600'
              }`}
            >
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-white">
                  <Bot
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isNewest ? 'text-emerald-400' : 'text-sky-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{log.agent}</span>
                  {isNewest && (
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-sky-500/25 px-1.5 py-0.5 font-mono text-xs font-bold text-sky-200">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      LATEST
                    </span>
                  )}
                </span>
                <span
                  className={`rounded-md border px-2 py-0.5 font-mono text-xs font-bold ${
                    LEVEL_STYLES[log.level] || LEVEL_STYLES.info
                  }`}
                >
                  {log.stage}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-slate-200">{log.message}</p>
              <time
                dateTime={log.timestamp}
                className="mt-1.5 block font-mono text-xs text-slate-400"
              >
                {timeStr}
              </time>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
