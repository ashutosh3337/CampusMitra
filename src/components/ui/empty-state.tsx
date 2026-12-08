import * as React from 'react';
import { motion } from 'motion/react';
import { cn } from '../../lib/utils';
import { EASE_OUT_EXPO } from './motion';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
      className={cn(
        'flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60 px-6 py-14',
        className
      )}
    >
      <div
        className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 dark:bg-sky-400/12 text-blue-700 dark:text-sky-400 mb-4"
        aria-hidden="true"
      >
        {icon}
      </div>
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-6">{action}</div>}
    </motion.div>
  );
}
