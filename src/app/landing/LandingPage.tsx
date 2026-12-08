import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { Link, useRouter } from '../../hooks/useRouter';
import { useAuth } from '../../hooks/useAuth';
import { canReportIssue } from '../../lib/rbac';
import { LandingNavbar } from '../../components/layout/LandingNavbar';
import { BrandLogo } from '../../components/layout/BrandLogo';
import { HeroTicketPreview } from '../../components/landing/HeroTicketPreview';
import { PlatformBentoGrid } from '../../components/landing/PlatformBentoGrid';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import {
  EASE_OUT_EXPO,
  RevealSection,
  SPRING_SNAPPY,
  StaggerContainer,
  StaggerItem,
} from '../../components/ui/motion';

const WORKFLOW_STEPS = [
  {
    index: '01',
    title: 'Snap or Describe',
    description: 'Attach a photo or short note and tap your building & room chip.',
  },
  {
    index: '02',
    title: 'Auto-Route & Dedupe',
    description: 'Classifies the domain, merges nearby duplicates, and starts the SLA.',
  },
  {
    index: '03',
    title: 'Track to Resolution',
    description: 'Live countdown bars for students, queues for staff, SLA analytics for admins.',
  },
] as const;

export function LandingPage() {
  const { navigate } = useRouter();
  const { user, switchRole } = useAuth();
  const studentCanReport = canReportIssue(user.role);

  const openPortalAsRole = (role: 'student' | 'staff' | 'admin', targetPath = '/dashboard') => {
    switchRole(role);
    navigate(targetPath);
  };

  return (
    <div className="min-h-screen flex flex-col text-slate-900 dark:text-slate-100">
      <LandingNavbar />

      <main id="main-content" className="flex-1">
        {/* Flagship Hero Section — Dot-Grid + Radial Cobalt Glow + Interactive Live Ticket Card */}
        <section className="hero-dot-glow relative border-b border-slate-900/[0.07] dark:border-white/[0.07] overflow-hidden">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 pb-14 sm:pt-14 sm:pb-20 lg:pt-24 lg:pb-28">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-10 items-center">
              {/* Left Copy Column — Tight, Punchy, Single Primary & Secondary CTA */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
                className="lg:col-span-6"
              >
                <p className="text-xs font-semibold tracking-wide text-blue-700 dark:text-sky-400">
                  Smart Campus Operations · Smarter Ecosystems
                </p>

                <h1 className="mt-3.5 text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-[-0.03em] leading-[1.06] text-balance text-slate-950 dark:text-white">
                  Campus facility issues, routed and fixed on SLA.
                </h1>

                <p className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-lg">
                  Report faults by photo or text—CampusMitra auto-routes to the right team, merges
                  duplicates, and tracks every SLA live.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={() => navigate('/dashboard')}
                  >
                    Open Live Portal
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <div
                    role="group"
                    aria-label="Instant role access"
                    className="inline-flex items-center rounded-xl border border-slate-900/[0.1] dark:border-white/[0.12] bg-white/90 dark:bg-white/[0.04] p-1 shadow-xs"
                  >
                    <span className="px-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                      Try as:
                    </span>
                    {(
                      [
                        { role: 'student', label: 'Student' },
                        { role: 'staff', label: 'Staff' },
                        { role: 'admin', label: 'Admin' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.role}
                        type="button"
                        onClick={() => openPortalAsRole(item.role)}
                        className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-sky-400/15 dark:hover:text-sky-300 transition-colors cursor-pointer"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <span>Photo or text reports</span>
                  <span aria-hidden="true">·</span>
                  <span>Instant auto-routing</span>
                  <span aria-hidden="true">·</span>
                  <span>Role-scoped portals</span>
                </div>
              </motion.div>

              <HeroTicketPreview />
            </div>
          </div>
        </section>

        <PlatformBentoGrid />

        {/* Concise 3-Step Workflow Strip */}
        <section
          id="how-it-works"
          className="border-y border-slate-900/[0.07] dark:border-white/[0.07] py-14 sm:py-16 lg:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-9">
              <div>
                <p className="text-xs font-semibold text-blue-700 dark:text-sky-400">
                  How It Works
                </p>
                <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                  Three steps from fault to fix.
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <CheckCircle2
                  className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                Enforced SLA accountability across every ticket
              </span>
            </div>

            <StaggerContainer inView className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
              {WORKFLOW_STEPS.map((step) => (
                <StaggerItem key={step.index}>
                  <motion.div
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.992 }}
                    transition={SPRING_SNAPPY}
                    className="h-full"
                  >
                    <Card className="h-full p-5 sm:p-6 hover:border-blue-600/30 dark:hover:border-sky-400/30">
                      <span className="font-mono text-xs font-semibold text-blue-700 dark:text-sky-400 tabular-nums">
                        {step.index}.
                      </span>
                      <h3 className="mt-2 text-base font-bold text-slate-950 dark:text-white">
                        {step.title}
                      </h3>
                      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {step.description}
                      </p>
                    </Card>
                  </motion.div>
                </StaggerItem>
              ))}
            </StaggerContainer>
          </div>
        </section>

        {/* Sleek Flagship Conversion Band */}
        <section className="py-14 sm:py-20 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealSection>
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0A1734] via-[#0F2452] to-[#082235] dark:from-[#0E1C38] dark:via-[#0C1428] dark:to-[#081A24] border border-blue-900/40 dark:border-white/[0.1] px-6 py-11 sm:px-12 sm:py-14 text-white shadow-[0_24px_60px_-20px_rgba(15,23,42,0.4)]">
              <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="max-w-xl">
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                    Launch the live CampusMitra workspace.
                  </h2>
                  <p className="mt-2 text-sm sm:text-base text-slate-300">
                    Test step-by-step photo reporting, live auto-routing, and role-based queues.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <Button
                    size="lg"
                    onClick={() => navigate(studentCanReport ? '/report' : '/dashboard')}
                    className="bg-sky-400 text-[#060913] hover:bg-sky-300 font-semibold shadow-[0_10px_25px_-6px_rgba(56,189,248,0.45)]"
                  >
                    {studentCanReport ? 'Start Reporting' : 'Open Portal'}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    size="lg"
                    variant="ghost"
                    onClick={() => openPortalAsRole('admin', '/analytics')}
                    className="text-white border border-white/20 hover:bg-white/10 hover:text-white"
                  >
                    View SLA Analytics
                  </Button>
                </div>
              </div>
            </div>
          </RevealSection>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-900/[0.07] dark:border-white/[0.07] py-9">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <BrandLogo />
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              CampusMitra · Smart Campus Facility Management
            </p>
          </div>
          <nav
            aria-label="Footer links"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600 dark:text-slate-400"
          >
            <Link href="/dashboard" className="hover:text-blue-700 dark:hover:text-sky-400">
              Dashboard
            </Link>
            {studentCanReport && (
              <Link href="/report" className="hover:text-blue-700 dark:hover:text-sky-400">
                Report Issue
              </Link>
            )}
            <button
              type="button"
              onClick={() => openPortalAsRole('staff', '/department-tickets')}
              className="hover:text-blue-700 dark:hover:text-sky-400 cursor-pointer"
            >
              Staff Queue
            </button>
            <button
              type="button"
              onClick={() => openPortalAsRole('admin', '/admin')}
              className="hover:text-blue-700 dark:hover:text-sky-400 cursor-pointer"
            >
              Admin Portal
            </button>
          </nav>
        </div>
      </footer>
    </div>
  );
}
