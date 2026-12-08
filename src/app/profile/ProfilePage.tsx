import { useState } from 'react';
import { motion } from 'motion/react';
import { Building2, Check, Mail, Shield, UserCheck } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useTickets } from '../../hooks/useTickets';
import { ROLE_LABELS, SIDEBAR_NAV_BY_ROLE } from '../../lib/rbac';
import { getInitials } from '../../lib/utils';
import type { UserRole } from '../../types';
import { AppShell } from '../../components/layout/AppShell';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';

export function ProfilePage() {
  const { user, switchRole } = useAuth();
  const { tickets } = useTickets();

  const [emailAlerts, setEmailAlerts] = useState(true);
  const [slaReminders, setSlaReminders] = useState(true);

  const reportedByMe = tickets.filter(
    (t) =>
      t.reporterId === user.id ||
      t.reporterEmail.toLowerCase() === user.email.toLowerCase()
  );
  const resolvedMine = reportedByMe.filter(
    (t) => t.status === 'resolved' || t.status === 'closed'
  ).length;
  const upvotedMine = tickets.filter((t) => t.upvotedBy.includes(user.id)).length;

  const allowedSections = SIDEBAR_NAV_BY_ROLE[user.role].map((item) => item.label);

  return (
    <AppShell
      title="My Profile"
      subtitle="Manage your institutional identity, campus notifications, and active workspace permissions."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Identity Card */}
        <Card className="lg:col-span-7">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800/80">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-700 to-emerald-600 dark:from-sky-400 dark:to-emerald-400 text-lg font-bold text-white dark:text-[#070B14] shadow-sm"
                  aria-hidden="true"
                >
                  {getInitials(user.fullName)}
                </div>
                <div>
                  <CardTitle className="text-xl">{user.fullName}</CardTitle>
                  <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                    {user.campusId}
                  </p>
                </div>
              </div>
              <Badge variant={user.role === 'admin' ? 'accent' : 'primary'}>
                {ROLE_LABELS[user.role]}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="pt-6 space-y-5">
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
              <div className="space-y-1">
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  Institutional Email
                </dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  {user.email}
                </dd>
              </div>

              <div className="space-y-1">
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Department / Division
                </dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  {user.department ?? 'Campus General'}
                </dd>
              </div>

              <div className="space-y-1">
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Residence / Office
                </dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  {user.hostelOrOffice ?? 'Main Campus'}
                </dd>
              </div>

              <div className="space-y-1">
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                  Access Scope
                </dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  {allowedSections.join(' · ')}
                </dd>
              </div>
            </dl>

            <div className="pt-5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Switch active campus persona instantly—no sign-in required.
              </p>
              <div className="inline-flex items-center gap-1.5" role="group" aria-label="Switch persona">
                {(['student', 'staff', 'admin'] as UserRole[]).map((role) => (
                  <Button
                    key={role}
                    variant={user.role === role ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => switchRole(role)}
                  >
                    {role === 'student' ? 'Student' : role === 'staff' ? 'Staff' : 'Admin'}
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Activity + Notification Preferences */}
        <div className="lg:col-span-5 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Account Activity</CardTitle>
              <CardDescription>Your recent participation in campus maintenance.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/70 dark:border-slate-800 p-3.5">
                <p className="text-xs text-slate-500 dark:text-slate-400">Reported</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-blue-700 dark:text-sky-400">
                  {reportedByMe.length}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/70 dark:border-slate-800 p-3.5">
                <p className="text-xs text-slate-500 dark:text-slate-400">Resolved</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {resolvedMine}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/70 dark:border-slate-800 p-3.5">
                <p className="text-xs text-slate-500 dark:text-slate-400">Upvoted</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                  {upvotedMine}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>Choose how CampusMitra alerts you about updates.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <button
                type="button"
                role="switch"
                aria-checked={emailAlerts}
                onClick={() => setEmailAlerts((prev) => !prev)}
                className="w-full flex items-center justify-between gap-4 rounded-xl border border-slate-200/80 dark:border-slate-800 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Ticket status updates
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Notify when a technician begins work or marks an issue resolved.
                  </p>
                </div>
                <span
                  className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    emailAlerts
                      ? 'bg-blue-700 dark:bg-sky-400 justify-end'
                      : 'bg-slate-200 dark:bg-slate-700 justify-start'
                  }`}
                >
                  <motion.span
                    layout
                    transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                    className="flex h-5 w-5 items-center justify-center rounded-full bg-white dark:bg-[#070B14] shadow-xs"
                  >
                    {emailAlerts && (
                      <Check
                        className="h-3 w-3 text-blue-700 dark:text-sky-400"
                        aria-hidden="true"
                      />
                    )}
                  </motion.span>
                </span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={slaReminders}
                onClick={() => setSlaReminders((prev) => !prev)}
                className="w-full flex items-center justify-between gap-4 rounded-xl border border-slate-200/80 dark:border-slate-800 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    SLA escalation digests
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Receive alerts when high-priority issues approach SLA deadlines.
                  </p>
                </div>
                <span
                  className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    slaReminders
                      ? 'bg-blue-700 dark:bg-sky-400 justify-end'
                      : 'bg-slate-200 dark:bg-slate-700 justify-start'
                  }`}
                >
                  <motion.span
                    layout
                    transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                    className="flex h-5 w-5 items-center justify-center rounded-full bg-white dark:bg-[#070B14] shadow-xs"
                  >
                    {slaReminders && (
                      <Check
                        className="h-3 w-3 text-blue-700 dark:text-sky-400"
                        aria-hidden="true"
                      />
                    )}
                  </motion.span>
                </span>
              </button>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
