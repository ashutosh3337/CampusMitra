import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GitBranch, MapPin, Sparkles, ThumbsUp, Wrench } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { EASE_OUT_EXPO, LiveStatusDot, SPRING_SNAPPY } from '../ui/motion';
import { LiveSlaCountdownLeaf } from './LiveSlaCountdownLeaf';

export interface HeroScenario {
  id: string;
  chip: string;
  ticketId: string;
  title: string;
  location: string;
  category: string;
  department: string;
  technician: string;
  priority: 'High' | 'Critical' | 'Medium';
  confidence: number;
  slaTotalHours: number;
  initialRemainingSeconds: number;
  elapsedPercent: number;
  baseUpvotes: number;
  captureType: 'Photo + Location' | 'Text + Location';
}

const HERO_SCENARIOS: readonly HeroScenario[] = [
  {
    id: 'wifi',
    chip: 'Wi-Fi · Lab 204',
    ticketId: 'CM-1048',
    title: '5GHz access point dropping packets in Innovation Lab',
    location: 'Block B · 2nd Floor · Lab 204',
    category: 'Wi-Fi & Network',
    department: 'IT & Network Operations',
    technician: 'Arjun Menon (Network Lead)',
    priority: 'High',
    confidence: 96,
    slaTotalHours: 12,
    initialRemainingSeconds: 9 * 3600 + 42 * 60 + 18,
    elapsedPercent: 22,
    baseUpvotes: 14,
    captureType: 'Text + Location',
  },
  {
    id: 'electrical',
    chip: 'Electrical · LH-105',
    ticketId: 'CM-1046',
    title: 'Tripped MCB & flickering overhead LED bank',
    location: 'Block A · 1st Floor · Lecture Hall 105',
    category: 'Electrical & HVAC',
    department: 'Electrical Engineering Unit',
    technician: 'Rohan Kulkarni (Sr. Electrician)',
    priority: 'Critical',
    confidence: 98,
    slaTotalHours: 4,
    initialRemainingSeconds: 2 * 3600 + 54 * 60 + 41,
    elapsedPercent: 31,
    baseUpvotes: 9,
    captureType: 'Photo + Location',
  },
  {
    id: 'plumbing',
    chip: 'Plumbing · Hostel H1',
    ticketId: 'CM-1047',
    title: 'Water pipe valve leaking behind 2nd-floor washroom',
    location: 'Aryabhatta Hostel · East Wing',
    category: 'Plumbing & Water',
    department: 'Civil & Plumbing Services',
    technician: 'Deepak Nair (Facilities Tech)',
    priority: 'Critical',
    confidence: 94,
    slaTotalHours: 4,
    initialRemainingSeconds: 1 * 3600 + 18 * 60 + 5,
    elapsedPercent: 68,
    baseUpvotes: 11,
    captureType: 'Photo + Location',
  },
];

/**
 * Interactive glassmorphic ticket preview card rendered in the landing hero.
 * Delegates the 1-second SLA timer to {@link LiveSlaCountdownLeaf} so scenario
 * controls and upvote interactions never trigger unnecessary full-card ticks.
 */
export function HeroTicketPreview() {
  const [activeScenarioId, setActiveScenarioId] = useState<string>(HERO_SCENARIOS[0].id);
  const [upvotedIds, setUpvotedIds] = useState<Record<string, boolean>>({});

  const activeScenario =
    HERO_SCENARIOS.find((s) => s.id === activeScenarioId) ?? HERO_SCENARIOS[0];
  const isUpvoted = Boolean(upvotedIds[activeScenario.id]);
  const liveUpvotes = activeScenario.baseUpvotes + (isUpvoted ? 1 : 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, delay: 0.08, ease: EASE_OUT_EXPO }}
      className="lg:col-span-6 relative"
    >
      {/* Ambient Radial Cobalt Aura behind card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-[36px] bg-gradient-to-tr from-blue-600/20 via-sky-400/15 to-emerald-400/15 blur-3xl dark:from-sky-500/20 dark:via-blue-600/15 dark:to-emerald-400/15"
      />

      <div className="relative rounded-2xl border border-slate-900/[0.1] dark:border-white/[0.12] bg-white/80 dark:bg-[#0B1224]/82 backdrop-blur-2xl p-5 sm:p-6 shadow-[0_24px_60px_-18px_rgba(15,23,42,0.18)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_28px_70px_-18px_rgba(0,0,0,0.65)]">
        {/* Interactive Scenario Selector Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-900/[0.07] dark:border-white/[0.08]">
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700 dark:text-sky-400">
            <LiveStatusDot tone="emerald" />
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Live Auto-Routing Preview
          </span>

          <div
            role="tablist"
            aria-label="Preview live campus ticket scenarios"
            className="inline-flex flex-wrap items-center gap-1 max-w-full rounded-xl bg-slate-100/90 dark:bg-white/[0.05] p-1"
          >
            {HERO_SCENARIOS.map((scenario) => {
              const active = scenario.id === activeScenario.id;
              return (
                <button
                  key={scenario.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveScenarioId(scenario.id)}
                  className={cn(
                    'relative rounded-lg px-2 sm:px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer',
                    active
                      ? 'text-white dark:text-[#060913] dark:font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="hero-scenario-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-lg bg-blue-700 dark:bg-sky-400 shadow-xs"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{scenario.chip}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Animated Scenario Ticket Body */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeScenario.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
            className="mt-5 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-semibold text-blue-700 dark:text-sky-400 tabular-nums">
                    {activeScenario.ticketId}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeScenario.captureType}</span>
                </div>
                <h2 className="mt-1.5 text-base sm:text-lg font-bold tracking-tight text-slate-950 dark:text-white leading-snug">
                  {activeScenario.title}
                </h2>
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {activeScenario.location}
                </p>
              </div>

              <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-600/20 dark:border-emerald-400/25 bg-emerald-50/90 dark:bg-emerald-400/10 px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-300 shrink-0">
                {activeScenario.confidence}% match
              </span>
            </div>

            {/* Real-Time Auto-Routing Pipeline Readout */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-900/[0.06] dark:border-white/[0.07] bg-slate-50/85 dark:bg-white/[0.03] p-4">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <GitBranch className="h-3 w-3 text-blue-700 dark:text-sky-400" aria-hidden="true" />
                  Routed Department
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {activeScenario.department}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Wrench className="h-3 w-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  Assigned Lead
                </p>
                <p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-200">
                  {activeScenario.technician}
                </p>
              </div>
            </div>

            {/* Isolated Memoized Live SLA Countdown Leaf */}
            <LiveSlaCountdownLeaf
              scenarioId={activeScenario.id}
              priority={activeScenario.priority}
              slaTotalHours={activeScenario.slaTotalHours}
              initialRemainingSeconds={activeScenario.initialRemainingSeconds}
              elapsedPercent={activeScenario.elapsedPercent}
            />

            {/* Interactive Duplicate Upvote Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-900/[0.06] dark:border-white/[0.07]">
              <span className="text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
                Duplicate protection ·{' '}
                <strong className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                  {liveUpvotes}
                </strong>{' '}
                similar reports merged
              </span>
              <Button
                variant={isUpvoted ? 'primary' : 'outline'}
                size="sm"
                onClick={() =>
                  setUpvotedIds((prev) => ({
                    ...prev,
                    [activeScenario.id]: !prev[activeScenario.id],
                  }))
                }
                aria-pressed={isUpvoted}
              >
                <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                {isUpvoted ? 'Upvoted' : 'Upvote Issue'}
              </Button>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
