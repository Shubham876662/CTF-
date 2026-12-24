import React from 'react';
import { Code2, Lock, Shield, Terminal } from 'lucide-react';

export const EventBannerGraphic: React.FC<{
  theme?: 'cyber' | 'web' | 'forensics' | 'crypto';
  className?: string;
  compact?: boolean;
}> = ({ theme = 'cyber', className = '', compact = false }) => {
  const styles = {
    cyber: 'from-[#0F172A] via-[#1E1B4B] to-[#312E81]',
    web: 'from-[#0F172A] via-[#1E293B] to-[#3B2F7F]',
    forensics: 'from-[#0C192C] via-[#162C46] to-[#1E3A5F]',
    crypto: 'from-[#18122B] via-[#2D1E5F] to-[#44318D]',
  }[theme];

  const Icon =
    theme === 'web' ? Code2 : theme === 'crypto' ? Lock : theme === 'forensics' ? Terminal : Shield;

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${styles} flex items-center justify-center ${className}`}
    >
      {/* Subtle architectural grid pattern (no excessive glow) */}
      <svg
        className="absolute inset-0 h-full w-full opacity-15"
        xmlns="http://www.w3.org/2000/svg"
        width="100%"
        height="100%"
      >
        <defs>
          <pattern id={`grid-${theme}-${compact ? 'c' : 'f'}`} width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="white" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#grid-${theme}-${compact ? 'c' : 'f'})`} />
      </svg>

      <div className="relative z-10 flex flex-col items-center gap-2 text-white/90">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/20 bg-white/10">
          <Icon className="h-6 w-6 text-indigo-200" />
        </div>
        {!compact && (
          <span className="text-[11px] font-medium uppercase tracking-widest text-indigo-200/80">
            AutoCTF Arena
          </span>
        )}
      </div>
    </div>
  );
};
