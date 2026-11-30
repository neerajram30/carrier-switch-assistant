'use client';

import React from 'react';

export function DashboardAnalyticsChartsSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-5 w-full">
      <div
        className="animate-pulse"
        style={{
          height: 310,
          background: 'var(--color-carbon-surface, #151621)',
          border: '1px solid var(--color-gunmetal, #1f2433)',
          borderRadius: 8,
        }}
      />
      <div
        className="animate-pulse"
        style={{
          height: 310,
          background: 'var(--color-carbon-surface, #151621)',
          border: '1px solid var(--color-gunmetal, #1f2433)',
          borderRadius: 8,
        }}
      />
    </div>
  );
}
