import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ring-1 ring-inset transition-colors',
  {
    variants: {
      variant: {
        neutral:
          'bg-slate-100/90 text-slate-700 ring-slate-900/10 dark:bg-white/[0.07] dark:text-slate-300 dark:ring-white/[0.12]',
        primary:
          'bg-blue-50 text-blue-800 ring-blue-700/15 dark:bg-sky-400/12 dark:text-sky-300 dark:ring-sky-400/25',
        accent:
          'bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-400/14 dark:text-amber-300 dark:ring-amber-400/25',
        success:
          'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-400/12 dark:text-emerald-300 dark:ring-emerald-400/25',
        warning:
          'bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-400/15 dark:text-amber-300 dark:ring-amber-400/25',
        danger:
          'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-400/14 dark:text-rose-300 dark:ring-rose-400/25',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { badgeVariants };
