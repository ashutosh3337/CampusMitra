import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-xl text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 dark:focus-visible:ring-sky-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#060913] disabled:pointer-events-none disabled:opacity-50 cursor-pointer hover:-translate-y-[0.5px] active:translate-y-0 active:scale-[0.97]',
  {
    variants: {
      variant: {
        primary:
          'bg-blue-700 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_1px_2px_rgba(29,78,216,0.22),0_8px_20px_-6px_rgba(29,78,216,0.45)] hover:bg-blue-800 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_2px_4px_rgba(29,78,216,0.25),0_12px_24px_-6px_rgba(29,78,216,0.52)] dark:bg-sky-400 dark:text-[#060913] dark:font-semibold dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_1px_2px_rgba(56,189,248,0.25),0_8px_22px_-6px_rgba(56,189,248,0.4)] dark:hover:bg-sky-300',
        accent:
          'bg-emerald-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_1px_2px_rgba(5,150,105,0.22),0_8px_20px_-6px_rgba(5,150,105,0.4)] hover:bg-emerald-700 dark:bg-emerald-400 dark:text-[#060913] dark:font-semibold dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_20px_-6px_rgba(52,211,153,0.38)] dark:hover:bg-emerald-300',
        secondary:
          'bg-slate-100/90 text-slate-900 hover:bg-slate-200/90 dark:bg-white/[0.06] dark:text-slate-100 dark:hover:bg-white/[0.11]',
        outline:
          'border border-slate-900/[0.11] dark:border-white/[0.11] bg-white/95 dark:bg-white/[0.03] text-slate-700 dark:text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] hover:bg-slate-50 dark:hover:bg-white/[0.07] hover:border-slate-300 dark:hover:border-white/[0.18]',
        ghost:
          'text-slate-600 dark:text-slate-400 hover:bg-slate-100/90 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-slate-100',
        destructive:
          'bg-rose-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_8px_20px_-6px_rgba(225,29,72,0.4)] hover:bg-rose-700 dark:bg-rose-500 dark:hover:bg-rose-400',
      },
      size: {
        sm: 'h-9 px-3.5 text-xs',
        md: 'h-10 px-4 py-2',
        lg: 'h-11 px-6 text-sm',
        icon: 'h-10 w-10 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { buttonVariants };
