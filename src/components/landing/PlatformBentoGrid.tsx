import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, FileText, ShieldCheck } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Card } from '../ui/card';
import {
  EASE_OUT_EXPO,
  LiveStatusDot,
  RevealSection,
  SPRING_SNAPPY,
  StaggerContainer,
  StaggerItem,
} from '../ui/motion';

const FACILITY_DOMAINS = [
  { name: 'Wi-Fi & Network', sla: '12h SLA', status: 'Nominal', tone: 'emerald' },
  { name: 'Electrical & HVAC', sla: '4h Priority', status: 'Active', tone: 'blue' },
  { name: 'Plumbing & Water', sla: '4h Priority', status: 'Watch', tone: 'amber' },
  { name: 'Mess & Dining', sla: '12h SLA', status: 'Nominal', tone: 'emerald' },
  { name: 'Hostel Estates', sla: '24h SLA', status: 'Nominal', tone: 'emerald' },
  { name: 'Lab Equipment', sla: '24h SLA', status: 'Active', tone: 'blue' },
] as const;

const ROUTING_PIPELINE_NODES = [
  {
    step: '1. Capture',
    label: 'Photo + Room Chip',
    tone: 'text-blue-700 dark:text-sky-400',
  },
  {
    step: '2. Classify',
    label: 'Dept + Priority SLA',
    tone: 'text-emerald-700 dark:text-emerald-400',
  },
  {
    step: '3. Resolve',
    label: 'Verified Audit Trail',
    tone: 'text-amber-700 dark:text-amber-400',
  },
] as const;

const RING_RADIUS = 40;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const RING_TARGET_OFFSET = RING_CIRCUMFERENCE * (1 - 0.942);

/**
 * Asymmetric Bento Grid highlighting CampusMitra's SLA compliance, auto-dispatch
 * speed, Photo/Text intake toggle, routing pipeline, and 6-department coverage.
 */
export function PlatformBentoGrid() {
  const [bentoCaptureTab, setBentoCaptureTab] = useState<'photo' | 'text'>('photo');

  return (
    <section
      id="features"
      className="py-14 sm:py-20 lg:py-24 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
    >
      <RevealSection className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wide text-blue-700 dark:text-sky-400">
            Platform Architecture
          </p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white">
            Built like modern operations software.
          </h2>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm md:text-right">
          Real-time routing, SLA visibility, and duplicate prevention across every campus
          department.
        </p>
      </RevealSection>

      <StaggerContainer inView className="mt-10 grid grid-cols-1 md:grid-cols-12 gap-5">
        {/* Bento Widget 1: Live SLA Compliance Ring (4 cols) */}
        <StaggerItem className="md:col-span-6 lg:col-span-4">
          <motion.div
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.992 }}
            transition={SPRING_SNAPPY}
            className="h-full"
          >
            <Card className="h-full p-5 sm:p-6 flex flex-col justify-between hover:border-blue-600/30 dark:hover:border-sky-400/30">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Live SLA Compliance
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-slate-950 dark:text-white">
                    On-time fixes
                  </h3>
                </div>

                <div className="relative h-24 w-24 shrink-0 flex items-center justify-center">
                  <svg
                    viewBox="0 0 96 96"
                    className="h-full w-full -rotate-90"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="slaRingGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#1D4ED8" />
                        <stop offset="100%" stopColor="#10B981" />
                      </linearGradient>
                    </defs>
                    <circle
                      cx="48"
                      cy="48"
                      r={RING_RADIUS}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="8"
                      className="text-slate-200/80 dark:text-white/[0.08]"
                    />
                    <motion.circle
                      cx="48"
                      cy="48"
                      r={RING_RADIUS}
                      fill="none"
                      stroke="url(#slaRingGrad)"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={RING_CIRCUMFERENCE}
                      initial={{ strokeDashoffset: RING_CIRCUMFERENCE }}
                      whileInView={{ strokeDashoffset: RING_TARGET_OFFSET }}
                      viewport={{ once: true }}
                      transition={{ duration: 1.05, ease: EASE_OUT_EXPO }}
                    />
                  </svg>
                  <span className="absolute font-mono text-sm font-bold tabular-nums text-slate-950 dark:text-white">
                    94.2%
                  </span>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-slate-900/[0.06] dark:border-white/[0.07] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <span>4h Critical</span>
                <span>12h High</span>
                <span>24h Std</span>
              </div>
            </Card>
          </motion.div>
        </StaggerItem>

        {/* Bento Widget 2: Instant Auto-Dispatch Sparkline (4 cols) */}
        <StaggerItem className="md:col-span-6 lg:col-span-4">
          <motion.div
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.992 }}
            transition={SPRING_SNAPPY}
            className="h-full"
          >
            <Card className="h-full p-5 sm:p-6 flex flex-col justify-between hover:border-blue-600/30 dark:hover:border-sky-400/30">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Instant Auto-Dispatch
                  </p>
                  <p className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums text-blue-700 dark:text-sky-400">
                    18 sec
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Median time from report to department
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    38% fewer dupes
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    38% fewer duplicate tickets
                  </p>
                </div>
              </div>

              <div className="mt-4 h-16 w-full">
                <svg
                  viewBox="0 0 240 64"
                  className="h-full w-full overflow-visible"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M0 50 C 28 46, 44 34, 72 36 C 102 38, 120 20, 150 24 C 180 28, 204 10, 240 8 L 240 64 L 0 64 Z"
                    fill="url(#sparkFill)"
                  />
                  <motion.path
                    d="M0 50 C 28 46, 44 34, 72 36 C 102 38, 120 20, 150 24 C 180 28, 204 10, 240 8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    className="text-blue-700 dark:text-sky-400"
                    initial={{ pathLength: 0 }}
                    whileInView={{ pathLength: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 1.0, ease: EASE_OUT_EXPO }}
                  />
                </svg>
              </div>
            </Card>
          </motion.div>
        </StaggerItem>

        {/* Bento Widget 3: Photo & Text Capture Mini-Widget with Shared layoutId Pill (4 cols) */}
        <StaggerItem className="md:col-span-12 lg:col-span-4">
          <motion.div
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.992 }}
            transition={SPRING_SNAPPY}
            className="h-full"
          >
            <Card className="h-full p-5 sm:p-6 flex flex-col justify-between hover:border-blue-600/30 dark:hover:border-sky-400/30">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Student Intake
                  </p>
                  <h3 className="mt-0.5 text-lg font-bold text-slate-950 dark:text-white">
                    Photo or Text
                  </h3>
                </div>

                <div
                  role="tablist"
                  aria-label="Preview intake mode"
                  className="inline-flex rounded-lg bg-slate-100 dark:bg-white/[0.06] p-0.5"
                >
                  {(
                    [
                      { id: 'photo', label: 'Photo' },
                      { id: 'text', label: 'Text' },
                    ] as const
                  ).map((tab) => {
                    const active = bentoCaptureTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setBentoCaptureTab(tab.id)}
                        className={cn(
                          'relative rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer',
                          active
                            ? 'text-slate-900 dark:text-[#060913] dark:font-semibold'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                        )}
                      >
                        {active && (
                          <motion.span
                            layoutId="bento-intake-pill"
                            transition={SPRING_SNAPPY}
                            className="absolute inset-0 rounded-md bg-white dark:bg-sky-400 shadow-xs"
                            aria-hidden="true"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-slate-900/[0.06] dark:border-white/[0.08] bg-slate-50/80 dark:bg-white/[0.03] p-3.5 text-xs overflow-hidden">
                <AnimatePresence mode="wait" initial={false}>
                  {bentoCaptureTab === 'photo' ? (
                    <motion.div
                      key="intake-photo"
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 8 }}
                      transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                      className="flex items-center gap-3"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-700/10 dark:bg-sky-400/15 text-blue-700 dark:text-sky-400">
                        <Camera className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          Attach up to 3 photos
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          Camera or drag-and-drop evidence
                        </p>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="intake-text"
                      initial={{ opacity: 0, x: 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -8 }}
                      transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                      className="flex items-center gap-3"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600/10 dark:bg-emerald-400/15 text-emerald-700 dark:text-emerald-400">
                        <FileText className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          Instant keyword routing
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          Matches active room duplicates live
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </Card>
          </motion.div>
        </StaggerItem>

        {/* Bento Widget 4: Intelligent Auto-Routing Pipeline (7 cols) */}
        <StaggerItem className="md:col-span-12 lg:col-span-7" id="problem">
          <Card className="h-full p-6 sm:p-7 flex flex-col justify-between hover:border-blue-600/30 dark:hover:border-sky-400/30">
            <div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold text-blue-700 dark:text-sky-400">
                  Zero Manual Triage
                </p>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  100% Auto-Routed
                </span>
              </div>
              <h3 className="mt-2 text-xl font-bold text-slate-950 dark:text-white">
                From scattered complaints to an automated engineering loop.
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-xl">
                Replaces lost chat messages and paper logs with structured tickets, live duplicate
                absorption, and strict Student / Staff / Admin role separation.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {ROUTING_PIPELINE_NODES.map((node) => (
                <div
                  key={node.step}
                  className="rounded-xl border border-slate-900/[0.06] dark:border-white/[0.07] bg-slate-50/80 dark:bg-white/[0.03] px-4 py-3.5"
                >
                  <p className={cn('font-mono text-[11px] font-semibold', node.tone)}>
                    {node.step}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {node.label}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </StaggerItem>

        {/* Bento Widget 5: 6 Facility Domains & Department Status Matrix (5 cols) */}
        <StaggerItem className="md:col-span-12 lg:col-span-5">
          <Card className="h-full p-6 sm:p-7 flex flex-col justify-between hover:border-blue-600/30 dark:hover:border-sky-400/30">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  6 Unified Departments
                </p>
                <h3 className="mt-1 text-lg font-bold text-slate-950 dark:text-white">
                  Live SLA Coverage
                </h3>
              </div>
              <ShieldCheck
                className="h-5 w-5 text-blue-700 dark:text-sky-400 shrink-0"
                aria-hidden="true"
              />
            </div>

            <div className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.07]">
              {FACILITY_DOMAINS.map((domain) => (
                <div
                  key={domain.name}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 text-xs"
                >
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {domain.name}
                  </span>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {domain.sla}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-medium text-[11px] ring-1 ring-inset',
                        domain.tone === 'emerald'
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-400/12 dark:text-emerald-300 dark:ring-emerald-400/25'
                          : domain.tone === 'amber'
                          ? 'bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-400/12 dark:text-amber-300 dark:ring-amber-400/25'
                          : 'bg-blue-50 text-blue-800 ring-blue-700/15 dark:bg-sky-400/12 dark:text-sky-300 dark:ring-sky-400/25'
                      )}
                    >
                      <LiveStatusDot
                        tone={domain.tone}
                        pulse={domain.status === 'Active' || domain.status === 'Watch'}
                      />
                      {domain.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </StaggerItem>
      </StaggerContainer>
    </section>
  );
}
