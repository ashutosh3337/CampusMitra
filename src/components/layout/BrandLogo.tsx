import { cn } from '../../lib/utils';

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export function BrandLogo({ compact = false, className }: BrandLogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 whitespace-nowrap shrink-0', className)}>
      <span
        className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-blue-700 to-emerald-600 dark:from-sky-400 dark:to-emerald-400 text-white dark:text-[#070B14] shadow-sm shadow-blue-900/20 shrink-0"
        aria-hidden="true"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 12h4l2.5-6 4 12 2.5-6H21" />
        </svg>
      </span>
      {!compact && (
        <span className="font-[family-name:var(--font-display)] text-[17px] font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Campus<span className="text-blue-700 dark:text-sky-400">Mitra</span>
        </span>
      )}
    </span>
  );
}
