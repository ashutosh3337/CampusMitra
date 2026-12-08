import { memo } from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { cn } from '../../lib/utils';
import { SPRING_SNAPPY } from '../ui/motion';
import { REPORT_STEPS, type ReportStepId } from './report-constants';

export interface ReportStepIndicatorProps {
  currentStep: ReportStepId;
  onSelectStep: (step: ReportStepId) => void;
}

/**
 * Interactive 3-step progress bar for the Student facility issue intake flow.
 */
export const ReportStepIndicator = memo(function ReportStepIndicator({
  currentStep,
  onSelectStep,
}: ReportStepIndicatorProps) {
  return (
    <div className="border-b border-slate-900/[0.07] dark:border-white/[0.07] bg-slate-50/70 dark:bg-white/[0.02] px-5 sm:px-6 py-4">
      <nav aria-label="Issue report steps" className="grid grid-cols-3 gap-2">
        {REPORT_STEPS.map((s) => {
          const isCurrent = currentStep === s.id;
          const isCompleted = currentStep > s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelectStep(s.id)}
              aria-current={isCurrent ? 'step' : undefined}
              className={cn(
                'relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70',
                isCurrent
                  ? 'text-blue-700 dark:text-sky-300'
                  : isCompleted
                  ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-white/[0.04]'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/40 dark:hover:bg-white/[0.03]'
              )}
            >
              {isCurrent && (
                <motion.span
                  layoutId="report-step-pill"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-xl bg-white dark:bg-white/[0.07] border border-slate-900/[0.08] dark:border-white/[0.1] shadow-xs"
                  aria-hidden="true"
                />
              )}
              <span
                className={cn(
                  'relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-mono text-[11px] font-bold transition-colors',
                  isCompleted
                    ? 'bg-emerald-600 text-white dark:bg-emerald-400 dark:text-[#060913]'
                    : isCurrent
                    ? 'bg-blue-700 text-white dark:bg-sky-400 dark:text-[#060913]'
                    : 'bg-slate-200/80 dark:bg-white/[0.08] text-slate-600 dark:text-slate-400'
                )}
              >
                {isCompleted ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : s.id}
              </span>
              <div className="relative z-10 min-w-0">
                <span className="hidden sm:block text-xs font-semibold truncate">{s.label}</span>
                <span className="sm:hidden text-xs font-semibold truncate">{s.shortLabel}</span>
              </div>
            </button>
          );
        })}
      </nav>
    </div>
  );
});
