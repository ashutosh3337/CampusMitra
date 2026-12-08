import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { IssueCategory, TicketPriority, TicketStatus } from '../types';

/** Merges conditional class names with Tailwind CSS conflict resolution. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export const CATEGORY_LABELS: Record<IssueCategory, string> = {
  wifi_network: 'Wi-Fi & Network',
  electrical: 'Electrical & Power',
  plumbing: 'Plumbing & Water',
  mess_dining: 'Mess & Dining',
  hostel_maintenance: 'Hostel Facilities',
  lab_equipment: 'Lab Equipment',
};

export const STATUS_LABELS: Record<TicketStatus, string> = {
  open: 'Open',
  routed: 'Auto-Routed',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  closed: 'Closed',
};

export const PRIORITY_LABELS: Record<TicketPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

/** Formats an ISO timestamp as a compact relative time label (e.g., `Just now`, `14m ago`, `2h ago`). */
export function formatRelativeTime(isoDate: string, nowMs: number = Date.now()): string {
  const diffMs = Math.max(0, nowMs - new Date(isoDate).getTime());
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

/** Computes human-readable SLA remaining/overdue text and breach/urgency flags for a ticket. */
export function formatSlaRemaining(
  slaDueAt: string,
  status: TicketStatus,
  nowMs: number = Date.now()
): { label: string; isBreached: boolean; isUrgent: boolean } {
  if (status === 'resolved' || status === 'closed') {
    return { label: 'Completed', isBreached: false, isUrgent: false };
  }
  const diffMs = new Date(slaDueAt).getTime() - nowMs;
  if (diffMs <= 0) {
    const overdueHours = Math.max(1, Math.round(Math.abs(diffMs) / 3600000));
    return { label: `Overdue ${overdueHours}h`, isBreached: true, isUrgent: true };
  }
  const remainingMinutes = Math.floor(diffMs / 60000);
  if (remainingMinutes < 60) {
    return { label: `${remainingMinutes}m left`, isBreached: false, isUrgent: true };
  }
  const remainingHours = Math.round((diffMs / 3600000) * 10) / 10;
  return {
    label: `${remainingHours}h left`,
    isBreached: false,
    isUrgent: remainingHours <= 3,
  };
}

export interface SlaProgress {
  label: string;
  percentElapsed: number;
  percentRemaining: number;
  isBreached: boolean;
  isUrgent: boolean;
  isCompleted: boolean;
}

/** Computes bounded elapsed/remaining SLA progress percentages and visual urgency state. */
export function getSlaProgress(
  createdAt: string,
  slaDueAt: string,
  status: TicketStatus,
  nowMs: number = Date.now()
): SlaProgress {
  const base = formatSlaRemaining(slaDueAt, status, nowMs);
  if (status === 'resolved' || status === 'closed') {
    return {
      label: base.label,
      percentElapsed: 100,
      percentRemaining: 0,
      isBreached: false,
      isUrgent: false,
      isCompleted: true,
    };
  }

  const startMs = new Date(createdAt).getTime();
  const dueMs = new Date(slaDueAt).getTime();
  const totalWindow = Math.max(60_000, dueMs - startMs);
  const elapsed = Math.max(0, nowMs - startMs);
  const ratio = Math.min(1, elapsed / totalWindow);
  const percentElapsed = Math.round(ratio * 100);
  const percentRemaining = Math.max(0, 100 - percentElapsed);

  return {
    label: base.label,
    percentElapsed: base.isBreached ? 100 : Math.max(6, percentElapsed),
    percentRemaining: base.isBreached ? 0 : percentRemaining,
    isBreached: base.isBreached,
    isUrgent: base.isUrgent || percentElapsed >= 75,
    isCompleted: false,
  };
}

/** Extracts up to two uppercase initials from a user's display name for avatar badges. */
export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
