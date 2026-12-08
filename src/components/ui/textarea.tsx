import * as React from 'react';
import { cn } from '../../lib/utils';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, hasError, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        aria-invalid={hasError ? 'true' : undefined}
        className={cn(
          'flex min-h-[108px] w-full rounded-xl border bg-white dark:bg-[#091020] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 dark:focus-visible:ring-sky-400 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-[#070B14] disabled:cursor-not-allowed disabled:opacity-50 resize-y',
          hasError
            ? 'border-rose-500 dark:border-rose-400 focus-visible:ring-rose-500'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700',
          className
        )}
        {...props}
      />
    );
  }
);
Textarea.displayName = 'Textarea';
