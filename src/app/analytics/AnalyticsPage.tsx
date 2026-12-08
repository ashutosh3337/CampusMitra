import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTickets } from '../../hooks/useTickets';
import { useTheme } from '../../hooks/useTheme';
import { AppShell } from '../../components/layout/AppShell';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import {
  AnimatedProgressBar,
  StaggerContainer,
  StaggerItem,
} from '../../components/ui/motion';

export function AnalyticsPage() {
  const { analytics } = useTickets();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const axisColor = isDark ? '#94A3B8' : '#475569';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0';
  const reportedBarColor = isDark ? '#38BDF8' : '#1D4ED8';
  const resolvedBarColor = isDark ? '#34D399' : '#059669';

  const tooltipStyle = {
    backgroundColor: isDark ? '#0C1324' : '#FFFFFF',
    borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.1)',
    borderRadius: '12px',
    fontSize: '12px',
    color: isDark ? '#F1F5F9' : '#0B1220',
    boxShadow: isDark
      ? '0 12px 30px -8px rgba(0,0,0,0.6)'
      : '0 12px 30px -8px rgba(15,23,42,0.12)',
  };

  return (
    <AppShell
      title="SLA & Facility Analytics"
      subtitle="Executive visibility into resolution velocity, departmental SLA adherence, duplicate reduction, and chronic campus hotspots."
    >
      {/* Top Executive Metrics */}
      <StaggerContainer className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5 mb-6">
        <StaggerItem>
          <Card className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Overall SLA Compliance
            </p>
            <p className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {analytics.slaComplianceRate}%
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Target benchmark: 90%
            </p>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Mean Time to Resolve
            </p>
            <p className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {analytics.avgResolutionHours}h
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {analytics.resolvedTickets} resolved tickets measured
            </p>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Tracked Tickets
            </p>
            <p className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-blue-700 dark:text-sky-400">
              {analytics.totalTickets}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              100% auto-routed with audit trail
            </p>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Duplicates Absorbed
            </p>
            <p className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {analytics.duplicatesPreventedCount}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Saved technician triage hours
            </p>
          </Card>
        </StaggerItem>
      </StaggerContainer>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Weekly Resolution Velocity</CardTitle>
            <CardDescription>
              Reported vs. resolved campus facility tickets across the past 7 days.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.weeklyTrend}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="day"
                    tick={{ fill: axisColor, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: axisColor, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="reported"
                    name="Reported"
                    fill={reportedBarColor}
                    radius={[6, 6, 0, 0]}
                    barSize={18}
                  />
                  <Bar
                    dataKey="resolved"
                    name="Resolved"
                    fill={resolvedBarColor}
                    radius={[6, 6, 0, 0]}
                    barSize={18}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Volume by Facility Category</CardTitle>
            <CardDescription>
              Distribution of open vs. resolved issues across campus domains.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {analytics.byCategory.map((item) => {
              const widthPct = Math.round(
                (item.count / Math.max(1, analytics.totalTickets)) * 100
              );
              return (
                <div key={item.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {item.label}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {item.open} open · {item.resolved} resolved
                    </span>
                  </div>
                  <AnimatedProgressBar
                    percent={Math.max(8, widthPct * 2.2)}
                    className="h-2.5"
                  />
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Department SLA Scorecard + Hotspots */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8 overflow-hidden">
          <CardHeader>
            <CardTitle>Department SLA Performance Scorecard</CardTitle>
            <CardDescription>
              On-time resolution compliance and average turnaround per campus engineering unit.
            </CardDescription>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-y border-slate-900/[0.08] dark:border-white/[0.08] bg-slate-50/80 dark:bg-white/[0.02] text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-6">Department</th>
                  <th className="py-3 px-4 text-right">Tickets</th>
                  <th className="py-3 px-4 text-right">Avg. Turnaround</th>
                  <th className="py-3 px-6 text-right">SLA Adherence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/[0.07] dark:divide-white/[0.07] text-sm">
                {analytics.byDepartment.map((dept) => (
                  <tr
                    key={dept.departmentId}
                    className="hover:bg-slate-50/60 dark:hover:bg-white/[0.025] transition-colors"
                  >
                    <td className="py-3.5 px-6 font-medium text-slate-900 dark:text-slate-100">
                      {dept.departmentName}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {dept.total}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {dept.avgHours}h
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <Badge
                        variant={
                          dept.slaMetPercent >= 90
                            ? 'success'
                            : dept.slaMetPercent >= 75
                            ? 'warning'
                            : 'danger'
                        }
                        className="font-mono tabular-nums"
                      >
                        {dept.slaMetPercent}%
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Recurring Building Hotspots</CardTitle>
            <CardDescription>
              Facilities ranked by active maintenance demand.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {analytics.buildingHotspots.map((spot) => (
              <div
                key={spot.building}
                className="flex items-start justify-between gap-3 pb-3.5 border-b border-slate-900/[0.07] dark:border-white/[0.07] last:border-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {spot.building}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {spot.zone} Zone · {spot.totalIssues} total reports
                  </p>
                </div>
                <Badge
                  variant={spot.activeIssues >= 2 ? 'accent' : 'neutral'}
                  className="font-mono tabular-nums"
                >
                  {spot.activeIssues} open
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
