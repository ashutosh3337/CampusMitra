import {
  BedDouble,
  Cpu,
  Droplets,
  Sparkles,
  Utensils,
  Wifi,
  Zap,
} from 'lucide-react';
import type { IssueCategory, TicketPriority } from '../../types';

export type ReportStepId = 1 | 2 | 3;

export interface ReportStepDefinition {
  id: ReportStepId;
  label: string;
  shortLabel: string;
}

export const REPORT_STEPS: readonly ReportStepDefinition[] = [
  { id: 1, label: 'Issue & Category', shortLabel: 'Issue' },
  { id: 2, label: 'Campus Location', shortLabel: 'Location' },
  { id: 3, label: 'Priority & Review', shortLabel: 'Dispatch' },
];

export const CATEGORY_CHIPS: ReadonlyArray<{
  id: IssueCategory | 'auto';
  label: string;
  icon: typeof Sparkles;
}> = [
  { id: 'auto', label: 'Auto-Detect', icon: Sparkles },
  { id: 'wifi_network', label: 'Wi-Fi & Network', icon: Wifi },
  { id: 'electrical', label: 'Electrical & HVAC', icon: Zap },
  { id: 'plumbing', label: 'Plumbing & Water', icon: Droplets },
  { id: 'mess_dining', label: 'Mess & Dining', icon: Utensils },
  { id: 'hostel_maintenance', label: 'Hostel', icon: BedDouble },
  { id: 'lab_equipment', label: 'Lab Equipment', icon: Cpu },
];

export const PRIORITY_CHIPS: ReadonlyArray<{
  id: TicketPriority | 'auto';
  label: string;
  sla: string;
  desc: string;
  dotClass: string;
}> = [
  {
    id: 'auto',
    label: 'Auto-Assess',
    sla: 'Smart SLA',
    desc: 'Let routing engine assign SLA',
    dotClass: 'bg-blue-600 dark:bg-sky-400',
  },
  {
    id: 'low',
    label: 'Low',
    sla: '48h SLA',
    desc: 'Routine maintenance or cosmetic',
    dotClass: 'bg-slate-400 dark:bg-slate-500',
  },
  {
    id: 'medium',
    label: 'Medium',
    sla: '24h SLA',
    desc: 'Standard fixture or lab issue',
    dotClass: 'bg-blue-500 dark:bg-sky-400',
  },
  {
    id: 'high',
    label: 'High',
    sla: '12h SLA',
    desc: 'Active lecture hall or Wi-Fi outage',
    dotClass: 'bg-amber-500 dark:bg-amber-400',
  },
  {
    id: 'critical',
    label: 'Critical',
    sla: '4h SLA',
    desc: 'Safety hazard, spark, or major leak',
    dotClass: 'bg-rose-500 dark:bg-rose-400',
  },
];

export const ROOM_PRESETS: Readonly<Record<string, readonly string[]>> = {
  Academic: ['Lecture Hall 105', 'Seminar Room 202', 'Study Hall B'],
  'Research Labs': ['Lab 204', 'Robotics Bay 1', 'Server Room'],
  Residential: ['Room 312', 'Washroom Wing B', 'Common Lounge'],
  Dining: ['Serving Counter 2', 'Water Cooler Station', 'Main Dining Hall'],
};
