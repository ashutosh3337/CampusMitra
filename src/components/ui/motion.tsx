import React from 'react';
import { motion, useReducedMotion, type HTMLMotionProps } from 'motion/react';
import { cn } from '../../lib/utils';

export const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 440,
  damping: 32,
  mass: 0.85,
};

export const SPRING_GENTLE = {
  type: 'spring' as const,
  stiffness: 300,
  damping: 28,
};

export const SPRING_DRAWER = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 34,
  mass: 0.9,
};

export const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.02,
    },
  },
};

export const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.36,
      ease: EASE_OUT_EXPO,
    },
  },
};

interface StaggerContainerProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  inView?: boolean;
}

export function StaggerContainer({
  children,
  className,
  inView = false,
  ...props
}: StaggerContainerProps) {
  if (inView) {
    return (
      <motion.div
        variants={containerVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.15 }}
        className={className}
        {...props}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
  ...props
}: HTMLMotionProps<'div'> & { children: React.ReactNode }) {
  return (
    <motion.div variants={itemVariants} className={className} {...props}>
      {children}
    </motion.div>
  );
}

interface RevealSectionProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  delay?: number;
}

export function RevealSection({
  children,
  className,
  delay = 0,
  ...props
}: RevealSectionProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.44, delay, ease: EASE_OUT_EXPO }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

/**
 * Low-key ambient status indicator for genuinely live/active operational telemetry.
 * Honors prefers-reduced-motion automatically.
 */
export function LiveStatusDot({
  tone = 'emerald',
  pulse = true,
  className,
}: {
  tone?: 'emerald' | 'blue' | 'amber' | 'rose';
  pulse?: boolean;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();

  const coreTone =
    tone === 'blue'
      ? 'bg-blue-600 dark:bg-sky-400'
      : tone === 'amber'
      ? 'bg-amber-500 dark:bg-amber-400'
      : tone === 'rose'
      ? 'bg-rose-600 dark:bg-rose-400'
      : 'bg-emerald-500 dark:bg-emerald-400';

  const glowTone =
    tone === 'blue'
      ? 'bg-blue-500/45 dark:bg-sky-400/50'
      : tone === 'amber'
      ? 'bg-amber-500/45 dark:bg-amber-400/50'
      : tone === 'rose'
      ? 'bg-rose-500/50 dark:bg-rose-400/55'
      : 'bg-emerald-500/45 dark:bg-emerald-400/50';

  return (
    <span
      className={cn('relative inline-flex h-2 w-2 shrink-0 items-center justify-center', className)}
      aria-hidden="true"
    >
      {pulse && !prefersReducedMotion && (
        <span className={cn('absolute inset-0 rounded-full animate-live-pulse', glowTone)} />
      )}
      <span className={cn('relative h-1.5 w-1.5 rounded-full', coreTone)} />
    </span>
  );
}

export function AnimatedProgressBar({
  percent,
  className,
  barClassName,
}: {
  percent: number;
  className?: string;
  barClassName?: string;
}) {
  const clamped = Math.max(4, Math.min(100, percent));
  return (
    <div
      className={cn(
        'h-2 w-full rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden',
        className
      )}
    >
      <motion.div
        initial={{ scaleX: 0 }}
        animate={{ scaleX: clamped / 100 }}
        transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
        style={{ width: '100%', transformOrigin: 'left center' }}
        className={cn(
          'h-full rounded-full bg-gradient-to-r from-blue-700 to-emerald-600 dark:from-sky-400 dark:to-emerald-400',
          barClassName
        )}
      />
    </div>
  );
}
