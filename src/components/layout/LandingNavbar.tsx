import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X } from 'lucide-react';
import { Link, useRouter } from '../../hooks/useRouter';
import { BrandLogo } from './BrandLogo';
import { ThemeToggle } from './ThemeToggle';
import { Button } from '../ui/button';
import { SPRING_SNAPPY } from '../ui/motion';

export function LandingNavbar() {
  const { navigate } = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (target: string) => {
    setMobileMenuOpen(false);
    navigate(target);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-900/[0.08] dark:border-white/[0.08] glass-surface">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-blue-700 dark:focus:bg-sky-400 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white dark:focus:text-[#060913] focus:outline-none focus:ring-2 focus:ring-blue-600/70 dark:focus:ring-sky-400/70"
      >
        Skip to main content
      </a>
      <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label="CampusMitra home"
          className="focus-visible:rounded-lg whitespace-nowrap shrink-0"
        >
          <BrandLogo />
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400"
        >
          <a
            href="#problem"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('#problem');
            }}
            className="hover:text-blue-700 dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70"
          >
            The Problem
          </a>
          <a
            href="#features"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('#features');
            }}
            className="hover:text-blue-700 dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70"
          >
            Capabilities
          </a>
          <a
            href="#how-it-works"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('#how-it-works');
            }}
            className="hover:text-blue-700 dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70"
          >
            How It Works
          </a>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle />
          <Button
            variant="primary"
            size="md"
            onClick={() => navigate('/dashboard')}
            className="hidden sm:inline-flex"
          >
            Open Portal
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.nav
            initial={{ opacity: 0, y: -12, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.99 }}
            transition={SPRING_SNAPPY}
            aria-label="Mobile navigation"
            className="md:hidden border-t border-slate-900/[0.08] dark:border-white/[0.08] bg-white/98 dark:bg-[#090F1E]/98 backdrop-blur-xl px-4 py-4 space-y-2 shadow-lg"
          >
            <a
              href="#problem"
              onClick={(e) => {
                e.preventDefault();
                handleNavClick('#problem');
              }}
              className="block rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900"
            >
              The Problem
            </a>
            <a
              href="#features"
              onClick={(e) => {
                e.preventDefault();
                handleNavClick('#features');
              }}
              className="block rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900"
            >
              Capabilities
            </a>
            <a
              href="#how-it-works"
              onClick={(e) => {
                e.preventDefault();
                handleNavClick('#how-it-works');
              }}
              className="block rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900"
            >
              How It Works
            </a>
            <div className="pt-2">
              <Button
                variant="primary"
                className="w-full"
                onClick={() => handleNavClick('/dashboard')}
              >
                Open Portal
              </Button>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
