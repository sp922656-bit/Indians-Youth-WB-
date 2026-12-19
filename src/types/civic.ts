import type { Timestamp } from 'firebase/firestore';
import { WEST_BENGAL_DISTRICT_NAMES } from '../data/westBengalLocations';

export const REPORT_CATEGORIES = [
  'স্বাস্থ্য ব্যবস্থা',
  'শিক্ষা ব্যবস্থা',
  'আইনশৃঙ্খলা',
  'দুর্নীতি ও সরকারি ভুল',
  'অন্যান্য',
] as const;

export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export type ReportStatus = 'pending' | 'verified' | 'resolved' | 'rejected';

export type PromiseStatus = 'not_started' | 'in_progress' | 'completed';

export type MediaKind = 'image' | 'video' | 'link';
export type CoverMediaType = 'none' | 'image' | 'video' | 'link';

export interface ReportMediaItem {
  id: string;
  kind: MediaKind;
  url: string;
  caption: string;
  mimeType: string;
  storagePath: string;
  authorUid: string;
  createdAt: Timestamp | null;
}

export interface CivicReport {
  id: string;
  category: ReportCategory;
  title: string;
  district: string;
  area: string;
  details: string;
  mediaUrl: string;
  mediaType?: CoverMediaType;
  mediaCount?: number;
  lat: number;
  lng: number;
  locationLabel: string;
  authorUid: string;
  authorDisplayName: string;
  isAnonymous: boolean;
  status: ReportStatus;
  resolutionNote?: string;
  resolutionSourceUrl?: string;
  resolvedAt?: Timestamp | null;
  supportCount: number;
  isSample: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ReportContact {
  authorUid: string;
  realName: string;
  contactInfo: string;
  createdAt: Timestamp | null;
}

export interface PromiseItem {
  id: string;
  title: string;
  department: string;
  status: PromiseStatus;
  sourceUrl: string;
  notes: string;
  isSample: boolean;
  updatedBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export const CATEGORY_META: Record<
  ReportCategory,
  {
    shortLabel: string;
    description: string;
    pinColor: string;
    pinBorder: string;
    glyphColor: string;
  }
> = {
  'স্বাস্থ্য ব্যবস্থা': {
    shortLabel: 'স্বাস্থ্য',
    description: 'হাসপাতাল, ওষুধ ও চিকিৎসক সংকট',
    pinColor: '#b91c1c',
    pinBorder: '#7f1d1d',
    glyphColor: '#ffffff',
  },
  'শিক্ষা ব্যবস্থা': {
    shortLabel: 'শিক্ষা',
    description: 'স্কুল, নিয়োগ ও পরীক্ষা সংক্রান্ত সমস্যা',
    pinColor: '#1d4ed8',
    pinBorder: '#1e3a8a',
    glyphColor: '#ffffff',
  },
  'আইনশৃঙ্খলা': {
    shortLabel: 'আইনশৃঙ্খলা',
    description: 'তোলাবাজি, হুমকি ও নিরাপত্তা সংক্রান্ত অভিযোগ',
    pinColor: '#b45309',
    pinBorder: '#78350f',
    glyphColor: '#ffffff',
  },
  'দুর্নীতি ও সরকারি ভুল': {
    shortLabel: 'দুর্নীতি',
    description: 'অনিয়ম ও প্রশাসনিক গাফিলতির বিবরণ',
    pinColor: '#6d28d9',
    pinBorder: '#4c1d95',
    glyphColor: '#ffffff',
  },
  'অন্যান্য': {
    shortLabel: 'অন্যান্য',
    description: 'রাস্তা, জল, বিদ্যুৎ ও নাগরিক পরিষেবা',
    pinColor: '#0f766e',
    pinBorder: '#115e59',
    glyphColor: '#ffffff',
  },
};

export const REPORT_STATUS_LABELS: Record<
  ReportStatus,
  { label: string; className: string }
> = {
  pending: {
    label: 'যাচাই বাকি',
    className: 'text-status-pending bg-status-pending-bg',
  },
  verified: {
    label: 'যাচাইকৃত',
    className: 'text-status-verified bg-status-verified-bg',
  },
  resolved: {
    label: 'সমাধান হয়েছে',
    className: 'text-indigo-deep bg-indigo-soft',
  },
  rejected: {
    label: 'বাতিল',
    className: 'text-status-danger bg-status-danger-bg',
  },
};

export const PROMISE_STATUS_LABELS: Record<
  PromiseStatus,
  { label: string; className: string }
> = {
  not_started: {
    label: 'শুরু হয়নি',
    className: 'text-status-danger bg-status-danger-bg',
  },
  in_progress: {
    label: 'চলছে',
    className: 'text-status-progress bg-status-progress-bg',
  },
  completed: {
    label: 'সম্পন্ন',
    className: 'text-status-verified bg-status-verified-bg',
  },
};

export const WEST_BENGAL_DISTRICTS = WEST_BENGAL_DISTRICT_NAMES;

export const DEFAULT_MAP_CENTER = { lat: 22.5726, lng: 88.3639 };
export const DEFAULT_MAP_ZOOM = 9;

export function formatBengaliDate(timestamp: Timestamp | null | undefined): string {
  if (!timestamp || typeof timestamp.toDate !== 'function') {
    return 'সাম্প্রতিক';
  }
  try {
    return new Intl.DateTimeFormat('bn-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(timestamp.toDate());
  } catch {
    return 'সাম্প্রতিক';
  }
}

export function isQuotaExceededError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('OverQuotaMapError') ||
    msg.includes('429')
  );
}

export function safeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
