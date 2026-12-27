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

  let classes = 'bg-surface-hover text-slate-700 dark:text-slate-200 border-line';
  if (
    ['live', 'running', 'published', 'issued', 'passed_basic', 'pass', 'correct', 'resolved', 'confirmed', 'ready', 'completed'].includes(
      normalized
    )
  ) {
    classes =
      normalized === 'completed'
        ? 'bg-surface-hover text-slate-600 dark:text-slate-300 border-line'
        : 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30';
  } else if (['upcoming', 'approved', 'in progress', 'starting', 'building'].includes(normalized)) {
    classes = 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-500/30';
  } else if (['paused', 'needs_review', 'pending', 'warn', 'new'].includes(normalized)) {
    classes = 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30';
  } else if (['cancelled', 'failed', 'error', 'revoked', 'rejected', 'incorrect', 'expired', 'stopped', 'archived'].includes(normalized)) {
    classes =
      normalized === 'stopped' || normalized === 'archived'
        ? 'bg-surface-hover text-slate-600 dark:text-slate-300 border-line'
        : 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30';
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
    web: {
      label: 'Web',
      cls: 'bg-[#EEF2FF] text-[#4338CA] border-[#C7D2FE] dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
    },
    crypto: {
      label: 'Crypto',
      cls: 'bg-[#F3E8FF] text-[#6B21A8] border-[#E9D5FF] dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
    },
    forensics: {
      label: 'Forensics',
      cls: 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD] dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
    },
    reverse: {
      label: 'Reverse',
      cls: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A] dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
    },
    misc: {
      label: 'Misc',
      cls: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
    },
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
      ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
      : difficulty === 'medium'
      ? 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
      : 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30';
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
      ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
      : accent === 'blue'
      ? 'bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400'
      : accent === 'amber'
      ? 'bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400'
      : 'bg-brand-soft text-brand-ink';

  return (
    <div className="card-surface p-5 flex items-start justify-between gap-4">
      <div>
        <div className="text-2xl font-bold text-ink tracking-tight">{value}</div>
        <div className="mt-1 text-sm font-medium text-ink-muted">{title}</div>
        {subtitle && <div className="mt-1 text-xs text-ink-subtle">{subtitle}</div>}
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
