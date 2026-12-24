import React from 'react';
import {
  CategorySlug,
  DifficultyLevel,
  EnquiryStatus,
  EventStatus,
  InstanceStatus,
  PublicationStatus,
  QualityStatus,
} from '../types/database';

export const StatusBadge: React.FC<{
  status:
    | EventStatus
    | PublicationStatus
    | QualityStatus
    | InstanceStatus
    | EnquiryStatus
    | 'issued'
    | 'revoked'
    | 'Correct'
    | 'Incorrect'
    | string;
}> = ({ status }) => {
  const normalized = status.toLowerCase();

  let classes = 'bg-slate-100 text-slate-700 border-slate-200';
  if (
    ['live', 'running', 'published', 'issued', 'passed_basic', 'pass', 'correct', 'resolved', 'confirmed', 'ready', 'completed'].includes(
      normalized
    )
  ) {
    classes =
      normalized === 'completed'
        ? 'bg-slate-100 text-slate-600 border-slate-200'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (['upcoming', 'approved', 'in progress', 'starting', 'building'].includes(normalized)) {
    classes = 'bg-blue-50 text-blue-700 border-blue-200';
  } else if (['paused', 'needs_review', 'pending', 'warn', 'new'].includes(normalized)) {
    classes = 'bg-amber-50 text-amber-700 border-amber-200';
  } else if (['cancelled', 'failed', 'error', 'revoked', 'rejected', 'incorrect', 'expired', 'stopped', 'archived'].includes(normalized)) {
    classes =
      normalized === 'stopped' || normalized === 'archived'
        ? 'bg-slate-100 text-slate-600 border-slate-200'
        : 'bg-rose-50 text-rose-700 border-rose-200';
  }

  const label =
    status === 'passed_basic' || status === 'solver_verified'
      ? 'Solver & Checks Verified'
      : status === 'rejected'
      ? 'Rejected'
      : status === 'needs_review'
      ? 'Needs Review'
      : status.charAt(0).toUpperCase() + status.slice(1);

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${classes}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {label}
    </span>
  );
};

export const CategoryPill: React.FC<{ category: CategorySlug }> = ({ category }) => {
  const map: Record<CategorySlug, { label: string; cls: string }> = {
    web: { label: 'Web', cls: 'bg-[#EEF2FF] text-[#4338CA] border-[#C7D2FE]' },
    crypto: { label: 'Crypto', cls: 'bg-[#F3E8FF] text-[#6B21A8] border-[#E9D5FF]' },
    forensics: { label: 'Forensics', cls: 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]' },
    reverse: { label: 'Reverse', cls: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]' },
    misc: { label: 'Misc', cls: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]' },
  };
  const info = map[category];
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${info.cls}`}>
      {info.label}
    </span>
  );
};

export const DifficultyPill: React.FC<{ difficulty: DifficultyLevel }> = ({ difficulty }) => {
  const cls =
    difficulty === 'easy'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : difficulty === 'medium'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : 'bg-rose-50 text-rose-700 border-rose-200';
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium capitalize ${cls}`}>
      {difficulty}
    </span>
  );
};

export const StatCard: React.FC<{
  title: string;
  value: string | number;
  icon: React.ReactNode;
  subtitle?: string;
  accent?: 'purple' | 'green' | 'blue' | 'amber';
}> = ({ title, value, icon, subtitle, accent = 'purple' }) => {
  const iconBg =
    accent === 'green'
      ? 'bg-emerald-50 text-emerald-600'
      : accent === 'blue'
      ? 'bg-blue-50 text-blue-600'
      : accent === 'amber'
      ? 'bg-amber-50 text-amber-600'
      : 'bg-[#F0EEFC] text-[#6554C0]';

  return (
    <div className="card-surface p-5 flex items-start justify-between gap-4">
      <div>
        <div className="text-2xl font-bold text-[#25334A] tracking-tight">{value}</div>
        <div className="mt-1 text-sm font-medium text-[#5D6B82]">{title}</div>
        {subtitle && <div className="mt-1 text-xs text-[#8A94A6]">{subtitle}</div>}
      </div>
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconBg}`}>{icon}</div>
    </div>
  );
};

export function formatDateShort(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateRange(startIso: string, endIso: string): string {
  return `${formatDateShort(startIso)} – ${formatDateShort(endIso)}`;
}
