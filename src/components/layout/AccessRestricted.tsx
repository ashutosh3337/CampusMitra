import { motion } from 'motion/react';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useRouter } from '../../hooks/useRouter';
import { useAuth } from '../../hooks/useAuth';
import { getDefaultRouteForRole, ROLE_LABELS } from '../../lib/rbac';
import { AppShell } from './AppShell';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { EASE_OUT_EXPO } from '../ui/motion';

interface AccessRestrictedProps {
  attemptedPath: string;
}

export function AccessRestricted({ attemptedPath }: AccessRestrictedProps) {
  const { navigate } = useRouter();
  const { user } = useAuth();

  return (
    <AppShell
      title="Access Restricted"
      subtitle="Role-based permissions prevent viewing this section with your active account."
    >
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
      >
        <Card className="mx-auto max-w-xl p-8 sm:p-10 text-center">
          <div
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 dark:bg-amber-400/12 text-amber-700 dark:text-amber-400"
            aria-hidden="true"
          >
            <ShieldAlert className="h-7 w-7" />
          </div>

          <h2 className="mt-5 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            You don&apos;t have permission to view this page
          </h2>

          <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Your current account ({ROLE_LABELS[user.role]}) does not have access to{' '}
            <span className="font-mono text-xs text-slate-800 dark:text-slate-200">
              {attemptedPath}
            </span>
            . Only authorized campus roles can open that workspace.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button
              variant="primary"
              onClick={() => navigate(getDefaultRouteForRole(user.role))}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Return to My Dashboard
            </Button>
          </div>
        </Card>
      </motion.div>
    </AppShell>
  );
}
