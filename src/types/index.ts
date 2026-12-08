export type UserRole = 'student' | 'staff' | 'admin';

export interface User {
  id: string;
  fullName: string;
  email: string;
  campusId: string;
  role: UserRole;
  departmentId?: string;
  department?: string;
  hostelOrOffice?: string;
  createdAt: string;
}

export type IssueCategory =
  | 'wifi_network'
  | 'electrical'
  | 'plumbing'
  | 'mess_dining'
  | 'hostel_maintenance'
  | 'lab_equipment';

export type TicketPriority = 'low' | 'medium' | 'high' | 'critical';

export type TicketStatus = 'open' | 'routed' | 'in_progress' | 'resolved' | 'closed';

export interface CampusLocation {
  id: string;
  building: string;
  zone: 'Academic' | 'Residential' | 'Dining' | 'Research Labs' | 'Utilities';
  floor: string;
  roomOrArea: string;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  leadName: string;
  contactExt: string;
  categories: IssueCategory[];
  avgResponseMinutes: number;
}

export interface SlaPolicy {
  priority: TicketPriority;
  responseTargetHours: number;
  resolutionTargetHours: number;
}

export interface TicketTimelineEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  note?: string;
}

export type ReportMethod = 'text' | 'photo';

export interface TicketPhoto {
  id: string;
  name: string;
  dataUrl: string;
  /** Transient browser `blob:` URL used while editing a draft; stripped before persistence. */
  previewUrl?: string;
  /** Firebase Storage object path when uploaded to cloud storage. */
  storagePath?: string;
  mimeType?: string;
  sizeLabel?: string;
  addedAt: string;
}

export interface Ticket {
  id: string;
  title: string;
  description: string;
  reportMethod?: ReportMethod;
  photos?: TicketPhoto[];
  category: IssueCategory;
  priority: TicketPriority;
  status: TicketStatus;
  location: CampusLocation;
  departmentId: string;
  departmentName: string;
  assignedTechnician: string;
  reporterId: string;
  reporterName: string;
  reporterEmail: string;
  upvotes: number;
  mergedCount?: number;
  upvotedBy: string[];
  autoCategorized: boolean;
  routingConfidence: number;
  createdAt: string;
  updatedAt: string;
  slaDueAt: string;
  resolvedAt?: string;
  timeline: TicketTimelineEntry[];
}

export interface RoutingPrediction {
  category: IssueCategory;
  categoryLabel: string;
  departmentId: string;
  departmentName: string;
  assignedTechnician: string;
  suggestedPriority: TicketPriority;
  slaResolutionHours: number;
  confidence: number;
  matchedKeywords: string[];
  routingEngine?: 'gemini' | 'deterministic';
  diagnosticNote?: string;
  semanticDuplicateReason?: string;
}

export interface DuplicateMatch {
  ticket: Ticket;
  similarityScore: number;
  matchReason: string;
}

export interface AnalyticsSummary {
  totalTickets: number;
  openTickets: number;
  inProgressTickets: number;
  resolvedTickets: number;
  slaComplianceRate: number;
  slaBreachedCount: number;
  avgResolutionHours: number;
  duplicatesPreventedCount: number;
  byCategory: Array<{
    category: IssueCategory;
    label: string;
    count: number;
    resolved: number;
    open: number;
  }>;
  byDepartment: Array<{
    departmentId: string;
    departmentName: string;
    total: number;
    slaMetPercent: number;
    avgHours: number;
  }>;
  buildingHotspots: Array<{
    building: string;
    zone: string;
    activeIssues: number;
    totalIssues: number;
  }>;
  weeklyTrend: Array<{
    day: string;
    reported: number;
    resolved: number;
  }>;
}

export interface LoginFormValues {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface SignupFormValues {
  fullName: string;
  email: string;
  campusId: string;
  role: UserRole;
  password: string;
  confirmPassword: string;
}

export interface ReportIssueValues {
  reportMethod: ReportMethod;
  photos: TicketPhoto[];
  title: string;
  description: string;
  building: string;
  floor: string;
  roomOrArea: string;
  category: IssueCategory | 'auto';
  priority: TicketPriority | 'auto';
}

export type ValidationErrors<T> = Partial<Record<keyof T, string>>;
