import React, { memo } from 'react';
import { motion } from 'motion/react';
import { Card } from '../ui/card';
import { SPRING_SNAPPY, StaggerContainer, StaggerItem } from '../ui/motion';

export interface DashboardKpiItem {
  label: string;
  value: string;
  subtext: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}

export interface DashboardKpiGridProps {
  kpis: readonly DashboardKpiItem[];
}

/**
 * Role-tailored 4-column KPI summary grid displayed at the top of the workspace dashboard.
 */
export const DashboardKpiGrid = memo(function DashboardKpiGrid({
  kpis,
}: DashboardKpiGridProps) {
  return (
    <StaggerContainer
      aria-label="Key metrics"
      className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5"
    >
      {kpis.map((kpi) => {
        const Icon = kpi.icon;
        return (
          <StaggerItem key={kpi.label}>
            <motion.div
              whileHover={{ y: -2.5 }}
              whileTap={{ scale: 0.995 }}
              transition={SPRING_SNAPPY}
            >
              <Card className="p-4 sm:p-5 hover:border-blue-700/25 dark:hover:border-sky-400/30">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                    {kpi.label}
                  </p>
                  <Icon className={`h-4 w-4 shrink-0 ${kpi.accent}`} aria-hidden="true" />
                </div>
                <p className="mt-2.5 text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-slate-100">
                  {kpi.value}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                  {kpi.subtext}
                </p>
              </Card>
            </motion.div>
          </StaggerItem>
        );
      })}
    </StaggerContainer>
  );
});
