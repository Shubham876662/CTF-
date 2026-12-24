import React from 'react';
import { Shield } from 'lucide-react';

export const AutoCTFLogo: React.FC<{ darkText?: boolean; size?: 'sm' | 'md' | 'lg' }> = ({
  darkText = true,
  size = 'md',
}) => {
  const iconBox =
    size === 'lg' ? 'h-10 w-10 rounded-xl' : size === 'sm' ? 'h-7 w-7 rounded-lg' : 'h-8 w-8 rounded-lg';
  const textSize = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`flex ${iconBox} items-center justify-center bg-[#6554C0] text-white shadow-sm`}
      >
        <Shield className={size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'} strokeWidth={2.3} />
      </div>
      <span className={`${textSize} font-bold tracking-tight ${darkText ? 'text-[#25334A]' : 'text-white'}`}>
        Auto<span className={darkText ? 'text-[#6554C0]' : 'text-indigo-300'}>CTF</span>
      </span>
    </div>
  );
};
