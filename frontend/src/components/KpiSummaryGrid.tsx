'use client';

import React from 'react';
import { Layers, Radar, ShieldCheck, PackageCheck } from 'lucide-react';
import type { DashboardMetrics } from '@/lib/metricsSelector';

interface KpiSummaryGridProps {
  metrics: DashboardMetrics;
}

/**
 * Renders the 4 unified dashboard KPI cards derived from selectDashboardMetrics.
 */
export default function KpiSummaryGrid({ metrics }: KpiSummaryGridProps) {
  const cards = [
    {
      label: 'Campus Items Indexed',
      value: metrics.totalItems,
      detail: `${metrics.foundCount} Found • ${metrics.lostCount} Lost`,
      icon: Layers,
      iconColor: 'text-sky-400',
    },
    {
      label: 'Swarm Matches (>65%)',
      value: metrics.highConfidenceCount,
      detail: `${metrics.actionRequiredMatches.length} awaiting action`,
      icon: Radar,
      iconColor: 'text-violet-400',
    },
    {
      label: 'Anti-Fraud Challenges',
      value: metrics.challengesCount,
      detail: '2-clue semantic ownership checks',
      icon: ShieldCheck,
      iconColor: 'text-amber-400',
    },
    {
      label: 'Verified / Recovered Cases',
      value: metrics.verifiedOrRecoveredCasesCount,
      detail: `${metrics.recoveredMatches.length} completed • ${metrics.verifiedPendingHandoverMatches.length} ready for pickup`,
      icon: PackageCheck,
      iconColor: 'text-emerald-400',
    },
  ];

  return (
    <section aria-labelledby="kpi-summary-heading" className="mb-4">
      <h2 id="kpi-summary-heading" className="sr-only">
        Campus Lost and Found Summary Metrics
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-700/80 bg-slate-900/80 p-4"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                <span>{card.label}</span>
                <Icon className={`h-4 w-4 ${card.iconColor}`} aria-hidden="true" />
              </div>
              <p className="mt-1 text-2xl font-bold text-white">{card.value}</p>
              <p className="mt-0.5 text-xs text-slate-300">{card.detail}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
